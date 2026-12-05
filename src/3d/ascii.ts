// The looks of the glyph pass (glyph.wgsl), and the glyphs themselves.
//
// A PRESET says which glyphs stand for dark to bright, what colours them, what is behind them and what plays over
// them. The glyphs are drawn once, at the size of a cell, side by side in one picture (the atlas), sorted by how
// much of the cell each one fills: so any set of characters works as a ramp, in any font.

export type Preset = {
  label: string
  /** The characters, in any order; a space is the empty cell. Ignored with `dots`. */
  glyphs: string
  /** Round dots, their area as the brightness, instead of characters. */
  dots?: boolean
  /** What colours the glyphs: one colour, the scene's own, or four stops from dark to bright. */
  ink: string | 'scene' | [string, string, string, string]
  /** Behind the glyphs, and how much of the scene shows through it (0 to 1). */
  paper: string
  under: number
  contrast: number
  /** Cells darker than this are left empty (0 to 1). */
  cut: number
  glow: number
  scanlines: number
  vignette: number
  shimmer: number
}

const base = { under: 0.3, contrast: 1.15, cut: 0.03, glow: 0.2, scanlines: 0, vignette: 0.35, shimmer: 0 }

export const PRESETS: Record<string, Preset> = {
  sea: { ...base, label: 'Sea', glyphs: ' .:-=+*#%@', ink: 'scene', paper: '#03101d' },
  tiles: { ...base, label: 'Letters', glyphs: ' .:;tSX%8#$@', ink: 'scene', paper: '#03101d', under: 0.45 },
  blocks: { ...base, label: 'Blocks', glyphs: ' ░▒▓█', ink: 'scene', paper: '#020b14', under: 0.15, glow: 0.1 },
  dots: { ...base, label: 'Dots', glyphs: ' ', dots: true, ink: 'scene', paper: '#020b14', under: 0.12, contrast: 1.25 },
  sonar: { ...base, label: 'Sonar', glyphs: ' .:-=+*#%@', ink: ['#0b3b2c', '#1fa871', '#8df2b9', '#f1fff6'], paper: '#010805', under: 0, glow: 0.45, scanlines: 0.5, vignette: 0.6, shimmer: 0.5 },
  lantern: { ...base, label: 'Lantern', glyphs: ' .,:;!?/|()7$#@', ink: ['#4a2206', '#d9781c', '#ffc46b', '#fff4dc'], paper: '#080401', under: 0, glow: 0.4, scanlines: 0.25, vignette: 0.5 },
  bits: { ...base, label: 'Bits', glyphs: ' 01', ink: ['#0a2c4d', '#2a8fd6', '#9bdcff', '#f2fbff'], paper: '#010610', under: 0.1, contrast: 1.4, shimmer: 0.8, glow: 0.35 },
  chalk: { ...base, label: 'Chalk', glyphs: ' .:-=+*#%@', ink: '#e9eef2', paper: '#0b0d10', under: 0, glow: 0.15 },
}

export const DEFAULT_PRESET = 'sea'

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255]

/** Writes a preset into glyph.wgsl's `A` from its third vec4 on: ink, paper, the four stops, then the effects. */
export function writePreset(A: Float32Array, p: Preset): void {
  const stops = Array.isArray(p.ink) ? p.ink : undefined
  A.set([...(stops === undefined && p.ink !== 'scene' ? rgb(p.ink as string) : [1, 1, 1]), stops !== undefined ? 2 : p.ink === 'scene' ? 1 : 0], 8)
  A.set([...rgb(p.paper), p.under], 12)
  ;(stops ?? ['#000000', '#555555', '#aaaaaa', '#ffffff']).forEach((s, i) => A.set([...rgb(s), 1], 16 + i * 4))
  A[32] = p.scanlines
  A[33] = p.vignette
  A[34] = p.shimmer
  A[36] = p.contrast
  A[37] = p.cut
  A[38] = p.glow
  A[39] = p.dots === true ? 1 : 0
}

/** The preset's glyphs, each `cw` by `ch` pixels, side by side from the emptiest to the fullest, white on black. */
export function atlas(p: Preset, cw: number, ch: number): { picture: HTMLCanvasElement; count: number } {
  const chars = [...new Set(p.dots === true ? ' ' : p.glyphs)]
  const picture = document.createElement('canvas')
  picture.width = cw * chars.length
  picture.height = ch
  const ctx = picture.getContext('2d', { willReadFrequently: true })!
  const paint = (order: string[]): void => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, picture.width, ch)
    ctx.fillStyle = '#fff'
    ctx.font = `600 ${Math.round(ch * 0.82)}px ui-monospace, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    order.forEach((c, i) => {
      ctx.save()
      ctx.beginPath()
      ctx.rect(i * cw, 0, cw, ch)
      ctx.clip()
      ctx.fillText(c, i * cw + cw / 2, ch * 0.52)
      ctx.restore()
    })
  }
  paint(chars)
  const data = ctx.getImageData(0, 0, picture.width, ch).data
  const filled = chars.map((_, i) => {
    let sum = 0
    for (let y = 0; y < ch; y += 1) for (let x = 0; x < cw; x += 1) sum += data[(y * picture.width + i * cw + x) * 4]!
    return sum
  })
  paint(chars.map((c, i) => [c, filled[i]!] as const).sort((a, b) => a[1] - b[1]).map(([c]) => c))
  return { picture, count: chars.length }
}
