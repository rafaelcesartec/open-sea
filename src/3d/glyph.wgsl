// The picture as glyphs: the scene is averaged into cells, and each cell is drawn as the glyph as dense as it is
// bright. This is the only pass at the screen's own size; everything before it is a few hundred pixels across.

struct A {
  // The canvas, and a cell, in pixels.
  canvas: vec4f,
  // Cells across and down, glyphs in the atlas, and 1 for no glyphs at all (the scene as it is).
  grid: vec4f,
  // The glyphs' colour; w: 0 that one colour, 1 the scene's own, 2 the four stops below by brightness.
  ink: vec4f,
  // Behind the glyphs; w: how much of the scene shows through instead.
  paper: vec4f,
  p0: vec4f,
  p1: vec4f,
  p2: vec4f,
  p3: vec4f,
  // Scanlines, vignette, shimmer, the seconds run.
  fx: vec4f,
  // Contrast, the brightness below which a cell is empty, glow, and 1 for round dots instead of glyphs.
  tone: vec4f,
  // The scene's brightness that counts as none and as full; z: 1 when the darker the scene, the denser the glyph
  // (by day the animals are the dark part); w: 1 when those glyphs are ink over the light scene itself.
  lv: vec4f,
}
@group(0) @binding(0) var<uniform> a: A;
@group(0) @binding(1) var tB: texture_2d<f32>;
@group(0) @binding(2) var tC: texture_2d<f32>;
// The glyphs side by side, emptiest first, each exactly a cell in size.
@group(0) @binding(3) var tG: texture_2d<f32>;
@group(0) @binding(4) var sL: sampler;

@vertex fn vsFull(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2. - 1., f32(v & 2u) * 2. - 1., 1., 1.);
}

// A cell: the 4 by 8 pixels of the scene under it, averaged.
@fragment fn fsCells(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let o = vec2i(pos.xy) * vec2i(4, 8);
  var c = vec3f(0.);
  for (var y = 0; y < 8; y++) {
    for (var x = 0; x < 4; x++) {
      c += textureLoad(tB, o + vec2i(x, y), 0).rgb;
    }
  }
  return vec4f(c / 32., 1.);
}

fn hash(p: vec2f) -> f32 {
  return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}

fn stops(l: f32) -> vec3f {
  let t = clamp(l, 0., 1.) * 3.;
  if (t < 1.) {
    return mix(a.p0.rgb, a.p1.rgb, t);
  }
  if (t < 2.) {
    return mix(a.p1.rgb, a.p2.rgb, t - 1.);
  }
  return mix(a.p2.rgb, a.p3.rgb, t - 2.);
}

@fragment fn fsGlyph(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  if (a.grid.w > .5) {
    return vec4f(textureSampleLevel(tB, sL, pos.xy / a.canvas.xy, 0.).rgb, 1.);
  }
  let cell = floor(pos.xy / a.canvas.zw);
  let cv = textureLoad(tC, vec2i(cell), 0).rgb;
  var l = clamp((dot(cv, vec3f(.2126, .7152, .0722)) - a.lv.x) / (a.lv.y - a.lv.x), 0., 1.);
  // On a light sea the glyphs are ink: the darker the scene, the denser.
  l = mix(l, 1. - l, a.lv.z);
  l = clamp((l - a.tone.y) / (1. - a.tone.y), 0., 1.);
  l = clamp((l - .5) * a.tone.x + .5, 0., 1.);
  // Shimmer: eight times a second some cells take a glyph a little denser or thinner. Empty water stays empty.
  let flick = hash(cell + floor(a.fx.w * 8.) * vec2f(.37, .71)) - .5;
  l = clamp(l + flick * a.fx.z * .3 * step(.02, l), 0., 1.);
  let inCell = pos.xy - cell * a.canvas.zw;
  var cover = 0.;
  if (a.tone.w > .5) {
    // A dot as wide as the cell at full brightness, its area as the brightness.
    let d = length(inCell - a.canvas.zw * .5);
    cover = clamp(sqrt(l) * a.canvas.z * .62 - d + .5, 0., 1.);
  } else {
    let k = min(floor(l * a.grid.z), a.grid.z - 1.);
    cover = textureLoad(tG, vec2i(vec2f(k * a.canvas.z, 0.) + inCell), 0).r;
  }
  var ink = a.ink.rgb;
  if (a.ink.w > 1.5) {
    ink = stops(l);
  } else if (a.ink.w > .5) {
    // The scene's colour at full strength: the glyph's density already says how bright it is.
    ink = mix(cv / max(max(cv.r, max(cv.g, cv.b)), .04) * mix(.6, 1., l), cv * .3, a.lv.w);
  }
  var c = mix(mix(a.paper.rgb, cv, mix(a.paper.w, 1., a.lv.w)), ink, cover);
  c += ink * l * a.tone.z * .3 * (1. - a.lv.w);
  c *= 1. - a.fx.x * .5 * (.5 + .5 * sin(pos.y * 3.14159265));
  let q = pos.xy / a.canvas.xy - .5;
  c *= 1. - dot(q, q) * a.fx.y * 1.6;
  return vec4f(c, 1.);
}
