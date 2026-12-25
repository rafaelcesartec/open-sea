// The mosaic's tiles, and the mosaic without a canvas.
//
// THE TILES are shared with the page (index.ts): a 16 by 16 table of shades and glyphs repeated across the sea, so a
// tile keeps its shade and its glyph wherever it is lit.
// WITHOUT A CANVAS (the moulds of the Claude theme's animals, scripts/build-theme.ts): `RasterCtx` stands in for the part
// of the canvas the drawings use and paints into a grid of samples, two by two a tile; a tile lights where a body covers
// most of it, with the body's colour there, as the page's one-pixel-a-tile canvas does.

import { SvgPath } from './svg.ts'

export const GLYPHS = '$%tSX8@:;#S%X8tS'
export const SHADES = [1, 0.886, 0.776, 0.659]
export const GLYPH_INK = 0.227
export const GLYPH_LIFT = 0.72
/** The sea's colour by night and by day: the deep blue of the open ocean from above, darker at night. A deep animal fades
 * into it, seen through it from above (see index.ts). */
export const OCEAN_NIGHT = '#0a2034'
export const OCEAN_DAY = '#2f86ad'
export const DEEP_DARK = OCEAN_NIGHT
export const DEEP_LIGHT = OCEAN_DAY
/** The sea in black and white (the page's Sea switch off): the water and the deep it fades into, as before the blue. */
export const MONO_NIGHT = '#191919'
export const MONO_DAY = '#e6e6e6'
export const MONO_DEEP_DARK = '#1c1c1c'
export const MONO_DEEP_LIGHT = '#d5d5d5'
/** The mosaic: the deepest only tinted toward it a little, and their tiles this much see-through instead. */
export const TINT = 0.3
export const CLEAR = 0.85

export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The mosaic's tiles: 16 by 16 of slightly different brightness, most with a glyph, repeated across the sea. */
export function tileTable(): { shade: number[]; glyph: string[] } {
  const rand = rng(7)
  const shade: number[] = []
  const glyph: string[] = []
  for (let i = 0; i < 256; i += 1) {
    const r = rand()
    shade.push(SHADES[r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3]!)
    glyph.push(rand() < 0.86 ? GLYPHS[Math.floor(rand() * GLYPHS.length)]! : '')
  }
  return { shade, glyph }
}

type RGBA = [number, number, number, number]

const NAMED: Record<string, RGBA> = { transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1] }

/** '#rgb', '#rrggbb', 'rgb(...)', 'rgba(...)', or one of the few names in NAMED. Any other colour throws, so a
 * drawing that starts using one fails in the tests instead of painting black. */
export function parseColor(s: string): RGBA {
  if (s.startsWith('#')) {
    const h = s.length === 4 ? [...s.slice(1)].map(c => c + c).join('') : s.slice(1)
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]
  }
  if (/^rgba?\(/.test(s)) {
    const [r = 0, g = 0, b = 0, a = 1] = s.replace(/[^\d.,]/g, '').split(',').map(Number)
    return [r, g, b, a]
  }
  const named = NAMED[s.trim().toLowerCase()]
  if (named === undefined) throw new Error(`mosaic: no colour ${JSON.stringify(s)} here; add it to NAMED`)
  return named
}

class Gradient {
  stops: [number, RGBA][] = []
  readonly at: (x: number, y: number) => number
  constructor(at: (x: number, y: number) => number) {
    this.at = at
  }
  addColorStop(offset: number, color: string): void {
    this.stops.push([offset, parseColor(color)])
    this.stops.sort((p, q) => p[0] - q[0])
  }
  color(x: number, y: number): RGBA {
    const t = Math.max(0, Math.min(1, this.at(x, y)))
    const i = this.stops.findIndex(([o]) => o >= t)
    if (i <= 0) return (this.stops[i === 0 ? 0 : this.stops.length - 1] ?? [0, [0, 0, 0, 0]])[1]
    const [[o0, c0], [o1, c1]] = [this.stops[i - 1]!, this.stops[i]!]
    const f = (t - o0) / (o1 - o0 || 1)
    return c0.map((v, k) => v + (c1[k]! - v) * f) as RGBA
  }
}

/**
 * Where each sample row from `j0` to `j1` (its line at height (j + 0.5) * step) lies inside the outlines, by the
 * canvas's rule (nonzero winding), as [from, to, ...]. Each edge goes only to the rows it crosses.
 */
function rowSpans(polys: number[][], j0: number, j1: number, step: number): number[][] {
  const hits: number[][] = Array.from({ length: Math.max(0, j1 - j0 + 1) }, () => [])
  for (const p of polys) {
    const n = p.length / 2
    for (let i = 0; i < n; i += 1) {
      const e = (i + 1) % n
      const [x0, y0, x1, y1] = [p[i * 2]!, p[i * 2 + 1]!, p[e * 2]!, p[e * 2 + 1]!]
      if (y0 === y1) continue
      const dir = y1 > y0 ? 1 : -1
      const [lo, hi] = y1 > y0 ? [y0, y1] : [y1, y0]
      // The rows whose line is at or past the edge's top and before its bottom.
      for (let j = Math.max(j0, Math.ceil(lo / step - 0.5)); j <= Math.min(j1, Math.ceil(hi / step - 0.5) - 1); j += 1) {
        const y = (j + 0.5) * step
        hits[j - j0]!.push(x0 + ((y - y0) / (y1 - y0)) * (x1 - x0), dir)
      }
    }
  }
  return hits.map(h => {
    const order = Array.from({ length: h.length / 2 }, (_, k) => k).sort((p, q) => h[p * 2]! - h[q * 2]!)
    const out: number[] = []
    let wind = 0
    for (const k of order) {
      const was = wind
      wind += h[k * 2 + 1]!
      if ((was === 0) !== (wind === 0)) out.push(h[k * 2]!)
    }
    return out
  })
}

const within = (s: number[], x: number): boolean => {
  for (let k = 0; k < s.length; k += 2) if (x >= s[k]! && x <= s[k + 1]!) return true
  return false
}

function bounds(polys: number[][], pad: number): [number, number, number, number] {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of polys)
    for (let i = 0; i < p.length; i += 2) {
      l = Math.min(l, p[i]!)
      r = Math.max(r, p[i]!)
      t = Math.min(t, p[i + 1]!)
      b = Math.max(b, p[i + 1]!)
    }
  return [l - pad, t - pad, r + pad, b + pad]
}

/** A clip, its spans worked out once a row as samples ask. */
type Clip = { polys: number[][]; rows?: { j0: number; spans: number[][] } }

type Style = string | Gradient
type State = { fillStyle: Style; strokeStyle: Style; lineWidth: number; lineCap: string; lineJoin: string; globalAlpha: number; clips: Clip[] }

/** Samples per tile, each way. */
const S = 2

/** Paints the drawings into samples, `S` by `S` a tile of `tile` units, over a sea `cols` by `rows` tiles. */
export class RasterCtx extends SvgPath {
  fillStyle: Style = '#000'
  strokeStyle: Style = '#000'
  lineWidth = 1
  lineCap = 'butt'
  lineJoin = 'round'
  globalAlpha = 1
  private clips: Clip[] = []
  /** Which samples the stroke being painted has painted already, so a joint is not painted twice. */
  private stamp: Uint32Array
  private stroked = 0
  private stack: State[] = []
  readonly cols: number
  readonly rows: number
  readonly tile: number
  readonly w: number
  readonly h: number
  /** Premultiplied colour and coverage of each sample, and the samples painted since the last clear. */
  readonly r: Float32Array
  readonly g: Float32Array
  readonly b: Float32Array
  readonly a: Float32Array
  box = [Infinity, Infinity, -Infinity, -Infinity]

  constructor(cols: number, rows: number, tile: number) {
    super()
    ;[this.cols, this.rows, this.tile] = [cols, rows, tile]
    this.w = cols * S
    this.h = rows * S
    const n = this.w * this.h
    ;[this.r, this.g, this.b, this.a] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)]
    this.stamp = new Uint32Array(n)
  }

  beginPath(): void {
    this.reset()
  }
  save(): void {
    const { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, clips } = this
    this.stack.push({ fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, clips })
  }
  restore(): void {
    const s = this.stack.pop()
    if (s !== undefined) Object.assign(this, s)
  }
  clip(path?: SvgPath): void {
    this.clips = [...this.clips, { polys: (path ?? this).polys }]
  }
  createLinearGradient(x1: number, y1: number, x2: number, y2: number): Gradient {
    const [dx, dy] = [x2 - x1, y2 - y1]
    const l2 = dx * dx + dy * dy || 1
    return new Gradient((x, y) => ((x - x1) * dx + (y - y1) * dy) / l2)
  }
  createRadialGradient(_x0: number, _y0: number, _r0: number, x: number, y: number, r: number): Gradient {
    // shortcut: the inner circle is taken as a point at the centre, as every drawing here uses it.
    return new Gradient((px, py) => Math.hypot(px - x, py - y) / (r || 1))
  }
  fill(path?: SvgPath): void {
    const polys = (path ?? this).polys
    const step = this.tile / S
    const [, t, , b] = bounds(polys, 0)
    const paint = this.painter(this.fillStyle)
    const j0 = Math.max(0, Math.ceil(t / step - 0.5))
    const rows = rowSpans(polys, j0, Math.min(this.h - 1, Math.floor(b / step - 0.5)), step)
    for (let j = j0; j < j0 + rows.length; j += 1) {
      const s = rows[j - j0]!
      for (let k = 0; k < s.length; k += 2)
        for (let i = Math.max(0, Math.ceil(s[k]! / step - 0.5)); i <= Math.min(this.w - 1, Math.floor(s[k + 1]! / step - 0.5)); i += 1) paint(i, j)
    }
  }
  /** Each segment paints the samples within half the line's width of it. */
  stroke(path?: SvgPath): void {
    const { polys, closed } = path ?? this
    const step = this.tile / S
    const half = this.lineWidth / 2
    const paint = this.painter(this.strokeStyle)
    this.stroked += 1
    polys.forEach((p, n) => {
      const count = p.length / 2
      for (let s = 0; s < (closed[n] ? count : count - 1); s += 1) {
        const e = (s + 1) % count
        const [x0, y0, x1, y1] = [p[s * 2]!, p[s * 2 + 1]!, p[e * 2]!, p[e * 2 + 1]!]
        const [dx, dy] = [x1 - x0, y1 - y0]
        const l2 = dx * dx + dy * dy || 1
        for (let j = Math.max(0, Math.ceil((Math.min(y0, y1) - half) / step - 0.5)); j <= Math.min(this.h - 1, Math.floor((Math.max(y0, y1) + half) / step - 0.5)); j += 1) {
          for (let i = Math.max(0, Math.ceil((Math.min(x0, x1) - half) / step - 0.5)); i <= Math.min(this.w - 1, Math.floor((Math.max(x0, x1) + half) / step - 0.5)); i += 1) {
            const [x, y] = [(i + 0.5) * step, (j + 0.5) * step]
            const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2))
            const [ex, ey] = [x0 + dx * u - x, y0 + dy * u - y]
            const k = j * this.w + i
            if (ex * ex + ey * ey > half * half || this.stamp[k] === this.stroked) continue
            this.stamp[k] = this.stroked
            paint(i, j)
          }
        }
      }
    })
  }

  /** Paints one sample in `style`, inside every clip, over what is there. */
  private painter(style: Style): (i: number, j: number) => void {
    const step = this.tile / S
    const flat = typeof style === 'string' ? parseColor(style) : undefined
    const alpha = this.globalAlpha
    const clips = this.clips
    const box = this.box
    return (i, j) => {
      const [x, y] = [(i + 0.5) * step, (j + 0.5) * step]
      for (const c of clips) {
        if (c.rows === undefined) {
          const [, t, , b] = bounds(c.polys, 0)
          const j0 = Math.max(0, Math.ceil(t / step - 0.5))
          c.rows = { j0, spans: rowSpans(c.polys, j0, Math.min(this.h - 1, Math.floor(b / step - 0.5)), step) }
        }
        const s = c.rows.spans[j - c.rows.j0]
        if (s === undefined || !within(s, x)) return
      }
      const [cr, cg, cb, ca] = flat ?? (style as Gradient).color(x, y)
      const al = ca * alpha
      const k = j * this.w + i
      this.r[k] = cr * al + this.r[k]! * (1 - al)
      this.g[k] = cg * al + this.g[k]! * (1 - al)
      this.b[k] = cb * al + this.b[k]! * (1 - al)
      this.a[k] = al + this.a[k]! * (1 - al)
      if (i < box[0]!) box[0] = i
      if (j < box[1]!) box[1] = j
      if (i > box[2]!) box[2] = i
      if (j > box[3]!) box[3] = j
    }
  }

  /** Each tile a body covers most of, with its colour there; then the samples clear for the next body. */
  take(lit: (tile: number, r: number, g: number, b: number) => void): void {
    const [i0, j0, i1, j1] = this.box
    if (i1! < i0!) return
    for (let ty = Math.floor(j0! / S); ty <= Math.floor(j1! / S); ty += 1) {
      for (let tx = Math.floor(i0! / S); tx <= Math.floor(i1! / S); tx += 1) {
        let [r, g, b, a] = [0, 0, 0, 0]
        for (let dy = 0; dy < S; dy += 1)
          for (let dx = 0; dx < S; dx += 1) {
            const k = (ty * S + dy) * this.w + tx * S + dx
            r += this.r[k]!
            g += this.g[k]!
            b += this.b[k]!
            a += this.a[k]!
          }
        if (a / (S * S) >= 0.5) lit(ty * this.cols + tx, r / a, g / a, b / a)
      }
    }
    for (let j = j0!; j <= j1!; j += 1) {
      const k = j * this.w
      for (const buf of [this.r, this.g, this.b, this.a]) buf.fill(0, k + i0!, k + i1! + 1)
    }
    this.box = [Infinity, Infinity, -Infinity, -Infinity]
  }
}
