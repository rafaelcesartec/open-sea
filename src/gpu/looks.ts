// The looks the site offers over the smooth sea: each one a way to draw a cell (look.ts), its colours and what plays
// over it. Written for this sea; the panel lists them in this order.

import type { Look } from './look.ts'

const RAMP = ' .:-=+*#%@'
const base = { glyphs: RAMP, cell: [1, 1.8] as [number, number], under: 0, contrast: 1.15, cut: 0.03, glow: 0.2, fill: 0, scanlines: 0, vignette: 0.35, shimmer: 0, curve: 0, grain: 0, flicker: 0, drift: 0 }

export const LOOKS: Look[] = [
  { ...base, name: 'sea', label: 'Sea', mode: 'glyphs', ink: 'scene', paper: 'water', under: 0.3 },
  { ...base, name: 'chalk', label: 'Chalk', mode: 'glyphs', ink: '#e9eef2', paper: '#0b0d10', flip: true, glow: 0.12, vignette: 0.25 },
  { ...base, name: 'sonar', label: 'Sonar', mode: 'glyphs', ink: ['#0b3b2c', '#1fa871', '#8df2b9', '#f1fff6'], paper: '#010805', glow: 0.45, scanlines: 0.5, vignette: 0.6, shimmer: 0.5, curve: 0.18 },
  { ...base, name: 'lantern', label: 'Lantern', mode: 'glyphs', glyphs: ' .,:;!?/|()7$#@', ink: ['#4a2206', '#d9781c', '#ffc46b', '#fff4dc'], paper: '#080401', glow: 0.55, scanlines: 0.2, vignette: 0.5 },
  { ...base, name: 'braille', label: 'Braille', mode: 'braille', glyphs: '', cell: [0.8, 1.6], ink: '#dfe9f2', paper: '#070b10', flip: true, glow: 0.1 },
  { ...base, name: 'reef', label: 'Reef', mode: 'glyphs', glyphs: ' .,:;-~=+*<>ilcvxzoaesnuymwkhdbXOQ#%8&@$', cell: [0.7, 1.3], ink: 'scene', paper: '#02060b', contrast: 1.25, glow: 0.3 },
  { ...base, name: 'studs', label: 'Studs', mode: 'studs', glyphs: '', cell: [1.6, 1.6], ink: 'scene', paper: 'water', cut: 0, glow: 0, vignette: 0.2 },
  { ...base, name: 'letters', label: 'Letters', mode: 'tiles', glyphs: 'ABCDEFGHKLMNOPRSTUVWXYZ', cell: [1.3, 1.3], ink: 'scene', paper: 'water', under: 0.6, glow: 0.1 },
  { ...base, name: 'reel', label: 'Reel', mode: 'glyphs', ink: ['#17130f', '#6f6558', '#cbbfa9', '#fff7e6'], paper: '#0a0806', glow: 0.25, vignette: 0.75, grain: 0.14, flicker: 1 },
  { ...base, name: 'current', label: 'Current', mode: 'glyphs', glyphs: ' .-~=≈', ink: ['#0a2a4a', '#1c7fc4', '#6fd3f2', '#eafcff'], paper: '#020912', fill: 0.3, shimmer: 0.35, drift: 0.5 },
  { ...base, name: 'plankton', label: 'Plankton', mode: 'specks', glyphs: '', cell: [1.1, 1.1], ink: ['#0b3a4a', '#19c2b2', '#9af7e2', '#ffffff'], paper: '#01080c', glow: 0.6, fill: 0.15, vignette: 0.5 },
  { ...base, name: 'tide', label: 'Tide', mode: 'glyphs', ink: ['#8ff3ff', '#2aa7ff', '#5b5bff', '#b14cff'], across: true, paper: '#03040c', under: 0.14, fill: 0.24, shimmer: 0.3 },
  { ...base, name: 'bits', label: 'Bits', mode: 'glyphs', glyphs: ' 01', ink: ['#c9ff8f', '#3fe0a0', '#1aa3c8', '#2b5bd6'], across: true, paper: '#02080a', under: 0.12, contrast: 1.4, fill: 0.38, shimmer: 0.8 },
  { ...base, name: 'sand', label: 'Sand', mode: 'dither', glyphs: '', cell: [0.35, 0.35], ink: ['#ffe3a3', '#ff9d5c', '#e0527a', '#6a2c9c'], across: true, paper: '#0b0508', under: 0.16, glow: 0, fill: 0.2 },
  { ...base, name: 'bubbles', label: 'Bubbles', mode: 'dots', glyphs: '', cell: [1.1, 1.1], ink: ['#ffd6f2', '#ff7ac8', '#a25bff', '#3d5bff'], across: true, paper: '#07030d', under: 0.14, glow: 0.15, fill: 0.12 },
]
