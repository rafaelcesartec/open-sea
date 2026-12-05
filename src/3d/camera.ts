// The camera: above the sea, looking down and ahead (-z) through the surface, and never turning. It only stands
// nearer or further (the panel's distance, a watched animal's size) and aims deeper or shallower. Metres, y up, the
// surface at y = 0. Everything is written into `G`, the frame's numbers (common.wgsl's struct, gfx.ts).

/** How far below level the camera looks, and how much it sees from top to bottom. */
export const TILT = (55 * Math.PI) / 180
export const FOV = (24 * Math.PI) / 180
export const NEAR = 0.5
export const FAR = 600

const SIN = Math.sin(TILT)
const COS = Math.cos(TILT)

/** What does not depend on where the camera stands: the first three columns of its matrix (G[0..11]) and its right,
 * up and ahead, the first two as long as half the view is wide and tall a metre ahead (G[20..30]). */
export function lens(G: Float32Array, tanH: number, tanV: number): void {
  const far = FAR / (FAR - NEAR)
  G.set([1 / tanH, 0, 0, 0, 0, COS / tanV, -SIN * far, -SIN, 0, -SIN / tanV, -COS * far, -COS])
  G.set([tanH, 0, 0, NEAR, 0, COS * tanV, -SIN * tanV, FAR, 0, -SIN, -COS], 20)
}

/** Stands the camera `dist` metres from the point (0, y, 0), which it then sees in the middle of the picture: the
 * matrix's last column (G[12..15]) and the eye (G[16..18]). Called every frame: nothing is made here. */
export function aim(G: Float32Array, tanV: number, y: number, dist: number): void {
  const ahead = SIN * y + dist
  G[12] = 0
  G[13] = (-COS * y) / tanV
  G[14] = ((ahead - NEAR) * FAR) / (FAR - NEAR)
  G[15] = ahead
  G[16] = 0
  G[17] = y + SIN * dist
  G[18] = COS * dist
}

/** Where the picture's edges meet the level `level` (a y) when the camera aims at (0, y, 0) from `dist`: half the
 * width of the widest (far) edge, and the z of the far and near edges. */
export function footprint(tanH: number, tanV: number, y: number, dist: number, level: number): { half: number; far: number; near: number } {
  const drop = level - (y + SIN * dist)
  const top = drop / (COS * tanV - SIN)
  const bottom = drop / (-COS * tanV - SIN)
  return { half: tanH * top, far: COS * dist + (-COS - SIN * tanV) * top, near: COS * dist + (-COS + SIN * tanV) * bottom }
}
