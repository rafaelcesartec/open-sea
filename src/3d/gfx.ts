// The GPU side of the 3D sea. A frame is five small passes:
//   1. the water texture (256 square): caustics, the shafts' pattern, the surface's slope;
//   2. the scene: the animals, then the open water behind them, into a target only a few hundred pixels across;
//   3. the light shafts and the tone curve, into a target the same size;
//   4. the cells: that picture averaged, 4 by 8 pixels a cell;
//   5. the glyphs, onto the canvas: the only pass at the screen's size.
// Without glyphs (the smooth style) the scene is drawn larger and pass 5 only stretches it over the canvas.
//
// The player (player.ts) writes the frame's numbers into `G`, `A`, `spine`, `beasts` and `draws`; `draw()` sends
// them. Nothing here is made in a frame but what WebGPU itself makes (the encoder, the canvas's view).

import common from './common.wgsl'
import glyphCode from './glyph.wgsl'
import postCode from './post.wgsl'
import sceneCode from './scene.wgsl'
import { FLOATS, type Meshes } from './mesh.ts'

/** Frames of spine in a frame at most: eight of the longest animal and a school. */
export const SPINE_MAX = 4096
/** Instances at most: eight animals and a school's fish. */
export const INST_MAX = 256
const DRAW_MAX = 16
const WATER = 256
/** The smooth style's scene is at most this wide. */
const SMOOTH_MAX = 1280

const BUF = { vertex: 0x20, index: 0x10, uniform: 0x40, storage: 0x80, copyDst: 0x08 }
const TEX = { copyDst: 0x02, binding: 0x04, attachment: 0x10 }

export class Gfx3 {
  /** common.wgsl's G: the camera's matrix, then seven vec4. */
  readonly G = new Float32Array(44)
  /** glyph.wgsl's A: eleven vec4. */
  readonly A = new Float32Array(44)
  readonly spine = new Float32Array(SPINE_MAX * 4)
  readonly beasts = new Float32Array(INST_MAX * 12)
  /** Each draw: the kind, its first instance, how many instances. */
  readonly draws = new Int32Array(DRAW_MAX * 3)
  drawN = 0
  spineN = 0
  beastN = 0
  /** The scene's size in pixels (set by `resize`). */
  sceneW = 1
  sceneH = 1

  private device: GPUDevice
  private context: GPUCanvasContext
  private meshes: Meshes
  private uG: GPUBuffer
  private uA: GPUBuffer
  private bSpine: GPUBuffer
  private bBeasts: GPUBuffer
  private vb: GPUBuffer
  private ib: GPUBuffer
  private pWater: GPURenderPipeline
  private pBeast: GPURenderPipeline
  private pBack: GPURenderPipeline
  private pPost: GPURenderPipeline
  private pCells: GPURenderPipeline
  private pGlyph: GPURenderPipeline
  private lPost: GPUBindGroupLayout
  private lCells: GPUBindGroupLayout
  private lGlyph: GPUBindGroupLayout
  private gWater: GPUBindGroup
  private gScene: GPUBindGroup
  private gPost!: GPUBindGroup
  private gCells!: GPUBindGroup
  private gGlyph!: GPUBindGroup
  private tWater: GPUTexture
  private repeat: GPUSampler
  private linear: GPUSampler
  private owned: GPUTexture[] = []
  private passWater: GPURenderPassDescriptor
  private passScene!: GPURenderPassDescriptor
  private passPost!: GPURenderPassDescriptor
  private passCells!: GPURenderPassDescriptor
  private passGlyph: GPURenderPassDescriptor
  private glyphTarget: GPURenderPassColorAttachment
  private commands: GPUCommandBuffer[] = [null as unknown as GPUCommandBuffer]
  private glyphs = false

  constructor(device: GPUDevice, context: GPUCanvasContext, format: GPUTextureFormat, meshes: Meshes) {
    this.device = device
    this.context = context
    this.meshes = meshes
    const d = device
    const buffer = (size: number, usage: number): GPUBuffer => d.createBuffer({ size, usage: usage | BUF.copyDst })
    this.uG = buffer(this.G.byteLength, BUF.uniform)
    this.uA = buffer(this.A.byteLength, BUF.uniform)
    this.bSpine = buffer(this.spine.byteLength, BUF.storage)
    this.bBeasts = buffer(this.beasts.byteLength, BUF.storage)
    this.vb = buffer(meshes.vertices.byteLength, BUF.vertex)
    this.ib = buffer(meshes.indices.byteLength, BUF.index)
    d.queue.writeBuffer(this.vb, 0, meshes.vertices)
    d.queue.writeBuffer(this.ib, 0, meshes.indices)

    this.repeat = d.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear' })
    this.linear = d.createSampler({ magFilter: 'linear', minFilter: 'linear' })
    this.tWater = d.createTexture({ size: [WATER, WATER], format: 'rgba8unorm', usage: TEX.attachment | TEX.binding })

    const V = 1
    const F = 2
    const uniform = (binding: number, visibility: number): GPUBindGroupLayoutEntry => ({ binding, visibility, buffer: {} })
    const storage = (binding: number, visibility: number): GPUBindGroupLayoutEntry => ({ binding, visibility, buffer: { type: 'read-only-storage' } })
    const texture = (binding: number, sampleType: GPUTextureSampleType = 'float'): GPUBindGroupLayoutEntry => ({ binding, visibility: F, texture: { sampleType } })
    const sampler = (binding: number): GPUBindGroupLayoutEntry => ({ binding, visibility: F, sampler: {} })
    const layout = (entries: GPUBindGroupLayoutEntry[]): GPUBindGroupLayout => d.createBindGroupLayout({ entries })
    // The water texture's own pass may not hold the water texture: it has the frame's numbers alone.
    const lWater = layout([uniform(0, F)])
    const lScene = layout([uniform(0, V | F), storage(1, V), storage(2, V | F), texture(3), sampler(4)])
    this.lPost = layout([uniform(0, F), texture(3), sampler(4), texture(5), texture(6, 'depth')])
    this.lCells = layout([texture(1)])
    this.lGlyph = layout([uniform(0, F), texture(1), texture(2), texture(3), sampler(4)])

    const scene = d.createShaderModule({ code: common + sceneCode })
    const post = d.createShaderModule({ code: common + postCode })
    const glyph = d.createShaderModule({ code: glyphCode })
    const full = (module: GPUShaderModule, l: GPUBindGroupLayout, entry: string, target: GPUTextureFormat, depth = false): GPURenderPipeline =>
      d.createRenderPipeline({
        layout: d.createPipelineLayout({ bindGroupLayouts: [l] }),
        vertex: { module, entryPoint: 'vsFull' },
        fragment: { module, entryPoint: entry, targets: [{ format: target }] },
        ...(depth ? { depthStencil: { format: 'depth32float' as const, depthCompare: 'less-equal' as const, depthWriteEnabled: false } } : {}),
      })
    this.pWater = full(scene, lWater, 'fsWater', 'rgba8unorm')
    this.pBack = full(scene, lScene, 'fsBack', 'rgba16float', true)
    this.pPost = full(post, this.lPost, 'fsPost', 'rgba8unorm')
    this.pCells = full(glyph, this.lCells, 'fsCells', 'rgba8unorm')
    this.pGlyph = full(glyph, this.lGlyph, 'fsGlyph', format)
    this.pBeast = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [lScene] }),
      vertex: {
        module: scene,
        entryPoint: 'vsBeast',
        buffers: [{ arrayStride: FLOATS * 4, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }, { shaderLocation: 2, offset: 24, format: 'float32x4' }, { shaderLocation: 3, offset: 40, format: 'float32x2' }] }],
      },
      fragment: { module: scene, entryPoint: 'fsBeast', targets: [{ format: 'rgba16float' }] },
      // Fins are single sheets, seen from both sides.
      primitive: { cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthCompare: 'less', depthWriteEnabled: true },
    })

    const waterView = this.tWater.createView()
    this.gWater = d.createBindGroup({ layout: lWater, entries: [{ binding: 0, resource: { buffer: this.uG } }] })
    this.gScene = d.createBindGroup({
      layout: lScene,
      entries: [{ binding: 0, resource: { buffer: this.uG } }, { binding: 1, resource: { buffer: this.bSpine } }, { binding: 2, resource: { buffer: this.bBeasts } }, { binding: 3, resource: waterView }, { binding: 4, resource: this.repeat }],
    })
    this.passWater = { colorAttachments: [{ view: waterView, loadOp: 'clear', storeOp: 'store' }] }
    this.glyphTarget = { view: waterView, loadOp: 'clear', storeOp: 'store' }
    this.passGlyph = { colorAttachments: [this.glyphTarget] }
  }

  /**
   * New targets for a canvas `width` by `height`. With `glyphs` (the atlas: `count` glyphs side by side, each a cell
   * in size) the scene is 4 by 8 pixels a cell, `cols` by `rows` cells; without, the canvas's size up to SMOOTH_MAX.
   * Only on a change of size or settings, never in a frame.
   */
  resize(width: number, height: number, cols: number, rows: number, glyphs: OffscreenCanvas | HTMLCanvasElement | undefined): void {
    const d = this.device
    for (const t of this.owned) t.destroy()
    this.glyphs = cols > 0
    const scale = Math.min(1, SMOOTH_MAX / width)
    this.sceneW = this.glyphs ? cols * 4 : Math.max(1, Math.round(width * scale))
    this.sceneH = this.glyphs ? rows * 8 : Math.max(1, Math.round(height * scale))
    const size = [this.sceneW, this.sceneH]
    const make = (s: number[], format: GPUTextureFormat, usage: number): GPUTexture => d.createTexture({ size: s, format, usage })
    const colour = make(size, 'rgba16float', TEX.attachment | TEX.binding)
    const depth = make(size, 'depth32float', TEX.attachment | TEX.binding)
    const shown = make(size, 'rgba8unorm', TEX.attachment | TEX.binding)
    const cells = make(this.glyphs ? [cols, rows] : [1, 1], 'rgba8unorm', TEX.attachment | TEX.binding)
    const atlas = make(glyphs === undefined ? [1, 1] : [glyphs.width, glyphs.height], 'rgba8unorm', TEX.copyDst | TEX.binding | TEX.attachment)
    if (glyphs !== undefined) d.queue.copyExternalImageToTexture({ source: glyphs }, { texture: atlas }, [glyphs.width, glyphs.height])
    this.owned = [colour, depth, shown, cells, atlas]
    const depthView = depth.createView()
    const shownView = shown.createView()
    const cellsView = cells.createView()
    this.passScene = {
      colorAttachments: [{ view: colour.createView(), loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: depthView, depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
    }
    this.passPost = { colorAttachments: [{ view: shownView, loadOp: 'clear', storeOp: 'store' }] }
    this.passCells = { colorAttachments: [{ view: cellsView, loadOp: 'clear', storeOp: 'store' }] }
    this.gPost = d.createBindGroup({
      layout: this.lPost,
      entries: [{ binding: 0, resource: { buffer: this.uG } }, { binding: 3, resource: this.tWater.createView() }, { binding: 4, resource: this.repeat }, { binding: 5, resource: colour.createView() }, { binding: 6, resource: depthView }],
    })
    this.gCells = d.createBindGroup({ layout: this.lCells, entries: [{ binding: 1, resource: shownView }] })
    this.gGlyph = d.createBindGroup({
      layout: this.lGlyph,
      entries: [{ binding: 0, resource: { buffer: this.uA } }, { binding: 1, resource: shownView }, { binding: 2, resource: cellsView }, { binding: 3, resource: atlas.createView() }, { binding: 4, resource: this.linear }],
    })
  }

  /** Sends the frame's numbers and draws it. */
  draw(): void {
    const q = this.device.queue
    q.writeBuffer(this.uG, 0, this.G)
    q.writeBuffer(this.uA, 0, this.A)
    if (this.spineN > 0) q.writeBuffer(this.bSpine, 0, this.spine, 0, this.spineN * 4)
    if (this.beastN > 0) q.writeBuffer(this.bBeasts, 0, this.beasts, 0, this.beastN * 12)
    const e = this.device.createCommandEncoder()
    let p = e.beginRenderPass(this.passWater)
    p.setPipeline(this.pWater)
    p.setBindGroup(0, this.gWater)
    p.draw(3)
    p.end()

    p = e.beginRenderPass(this.passScene)
    p.setBindGroup(0, this.gScene)
    if (this.drawN > 0) {
      const m = this.meshes
      p.setPipeline(this.pBeast)
      p.setVertexBuffer(0, this.vb)
      p.setIndexBuffer(this.ib, 'uint32')
      for (let i = 0; i < this.drawN; i += 1) {
        const kind = this.draws[i * 3]!
        p.drawIndexed(m.count[kind]!, this.draws[i * 3 + 2]!, m.first[kind]!, m.base[kind]!, this.draws[i * 3 + 1]!)
      }
    }
    p.setPipeline(this.pBack)
    p.draw(3)
    p.end()

    p = e.beginRenderPass(this.passPost)
    p.setPipeline(this.pPost)
    p.setBindGroup(0, this.gPost)
    p.draw(3)
    p.end()

    if (this.glyphs) {
      p = e.beginRenderPass(this.passCells)
      p.setPipeline(this.pCells)
      p.setBindGroup(0, this.gCells)
      p.draw(3)
      p.end()
    }

    this.glyphTarget.view = this.context.getCurrentTexture().createView()
    p = e.beginRenderPass(this.passGlyph)
    p.setPipeline(this.pGlyph)
    p.setBindGroup(0, this.gGlyph)
    p.draw(3)
    p.end()
    this.commands[0] = e.finish()
    q.submit(this.commands)
  }
}
