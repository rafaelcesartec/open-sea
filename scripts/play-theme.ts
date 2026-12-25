// Plays the Claude theme's shader (theme/hooks/sea.ts) with no GPU, for its test, its still picture and a look at it:
// `bun scripts/play-theme.ts <seconds> <dark|light> <out.png> [seed]`. It knows only what that file uses.

import { Transpiler } from 'bun'
import { readFileSync, writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

type Vec = { x: number; y: number; z: number; w: number; r: number; g: number; b: number; a: number }
type Color = (p: object) => Vec
type Target = { w: number; h: number; data: Float64Array }

const vec = (x = 0, y = 0, z = 0, w = 0): Vec => ({ x, y, z, w, r: x, g: y, b: z, a: w })
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v))
const texel = (t: Target, x: number, y: number): Vec => {
  const i = (clamp(Math.floor(y), 0, t.h - 1) * t.w + clamp(Math.floor(x), 0, t.w - 1)) * 4
  return vec(t.data[i], t.data[i + 1], t.data[i + 2], t.data[i + 3])
}

export function play(width: number, height: number, light: boolean, seed = 0) {
  const G = { time: 0, dt: 0, first: true, size: vec(width, height) }
  type Pass = { target?: Target; color: Color; once: boolean }
  const passes: Pass[] = []
  let paint: Color = () => vec()
  const kit = {
    ...Object.fromEntries((['abs', 'cos', 'exp', 'floor', 'max', 'min', 'sin', 'sqrt'] as const).map(n => [n, Math[n]])),
    PI: Math.PI,
    clamp,
    int: (x: number) => x | 0,
    unsigned: (x: number) => x >>> 0,
    length: (v: Vec) => Math.hypot(v.x, v.y),
    mix: (a: number, b: number, t: number) => a + (b - a) * t,
    step: (edge: number, x: number) => (x < edge ? 0 : 1),
    smoothstep: (a: number, b: number, x: number) => {
      const t = clamp((x - a) / (b - a), 0, 1)
      return t * t * (3 - 2 * t)
    },
    vec2: vec,
    vec4: vec,
    values: () => ({ seed }),
    table: (rows: number[][]) => ({ at: (i: number) => Object.assign([...rows[clamp(Math.floor(i), 0, rows.length - 1)]!], vec(...rows[clamp(Math.floor(i), 0, rows.length - 1)]!)) }),
    scene: { sample: () => (light ? vec(0.9, 0.9, 0.9, 1) : vec(0, 0.03, 0.07, 1)) },
    buffer: (o: { size?: number[]; scale?: number; once?: boolean }, color: Color) => {
      const [w, h] = o.size ?? [Math.ceil(width * o.scale!), Math.ceil(height * o.scale!)]
      const target: Target = { w: w!, h: h!, data: new Float64Array(w! * h! * 4) }
      passes.push({ target, color, once: o.once === true })
      return {
        at: (c: Vec) => texel(target, c.x, c.y),
        sample: (c: Vec) => {
          const [x, y] = [c.x * w! - 0.5, c.y * h! - 0.5]
          const [i, j] = [Math.floor(x), Math.floor(y)]
          const [n, m] = [x - i, y - j]
          const four = [texel(target, i, j), texel(target, i + 1, j), texel(target, i, j + 1), texel(target, i + 1, j + 1)]
          const part = [(1 - n) * (1 - m), n * (1 - m), (1 - n) * m, n * m]
          const lane = (k: 'x' | 'y' | 'z' | 'w'): number => four.reduce((s, v, q) => s + v[k] * part[q]!, 0)
          return vec(lane('x'), lane('y'), lane('z'), lane('w'))
        },
      }
    },
    picture: (color: Color) => void (paint = color),
    shader: () => undefined,
  }
  const js = new Transpiler({ loader: 'ts' })
    .transformSync(readFileSync(new URL('../theme/hooks/sea.ts', import.meta.url), 'utf8'))
    .replace(/import\s*\{[^}]*\}\s*from\s*"claude-code\/shader";/, '')
    .replace('export default', '')
    // What changes from frame to frame, read anew each time.
    .replace(/(?<![\w.])(time|dt|first|size)\b(?!:)/g, 'G.$1')
  new Function('G', ...Object.keys(kit), js)(G, ...Object.values(kit))
  const [, swim, dots] = passes

  return {
    /** The animals' two rows, and the dots, as the last frame left them. */
    swim: swim!.target!,
    dots: dots!.target!,
    frame(dt = 1 / 30, drawn = true): void {
      G.dt = G.first ? 0 : dt
      G.time += G.dt
      for (const { target, color, once } of passes) {
        if ((once && !G.first) || (!drawn && target === dots!.target)) continue
        const next = new Float64Array(target!.data.length)
        for (let y = 0; y < target!.h; y += 1)
          for (let x = 0; x < target!.w; x += 1) {
            const c = color({ cell: vec(x, y) })
            next.set([c.x, c.y, c.z, c.w], (y * target!.w + x) * 4)
          }
        target!.data = next
      }
      G.first = false
    },
    /** The picture, 3 bytes a pixel, the top row first. */
    picture(): Uint8Array {
      const out = new Uint8Array(width * height * 3)
      for (let y = 0; y < height; y += 1)
        for (let x = 0; x < width; x += 1) {
          const c = paint({ point: vec(x + 0.5, height - y - 0.5), uv: vec((x + 0.5) / width, 1 - (y + 0.5) / height), px: 1 })
          out.set([c.x * 255, c.y * 255, c.z * 255], (y * width + x) * 3)
        }
      return out
    },
  }
}

function png(width: number, height: number, rgb: Uint8Array): Buffer {
  const chunk = (name: string, data: Buffer): Buffer => {
    const body = Buffer.concat([Buffer.from(name), data])
    const [n, crc] = [Buffer.alloc(4), Buffer.alloc(4)]
    n.writeUInt32BE(data.length)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([n, body, crc])
  }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width)
  head.writeUInt32BE(height, 4)
  head.set([8, 2], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height)
  for (let y = 0; y < height; y += 1) rows.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (width * 3 + 1) + 1)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}

if (import.meta.main) {
  const [seconds = '8', mode = 'dark', out = 'sea.png', seed = '0'] = process.argv.slice(2)
  const sea = play(1400, 875, mode === 'light', Number(seed))
  for (let f = 0; f <= Number(seconds) * 30; f += 1) sea.frame()
  writeFileSync(out, png(1400, 875, sea.picture()))
}
