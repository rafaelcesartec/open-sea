// The animals as 3D meshes, built once at the start from the same numbers the simulation swims them with (KINDS:
// length, girth, the profile seen from above), in metres.
//
// A VERTEX is not a point in the world but a place on a body: `s` metres behind the snout along the spine, `x` to the
// side, `y` up. The vertex shader (sea3d.wgsl) lays it along the spine the simulation gives each frame, so the body
// bends through every turn the head took, as the flat versions do. A fin that beats on its own (a wing, a flipper)
// carries how far it swings up and down and how late in the stroke: `amp`, `lag`.
//
// Three shapes make every animal: a TUBE (rings of an ellipse along the spine: bodies, arms, tails), a BLADE (a flat
// fin from its root to its tip, its front edge bowed out and its back edge hollowed, as fins are) and a PLATE (a flat
// fan of triangles, for what is simpler). Both sides of the flat ones are drawn; the shader turns the normal to face
// the eye.
//
// PROPORTIONS are the animals' own, as shares of the body's length: where each fin stands, how long and how tall it
// is, how far the tail's lobes reach. They are in the tables beside each plan, one row a species.

import { half } from '../gpu/sea.ts'
import { KINDS, type Kind } from '../gpu/reference/sim.ts'

/** Units a metre, as in sim.ts. */
export const M = 80
/** Floats a vertex: s x y, the normal (along s, x, y), colour and how far the belly's colour takes over, amp lag. */
export const FLOATS = 12

type V3 = [number, number, number]

/** '#rrggbb' as linear light. */
export const lin = (hex: string): V3 => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)) as V3

type Wave = (s: number, x: number, y: number) => [number, number]
const STILL: Wave = () => [0, 0]

type Tube = {
  /** Where the rings are, metres behind the snout. */
  at: number[]
  /** Half the width there. */
  hw: (s: number) => number
  /** Half the height above and below the middle, as a share of the half width. */
  top?: (s: number) => number
  bot?: (s: number) => number
  /** The middle of the ring: to the side and up. */
  x0?: (s: number) => number
  y0?: (s: number) => number
  sides?: number
  colour: V3
  /** How much the belly's colour shows underneath: 1 on a body, 0 on an arm. */
  belly?: number
  wave?: Wave
}

export class Build {
  v: number[] = []
  i: number[] = []

  vert(s: number, x: number, y: number, n: V3, c: V3, belly: number, w: [number, number]): number {
    const l = Math.hypot(n[0], n[1], n[2]) || 1
    this.v.push(s, x, y, n[0] / l, n[1] / l, n[2] / l, c[0], c[1], c[2], belly, w[0], w[1])
    return this.v.length / FLOATS - 1
  }

  tube(t: Tube): void {
    const sides = t.sides ?? 14
    const top = t.top ?? (() => 1)
    const bot = t.bot ?? (() => 1)
    const x0 = t.x0 ?? (() => 0)
    const y0 = t.y0 ?? (() => 0)
    const wave = t.wave ?? STILL
    const first = this.v.length / FLOATS
    for (const s of t.at) {
      const w = t.hw(s)
      // How fast the body widens here: the normal leans forward on a snout and back on a tail.
      const slope = (t.hw(s + 0.01) - t.hw(s - 0.01)) / 0.02
      for (let j = 0; j < sides; j += 1) {
        const a = (j / sides) * Math.PI * 2
        const cx = Math.cos(a)
        const sy = Math.sin(a)
        const h = w * (sy >= 0 ? top(s) : bot(s))
        const x = x0(s) + w * cx
        const y = y0(s) + h * sy
        // An ellipse's normal: across by its height, up by its width.
        const nx = cx * Math.max(h, 1e-4)
        const ny = sy * Math.max(w, 1e-4)
        const l = Math.hypot(nx, ny) || 1
        this.vert(s, x, y, [-slope, nx / l, ny / l], t.colour, t.belly ?? 1, wave(s, x, y))
      }
    }
    for (let r = 0; r + 1 < t.at.length; r += 1) {
      for (let j = 0; j < sides; j += 1) {
        const a = first + r * sides + j
        const b = first + r * sides + ((j + 1) % sides)
        this.i.push(a, a + sides, b, b, a + sides, b + sides)
      }
    }
  }

  /** A fin: from its root (`a` in front, `b` behind) to its tip `c`. The front edge bows out by `bulge` and the back
   * edge is hollowed by `hollow` (negative: it bows out too, a paddle), both as shares of the edge's length. */
  blade(a: V3, b: V3, c: V3, bulge: number, hollow: number, colour: V3, wave: Wave = STILL): void {
    const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
    const dot = (p: V3, q: V3): number => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
    // From the line p-q, the way toward `to` (a unit vector square to the line), times `far` of the line's length.
    const off = (p: V3, q: V3, to: V3, far: number): V3 => {
      const e = sub(q, p)
      const t = sub(to, p)
      const k = dot(t, e) / (dot(e, e) || 1)
      const w: V3 = [t[0] - e[0] * k, t[1] - e[1] * k, t[2] - e[2] * k]
      const l = (Math.hypot(w[0], w[1], w[2]) || 1) / (Math.hypot(e[0], e[1], e[2]) * far)
      return [(p[0] + q[0]) / 2 + w[0] / l, (p[1] + q[1]) / 2 + w[1] / l, (p[2] + q[2]) / 2 + w[2] / l]
    }
    const lead = off(a, c, b, -bulge)
    const trail = off(b, c, a, hollow)
    const curve = (p: V3, m: V3, q: V3, t: number): V3 => [0, 1, 2].map(i => (1 - t) * (1 - t) * p[i]! + 2 * t * (1 - t) * m[i]! + t * t * q[i]!) as V3
    const e1 = sub(c, a)
    const e2 = sub(b, a)
    const normal: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
    const first = this.v.length / FLOATS
    const n = 8
    for (let i = 0; i <= n; i += 1) {
      for (const q of [curve(a, lead, c, i / n), curve(b, trail, c, i / n)]) this.vert(q[0], q[1], q[2], normal, colour, 0, wave(q[0], q[1], q[2]))
    }
    for (let i = 0; i < n; i += 1) this.i.push(first + i * 2, first + i * 2 + 1, first + i * 2 + 2, first + i * 2 + 1, first + i * 2 + 3, first + i * 2 + 2)
  }

  /** A flat fan from the first point through the rest, in order. */
  plate(points: V3[], normal: V3, colour: V3, wave: Wave = STILL): void {
    const first = this.v.length / FLOATS
    for (const p of points) this.vert(p[0], p[1], p[2], normal, colour, 0, wave(p[0], p[1], p[2]))
    for (let j = 1; j + 1 < points.length; j += 1) this.i.push(first, first + j, first + j + 1)
  }
}

/** `n` rings from 0 to `to`, closer together at the head, where a body's shape changes fastest. */
const rings = (to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => to * Math.pow(i / n, 1.3))
/** A round end: 0 at the tip, 1 from `over` on. */
const cap = (d: number, over: number): number => (d >= over ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / over) * (1 - d / over))))

/** Bodies the simulation only sweeps roughly, as [share of length, share of girth], front to back. A humpback: a
 * broad flat head, widest at the flippers, a long taper to the tail stock. */
const OUTLINES: Partial<Record<Kind['name'], [number, number][]>> = {
  humpback: [[0, 0.3], [0.04, 0.6], [0.12, 0.86], [0.28, 1], [0.45, 0.92], [0.62, 0.62], [0.78, 0.32], [0.9, 0.15]],
}

/** The body's half width `s` metres behind the snout, as the simulation has it, with both ends rounded off. It ends
 * where the trunk does, or at `end` (a share of the length): a whale's tail stock runs on to its flukes. */
function body(kind: Kind, end = kind.trunk): (s: number) => number {
  const outline = OUTLINES[kind.name]
  const k = outline === undefined ? kind : { ...kind, profile: outline }
  const L = k.length / M
  const T = L * k.trunk
  const nose = Math.min(L * 0.04, (k.girth / M) * 0.6)
  return s => (half(k, Math.max(0, Math.min(T, s)) * M) / M) * cap(s, nose) * cap(end * L - s, L * 0.015)
}

/** Each kind's back and belly, and what the shader adds to its swimming. */
type Look = { back: string; belly: string; fin?: string; vsway?: number; lsway?: number }
const LOOKS: Record<Kind['name'], Look> = {
  white: { back: '#5c6469', belly: '#e4e8e6' },
  hammer: { back: '#6c6b61', belly: '#dcdcd2' },
  tiger: { back: '#5d6660', belly: '#d9ddd6' },
  blacktip: { back: '#6e6a5f', belly: '#e2e0d6', fin: '#2a2a2a' },
  whaleshark: { back: '#3d4e5a', belly: '#c9d3d8' },
  blue: { back: '#566f80', belly: '#8aa1af', vsway: 0.035 },
  orca: { back: '#1c1e22', belly: '#e6e8e6', vsway: 0.05 },
  dolphin: { back: '#6b747b', belly: '#d5dadd', vsway: 0.06 },
  humpback: { back: '#333d44', belly: '#aeb6ba', vsway: 0.04 },
  turtle: { back: '#6b5d3e', belly: '#c9bd94' },
  manta: { back: '#24272b', belly: '#d8dcdc' },
  squid: { back: '#8a3a33', belly: '#b0604c' },
  jacks: { back: '#46545d', belly: '#dde4e7', lsway: 0.1 },
}

/** Sharks, as shares of the length. The first dorsal fin: where it starts, how long its base, how tall. The second
 * dorsal and the anal fin: how tall. A pectoral fin: how long from root to tip, and its base. The tail: how high the
 * upper lobe rises (its tip is the end of the animal), how far the lower lobe drops and how far back its tip is, and
 * how far back the notch between them. */
type SharkFins = { d1: [number, number, number]; d2: number; pect: [number, number]; tail: [number, number, number, number] }
const SHARKS: Record<string, SharkFins> = {
  // A crescent tail, the lobes nearly alike; a broad triangle of a dorsal fin; long sickle pectorals.
  white: { d1: [0.37, 0.1, 0.095], d2: 0.016, pect: [0.19, 0.085], tail: [0.15, 0.115, 0.14, 0.075] },
  // A very tall, narrow dorsal fin; short pectorals; a long upper lobe.
  hammer: { d1: [0.27, 0.1, 0.15], d2: 0.045, pect: [0.11, 0.06], tail: [0.2, 0.075, 0.07, 0.05] },
  tiger: { d1: [0.3, 0.1, 0.08], d2: 0.025, pect: [0.16, 0.08], tail: [0.17, 0.075, 0.07, 0.05] },
  blacktip: { d1: [0.3, 0.11, 0.12], d2: 0.03, pect: [0.18, 0.07], tail: [0.17, 0.085, 0.08, 0.05] },
  // The dorsal fin set far back; broad pectorals; a tall tail, its lower lobe long in an adult.
  whaleshark: { d1: [0.52, 0.1, 0.085], d2: 0.035, pect: [0.17, 0.09], tail: [0.17, 0.11, 0.12, 0.07] },
}

function shark(b: Build, k: Kind): void {
  const L = k.length / M
  const T = L * k.trunk
  const look = LOOKS[k.name]
  const f = SHARKS[k.name] ?? SHARKS.white!
  const back = lin(look.back)
  const fin = lin(look.fin ?? look.back).map(c => c * 0.8) as V3
  const hw = body(k)
  // A whale shark's head is broad and flat; the others are a little deeper than wide.
  const flat = k.name === 'whaleshark'
  const top = (s: number): number => (flat ? 0.62 + 0.5 * Math.min(1, s / (L * 0.45)) : 1.12)
  const bot = (s: number): number => (flat ? 0.5 + 0.45 * Math.min(1, s / (L * 0.45)) : 1.0)
  b.tube({ at: rings(T, 40), hw, top, bot, colour: back })
  const up = (s: number): number => hw(s) * top(s) * 0.9
  const down = (s: number): number => -hw(s) * bot(s) * 0.9
  // The tail: two lobes from the end of the trunk, meeting at the notch.
  const [rise, drop, dropAt, notch] = f.tail
  const root = T * 0.965
  const stem = Math.max(up(root), 0.012 * L)
  const fork: V3 = [T + notch * L, 0, 0]
  b.blade([root, 0, stem], fork, [L, 0, rise * L], 0.07, 0.2, fin)
  b.blade([root, 0, -stem], fork, [T + dropAt * L, 0, -drop * L], 0.07, 0.2, fin)
  b.plate([[root, 0, stem], fork, [root, 0, -stem]], [0, 1, 0], fin)
  // First dorsal: its tip over the end of its base. Second dorsal and anal: small, far back.
  const [at, base, tall] = f.d1
  b.blade([at * L, 0, up(at * L)], [(at + base) * L, 0, up((at + base) * L)], [(at + base * 1.05) * L, 0, up((at + base) * L) + tall * L], 0.1, 0.16, fin)
  b.blade([0.67 * L, 0, up(0.67 * L)], [0.715 * L, 0, up(0.715 * L)], [0.725 * L, 0, up(0.715 * L) + f.d2 * L], 0.1, 0.16, fin)
  b.blade([0.69 * L, 0, down(0.69 * L)], [0.735 * L, 0, down(0.735 * L)], [0.745 * L, 0, down(0.735 * L) - f.d2 * L], 0.1, 0.16, fin)
  const [reach, chord] = f.pect
  const s0 = 0.235 * L
  for (const side of [-1, 1]) {
    // Pectorals: out, back and a little down, like a sickle.
    const low = down(s0) * 0.55
    b.blade([s0, side * hw(s0) * 0.85, low], [s0 + chord * L, side * hw(s0 + chord * L) * 0.85, low], [s0 + reach * L * 0.72, side * (hw(s0) + reach * L * 0.7), low - reach * L * 0.12], 0.1, 0.18, fin)
    // Pelvics: small, under the body, behind its middle.
    const p0 = 0.57 * L
    b.blade([p0, side * hw(p0) * 0.5, down(p0) * 0.8], [p0 + 0.05 * L, side * hw(p0 + 0.05 * L) * 0.5, down(p0 + 0.05 * L) * 0.8], [p0 + 0.06 * L, side * (hw(p0) * 0.5 + 0.035 * L), down(p0) * 0.8 - 0.012 * L], 0.1, 0.1, fin)
  }
  // A hammerhead's head: a wide thin wing across the snout, a quarter of the length from tip to tip.
  if (k.hammer === true) {
    const w = 0.125 * L
    b.tube({ at: [0, 0.004 * L, 0.02 * L, 0.05 * L, 0.062 * L, 0.066 * L], hw: s => w * cap(s, 0.02 * L) * cap(0.066 * L - s, 0.012 * L), top: () => 0.09, bot: () => 0.09, colour: back })
  }
}

/** Whales and dolphins, as shares of the length. The dorsal fin: where it stands, its base, how tall, how far back
 * its tip leans (in bases) and how hollow its back edge. A flipper: where it starts, how long, how broad at the root,
 * and how hollow its back edge (negative: a paddle). The flukes: half their span, and how long at the root. */
type WhaleFins = { fin: [number, number, number, number, number]; flipper: [number, number, number, number]; flukes: [number, number] }
const CETACEANS: Record<string, WhaleFins> = {
  // A fin no taller than a hand is wide to it, three quarters of the way back; slim pointed flippers.
  blue: { fin: [0.75, 0.03, 0.012, 0.8, 0.2], flipper: [0.19, 0.13, 0.035, 0.08], flukes: [0.125, 0.07] },
  // A bull: the tall upright fin, broad paddles for flippers.
  orca: { fin: [0.4, 0.11, 0.19, 0.45, 0.04], flipper: [0.2, 0.19, 0.1, -0.22], flukes: [0.14, 0.09] },
  dolphin: { fin: [0.45, 0.12, 0.095, 0.95, 0.2], flipper: [0.22, 0.15, 0.055, 0.14], flukes: [0.115, 0.075] },
  // Flippers a third of its length; a small fin on a hump; broad flukes.
  humpback: { fin: [0.65, 0.05, 0.022, 0.9, 0.2], flipper: [0.25, 0.3, 0.075, -0.04], flukes: [0.165, 0.09] },
}

function cetacean(b: Build, k: Kind): void {
  const L = k.length / M
  const look = LOOKS[k.name]
  const c = CETACEANS[k.name] ?? CETACEANS.dolphin!
  const back = lin(look.back)
  const fin = back.map(v => v * 0.85) as V3
  // The tail stock runs to the notch of the flukes, narrow from above and deep from the side.
  const hw = body(k, 0.98)
  const deep = (s: number): number => 1 + 0.9 * Math.min(1, Math.max(0, (s / L - 0.7) / 0.2))
  b.tube({ at: rings(L * 0.98, 46), hw, top: deep, bot: deep, colour: back })
  // Flukes: flat, across, swept back to their tips, a notch between them; the shader beats them with the body.
  const [span, chord] = c.flukes
  for (const side of [-1, 1]) b.blade([(1 - chord) * L, 0, 0], [0.98 * L, 0, 0], [0.995 * L, side * span * L, 0], 0.2, 0.1, fin)
  const [at, base, tall, lean, hollow] = c.fin
  const top = (s: number): number => hw(s) * 0.92
  b.blade([(at - base * 0.6) * L, 0, top((at - base * 0.6) * L)], [(at + base * 0.4) * L, 0, top((at + base * 0.4) * L)], [(at - base * 0.6 + base * lean) * L, 0, top(at * L) + tall * L], 0.08, hollow, fin)
  // Flippers: out, back and down.
  const [from, reach, broad, oval] = c.flipper
  const s0 = from * L
  const len = reach * L
  for (const side of [-1, 1]) {
    const low = -hw(s0) * 0.5
    b.blade([s0, side * hw(s0) * 0.85, low], [s0 + broad * L, side * hw(s0 + broad * L) * 0.85, low], [s0 + broad * L * 0.5 + len * 0.66, side * (hw(s0) + len * 0.72), low - len * 0.2], 0.12, oval, fin)
  }
}

function turtle(b: Build, k: Kind): void {
  const L = k.length / M
  const g = k.girth / M
  const shell = lin(LOOKS.turtle.back)
  const skin = lin('#5a5143')
  const hw = body(k)
  // The shell is domed above and nearly flat below; the head before it is round.
  const shelled = (s: number): number => Math.min(1, Math.max(0, (s / L - 0.13) / 0.08))
  b.tube({ at: rings(L, 30), hw, top: s => 0.85 - 0.3 * shelled(s), bot: s => 0.8 - 0.55 * shelled(s), colour: shell })
  // Front flippers: long blades it flies with, the stroke larger toward the tip. Hind ones: short, trailing.
  for (const side of [-1, 1]) {
    const far = (x: number): number => Math.max(0, (Math.abs(x) - g * 0.8) / (0.5 * L))
    b.plate(
      [[0.2 * L, side * g * 0.75, -0.02], [0.28 * L, side * (g + 0.18 * L), -0.02], [0.43 * L, side * (g + 0.31 * L), -0.02], [0.39 * L, side * (g + 0.14 * L), -0.02], [0.32 * L, side * g * 0.9, -0.02]],
      [0, 0, 1],
      skin,
      (_s, x) => [far(x) * 0.2 * L, 0.1 + far(x) * 0.18],
    )
    b.blade([0.78 * L, side * g * 0.6, -0.02], [0.9 * L, side * g * 0.2, -0.02], [1.03 * L, side * (g * 0.3 + 0.09 * L), -0.02], 0.22, -0.16, skin)
  }
}

function ray(b: Build, k: Kind): void {
  const L = k.length / M
  const g = k.girth / M
  const back = lin(LOOKS.manta.back)
  const wide = body(k)
  // The disc is as far as 0.6 of the length; the whip tail after it. The mouth is narrower than the sim's outline,
  // which takes in the two horns beside it.
  const hw = (s: number): number => wide(s) * (0.5 + 0.5 * Math.min(1, s / (0.2 * L)))
  const thick = (s: number): number => (s < 0.6 * L ? 0.03 + 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, s / (0.6 * L))), 0.7) : hw(s))
  const flat = (s: number): number => thick(s) / Math.max(hw(s), 1e-3)
  // The wings beat: more toward the tips, and later, so a wave runs out along them.
  const wave = (_s: number, x: number): [number, number] => {
    const out = Math.min(1, Math.abs(x) / g)
    return [0.55 * Math.pow(out, 1.6), 0.28 * out]
  }
  b.tube({ at: rings(L, 48), hw, top: flat, bot: s => flat(s) * 0.8, sides: 22, colour: back, wave })
  for (const side of [-1, 1]) {
    b.plate([[0.05 * L, side * 0.3, 0], [-0.07 * L, side * 0.36, -0.04], [-0.085 * L, side * 0.52, -0.06], [0.05 * L, side * 0.62, 0]], [0.2, 0, 0.98], back)
  }
}

function squid(b: Build, k: Kind): void {
  const L = k.length / M
  const g = k.girth / M
  const skin = lin(LOOKS.squid.back)
  const dark = skin.map(v => v * 0.75) as V3
  const wide = body(k)
  // The mantle and the head, as far as the arms begin; the sim's outline takes in the fins at the tip.
  const ends = 0.34 * L
  b.tube({ at: rings(ends, 26), hw: s => Math.min(wide(s), g) * cap(ends - s, 0.03 * L), colour: skin })
  for (const side of [-1, 1]) {
    b.plate([[0.012 * L, side * g * 0.4, 0], [0.03 * L, side * (g + 0.28), 0], [0.07 * L, side * (g + 0.2), 0], [0.095 * L, side * g * 0.8, 0]], [0, 0, 1], dark)
  }
  // Eight arms in a ring, trailing, and the two long tentacles with their clubs.
  const along = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * Math.PI * 2
    const to = (0.56 + 0.05 * (i % 2)) * L
    const ring = (s: number): number => g * (0.55 - 0.3 * ((s - 0.32 * L) / (to - 0.32 * L)))
    b.tube({ at: along(0.32 * L, to, 12), hw: s => Math.max(0.004, g * 0.17 * (1 - (s - 0.32 * L) / (to - 0.32 * L))), x0: s => Math.cos(a) * ring(s), y0: s => Math.sin(a) * ring(s), sides: 5, colour: dark, belly: 0, wave: s => [0.07 * ((s - 0.32 * L) / (to - 0.32 * L)), i / 8] })
  }
  for (const side of [-1, 1]) {
    const club = (s: number): number => (s > 0.92 * L ? g * 0.1 * Math.sin((Math.PI * (s - 0.92 * L)) / (0.08 * L)) : 0)
    b.tube({ at: along(0.32 * L, L, 30), hw: s => Math.max(0.004, g * 0.055 + club(s)) * cap(L - s, 0.01 * L), x0: () => side * g * 0.16, sides: 5, colour: dark, belly: 0, wave: s => [0.12 * ((s - 0.32 * L) / (0.68 * L)), side * 0.2 + s / L] })
  }
}

/** One fish of a school: a tall thin body and a forked tail. */
function school(b: Build, k: Kind): void {
  const L = k.length / M
  const flank = lin('#a3afb5')
  const hw = (s: number): number => 0.055 * L * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s / (0.86 * L)))), 0.7)
  b.tube({ at: [0, 0.04, 0.12, 0.28, 0.48, 0.68, 0.8, 0.86].map(u => u * L), hw, top: () => 2.3, bot: () => 2.3, sides: 6, colour: flank })
  b.plate([[0.8 * L, 0, 0], [L, 0, 0.14 * L], [0.92 * L, 0, 0], [L, 0, -0.14 * L]], [0, 1, 0], lin(LOOKS.jacks.back))
}

const PLANS: Record<Kind['plan'], (b: Build, k: Kind) => void> = { shark, cetacean, turtle, ray, squid, school }

export type Meshes = {
  vertices: Float32Array
  indices: Uint32Array
  /** Each kind's indices: where they start and how many, and the vertex its indices count from. */
  first: Int32Array
  count: Int32Array
  base: Int32Array
  /** Each kind's belly colour (3 floats) and what the shader adds: beats up and down, sways side to side. */
  belly: Float32Array
  vsway: Float32Array
  lsway: Float32Array
}

export function buildMeshes(): Meshes {
  const n = KINDS.length
  const out: Meshes = { vertices: new Float32Array(0), indices: new Uint32Array(0), first: new Int32Array(n), count: new Int32Array(n), base: new Int32Array(n), belly: new Float32Array(n * 3), vsway: new Float32Array(n), lsway: new Float32Array(n) }
  const v: number[] = []
  const i: number[] = []
  KINDS.forEach((k, at) => {
    const b = new Build()
    PLANS[k.plan](b, k)
    out.first[at] = i.length
    out.count[at] = b.i.length
    out.base[at] = v.length / FLOATS
    for (const x of b.v) v.push(x)
    for (const x of b.i) i.push(x)
    const look = LOOKS[k.name]
    out.belly.set(lin(look.belly), at * 3)
    out.vsway[at] = look.vsway ?? 0
    out.lsway[at] = look.lsway ?? 0
  })
  out.vertices = new Float32Array(v)
  out.indices = new Uint32Array(i)
  return out
}
