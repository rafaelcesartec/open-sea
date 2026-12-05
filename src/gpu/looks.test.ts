// Every look in the list is one look.wgsl can draw: a known mode, colours that parse, a cell with a size.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MODES, writeLook } from './look.ts'
import { LOOKS } from './looks.ts'

test('each look writes a whole block of numbers', () => {
  assert.equal(new Set(LOOKS.map(l => l.name)).size, LOOKS.length, 'two looks of one name')
  for (const look of LOOKS) {
    const L = new Float32Array(48).fill(NaN)
    const K = new Float32Array(9).fill(NaN)
    writeLook(L, K, look, 1920, 1080, 8, 14, 240, 78, 10)
    // What the player fills in itself: the ink, the paper, the water and the theme, the seconds, the glow.
    for (const i of [8, 9, 10, 12, 13, 14, 32, 33, 34, 35, 39, 42]) L[i] = 0
    assert.ok(L.every(Number.isFinite) && K.every(Number.isFinite), `${look.name}: a colour or a number is missing`)
    assert.ok(MODES.includes(look.mode) && L[7]! >= 0, `${look.name}: mode`)
    assert.ok(look.cell[0] > 0 && look.cell[1] > 0, `${look.name}: cell`)
    assert.ok(look.mode !== 'glyphs' && look.mode !== 'tiles' ? true : new Set(look.glyphs).size > 1, `${look.name}: glyphs`)
  }
})
