// The Claude theme's sea, played with no GPU (scripts/play-theme.ts).

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play } from '../scripts/play-theme.ts'
import { parseColor } from './mosaic.ts'

test('minutes of the theme: every number holds, animals come and go, and the sea is hardly ever empty', () => {
  const [w, h] = [1400, 875]
  const who = new Set<string>()
  let [empty, frames] = [0, 0]
  for (const seed of [0, 400, 900]) {
    const sea = play(w, h, false, seed)
    for (let f = 0; f < 240 * 30; f += 1) {
      sea.frame(1 / 30, false)
      const d = sea.swim.data
      assert.ok(d.every(Number.isFinite), `seed ${seed}, frame ${f}`)
      let seen = 0
      for (let i = 0; i < 3; i += 1) {
        if (d[i * 4]! > 0 && d[i * 4]! < w && d[i * 4 + 1]! > 0 && d[i * 4 + 1]! < h) seen += 1
        who.add(`${i}:${d[12 + i * 4]}`)
        assert.equal(d[12 + i * 4]! % 3, i, 'a place takes only its own kinds')
      }
      if (seen === 0) empty += 1
      frames += 1
    }
  }
  assert.ok(empty / frames < 0.03, `${empty} of ${frames} empty`)
  assert.ok(who.size >= 9, `only ${who.size} came`)
})

test('the theme never flashes: the app stills a scene whose dots swing more than three times a second', () => {
  const sea = play(1000, 600, false, 40)
  const n = sea.dots.w * sea.dots.h
  const [was, way, swings] = [new Float64Array(n), new Int8Array(n), new Uint16Array(n)]
  const seconds = 5
  let lit = 0
  for (let f = 0; f < seconds * 30; f += 1) {
    sea.frame()
    for (let i = 0; i < n; i += 1) {
      const v = sea.dots.data[i * 4]!
      if (v > 0) lit += 1
      if (Math.abs(v - was[i]!) < 0.2) continue
      const d = Math.sign(v - was[i]!)
      if (d !== way[i]) swings[i]! += 1
      ;[way[i], was[i]] = [d, v]
    }
  }
  assert.ok(lit > 0)
  assert.ok(Math.max(...swings) <= seconds * 3 * 2, `${Math.max(...swings)} swings in ${seconds} s`)
})

test('colours: hex, rgb(a) and a few names; anything else throws instead of painting black', () => {
  assert.deepEqual(parseColor('#fff'), [255, 255, 255, 1])
  assert.deepEqual(parseColor('rgba(30,46,60,.2)'), [30, 46, 60, 0.2])
  assert.throws(() => parseColor('teal'), /teal/)
})
