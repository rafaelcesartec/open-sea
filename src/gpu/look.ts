// What a look is made of, and how the player hands one to look.wgsl. A look is two things chosen apart: a shape
// (what a cell is drawn as) and a colour (its ink, its paper, and what plays over them). Both lists are in looks.ts,
// which only the site has: a file it exports carries the one look chosen, in its settings, and not the lists.

/** What a cell is drawn as, in look.wgsl's order. */
export const MODES = ['glyphs', 'dots', 'braille', 'dither', 'studs', 'tiles', 'specks'] as const

/** Numbers in look.wgsl's `Look`. */
export const LOOK_SIZE = 56

export type Stops = [string, string, string, string]

export type Look = {
  /** The names of its two parts, in looks.ts. */
  shape: string
  colour: string
  mode: (typeof MODES)[number]
  /** Glyphs and tiles: the characters, in any order; a space is the empty cell. */
  glyphs: string
  /** A cell's width and height, in the panel's cells. */
  cell: [number, number]
  /** What colours the cells: one colour, the sea's own, or four stops from dark to bright. */
  ink: string | 'scene' | Stops
  /** Stops only: they run down the screen instead of following the brightness. */
  across: boolean
  /** Behind the ink: a colour, or the water's own, a little darker. A colour is the dark theme's: on the light one
   * the paper is the water's, and the ink is drawn dark on it. */
  paper: string | 'water'
  /** How much of the sea shows through the paper (0 to 1). */
  under: number
  /** One ink: on the light sea it is as dark as the paper was. */
  flip: boolean
  contrast: number
  /** Cells less bright than this are left empty (0 to 1). */
  cut: number
  /** The light round an animal, on the dark sea. */
  glow: number
  scanlines: number
  vignette: number
  shimmer: number
  /** How bright a wake an animal leaves behind it, and how long it lasts (0: none). */
  wake: number
  /** An old screen's bulging glass. */
  curve: number
  grain: number
  flicker: number
  /** How far each row of cells slides to and fro, in cells. */
  drift: number
}

/** What of a look is its shape, and what its colour: every key of a look is in one or the other. */
export const SHAPE_KEYS = ['shape', 'mode', 'glyphs', 'cell', 'contrast', 'cut', 'drift'] as const
export const COLOUR_KEYS = ['colour', 'ink', 'across', 'paper', 'under', 'flip', 'glow', 'scanlines', 'vignette', 'shimmer', 'wake', 'curve', 'grain', 'flicker'] as const
export type Shape = Pick<Look, (typeof SHAPE_KEYS)[number]>
export type Colour = Pick<Look, (typeof COLOUR_KEYS)[number]>

const rgb = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255]

/**
 * Writes `look` into look.wgsl's `Look` (`L`, LOOK_SIZE numbers) for a canvas `w` by `h`, cells `cw` by `ch`, `cols` by
 * `rows` of them, `count` glyphs, and a panel's cell `t`. The ink, the paper and the glow change with the theme: they go into `K`
 * (ink, paper, then 1 if they change places, 1 if the paper is the water, and the glow), for the player to mix as
 * the theme fades. Only on a change, never in a frame.
 */
export function writeLook(L: Float32Array, K: Float32Array, look: Look, w: number, h: number, cw: number, ch: number, cols: number, rows: number, count: number, t: number): void {
  const stops = Array.isArray(look.ink) ? look.ink : undefined
  const one = stops === undefined && look.ink !== 'scene'
  L.set([w, h, cw, ch, cols, rows, count, MODES.indexOf(look.mode)], 0)
  L[11] = stops !== undefined ? (look.across ? 3 : 2) : one ? 0 : 1
  L[15] = look.under
  ;(stops ?? ['#000000', '#555555', '#aaaaaa', '#ffffff']).forEach((s, i) => L.set([...rgb(s), 1], 16 + i * 4))
  L.set([look.scanlines, look.vignette, look.shimmer], 36)
  L.set([look.contrast, look.cut, 0, 0, look.curve, look.grain, look.flicker, look.drift], 40)
  // How much of the wake is left, and how far it has slid, the player says every frame. The halo reaches as far
  // whatever the cell: a little over two of the glyphs' cells (`t` pixels), taken in two strides each way.
  const stride = 1.5 * t
  L.set([look.wake, 0, 0, 0, stride / cw, stride / ch, 0, 0], 48)
  K.set([...(one ? rgb(look.ink as string) : [1, 1, 1]), ...(look.paper === 'water' ? [0, 0, 0] : rgb(look.paper)), look.flip ? 1 : 0, look.paper === 'water' ? 1 : 0, look.glow])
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
