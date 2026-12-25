// A look of the WebGPU page without a GPU, for the Claude app's backdrop: the Dots shape in a colour whose ink is four
// stops. As look.wgsl works it out: a tile is a dot, its area as how far the sea there is from the water, its ink as
// that too. By day the dark animals are further from the water than by night, so each dot carries two sizes, and the
// style's light and dark classes pick one.
// shortcut: no halo, wake, shimmer or vignette: they change every dot at every moment, over the app's limit a send.

import type { Look, Stops } from './gpu/look.ts'
import { CLEAR, MONO_DAY, MONO_NIGHT, RasterCtx, parseColor, type Shot } from './mosaic.ts'

/** Sizes a dot comes in. The smallest is for wherever a body is, so a dark one keeps its outline by night. */
const SIZES = 12
/** A dot's width at most, of its tile: with the water laid a little past the tile, no edge of it is left behind. */
const WIDEST = 0.92

export function createDots(width: number, height: number, tile: number, look: Look) {
  const cols = Math.ceil(width / tile)
  const rows = Math.ceil(height / tile)
  const ctx = new RasterCtx(cols, rows, tile)
  // The page's water with its Sea switch off, as it opens.
  const [night, day] = [parseColor(MONO_NIGHT), parseColor(MONO_DAY)]
  const stops = (look.ink as Stops).map(parseColor)

  /** look.wgsl's `sig`, in sizes, of a colour `far` from the water (0 to 255). */
  const size = (far: number, weight: number): number => {
    const l = (Math.min(1, (far / 255) * weight) - look.cut) / (1 - look.cut)
    return Math.max(1, Math.round(Math.min(1, (Math.max(0, l) - 0.5) * look.contrast + 0.5) * SIZES))
  }
  const ink = (l: number): string => {
    const t = Math.min(l * 3, 2.999)
    const [p, q] = [stops[Math.floor(t)]!, stops[Math.floor(t) + 1]!]
    return `#${[0, 1, 2].map(i => Math.round(p[i]! + (q[i]! - p[i]!) * (t % 1)).toString(16).padStart(2, '0')).join('')}`
  }
  const rules = (name: string, of: (l: number) => number): string => {
    let css = ''
    for (let k = 1; k <= SIZES; k += 1) css += `.${name}${k}{stroke:${ink(of(k / SIZES))};stroke-width:${Math.min(WIDEST, Math.sqrt(k / SIZES) * 1.06).toFixed(2)}}`
    return css
  }
  // On light paper the stops run the other way: the fullest dots the darkest.
  const style = `<style>${rules('n', l => l)}@media (prefers-color-scheme:light){${rules('d', l => 0.7 * (1 - l))}}</style>`

  /** The tiles as paths, a path a pair of sizes, each dot a line of no length with round ends. */
  const paths = (tiles: Map<number, number[]>): string => {
    let out = ''
    for (const [c, ts] of tiles) {
      let d = ''
      let [px, py] = [0, 0]
      for (const t of ts) {
        const [x, y] = [t % cols, Math.floor(t / cols)]
        d += `m${x - px} ${y - py}h0`
        ;[px, py] = [x, y]
      }
      out += `<path class="n${c >> 8} d${c & 255}" d="${d}"/>`
    }
    return out
  }
  /** Water over these tiles, in order, each row's neighbours one run: square ends take it a little past them. */
  const bare = (ts: number[]): string => {
    let d = ''
    let [px, py] = [0, 0]
    for (let k = 0; k < ts.length; ) {
      let n = 1
      while (k + n < ts.length && ts[k + n] === ts[k]! + n && (ts[k]! % cols) + n < cols) n += 1
      const [x, y] = [ts[k]! % cols, Math.floor(ts[k]! / cols)]
      d += `m${x - px} ${y - py}h${n - 1}`
      ;[px, py] = [x + n - 1, y]
      k += n
    }
    return d === '' ? '' : `<path class="ws" stroke-linecap="square" stroke-width="1.06" d="${d}"/>`
  }
  const add = (to: Map<number, number[]>, c: number, t: number): void => void (to.get(c) ?? to.set(c, []).get(c)!).push(t)

  return {
    ctx,
    shot: (): Shot => new Int32Array(cols * rows).fill(-1),
    /** Lights the tiles of the body just drawn into `ctx`: its size by night (bits 8 up) and by day. */
    take(shot: Shot, depth: number): void {
      const clear = 1 - depth * CLEAR
      ctx.take((t, r, g, b) => {
        const n = size(Math.hypot(r - night[0], g - night[1], b - night[2]) * clear, 1.2)
        const d = size(Math.hypot(r - day[0], g - day[1], b - day[2]) * clear, 0.9)
        shot[t] = (n << 8) | d
      })
    },
    animate(shots: Shot[], step: number): string {
      const first = new Map<number, number[]>()
      shots[0]!.forEach((c, t) => {
        if (c !== -1) add(first, c, t)
      })
      let body = paths(first)
      const shown = Int32Array.from(shots[0]!)
      for (let k = 1; k < shots.length; k += 1) {
        const lit = new Map<number, number[]>()
        // Water over the dot there was, where the new one does not hide it.
        const gone: number[] = []
        shots[k]!.forEach((c, t) => {
          const was = shown[t]!
          // One size up or down is the same to the eye.
          if (c === was || (c !== -1 && was !== -1 && Math.abs((c >> 8) - (was >> 8)) <= 1 && Math.abs((c & 255) - (was & 255)) <= 1)) return
          shown[t] = c
          if (was !== -1 && (c === -1 || c >> 8 < was >> 8 || (c & 255) < (was & 255))) gone.push(t)
          if (c !== -1) add(lit, c, t)
        })
        if (gone.length > 0 || lit.size > 0)
          body += `<g visibility="hidden"><set attributeName="visibility" to="visible" begin="${Math.round(k * step * 100) / 100}s"/>${bare(gone)}${paths(lit)}</g>`
      }
      return `${style}<g transform="scale(${tile}) translate(.5 .5)" stroke-width="1" stroke-linecap="round" fill="none">${body}</g>`
    },
  }
}
