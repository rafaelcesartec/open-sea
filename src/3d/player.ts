// Open Sea in 3D, the player: the same sea (src/gpu/sea.ts: the same animals, deciding the same way) seen from
// under the water by a camera that never moves, and drawn as glyphs. The sea steps 60 times a second; each frame the
// animals' spines go to the GPU, which bends their meshes along them (mesh.ts, scene.wgsl) and draws the frame
// (gfx.ts). No panel here: the site adds it, and exports this player alone with the settings chosen (play.ts).
//
// THE SEA is still flat: a rectangle of water under the camera, as large as what the camera sees of the deepest
// level; an animal's level (1, 2, 3) is how deep it swims, and the deeper, the more the water takes of it. The camera
// (camera.ts) hangs over the water and looks down through it, tilted, so bodies show their sides as well as their
// backs.

import { KD } from '../gpu/kinds.ts'
import { KINDS, depthOf } from '../gpu/reference/sim.ts'
import { M as MID, createSea, fromFn, middleOf, place, shift, spineOf, stepSea, type Beast, type Rand, type Sea } from '../gpu/sea.ts'
import type { Settings } from '../panel.ts'
import { DEFAULT_PRESET, PRESETS, atlas, writePreset } from './ascii.ts'
import { FOV, aim, footprint, lens } from './camera.ts'
import { Gfx3 } from './gfx.ts'
import { M, buildMeshes } from './mesh.ts'

const STEP = 1 / 60
const MARGIN = 20
const THEME_FADE = 0.6
/** The open sea: how many metres across the picture shows at the usual distance (as the flat sea does: 2400 units),
 * at the depth the camera aims at. */
const ACROSS = 30
const AIM = 10
/** How deep level 1 and level 3 swim, in metres. */
const SHALLOW = 3.5
const DEEP = 16
const SUN = [0.6, 0.75, 0.2]
/** Climbing and diving: the steepest a body tips (radians), how fast it tips (a share of what is left, each step),
 * how much of the sea's depth it crosses in a second when tipped that steeply (the sea's own rate), and how far from
 * its depth, as a share of the sea's depth, it tips that steeply. */
const STEEP = 0.5
const TIP = 0.045
const RATE = 0.1
const KEEN = 0.15
const yOf = (depth: number): number => -(SHALLOW + (DEEP - SHALLOW) * depth)

export type Names = Settings['species']

export type App = {
  settings: Settings
  canvas: HTMLCanvasElement
  /** Applies a change of settings (already in `settings`) as the sea runs. */
  apply: (patch: Partial<Settings>) => void
  /** The kinds in the sea now. */
  inView: () => Names
  cover: (covered: () => number) => void
  stop: () => void
}

export type PlayOptions = {
  /** Runs on its own: sized to the host, animated, following its size. */
  live: boolean
  timed: boolean
  /** On a page of someone else's: without WebGPU, plain water instead of a message. */
  quiet: boolean
}

/** Starts the sea in `host` with `settings` (kept: change them, then `apply`). Undefined without WebGPU. */
export async function play(host: HTMLElement, settings: Settings, opts: PlayOptions): Promise<App | undefined> {
  const fail = (text: string): undefined => {
    host.style.background = settings.theme === 'light' ? '#2f86ad' : '#0a2034'
    if (!opts.quiet) host.innerHTML = `<p style="font:16px system-ui;color:#ccd;padding:2em">${text}</p>`
    return undefined
  }
  if (!('gpu' in navigator)) return fail('This page needs WebGPU: a recent Chrome, Edge or Safari.')
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'low-power' })
  if (adapter === null) return fail('No WebGPU adapter here.')
  const device = await adapter.requestDevice()
  device.lost.then(info => {
    if (info.reason !== 'destroyed') fail(`The GPU was lost: ${info.message}`)
  })
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  host.appendChild(canvas)
  const context = canvas.getContext('webgpu') as unknown as GPUCanvasContext
  const format = navigator.gpu.getPreferredCanvasFormat()
  context.configure({ device, format, alphaMode: 'opaque' })

  const meshes = buildMeshes()
  const gfx = new Gfx3(device, context, format, meshes)
  const G = gfx.G
  const A = gfx.A
  const random: Rand = fromFn(Math.random)
  const open: Sea = createSea(2400, 1350)
  // Numbers that change every frame live in this object: a closure's variable would box each new value.
  // tanH, tanV: half the view, across and up, a metre ahead. ox, oy: the sea's point (units) under the camera's aim;
  // y, dist: how deep the camera aims and from how far (metres); open: from how far it sees the open sea. scene: 1 when the glyphs take the scene's colour.
  const V = { clock: 0, last: performance.now(), owed: 0, light: settings.theme === 'light' ? 1 : 0, lightTo: 0, tanH: 1, tanV: 1, ox: 0, oy: 0, y: -AIM, dist: 30, open: 30, scene: 1 }
  V.lightTo = V.light
  /** One animal watched alone, in a sea of its own: (x, y) is the point of that sea the camera aims at, `dist`
   * metres off. */
  let watch: { sea: Sea; x: number; y: number; dist: number } | undefined
  /** How each animal is drawn going up and down, which the sea does not say: [the depth it is drawn at (0 to 1), how
   * far its nose is tipped up (radians), its age when last seen]. The sea moves depth at a fixed rate, level; here
   * the body tips first and its depth follows the way it points. */
  const leans = new WeakMap<Beast, Float32Array>()

  function rules(): void {
    open.atOnce = settings.atOnce
    open.allowed = new Set(KINDS.flatMap((k, i) => ((settings.species as string[]).includes(k.name) ? [i] : [])))
  }

  /** The canvas's size, the cells, the glyphs and the camera, for the host's size and the settings. */
  function layout(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (opts.live) {
      canvas.width = Math.round(Math.max(1, host.clientWidth) * dpr)
      canvas.height = Math.round(Math.max(1, host.clientHeight) * dpr)
    }
    const preset = PRESETS[settings.preset ?? DEFAULT_PRESET] ?? PRESETS[DEFAULT_PRESET]!
    const glyphs = settings.style === 'mosaic'
    // A cell is twice as tall as wide, as a character is.
    const cw = Math.max(3, Math.round(settings.cell * 0.8 * dpr))
    const ch = cw * 2
    const cols = glyphs ? Math.ceil(canvas.width / cw) : 0
    const rows = glyphs ? Math.ceil(canvas.height / ch) : 0
    const made = glyphs ? atlas(preset, cw, ch) : undefined
    gfx.resize(canvas.width, canvas.height, cols, rows, made?.picture)
    A.set([canvas.width, canvas.height, cw, ch, cols, rows, made?.count ?? 1, glyphs ? 0 : 1])
    writePreset(A, preset)
    V.scene = preset.ink === 'scene' ? 1 : 0
    // The water behind the glyphs, or plain paper: the panel's "grid".
    if (!settings.grid) A[15] = 0

    // The camera. Seen from further off (zoomOut), it takes in more; the open sea is as large as what it then sees
    // of the deepest level, so animals come and go outside the picture.
    V.tanV = Math.tan(FOV / 2)
    V.tanH = (V.tanV * gfx.sceneW) / gfx.sceneH
    lens(G, V.tanH, V.tanV)
    G[31] = V.light
    const sun = Math.hypot(SUN[0]!, SUN[1]!, SUN[2]!)
    G.set([SUN[0]! / sun, SUN[1]! / sun, SUN[2]! / sun, settings.surface ? 1 : 0, 0.8, 0.55, 0, 0, gfx.sceneW, gfx.sceneH, settings.colour ? 0 : 1, 0], 32)
    V.open = ((ACROSS / 2) * (settings.zoomOut / 1.5)) / V.tanH
    const seen = footprint(V.tanH, V.tanV, -AIM, V.open, -DEEP)
    const w = Math.round(seen.half * 2 * M)
    const h = Math.round((seen.near - seen.far) * M)
    shift(open, (w - open.w) / 2, (h - open.h) / 2)
    open.w = w
    open.h = h
    far = seen.far
    if (watch !== undefined) watch.dist = distOf(watch.sea.animals[0]!.kind)
  }
  /** The z of the open sea's far edge: where its y = 0 lies. */
  let far = 0

  /** From how far a watched animal is seen: the picture is a little over twice its length across, as on the 2D sea. */
  const distOf = (kind: number): number => {
    const k = KD[kind]!
    return ((k.plan === 'school' ? 1500 : Math.max(320, k.length * 2.2)) * (settings.zoomOut / 1.5)) / M / 2 / V.tanH
  }

  /** Watches one kind alone, or goes back to the open sea. */
  function observe(name: string | null): void {
    const kind = KINDS.findIndex(k => k.name === name)
    if (kind < 0) {
      watch = undefined
      return
    }
    const own = createSea(8000, 6000, 1)
    const a = place(own, kind, random)
    a.depth = a.dive = depthOf(settings.level)
    watch = { sea: own, x: a.x, y: a.y, dist: distOf(kind) }
  }

  /** Tips every animal of `sea` toward the depth the sea has for it, and moves it the way it then points. */
  function lean(sea: Sea): void {
    for (let j = 0; j < sea.n; j += 1) {
      const a = sea.animals[j]!
      let l = leans.get(a)
      if (l === undefined) {
        l = new Float32Array([a.depth, 0, a.age])
        leans.set(a, l)
      }
      // Younger than when last seen: another animal in this one's place.
      if (a.age < l[2]!) {
        l[0] = a.depth
        l[1] = 0
      }
      l[2] = a.age
      const want = STEEP * Math.max(-1, Math.min(1, (l[0]! - a.depth) / KEEN))
      l[1] = l[1]! + (want - l[1]!) * TIP
      l[0] = l[0]! - (l[1]! / STEEP) * RATE * STEP
    }
  }

  function stepOnce(): void {
    if (watch === undefined) {
      stepSea(open, STEP, MARGIN, random)
      lean(open)
    } else {
      stepSea(watch.sea, STEP, MARGIN, random)
      if (watch.sea.n > 0) {
        const a = watch.sea.animals[0]!
        a.dive = depthOf(settings.level)
        // The camera's point follows the middle of the body, or of the school, easing after it.
        let fx = a.x
        let fy = a.y
        if (a.fishN > 0) {
          middleOf(a)
          fx = MID.x
          fy = MID.y
        } else {
          const n = spineOf(a)
          if (n > 0) {
            fx = a.spine[Math.floor(n * 0.45)]!.x
            fy = a.spine[Math.floor(n * 0.45)]!.y
          }
        }
        watch.x += (fx - watch.x) * 0.04
        watch.y += (fy - watch.y) * 0.04
      }
      lean(watch.sea)
    }
    V.clock += STEP
  }

  /** The animals' spines and what the shader needs of each, into the arrays the GPU takes. */
  function fill(): void {
    const S = gfx.spine
    const B = gfx.beasts
    const D = gfx.draws
    // The open sea's far edge lies at z = `far`; a watched animal is under the camera's aim, at its own depth.
    const sea = watch === undefined ? open : watch.sea
    V.ox = watch === undefined ? open.w / 2 : watch.x
    V.oy = watch === undefined ? -far * M : watch.y
    V.y = -AIM
    V.dist = V.open
    if (watch !== undefined) {
      V.dist = watch.dist
      if (sea.n > 0) V.y = yOf(leans.get(sea.animals[0]!)?.[0] ?? sea.animals[0]!.depth)
    }
    const ox = V.ox
    const oy = V.oy
    let sn = 0
    let bn = 0
    let dn = 0
    for (let j = 0; j < sea.n; j += 1) {
      const a = sea.animals[j]!
      const kind = a.kind
      const k = KD[kind]!
      const first = bn
      const fish = a.fishN
      const n = fish > 0 ? 0 : spineOf(a)
      // A school: each fish an instance of its own, a spine of one frame. Anything else: one instance, its spine.
      const many = fish > 0 ? fish : 1
      const lean = leans.get(a)
      for (let i = 0; i < many; i += 1) {
        const o = bn * 12
        B[o] = sn
        B[o + 1] = 1
        let depth = lean === undefined ? a.depth : lean[0]!
        let phase = a.stroke
        if (fish > 0) {
          const f = a.fish[i]!
          const v = Math.sqrt(f.vx * f.vx + f.vy * f.vy) || 1
          S[sn * 4] = (f.x - ox) / M
          S[sn * 4 + 1] = (f.y - oy) / M
          S[sn * 4 + 2] = f.vx / v
          S[sn * 4 + 3] = f.vy / v
          sn += 1
          depth = Math.min(1, Math.max(0, depth + f.deep))
          phase = f.swum / (k.speed * k.beat)
        } else if (n === 0) {
          // Just placed, no trail yet: the head alone, pointing the way it swims.
          S[sn * 4] = (a.x - ox) / M
          S[sn * 4 + 1] = (a.y - oy) / M
          S[sn * 4 + 2] = Math.cos(a.heading)
          S[sn * 4 + 3] = Math.sin(a.heading)
          sn += 1
        } else {
          B[o + 1] = n
          for (let s = 0; s < n; s += 1) {
            const f = a.spine[s]!
            S[sn * 4] = (f.x - ox) / M
            S[sn * 4 + 1] = (f.y - oy) / M
            S[sn * 4 + 2] = f.fx
            S[sn * 4 + 3] = f.fy
            sn += 1
          }
        }
        B[o + 2] = yOf(depth)
        B[o + 3] = phase - Math.floor(phase)
        B[o + 4] = k.length / M
        B[o + 5] = meshes.vsway[kind]!
        B[o + 6] = meshes.lsway[kind]!
        B[o + 7] = lean === undefined ? 0 : lean[1]!
        B[o + 8] = meshes.belly[kind * 3]!
        B[o + 9] = meshes.belly[kind * 3 + 1]!
        B[o + 10] = meshes.belly[kind * 3 + 2]!
        bn += 1
      }
      D[dn * 3] = kind
      D[dn * 3 + 1] = first
      D[dn * 3 + 2] = many
      dn += 1
    }
    gfx.spineN = sn
    gfx.beastN = bn
    gfx.drawN = dn
  }

  function paint(): void {
    fill()
    aim(G, V.tanV, V.y, V.dist)
    G[19] = V.clock
    G[31] = V.light
    // The water's patterns are laid over the sea, not the view: they stream past a watched animal.
    G[38] = V.ox / M
    G[39] = V.oy / M
    A[35] = V.clock
    // The scene's brightness the glyphs span, measured on the page: by night the water is about 0.1 and the animals
    // 0.2 to 0.6; by day the water is 0.6 to 0.7 and the animals darker, so the glyphs go to what is dark.
    A[40] = 0.12 + 0.18 * V.light
    A[41] = 0.5 + 0.12 * V.light
    A[42] = V.light
    A[43] = V.light * V.scene
    gfx.draw()
  }

  let frame = 0
  let seen = true
  const tick = (now: number): void => {
    const dt = Math.min(0.25, (now - V.last) / 1000)
    V.owed += settings.paused ? 0 : dt * settings.speed
    V.last = now
    // A step for every sixtieth of a second, with a quarter step of slack (see src/gpu/player.ts).
    let stepped = false
    while (V.owed >= STEP * 0.75) {
      stepOnce()
      V.owed -= STEP
      stepped = true
    }
    const fading = V.light !== V.lightTo
    if (fading) {
      const d = dt / THEME_FADE
      V.light = V.light < V.lightTo ? Math.min(V.lightTo, V.light + d) : Math.max(V.lightTo, V.light - d)
    }
    if (stepped || fading) paint()
    frame = requestAnimationFrame(tick)
  }
  /** Runs while the host is on screen, and not otherwise: off screen it costs the page nothing. */
  const run = (): void => {
    cancelAnimationFrame(frame)
    V.last = performance.now()
    if (seen && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(tick)
  }

  const apply = (patch: Partial<Settings>): void => {
    if (patch.theme !== undefined) V.lightTo = settings.theme === 'light' ? 1 : 0
    if (patch.observe !== undefined) observe(patch.observe)
    if (patch.species !== undefined || patch.atOnce !== undefined) {
      rules()
      // Nothing vanishes: a kind no longer wanted, and the oldest beyond the new count, swim off.
      const oldest = open.animals.slice(0, open.n).sort((a, b) => b.age - a.age)
      oldest.forEach((a, i) => {
        if (!open.allowed.has(a.kind) || i < open.n - open.atOnce) a.stay = 0
      })
    }
    layout()
    paint()
  }

  rules()
  layout()
  // A sea already under way: a minute of it before the first frame, so the water is not empty.
  for (let i = 0; i < 3600; i += 1) stepSea(open, STEP, MARGIN, random)
  if (settings.observe !== null) observe(settings.observe)
  paint()
  let resized: ResizeObserver | undefined
  let watched: IntersectionObserver | undefined
  if (opts.live) {
    resized = new ResizeObserver(() => {
      layout()
      paint()
    })
    resized.observe(host)
    watched = new IntersectionObserver(entries => {
      seen = entries[entries.length - 1]!.isIntersecting
      run()
    })
    watched.observe(host)
    run()
  }

  return {
    settings,
    canvas,
    apply,
    inView: () => [...new Set(open.animals.slice(0, open.n).map(a => KD[a.kind]!.name))] as Names,
    cover: () => {},
    stop: () => {
      cancelAnimationFrame(frame)
      resized?.disconnect()
      watched?.disconnect()
      canvas.remove()
    },
  }
}
