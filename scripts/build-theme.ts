// Writes the animals into the Claude theme's shader (theme/hooks/sea.ts, between its two `baked` lines): each kind drawn
// by src/draw, lying straight, as a mould of 36 by 8 tones from its spine out, as both its sides are the same.
// And a moment of that sea as the still picture for where no shader plays (theme/hooks/still.ts).
// `bun run theme`, after a change to a drawing or to the shader.

import { readFileSync, writeFileSync } from 'node:fs'
import { DRAW } from '../src/draw/all.ts'
import type { Ctx } from '../src/draw/common.ts'
import { RasterCtx } from '../src/mosaic.ts'
import { KINDS, createSea, place, type Kind } from '../src/sim.ts'
import { SvgPath } from '../src/svg.ts'
import { play } from './play-theme.ts'

// The drawings make Path2D for shapes they reuse; outside a browser there is none.
;(globalThis as { Path2D?: unknown }).Path2D ??= SvgPath

const [ALONG, OUT] = [36, 8]
/** Three a time, a place each: a place takes every third kind, so no two of a kind meet. Not the blue whale or the
 * school. The wing-beat is how much narrower the stroke draws the whole body. */
const CAST: [Kind['name'], wings: number][] = [
  ['white', 0], ['turtle', 0.12], ['orca', 0.03], ['manta', 0.16], ['hammer', 0], ['dolphin', 0.03],
  ['tiger', 0], ['humpback', 0.05], ['squid', 0.12], ['whaleshark', 0], ['blacktip', 0], ['dolphin', 0.03],
]
const names = [...new Set(CAST.map(([n]) => n))]

/** A kind's tones, 0 none, 1 to 15 black to white, a number a place along of OUT of them, and the box they fill. */
function mould(name: Kind['name']): { words: number[]; front: number; back: number; half: number } {
  const i = KINDS.findIndex(k => k.name === name)
  const kind = KINDS[i]!
  const { sway } = kind
  const step = kind.length / 160
  const sea = createSea(kind.length * 2, kind.length * 2)
  const a = place(sea, i, () => 0)
  Object.assign(a, { x: kind.length * 1.5, y: kind.length, swum: kind.speed * kind.beat * 0.25, depth: 0, dive: 0 })
  a.trail = a.trail.map((_, n) => ({ x: a.x - (n + 1) * 10, y: a.y }))
  const size = Math.ceil((kind.length * 2) / step)
  const ctx = new RasterCtx(size, size, step)
  kind.sway = 0
  DRAW[kind.plan](ctx as unknown as Ctx, a, step)
  kind.sway = sway
  const lit: [x: number, y: number, tone: number][] = []
  ctx.take((t, r, g, b) => lit.push([a.x - ((t % size) + 0.5) * step, Math.abs((Math.floor(t / size) + 0.5) * step - a.y), (0.3 * r + 0.59 * g + 0.11 * b) / 255]))
  const front = Math.min(...lit.map(p => p[0])) - step / 2
  const back = Math.max(...lit.map(p => p[0])) + step / 2
  const half = Math.max(...lit.map(p => p[1])) + step / 2
  const [sum, count] = [new Float64Array(ALONG * OUT), new Float64Array(ALONG * OUT)]
  for (const [x, y, tone] of lit) {
    const c = Math.min(ALONG - 1, Math.floor(((x - front) / (back - front)) * ALONG)) * OUT + Math.min(OUT - 1, Math.floor((y / half) * OUT))
    sum[c]! += tone
    count[c]! += 1
  }
  const full = (((back - front) / ALONG) * (half / OUT) * 2) / (step * step)
  const words = Array.from({ length: ALONG }, (_, u) => {
    let word = 0
    for (let v = 0; v < OUT; v += 1) {
      const c = u * OUT + v
      if (count[c]! > full * 0.35) word |= Math.max(1, Math.min(15, 1 + Math.round((sum[c]! / count[c]!) * 14))) << (v * 4)
    }
    return word
  })
  return { words, front, back, half }
}

const moulds = names.map(mould)
const r = Math.round
/** Half a body's width is this at least, in points: the squid, life size, is too thin for the dots. */
const SLIM = 24
/** Points a unit: the small a little larger than life and the big smaller, so a turtle has its dots and a whale fits. */
const points = (length: number): number => 0.55 * (380 / length) ** 0.3
const rows = <T,>(list: T[], n: number): T[][] => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
const block = `// Tones, four places along a row, nine rows a mould: ${names.join(', ')}.
const moulds = table([
${moulds.flatMap(m => rows(m.words, 4).map(w => `  [${w.join(', ')}],`)).join('\n')}
], 'int')
// The box of each mould, in points: its front and back behind the nose, and half its width.
const boxes = table([
${moulds.map(m => [r(m.front * points(m.back)), r(m.back * points(m.back)), Math.max(SLIM, r(m.half * points(m.back)))]).map(b => `  [${b.join(', ')}],`).join('\n')}
])
// Who may come: mould, units a second, seconds a stroke, tenths of the body's length its tightest circle is.
const cast = table([
${CAST.map(([n]) => KINDS.find(k => k.name === n)!).map(k => `  [${names.indexOf(k.name)}, ${k.speed}, ${k.beat}, ${r(k.turn * 10)}],`).join('\n')}
])
// And how it swims: percent of its length its tail sways, percent its stroke narrows it.
const swims = table([
${CAST.map(([n, wings]) => `  [${r(KINDS.find(k => k.name === n)!.sway * 100)}, ${r(wings * 100)}],`).join('\n')}
])
`
const file = new URL('../theme/hooks/sea.ts', import.meta.url)
const text = readFileSync(file, 'utf8')
const [from, to] = ['// baked: scripts/build-theme.ts writes from here\n', '// baked: to here\n']
if (!text.includes(from) || !text.includes(to)) throw new Error('theme/hooks/sea.ts has lost its baked lines')
writeFileSync(file, text.slice(0, text.indexOf(from) + from.length) + block + text.slice(text.indexOf(to)))

const [W, H, PITCH] = [1400, 875, 7]
const sea = play(W, H, false, 21)
for (let f = 0; f < 180; f += 1) sea.frame()
const { w, data } = sea.dots
/** One mode's dots, a path a size: each a line of no length with round ends. */
const dots = (lane: 0 | 1, ink: (l: number) => string): string => {
  const sizes = Array.from({ length: 11 }, () => '')
  for (let i = 0; i * 4 < data.length; i += 1) {
    const l = data[i * 4 + lane]!
    if (l > 0.02) sizes[Math.max(1, r(l * 10))] += `M${i % w} ${Math.floor(H / PITCH) - Math.floor(i / w)}h0`
  }
  return sizes.map((d, n) => (d === '' ? '' : `<path stroke="${ink(n / 10)}" stroke-width="${Math.sqrt(n / 10).toFixed(2)}" d="${d}"/>`)).join('')
}
const STOPS = [[10, 42, 74], [28, 127, 196], [111, 211, 242], [234, 252, 255]]
const ink = (l: number): string => {
  const t = Math.min(l * 3, 2.999)
  return `#${[0, 1, 2].map(k => r(STOPS[Math.floor(t)]![k]! + (STOPS[Math.floor(t) + 1]![k]! - STOPS[Math.floor(t)]![k]!) * (t % 1)).toString(16).padStart(2, '0')).join('')}`
}
const still = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice"><style>.w{fill:#020912}.d{display:none}@media (prefers-color-scheme:light){.w{fill:#e6e6e6}.n{display:none}.d{display:inline}}</style><rect class="w" width="${W}" height="${H}"/><g transform="scale(${PITCH}) translate(.5 .5)" fill="none" stroke-linecap="round"><g class="n">${dots(0, ink)}</g><g class="d">${dots(1, l => ink(0.7 * (1 - l)))}</g></g></svg>`
writeFileSync(new URL('../theme/hooks/still.ts', import.meta.url), `// A moment of the sea, still, by night and by day (scripts/build-theme.ts writes it).\nexport const STILL =\n  '${still}'\n`)
console.log(`${names.length} moulds, a still of ${still.length} characters`)
