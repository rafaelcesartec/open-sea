// The allocation-free sea must be sim.ts's sea, step for step: both run on one seed and are compared all along.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as orig from './reference/sim.ts'
import { AHEAD, ahead, back, createSea, discsOf, fromFn, place, spineOf, stepSea, type Beast, type Sea } from './sea.ts'

function seeded(seed: number): () => number {
  let a = seed
  return () => (a = (a * 16807) % 2147483647) / 2147483647
}

function same(o: orig.Animal, b: Beast, where: string): void {
  const fields = ['kind', 'x', 'y', 'heading', 'curve', 'speed', 'pace', 'paceFor', 'tight', 'way', 'wayFrom', 'mode', 'modeFor', 'rest', 'stay', 'age', 'seen', 'swum', 'depth', 'dive'] as const
  for (const f of fields) assert.equal(b[f], o[f], `${where}: ${f}`)
  assert.equal(b.toX, o.to.x, `${where}: to.x`)
  assert.equal(b.count, o.trail.length, `${where}: trail length`)
  // Compared first, and asserted only where they differ: a message made for every point took most of the test's time.
  for (let i = 0; i < o.trail.length; i += 1) {
    const x = b.tx[(b.head + i) & ((1 << 14) - 1)]
    if (x !== o.trail[i]!.x) assert.equal(x, o.trail[i]!.x, `${where}: trail ${i}`)
  }
  assert.equal(b.fishN, o.fish.length, `${where}: fish`)
  for (let i = 0; i < o.fish.length; i += 1) {
    const [f, g] = [b.fish[i]!, o.fish[i]!]
    if (f.x !== g.x) assert.equal(f.x, g.x, `${where}: fish ${i} x`)
    if (f.turn !== g.turn) assert.equal(f.turn, g.turn, `${where}: fish ${i} turn`)
  }
  const frames = orig.spineOf(o)
  const n = spineOf(b)
  assert.equal(n, frames.length, `${where}: spine`)
  for (let i = 0; i < n; i += 1) {
    const [p, q] = [frames[i]!, b.spine[i]!]
    if (!(p.x === q.x && p.y === q.y && p.w === q.w && p.u === q.u && p.fx === q.fx)) assert.fail(`${where}: frame ${i}`)
  }
  const discs = orig.discsOf(o)
  const nd = discsOf(b)
  assert.equal(nd, discs.length, `${where}: discs`)
  for (let i = 0; i < nd; i += 1) if (!(discs[i]!.x === b.discs[i * 3] && discs[i]!.r === b.discs[i * 3 + 2])) assert.fail(`${where}: disc ${i}`)
}

function compare(a: orig.Sea, b: Sea, where: string): void {
  assert.equal(b.n, a.animals.length, `${where}: count`)
  a.animals.forEach((o, i) => {
    same(o, b.animals[i]!, `${where} #${i}`)
    const prey = o.prey === undefined ? -1 : a.animals.indexOf(o.prey)
    const bp = b.animals[i]!.prey
    assert.equal(bp === null ? -1 : b.animals.indexOf(bp), prey, `${where} #${i}: prey`)
  })
  assert.equal(b.next, a.next, `${where}: next`)
  assert.equal(b.gone, a.gone, `${where}: gone`)
}

// Every kind seen in one of the runs below, the school and the chases among them.
const seen = new Set<number>()
for (const [seed, atOnce, w, h] of [[1, 4, 2400, 1350], [7, 8, 2400, 1350], [42, 8, 1600, 900], [99, 6, 3600, 1500]] as const) {
  test(`the same sea as sim.ts: seed ${seed}, ${atOnce} at once`, () => {
    const a = orig.createSea(w, h)
    const b = createSea(w, h)
    a.atOnce = b.atOnce = atOnce
    const [ra, rb] = [seeded(seed), seeded(seed)]
    const RB = fromFn(rb)
    for (let i = 0; i < 6 * 3600; i += 1) {
      orig.stepSea(a, 1 / 60, 20, ra)
      stepSea(b, 1 / 60, 20, RB)
      for (const o of a.animals) seen.add(o.kind)
      if (i % 7 === 0 || i < 400) compare(a, b, `step ${i}`)
    }
  })
}

test('the runs above saw every kind', () => {
  assert.equal(seen.size, orig.KINDS.length)
})

test('a watched animal: the same as sim.ts', () => {
  for (let kind = 0; kind < orig.KINDS.length; kind += 1) {
    const a = orig.createSea(4000, 2250)
    const b = createSea(4000, 2250, 1)
    const [ra, rb] = [seeded(kind + 3), seeded(kind + 3)]
    const RB = fromFn(rb)
    orig.place(a, kind, ra)
    place(b, kind, RB)
    for (let i = 0; i < 1800; i += 1) {
      orig.stepSea(a, 1 / 60, 20, ra)
      stepSea(b, 1 / 60, 20, RB)
    }
    compare(a, b, `kind ${kind}`)
  }
})

test('drawing between two steps moves each animal on, and leaves the sea as it was', () => {
  const [a, b] = [createSea(2400, 1350), createSea(2400, 1350)]
  a.atOnce = b.atOnce = 8
  const [ra, rb] = [fromFn(seeded(11)), fromFn(seeded(11))]
  let nearest = 0
  for (let i = 0; i < 3600; i += 1) {
    stepSea(a, 1 / 60, 20, ra)
    // The same sea, but drawn ahead at two places in every step.
    for (const part of [0, 0.35, 0.999]) {
      AHEAD[0] = part / 60
      for (let j = 0; j < b.n; j += 1) {
        const s = b.animals[j]!
        const [x, y] = [s.x, s.y]
        const n = spineOf(s)
        ahead(s)
        discsOf(s)
        // It moves on, never far, and keeps its body.
        const go = Math.hypot(s.x - x, s.y - y)
        if (go > (s.speed / 60) * 2 || spineOf(s) < n) assert.fail(`step ${i} #${j} at ${part}: moved ${go}, ${spineOf(s)} frames of ${n}`)
        nearest = Math.max(nearest, go)
        back(s)
      }
    }
    stepSea(b, 1 / 60, 20, rb)
    assert.equal(b.n, a.n)
    for (let j = 0; j < a.n; j += 1) {
      const [p, q] = [a.animals[j]!, b.animals[j]!]
      if (p.x !== q.x || p.y !== q.y || p.heading !== q.heading || p.swum !== q.swum || p.stroke !== q.stroke || p.count !== q.count) assert.fail(`step ${i} #${j}: not the same sea`)
      for (let f = 0; f < p.fishN; f += 1) if (p.fish[f]!.x !== q.fish[f]!.x || p.fish[f]!.swum !== q.fish[f]!.swum) assert.fail(`step ${i} #${j}: fish ${f}`)
      if (i % 50 === 0) {
        const n = spineOf(p)
        assert.equal(spineOf(q), n)
        for (let f = 0; f < n; f += 1) if (p.spine[f]!.x !== q.spine[f]!.x) assert.fail(`step ${i} #${j}: frame ${f}`)
      }
    }
  }
  assert.ok(nearest > 0.5, 'nothing moved')
})

test('hyp is Math.hypot to the bit', async () => {
  const { hyp } = await import('./hyp.ts')
  const r = seeded(3)
  for (let i = 0; i < 200000; i += 1) {
    const a = (r() - 0.5) * 10 ** (r() * 8 - 3)
    const b = i % 5 === 0 ? 0 : (r() - 0.5) * 10 ** (r() * 8 - 3)
    assert.equal(hyp(a, b), Math.hypot(a, b))
  }
})

test('hyp matches Math.hypot on its edges', async () => {
  const { hyp } = await import('./hyp.ts')
  for (const [a, b] of [[0, 0], [Infinity, 1], [1, -Infinity], [NaN, 1], [1, NaN], [-0, 0], [0, -3], [-5, 0], [3, 4], [1e-300, 1e-300], [1e300, 1e300]]) assert.ok(Object.is(hyp(a!, b!), Math.hypot(a!, b!)), `${a}, ${b}`)
})
