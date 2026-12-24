// A look: the smooth sea, already drawn, drawn again in cells. First each cell's colour (fsCells, a small target),
// then the screen (fsLook): every cell as a glyph, a dot, a brick… as full as the cell is far from the water's colour.
// Only the animals are drawn so: the water is the look's plain paper, with nothing playing over it but the light an
// animal gives off (fsLight): a halo round it, and a wake that breaks up cell by cell behind it.
// What a look is made of is in look.ts; the looks themselves, in looks.ts.

struct Look {
  // The canvas, and a cell, in pixels.
  canvas: vec4f,
  // Cells across and down; the glyphs in the atlas; what a cell is drawn as (its place in MODES, look.ts).
  grid: vec4f,
  // The ink; w: 0 that one colour, 1 the sea's own, 2 the four stops by brightness, 3 the stops down the screen.
  ink: vec4f,
  // Behind the ink; w: how much of the sea shows through it.
  paper: vec4f,
  p0: vec4f,
  p1: vec4f,
  p2: vec4f,
  p3: vec4f,
  // The water's colour; w: how light the theme is (0 dark, 1 light).
  water: vec4f,
  // Scanlines, vignette, shimmer, the sea's seconds.
  fx: vec4f,
  // Contrast; the brightness under which a cell is empty; glow.
  tone: vec4f,
  // The screen's curve, grain, flicker, and how far the rows slide (in cells).
  fx2: vec4f,
  // The wake: how bright; how much of the last frame's is left; how many cells it slid with the view, across and down.
  wake: vec4f,
  // The halo's stride, in cells, across and down.
  halo: vec4f,
}
@group(0) @binding(0) var<uniform> u: Look;
@group(0) @binding(1) var tS: texture_2d<f32>;
@group(0) @binding(2) var tC: texture_2d<f32>;
// The glyphs side by side, emptiest first, each exactly a cell in size.
@group(0) @binding(3) var tG: texture_2d<f32>;
@group(0) @binding(4) var sL: sampler;
// The light, a cell a pixel. The wake: its colour, and how bright. The halo: its colour times how bright, and that.
@group(0) @binding(5) var tW: texture_2d<f32>;
@group(0) @binding(6) var tH: texture_2d<f32>;

@vertex fn vsLook(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2. - 1., f32(v & 2u) * 2. - 1., 0., 1.);
}

// A cell's colour: the sea under it, sixteen samples of four pixels each; and how much of it an animal covers.
@fragment fn fsCells(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let o = floor(pos.xy) * u.canvas.zw;
  var c = vec4f(0.);
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      c += textureSampleLevel(tS, sL, (o + (vec2f(f32(x), f32(y)) + .5) * u.canvas.zw / 4.) / u.canvas.xy, 0.);
    }
  }
  return c / 16.;
}

fn hash(p: vec2f) -> f32 {
  var q = fract(vec3f(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// The 4 by 4 ordered thresholds: a cell is lit where its brightness passes its own.
fn bayer(c: vec2f) -> f32 {
  var m = array<f32, 16>(0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return (m[(u32(c.y) & 3u) * 4u + (u32(c.x) & 3u)] + .5) / 16.;
}

fn stops(l: f32) -> vec3f {
  let t = clamp(l, 0., 1.) * 3.;
  return mix(mix(u.p0.rgb, u.p1.rgb, clamp(t, 0., 1.)), mix(u.p2.rgb, u.p3.rgb, clamp(t - 2., 0., 1.)), clamp(t - 1., 0., 1.));
}

// How much there is to draw where the sea has colour `c`: how far it is from the water's, whichever the theme. On
// the light sea a dark animal is far from the water all over, so the same distance counts for less: counted in
// full, every cell of it would be full, and no shape would show.
fn sig(c: vec3f) -> f32 {
  let l = clamp(length(c - u.water.rgb) * mix(1.2, .9, u.water.w), 0., 1.);
  return clamp((clamp((l - u.tone.y) / (1. - u.tone.y), 0., 1.) - .5) * u.tone.x + .5, 0., 1.);
}

struct Light {
  @location(0) wake: vec4f,
  @location(1) halo: vec4f,
}
@fragment fn fsLight(@builtin(position) pos: vec4f) -> Light {
  let c = textureLoad(tC, vec2i(pos.xy), 0);
  // The last frame's wake, slid with the view, fading in each cell at a pace of its own: it breaks up as it goes.
  let from_ = (pos.xy + u.wake.zw) / u.grid.xy;
  var w = textureSampleLevel(tW, sL, from_, 0.);
  w.a *= pow(u.wake.y, mix(3., .8, hash(floor(pos.xy)))) * step(0., min(min(from_.x, from_.y), min(1. - from_.x, 1. - from_.y)));
  // As bright as the animal that leaves it, and a dark one leaves a little: never so much as to hide its outline.
  let here = c.a * mix(.1, 1., sig(c.rgb));
  if (here >= w.a) {
    w = vec4f(c.rgb, here);
  }
  var h = vec4f(0.);
  var total = 0.;
  for (var y = -2; y <= 2; y++) {
    for (var x = -2; x <= 2; x++) {
      let o = vec2f(f32(x), f32(y));
      let s = textureSampleLevel(tC, sL, (pos.xy + o * u.halo.xy) / u.grid.xy, 0.);
      let k = exp(-dot(o, o) * .6);
      h += vec4f(s.rgb, 1.) * sig(s.rgb) * s.a * k;
      total += k;
    }
  }
  return Light(w, h / total);
}

@fragment fn fsLook(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let size = u.canvas.xy;
  let cs = u.canvas.zw;
  // The glass of an old screen: the picture bulges, and ends where the glass does.
  var q = pos.xy / size - .5;
  q *= 1. + u.fx2.x * dot(q, q);
  if (max(abs(q.x), abs(q.y)) > .5) {
    return vec4f(u.paper.rgb, 1.);
  }
  var p = (q + .5) * size;
  // A current: each row of cells slides along, one way then the other. The picture under them stays where it is.
  let slide = u.fx2.w * cs.x * sin(floor(p.y / cs.y) * .9 + u.fx.w * .7);
  p.x += slide;
  let cell = floor(p / cs);
  let at = p - cell * cs;
  let under = vec2i(clamp(floor(cell + .5 - vec2f(slide / cs.x, 0.)), vec2f(0.), u.grid.xy - 1.));
  let seen = textureLoad(tC, under, 0);
  var cv = seen.rgb;
  let h = hash(cell);
  var l = sig(cv);
  // The wake, only where no animal is, as an emptier cell of the same kind.
  let stirred = textureLoad(tW, under, 0);
  let trail = stirred.a * u.wake.x * .62 * (1. - smoothstep(.05, .4, seen.a));
  let behind = trail > l;
  if (behind) {
    l = trail;
    cv = mix(u.water.rgb, stirred.rgb, trail);
  }
  // Shimmer: eight times a second some cells come out a little fuller or thinner. Empty water stays empty.
  l = clamp(l + (hash(cell + floor(u.fx.w * 8.) * vec2f(.37, .71)) - .5) * u.fx.z * .3 * step(.02, l), 0., 1.);

  var ink = u.ink.rgb;
  let back = mix(u.paper.rgb, cv, u.paper.w);
  if (u.ink.w > 2.5) {
    // The stops run down the screen, and show where an animal is; darker on light paper.
    ink = stops(pos.y / size.y + .06 * sin(pos.x / size.x * 4. + u.fx.w * .25)) * mix(1., .62, u.water.w);
  } else if (u.ink.w > 1.5) {
    // On light paper the stops run the other way: the fullest cells the darkest.
    ink = stops(mix(l, .7 * (1. - l), u.water.w));
  } else if (u.ink.w > .5) {
    // The sea's colour at full strength (how full the cell is already says how bright); on light paper, as ink.
    ink = mix(cv / max(max(cv.r, max(cv.g, cv.b)), .04) * mix(.6, 1., l), cv * .45, smoothstep(.15, .4, dot(u.paper.rgb, vec3f(.3333))));
  }

  let mode = u.grid.w;
  let edge = min(min(at.x, at.y), min(cs.x - at.x, cs.y - at.y));
  var cover = 0.;
  if (mode < .5) {
    // Glyphs: the one as full as the cell is bright.
    cover = textureLoad(tG, vec2i(vec2f(min(floor(l * u.grid.z), u.grid.z - 1.) * cs.x, 0.) + at), 0).r;
  } else if (mode < 1.5) {
    // Dots: as wide as the cell at full brightness, their area as the brightness.
    cover = clamp(sqrt(l) * cs.x * .53 - length(at - cs * .5) + .5, 0., 1.) * step(.004, l);
  } else if (mode < 2.5) {
    // Braille: two dots by four a cell, each lit by the sea right under it.
    let sub = cs / vec2f(2., 4.);
    let pip = floor(at / sub);
    let mid = (pip + .5) * sub;
    let there = max(sig(textureSampleLevel(tS, sL, (cell * cs + mid - vec2f(slide, 0.)) / size, 0.).rgb), select(0., l, behind));
    cover = step(bayer(cell * vec2f(2., 4.) + pip), there) * clamp(min(sub.x, sub.y) * .38 - length(at - mid) + .5, 0., 1.);
  } else if (mode < 3.5) {
    // Dither: one bit a cell.
    cover = step(bayer(cell), l);
  } else if (mode < 4.5) {
    // Studs: a brick, its stud lit from the top left, a seam round it. In the sea's own colours, in steps of an
    // eighth from the water's colour to the sea's, never none (a deep animal is near the water's all over); in any
    // other ink, five steps of it from the paper.
    let d = at - cs * .5;
    let r = length(d);
    let stud = cs.x * .3;
    let top = clamp(stud - r + .5, 0., 1.);
    let far = cv - u.water.rgb;
    if (u.ink.w > .5 && u.ink.w < 1.5) {
      ink = u.water.rgb + far * max(floor(length(far) * 8. + .5), 1.) / max(length(far) * 8., .01);
    } else {
      ink = mix(back, ink, max(floor(l * 5. + .5) / 5., .3));
    }
    ink *= mix(.7, 1., clamp(edge, 0., 1.));
    ink *= 1. - top * .25 * (d.x + d.y) / (stud * 1.42);
    ink *= 1. - .25 * clamp(stud + 2. - r, 0., 1.) * (1. - top) * step(0., d.x + d.y);
    cover = 1.;
  } else if (mode < 5.5) {
    // Tiles: one wherever there is an animal, a letter pressed into it; which letter goes by the tile.
    cover = clamp(edge - .5, 0., 1.) * step(.02, l) * mix(.5, 1., l);
    ink *= 1. - .4 * textureLoad(tG, vec2i(vec2f(floor(h * u.grid.z) * cs.x, 0.) + at), 0).r;
  } else {
    // Specks: one a cell, going round in it, as big as the cell is bright.
    let turn = h * 6.2832 + u.fx.w * (.5 + hash(cell + 7.));
    let f = clamp(1. - length(at - cs * .5 - cs * .15 * vec2f(cos(turn), sin(turn))) / (cs.x * (.1 + .24 * l)), 0., 1.);
    cover = clamp(f * 1.6, 0., 1.) * step(.004, l);
  }

  // The scanlines and the vignette darken the ink alone: on light paper they would draw a grey box round every cell.
  let lines = 1. - u.fx.x * .5 * (.5 + .5 * sin(pos.y * 3.14159265));
  let dim = lines * (1. - dot(q, q) * u.fx.y * mix(1.6, .5, u.water.w));
  var c = mix(back, ink * dim, cover);
  // Film: grain, the lamp wavering, a scratch now and then.
  let tick = floor(u.fx.w * 12.);
  c += (hash(pos.xy + fract(u.fx.w) * 61.7) - .5) * u.fx2.y;
  c *= 1. - u.fx2.z * .1 * hash(vec2f(tick, 3.));
  c += u.fx2.z * .12 * step(.9992, hash(vec2f(floor(pos.x / 3.), tick)));
  // All of it over the animals alone: where there is none, the plain paper. The wake goes out into it by degrees.
  c = mix(back, c, select(step(.02, l), smoothstep(.01, .14, l), behind));
  // The halo, between the marks and past the animal's edge; in the ink of that place, or the sea's colours. A hair of
  // noise, under one step of the screen's, keeps so faint a slope from showing in bands.
  let halo = textureSampleLevel(tH, sL, (p - vec2f(slide, 0.)) / (cs * u.grid.xy), 0.);
  if (u.tone.z > 0. && halo.a > .002) {
    var glow = u.ink.rgb * halo.a;
    if (u.ink.w > 2.5) {
      glow = ink * halo.a;
    } else if (u.ink.w > 1.5) {
      glow = stops(.3 + halo.a * .5) * halo.a;
    } else if (u.ink.w > .5) {
      glow = halo.rgb;
    }
    c += glow * u.tone.z * (1. - cover * .55) * lines + (hash(pos.xy) - .5) / 255.;
  }
  return vec4f(c, 1.);
}
