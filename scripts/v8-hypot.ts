// For the tests only. The port's `hyp` is Math.hypot as V8 (Chrome) computes it, and the canvas version it is compared
// with calls Math.hypot itself; Bun's engine rounds its last bit another way, so the two seas would part. This puts
// V8's own algorithm in its place: the largest taken out, the squares summed as Kahan does. hyp.test.ts holds it, and
// `hyp`, to numbers V8 itself gave.

Math.hypot = (...values: number[]): number => {
  let max = 0
  let nan = false
  for (const v of values) {
    const a = Math.abs(v)
    if (a === Infinity) return Infinity
    if (a !== a) nan = true
    else if (a > max) max = a
  }
  if (nan) return NaN
  if (max === 0) return 0
  let sum = 0
  let lost = 0
  for (const v of values) {
    const n = Math.abs(v) / max
    const summand = n * n - lost
    const next = sum + summand
    lost = next - sum - summand
    sum = next
  }
  return Math.sqrt(sum) * max
}
