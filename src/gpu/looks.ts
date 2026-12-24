// What the site offers over the smooth sea, in two lists chosen apart: the shapes (what a cell of an animal is drawn
// as) and the colours (the ink, the paper, and what plays over them). Any shape goes with any colour: a look is one
// of each (`look`). Written for this sea; the panel lists them in this order.

import type { Colour, Look, Shape } from './look.ts'

const shape = { glyphs: '', cell: [1.1, 1.1] as [number, number], contrast: 1.15, cut: 0.03, drift: 0 }

export const SHAPES: Shape[] = [
  { ...shape, shape: 'glyphs', mode: 'glyphs', glyphs: ' .:-=+*#%@', cell: [1, 1.8] },
  { ...shape, shape: 'letters', mode: 'tiles', glyphs: 'ABCDEFGHKLMNOPRSTUVWXYZ', cell: [1.3, 1.3] },
  { ...shape, shape: 'waves', mode: 'glyphs', glyphs: ' .-~=≈', cell: [1, 1.8], drift: 0.5 },
  { ...shape, shape: 'braille', mode: 'braille', cell: [0.8, 1.6] },
  { ...shape, shape: 'dots', mode: 'dots' },
  { ...shape, shape: 'specks', mode: 'specks' },
  { ...shape, shape: 'dither', mode: 'dither', cell: [0.35, 0.35] },
  { ...shape, shape: 'studs', mode: 'studs', cell: [1.6, 1.6], cut: 0 },
]

const colour = { across: false, flip: false, under: 0, glow: 0.2, scanlines: 0, vignette: 0.35, shimmer: 0, wake: 0, curve: 0, grain: 0, flicker: 0 }

export const COLOURS: Colour[] = [
  { ...colour, colour: 'sea', ink: 'scene', paper: 'water', under: 0.3 },
  { ...colour, colour: 'chalk', ink: '#e9eef2', paper: '#0b0d10', flip: true, glow: 0.12, vignette: 0.25 },
  { ...colour, colour: 'sonar', ink: ['#0b3b2c', '#1fa871', '#8df2b9', '#f1fff6'], paper: '#010805', glow: 0.45, scanlines: 0.5, vignette: 0.6, shimmer: 0.5, curve: 0.18, wake: 0.7 },
  { ...colour, colour: 'lantern', ink: ['#4a2206', '#d9781c', '#ffc46b', '#fff4dc'], paper: '#080401', glow: 0.55, scanlines: 0.2, vignette: 0.5, wake: 0.35 },
  { ...colour, colour: 'reel', ink: ['#17130f', '#6f6558', '#cbbfa9', '#fff7e6'], paper: '#0a0806', glow: 0.25, vignette: 0.75, grain: 0.14, flicker: 1 },
  { ...colour, colour: 'current', ink: ['#0a2a4a', '#1c7fc4', '#6fd3f2', '#eafcff'], paper: '#020912', shimmer: 0.35, wake: 0.45 },
  { ...colour, colour: 'plankton', ink: ['#0b3a4a', '#19c2b2', '#9af7e2', '#ffffff'], paper: '#01080c', glow: 0.6, vignette: 0.5, wake: 0.85 },
  { ...colour, colour: 'tide', ink: ['#8ff3ff', '#2aa7ff', '#5b5bff', '#b14cff'], across: true, paper: '#03040c', under: 0.14, shimmer: 0.3, wake: 0.5 },
  { ...colour, colour: 'sand', ink: ['#ffe3a3', '#ff9d5c', '#e0527a', '#6a2c9c'], across: true, paper: '#0b0508', under: 0.16, glow: 0 },
  { ...colour, colour: 'bubbles', ink: ['#ffd6f2', '#ff7ac8', '#a25bff', '#3d5bff'], across: true, paper: '#07030d', under: 0.14, glow: 0.15, wake: 0.55 },
]

/** The look of these two names; of an unknown one, undefined. */
export function look(shapeName: unknown, colourName: unknown): Look | undefined {
  const s = SHAPES.find(x => x.shape === shapeName)
  const c = COLOURS.find(x => x.colour === colourName)
  return s === undefined || c === undefined ? undefined : { ...s, ...c }
}
