// A look is a shape and a colour chosen apart: no key is in both, every key is in one, and every pair of them is a
// look look.wgsl can draw: a known mode, colours that parse, a cell with a size.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COLOUR_KEYS, LOOK_SIZE, MODES, SHAPE_KEYS, writeLook } from './look.ts'
import { COLOURS, SHAPES, look } from './looks.ts'

test('a shape and a colour share no key, and each part has all of its own', () => {
  assert.equal(new Set([...SHAPE_KEYS, ...COLOUR_KEYS]).size, SHAPE_KEYS.length + COLOUR_KEYS.length, 'a key in both')
  // A part with a key missing would keep the last look's: a colour would change the shape, or the other way.
  for (const s of SHAPES) assert.deepEqual(Object.keys(s).sort(), [...SHAPE_KEYS].sort(), s.shape)
  for (const c of COLOURS) assert.deepEqual(Object.keys(c).sort(), [...COLOUR_KEYS].sort(), c.colour)
  assert.equal(new Set(SHAPES.map(s => s.shape)).size, SHAPES.length, 'two shapes of one name')
  assert.equal(new Set(COLOURS.map(c => c.colour)).size, COLOURS.length, 'two colours of one name')
  assert.equal(look('glyphs', 'none'), undefined)
})

test('every shape with every colour writes a whole block of numbers', () => {
  for (const s of SHAPES) {
    for (const c of COLOURS) {
      const made = look(s.shape, c.colour)!
      const name = `${s.shape} in ${c.colour}`
      const L = new Float32Array(LOOK_SIZE).fill(NaN)
      const K = new Float32Array(9).fill(NaN)
      writeLook(L, K, made, 1920, 1080, 8, 14, 240, 78, 10, 8)
      // What the player fills in itself: the ink, the paper, the water and the theme, the seconds, the glow.
      for (const i of [8, 9, 10, 12, 13, 14, 32, 33, 34, 35, 39, 42]) L[i] = 0
      assert.ok(L.every(Number.isFinite) && K.every(Number.isFinite), `${name}: a colour or a number is missing`)
      assert.ok(MODES.includes(made.mode) && L[7]! >= 0, `${name}: mode`)
      assert.ok(made.cell[0] > 0 && made.cell[1] > 0, `${name}: cell`)
      assert.ok(made.mode !== 'glyphs' && made.mode !== 'tiles' ? true : new Set(made.glyphs).size > 1, `${name}: glyphs`)
    }
  }
})
