// What a look is made of, and how the player hands one to look.wgsl. The looks themselves are in looks.ts, which
// only the site has: a file it exports carries the one look chosen, in its settings, and not the list.

/** What a cell is drawn as, in look.wgsl's order. */
export const MODES = ['glyphs', 'dots', 'braille', 'dither', 'studs', 'tiles', 'specks'] as const

export type Stops = [string, string, string, string]

export type Look = {
  name: string
  label: string
  mode: (typeof MODES)[number]
  /** Glyphs and tiles: the characters, in any order; a space is the empty cell. */
  glyphs: string
  /** A cell's width and height, in the panel's cells. */
  cell: [number, number]
  /** What colours the cells: one colour, the sea's own, or four stops from dark to bright. */
  ink: string | 'scene' | Stops
  /** Stops only: they run down the screen, and tint the paper, instead of following the brightness. */
  across?: boolean
  /** Behind the ink: a colour, or the water's own, a little darker. */
  paper: string | 'water'
  /** How much of the sea shows through the paper (0 to 1); with `across`, how much of the stops. */
  under: number
  /** One ink: ink and paper change places on the light sea. */
  flip?: boolean
  contrast: number
  /** Cells less bright than this are left empty (0 to 1). */
  cut: number
  glow: number
  /** How full the water's own cells are (0: empty water). */
  fill: number
  scanlines: number
  vignette: number
  shimmer: number
  /** An old screen's bulging glass. */
  curve: number
  grain: number
  flicker: number
  /** How far each row of cells slides to and fro, in cells. */
  drift: number
}

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255]

/**
 * Writes `look` into look.wgsl's `Look` (`L`, 48 numbers) for a canvas `w` by `h`, cells `cw` by `ch`, `cols` by
 * `rows` of them, and `count` glyphs. The ink, the paper and the glow change with the theme: they go into `K`
 * (ink, paper, then 1 if they change places, 1 if the paper is the water, and the glow), for the player to mix as
 * the theme fades. Only on a change, never in a frame.
 */
export function writeLook(L: Float32Array, K: Float32Array, look: Look, w: number, h: number, cw: number, ch: number, cols: number, rows: number, count: number): void {
  const stops = Array.isArray(look.ink) ? look.ink : undefined
  const one = stops === undefined && look.ink !== 'scene'
  L.set([w, h, cw, ch, cols, rows, count, MODES.indexOf(look.mode)], 0)
  L[11] = stops !== undefined ? (look.across === true ? 3 : 2) : one ? 0 : 1
  L[15] = look.under
  ;(stops ?? ['#000000', '#555555', '#aaaaaa', '#ffffff']).forEach((s, i) => L.set([...rgb(s), 1], 16 + i * 4))
  L.set([look.scanlines, look.vignette, look.shimmer], 36)
  L.set([look.contrast, look.cut, 0, look.fill, look.curve, look.grain, look.flicker, look.drift], 40)
  K.set([...(one ? rgb(look.ink as string) : [1, 1, 1]), ...(look.paper === 'water' ? [0, 0, 0] : rgb(look.paper)), look.flip === true ? 1 : 0, look.paper === 'water' ? 1 : 0, look.glow])
}

/** The look's glyphs, each `cw` by `ch` pixels, side by side from the emptiest to the fullest, white on black. */
export function lookAtlas(look: Look, cw: number, ch: number): { picture: HTMLCanvasElement; count: number } {
  const chars = [...new Set(look.glyphs === '' ? ' ' : look.glyphs)]
  const picture = document.createElement('canvas')
  picture.width = cw * chars.length
  picture.height = ch
  const ctx = picture.getContext('2d', { willReadFrequently: true })!
  const paint = (order: string[]): void => {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, picture.width, ch)
    ctx.fillStyle = '#fff'
    ctx.font = `700 ${Math.round(Math.min(ch * 0.86, cw * 1.5))}px ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace`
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
