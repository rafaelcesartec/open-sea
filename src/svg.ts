// A path without a canvas: what the animals' drawings (draw/) trace, for mosaic.ts to paint.

// Whole units where it is big (a unit is under a pixel), a tenth where it is small (an eye, a line's width).
const num = (n: number): string => String(Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n))
const finite = (...v: number[]): boolean => v.every(Number.isFinite)

/** A path being traced, as SVG path data and as flat outlines (each subpath its points, curves cut into lines, for
 * whatever samples it, mosaic.ts): what both the context's own path and a Path2D are here. */
export class SvgPath {
  parts: string[] = []
  /** Each subpath as [x0, y0, x1, y1, ...], and whether it was closed. */
  polys: number[][] = []
  closed: boolean[] = []
  protected open = false

  reset(): void {
    this.parts = []
    this.polys = []
    this.closed = []
    this.open = false
  }
  private start(x: number, y: number): void {
    this.polys.push([x, y])
    this.closed.push(false)
  }
  private to(x: number, y: number): void {
    this.polys[this.polys.length - 1]!.push(x, y)
  }
  private get here(): [number, number] {
    const p = this.polys[this.polys.length - 1]!
    return [p[p.length - 2]!, p[p.length - 1]!]
  }
  // As the canvas does, a call with a point that is not a number is left out: one NaN must not blank the shape.
  // The points are mapped once here; the private steps take them as they are.
  moveTo(x: number, y: number): void {
    if (!finite(x, y)) return
    this.mv(x, y)
  }
  lineTo(x: number, y: number): void {
    if (!finite(x, y)) return
    const [px, py] = [x, y]
    if (!this.open) return this.mv(px, py)
    this.ln(px, py)
  }
  // A curve with no point to start from starts at its first control point, as the canvas does.
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    if (!finite(cx, cy, x, y)) return
    const [qx, qy] = [cx, cy]
    const [px, py] = [x, y]
    if (!this.open) this.mv(qx, qy)
    this.qd(qx, qy, px, py)
  }
  bezierCurveTo(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    if (!finite(c1x, c1y, c2x, c2y, x, y)) return
    const [ax, ay] = [c1x, c1y]
    const [bx, by] = [c2x, c2y]
    const [px, py] = [x, y]
    if (!this.open) this.mv(ax, ay)
    this.bz(ax, ay, bx, by, px, py)
  }
  private mv(x: number, y: number): void {
    this.parts.push(`M${num(x)} ${num(y)}`)
    this.start(x, y)
    this.open = true
  }
  private ln(x: number, y: number): void {
    this.parts.push(`L${num(x)} ${num(y)}`)
    this.to(x, y)
  }
  private qd(cx: number, cy: number, x: number, y: number): void {
    this.parts.push(`Q${num(cx)} ${num(cy)} ${num(x)} ${num(y)}`)
    const [x0, y0] = this.here
    for (let i = 1; i <= 6; i += 1) {
      const t = i / 6
      const u = 1 - t
      this.to(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y)
    }
  }
  private bz(c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number): void {
    this.parts.push(`C${num(c1x)} ${num(c1y)} ${num(c2x)} ${num(c2y)} ${num(x)} ${num(y)}`)
    const [x0, y0] = this.here
    for (let i = 1; i <= 8; i += 1) {
      const t = i / 8
      const u = 1 - t
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
      this.to(a * x0 + b * c1x + c * c2x + d * x, a * y0 + b * c1y + c * c2y + d * y)
    }
  }
  /** As the canvas does: closed, and a new subpath from where this one began. */
  closePath(): void {
    this.parts.push('Z')
    if (this.polys.length === 0) return
    this.closed[this.closed.length - 1] = true
    const p = this.polys[this.polys.length - 1]!
    this.start(p[0]!, p[1]!)
  }
  arc(x: number, y: number, r: number, a0: number, a1: number, ccw = false): void {
    this.ellipse(x, y, r, r, 0, a0, a1, ccw)
  }
  /** As the canvas does: a line to its start (or a move, on a new path), then cubic curves, a quarter turn at most
   * each, so the same call always makes the same commands and a shape can move between two moments. */
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number, ccw = false): void {
    if (!finite(x, y, rx, ry, rot, a0, a1)) return
    const TAU = Math.PI * 2
    let span = a1 - a0
    if (!ccw) span = span >= TAU ? TAU : ((span % TAU) + TAU) % TAU
    else span = span <= -TAU ? -TAU : -((((-span) % TAU) + TAU) % TAU)
    const [c, s] = [Math.cos(rot), Math.sin(rot)]
    const p = (t: number): [number, number] => [x + c * rx * Math.cos(t) - s * ry * Math.sin(t), y + s * rx * Math.cos(t) + c * ry * Math.sin(t)]
    const dp = (t: number): [number, number] => [-c * rx * Math.sin(t) - s * ry * Math.cos(t), -s * rx * Math.sin(t) + c * ry * Math.cos(t)]
    this.lineTo(...p(a0))
    const n = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2) - 1e-9))
    const dt = span / n
    const k = (4 / 3) * Math.tan(dt / 4)
    for (let i = 0; i < n; i += 1) {
      const [t0, t1] = [a0 + dt * i, a0 + dt * (i + 1)]
      const [p0, p1, d0, d1] = [p(t0), p(t1), dp(t0), dp(t1)]
      this.bezierCurveTo(p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], ...p1)
    }
  }
  get d(): string {
    return this.parts.join('')
  }
}
