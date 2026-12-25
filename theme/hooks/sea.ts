// The sea, on the GPU: the app plays this file by itself, so nothing is worked out in the mod and nothing is sent again.
// It is the WebGPU page's Dots look in its Current colour.
//
// FOUR STEPS A FRAME: `skins` unpacks the animals' moulds, once. `swim` steps the three animals, two texels each.
// `dots` has one texel a dot: how far the sea there is from the water, by night and by day, and the wake. The picture
// draws each dot, the only step done for every pixel. So the cost hardly grows with the screen.
//
// The arithmetic is on plain numbers, never on whole vectors: so scripts/play-theme.ts can run it without a GPU.

import {
  PI, abs, buffer, clamp, cos, dt, exp, first, floor, int, length, max, min, mix, picture, scene, shader, sin,
  size, smoothstep, sqrt, step, table, time, unsigned, values, vec2, vec4,
} from 'claude-code/shader'
import type { Buffer, vec4 as Vec4 } from 'claude-code/shader'

/** Points from a dot to the next, and points a unit swum (80 units are a metre). */
const PITCH = 7
const SCALE = 0.55
/** The moulds: places along, places out, how many. */
const ALONG = 36
const OUT = 8
const MOULDS = 11
const SLOTS = 3

// baked: scripts/build-theme.ts writes from here
// Tones, four places along a row, nine rows a mould: white, turtle, orca, manta, hammer, dolphin, tiger, humpback, squid, whaleshark, blacktip.
const moulds = table([
  [6, 119, 118, 118],
  [1910, 1910, 2166, 2166],
  [2166, 424054, 6715510, 107378806],
  [106956918, 1711278198, 1910, 1910],
  [118, 118, 118, 118],
  [119, 119, 103, 7],
  [7, 7, 7, 6],
  [6, 5, 5, 5],
  [5, 0, 0, 0],
  [0, 7, 5, 6],
  [6, 6, 70, 1127],
  [1638, 30309, 484983, 8808311],
  [7694199, 140863350, 107308918, -2040109209],
  [1986487911, 1720018791, -1996069002, 358247],
  [354151, 26215, 26486, 26486],
  [26487, 26471, 26214, 22134],
  [1654, 1655, 1655, 1638],
  [1638, 1638, 1541, 2304],
  [3, 51, 819, 819],
  [1332, 211508, 3357492, 53687092],
  [858993460, 858993460, 858981172, 820],
  [820, 820, 819, 819],
  [819, 819, 819, 821],
  [840, 873, 889, 121],
  [169, 169, 200, 199],
  [182, 4, 3, 3],
  [51, 819, 13107, 209664],
  [0, 64, 64, 1092],
  [1092, 17525, 280488, 4475048],
  [4474792, 71583400, 1128547496, 1413760136],
  [88360041, 5522503, 345156, 17476],
  [21572, 1092, 1348, 68],
  [84, 5, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [0, 0, 0, 0],
  [6715255, 6780791, 419703, 1655],
  [1911, 2167, 2167, 2167],
  [30839, 30839, 489591, 125270135],
  [125270135, 30839, 26743, 2166],
  [1910, 1926, 135, 119],
  [119, 119, 119, 7],
  [7, 7, 6, 7],
  [6, 6, 6, 6],
  [6, 6, 0, 0],
  [6, 6, 6, 134],
  [2166, 34918, 34918, 497766],
  [6788966, 89560934, 84445030, 1611171686],
  [558950, 558694, 497254, 38502],
  [38758, 38757, 34661, 34661],
  [34662, 34918, 34918, 2150],
  [2150, 2150, 2150, 118],
  [118, 118, 102, 6],
  [101, 25941, 415061, 348160],
  [6, 118, 118, 1910],
  [1910, 1910, 2166, 2166],
  [26742, 419942, 6715510, 107374710],
  [1711277926, 1910, 1910, 1910],
  [118, 118, 118, 119],
  [119, 103, 103, 7],
  [6, 6, 6, 6],
  [6, 5, 5, 5],
  [5, 5, 0, 0],
  [85, 1381, 1637, 22101],
  [22101, 26197, 353877, 5596757],
  [71591509, 71591509, 1145333333, 1145398869],
  [1140876885, 1140876885, 26197, 26197],
  [26197, 22101, 22101, 22101],
  [22101, 1637, 1637, 1637],
  [1381, 1381, 101, 101],
  [101, 101, 6, 6],
  [68, 17476, 4473924, 71582720],
  [25860, 101078276, 414724, 283652],
  [283652, 349188, 50680836, 50676740],
  [50680836, 283908, 872695045, 21765],
  [21766, 22022, 21766, 21765],
  [21764, 21765, 1029, 1285],
  [1285, 1285, 1285, 1285],
  [1285, 1285, 1285, 1285],
  [1285, 1284, 17669, 21760],
  [21760, 353792, 423424, 419328],
  [117, 1893, 2133, 30549],
  [30549, 30549, 30549, 34645],
  [34389, 362069, 5604949, 89491285],
  [1426093909, 1342208085, 2133, 1893],
  [1893, 117, 117, 117],
  [117, 102, 102, 6],
  [6, 6, 6, 6],
  [6, 4, 4, 4],
  [4, 4, 4, 0],
  [6, 103, 103, 87],
  [1671, 1671, 1927, 1911],
  [1911, 1911, 489335, 7829367],
  [125241207, 889194357, 536872581, 1669],
  [117, 118, 119, 103],
  [103, 103, 103, 7],
  [6, 6, 6, 6],
  [6, 6, 6, 6],
  [6, 6, 6, 0],
], 'int')
// The box of each mould, in points: its front and back behind the nose, and half its width.
const boxes = table([
  [0, 199, 54],
  [-2, 78, 49],
  [-2, 267, 64],
  [-1, 188, 126],
  [-7, 183, 31],
  [0, 136, 25],
  [0, 176, 38],
  [0, 463, 91],
  [0, 301, 24],
  [0, 396, 103],
  [-1, 95, 24],
])
// Who may come: mould, units a second, seconds a stroke, tenths of the body's length its tightest circle is.
const cast = table([
  [0, 62, 2.6, 6],
  [1, 48, 2.4, 5],
  [2, 120, 1.6, 5],
  [3, 76, 3, 6],
  [4, 86, 2, 6],
  [5, 140, 0.8, 3],
  [6, 74, 2.2, 6],
  [7, 110, 4, 7],
  [8, 40, 2.5, 3],
  [9, 60, 3, 4],
  [10, 100, 0.9, 6],
  [5, 140, 0.8, 3],
])
// And how it swims: percent of its length its tail sways, percent its stroke narrows it.
const swims = table([
  [5, 0],
  [0, 12],
  [0, 3],
  [1, 16],
  [5, 0],
  [0, 3],
  [5, 0],
  [0, 5],
  [3, 12],
  [5, 0],
  [5, 0],
  [0, 3],
])
// baked: to here

/** Another sea for each chat. */
const given = values({ seed: [0, 1023] })

/** 0 to 1, from two whole numbers. */
function chance(a: number, b: number): number {
  let h = int(a) + (int(b) << 13) + (int(given.seed + 0.5) << 21) + 9173
  for (let k = 0; k < 2; k++) {
    h = int(h + (h << 10))
    h ^= h >>> 6
    h = int(h + (h << 3))
    h ^= h >>> 11
    h = int(h + (h << 15))
  }
  return unsigned(h) / 4294967296
}

const skins = buffer({ size: [ALONG, OUT * MOULDS], filter: 'linear', once: true }, p => {
  const mould = floor(p.cell.y / OUT)
  const words = moulds.at(mould * 9 + floor(p.cell.x / 4))
  const tone = signedTone(words[p.cell.x % 4]!, p.cell.y - mould * OUT)
  const there = step(0.5, tone)
  return vec4(((tone - 1) / 14) * there, 0, 0, there)
})
function signedTone(word: number, out: number): number {
  return unsigned((int(word) >>> int(out * 4 + 0.5)) & 15)
}

// An animal's two texels. Lower: its nose, in points, its heading, and how it curves (radians a point). Upper: who it
// is, strokes swum, seconds it has been here, and seconds it stays.
const swim: Buffer = buffer({ size: [SLOTS, 2], float: 32, filter: 'nearest' }, p => {
  const slot = p.cell.x
  const at = swim.at(vec2(slot, 0))
  const it = swim.at(vec2(slot, 1))
  const kind = cast.at(it.x)
  const box = boxes.at(kind.x)
  const long = box.y
  const [w, h] = [size.x, size.y]
  const t = min(dt, 0.1)

  // Gone once all of it is out of view after its stay: another comes in from beyond an edge, heading in.
  const out = max(max(-at.x, at.x - w), max(-at.y, at.y - h))
  if (first || (it.z > it.w && out > long * 1.1) || out > long * 1.2 + 500) {
    const n = floor(time * 60)
    const who = slot + SLOTS * floor(chance(n, slot * 8 + 1) * 3.999)
    const body = boxes.at(cast.at(who).x).y
    const stay = 35 + 50 * chance(n, slot * 8 + 2)
    if (p.cell.y > 0.5) return vec4(who, chance(n, slot * 8 + 3) * 8, 0, stay)
    const [a, b] = [chance(n, slot * 8 + 4), chance(n, slot * 8 + 5)]
    // The first ones are here already: a chat just opened has its sea at once.
    if (first) return vec4(w * (slot + 0.3 + 0.6 * a) / SLOTS, h * (0.2 + 0.6 * b), (a + b) * 2 * PI, 0)
    const lift = (b - 0.5) * 0.8
    const y = h * (0.15 + 0.7 * a)
    return b * 97 % 1 < 0.5 ? vec4(-20, y, lift, 0) : vec4(w + 20, y, PI + lift, 0)
  }

  const pace = kind.y * SCALE * (1 + 0.18 * sin(it.z * 0.23 + slot * 2))
  if (p.cell.y > 0.5) return vec4(it.x, it.y + (t * pace) / (kind.y * SCALE * kind.z), it.z + t, it.w)

  // It wanders; near an edge it turns back in, until its stay is over: then it keeps on and out.
  const tight = 10 / (kind.w * long)
  const [fx, fy] = [cos(at.z), sin(at.z)]
  const ahead = long * 0.8
  const [ax, ay] = [at.x + fx * ahead, at.y + fy * ahead]
  const beyond = max(max(60 - ax, ax - w + 60), max(60 - ay, ay - h + 60))
  // Which side the middle of the sea is on: above 0, its left.
  const side = fx * (h / 2 - at.y) - fy * (w / 2 - at.x)
  const home = (step(0, side) * 2 - 1) * smoothstep(0, ahead, beyond) * step(it.z, it.w)
  const roam = sin(it.z * 0.31 + slot * 2.1 + it.w) * sin(it.z * 0.13 + it.w * 3) * 0.55
  const want = tight * clamp(home + roam * (1 - abs(home)), -1, 1)
  const curve = mix(want, at.w, exp(-t * 0.6))
  const heading = at.z + curve * pace * t
  return vec4(at.x + cos(heading) * pace * t, at.y + sin(heading) * pace * t, heading - floor(heading / (2 * PI)) * 2 * PI, curve)
})

/** look.wgsl's `sig`: how much there is to draw of a tone `far` from the water's. */
function sig(far: number): number {
  const l = (min(far, 1) - 0.03) / 0.97
  return clamp((l - 0.5) * 1.15 + 0.5, 0.07, 1)
}

// A dot: how full it is by night and by day, the wake, and whether the app is light.
const dots: Buffer = buffer({ scale: 1 / PITCH, float: 16, filter: 'nearest' }, p => {
  const [x, y] = [(p.cell.x + 0.5) * PITCH, (p.cell.y + 0.5) * PITCH]
  let night = 0
  let day = 0
  for (let slot = SLOTS - 1; slot >= 0; slot--) {
    const at = swim.at(vec2(slot, 0))
    const it = swim.at(vec2(slot, 1))
    const kind = cast.at(it.x)
    const box = boxes.at(kind.x)
    const how = swims.at(it.x)
    // Each place swims at its own depth, so one passes over the other: the deeper, the smaller and fainter.
    const k = 1 - 0.09 * slot
    const [rx, ry] = [(x - at.x) / k, (y - at.y) / k]
    const [fx, fy] = [cos(at.z), sin(at.z)]
    const behind = -(rx * fx + ry * fy)
    const u = behind / box.y
    // The body lies along the curve it swam, and its stroke runs down it, wider to the tail.
    const tail = max(u, 0)
    const sway = box.y * how.x * 0.012 * tail * sqrt(tail) * sin(2 * PI * (it.y - 0.75 * u))
    const wings = 1 - how.y * 0.01 * (1 + sin(2 * PI * it.y))
    const aside = abs(ry * fx - rx * fy - at.w * k * behind * behind * 0.3 - sway) / wings
    const along = (behind - box.x) / (box.y - box.x)
    const across = aside / box.z
    if (along > 0 && along < 1 && across < 1) {
      const skin = skins.sample(vec2(along, (kind.x * OUT + clamp(across * OUT, 0.5, OUT - 0.5)) / (OUT * MOULDS)))
      const there = smoothstep(0.15, 0.6, skin.a)
      const tone = skin.r / max(skin.a, 0.05)
      const clear = 1 - 0.2 * slot
      night = mix(night, sig(abs(tone - 0.098) * 2.08 * clear), there)
      day = mix(day, sig(abs(tone - 0.902) * 1.56 * clear), there)
    }
  }
  const old = dots.at(p.cell)
  // The wake breaks up as it goes, each dot at a pace of its own.
  const left = first ? 0 : old.z * exp(-dt * (0.7 + 1.6 * chance(p.cell.x, p.cell.y)))
  // The Svg underneath follows the app's mode: its corner says which.
  return vec4(night, day, max(left, max(night, day) * 0.3), step(0.5, scene.sample(vec2(0.002, 0.002)).g))
})

/** The Current colour's four stops, dark to bright. */
function ink(l: number): Vec4 {
  const t = clamp(l, 0, 1) * 3
  const [a, b, c] = [clamp(t, 0, 1), clamp(t - 1, 0, 1), clamp(t - 2, 0, 1)]
  const stop = (p: number, q: number, r: number, s: number): number => mix(mix(mix(p, q, a), r, b), s, c) / 255
  return vec4(stop(10, 28, 111, 234), stop(42, 127, 211, 252), stop(74, 196, 242, 255), 1)
}

const sea = picture(p => {
  const [cx, cy] = [floor(p.point.x / PITCH), floor(p.point.y / PITCH)]
  const dot = dots.at(vec2(cx, cy))
  const light = dot.w
  const body = mix(dot.x, dot.y, light)
  // The wake only where no body is, and never so full as to hide its outline.
  const l = body > 0.02 ? body : dot.z * 0.55 * smoothstep(0.02, 0.06, dot.z)
  const away = length(vec2(p.point.x - (cx + 0.5) * PITCH, p.point.y - (cy + 0.5) * PITCH))
  const cover = clamp((sqrt(l) * PITCH * 0.5 - away) / p.px + 0.5, 0, 1) * step(0.004, l)
  // On light paper the stops run the other way: the fullest dots the darkest.
  const c = ink(mix(l, 0.7 * (1 - l), light))
  const [qx, qy] = [p.uv.x - 0.5, p.uv.y - 0.5]
  const dim = 1 - (qx * qx + qy * qy) * mix(0.56, 0.17, light)
  const over = (paper: number, tone: number): number => mix(paper, tone * dim, cover)
  return vec4(over(mix(2, 230, light) / 255, c.r), over(mix(9, 230, light) / 255, c.g), over(mix(18, 230, light) / 255, c.b), 1)
})

export default shader({ fps: 30, passes: [skins, swim, dots, sea] })
