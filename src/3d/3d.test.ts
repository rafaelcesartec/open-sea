// The 3D sea's parts that run without a GPU: the camera's numbers and the animals' meshes.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FOV, aim, footprint, lens } from './camera.ts'
import { FLOATS, buildMeshes } from './mesh.ts'

/** Where the camera's matrix (G[0..15], columns) puts a point: x and y on the picture (-1 to 1) and how far ahead. */
function see(G: Float32Array, x: number, y: number, z: number): [number, number, number] {
  const w = G[3]! * x + G[7]! * y + G[11]! * z + G[15]!
  return [(G[0]! * x + G[4]! * y + G[8]! * z + G[12]!) / w, (G[1]! * x + G[5]! * y + G[9]! * z + G[13]!) / w, w]
}

test('the camera sees the point it aims at in the middle, from the distance asked', () => {
  const G = new Float32Array(44)
  const tanV = Math.tan(FOV / 2)
  const tanH = tanV * 1.6
  lens(G, tanH, tanV)
  aim(G, tanV, -10, 30)
  const [x, y, w] = see(G, 0, -10, 0)
  assert.ok(Math.abs(x) < 1e-5 && Math.abs(y) < 1e-5)
  assert.ok(Math.abs(w - 30) < 1e-4)
  // It hangs over the water, and what is to the right in the sea is to the right in the picture.
  assert.ok(G[17]! > 0)
  assert.ok(see(G, 5, -10, 0)[0] > 0)
  // Further off (-z) is higher in the picture.
  assert.ok(see(G, 0, -10, -5)[1] > 0)
})

test('the footprint is where the corners of the picture meet a level', () => {
  const G = new Float32Array(44)
  const tanV = Math.tan(FOV / 2)
  const tanH = tanV * 1.6
  lens(G, tanH, tanV)
  aim(G, tanV, -10, 30)
  const f = footprint(tanH, tanV, -10, 30, -20)
  for (const [x, z, px, py] of [[f.half, f.far, 1, 1], [-f.half, f.far, -1, 1]] as const) {
    const [sx, sy] = see(G, x, -20, z)
    assert.ok(Math.abs(sx - px) < 1e-4 && Math.abs(sy - py) < 1e-4)
  }
  assert.ok(Math.abs(see(G, 0, -20, f.near)[1] + 1) < 1e-4)
})

test('every mesh is whole: finite numbers, unit normals, indices inside its own vertices', () => {
  const m = buildMeshes()
  assert.ok(m.vertices.every(Number.isFinite))
  const vertices = m.vertices.length / FLOATS
  for (let v = 0; v < vertices; v += 1) {
    const n = Math.hypot(m.vertices[v * FLOATS + 3]!, m.vertices[v * FLOATS + 4]!, m.vertices[v * FLOATS + 5]!)
    assert.ok(Math.abs(n - 1) < 1e-3, `normal of vertex ${v}: ${n}`)
  }
  for (let k = 0; k < m.first.length; k += 1) {
    assert.ok(m.count[k]! > 0 && m.count[k]! % 3 === 0)
    for (let i = m.first[k]!; i < m.first[k]! + m.count[k]!; i += 1) {
      const at = m.base[k]! + m.indices[i]!
      assert.ok(at >= 0 && at < vertices)
    }
  }
})
