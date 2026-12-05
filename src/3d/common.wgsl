// What every pass of the 3D sea shares: the frame's numbers, the water texture, and how light fades in sea water.
// Metres, y up, the surface at y = 0. Written without two signs in a row (`a - -b`): the build takes the spaces out.

struct G {
  vp: mat4x4f,
  // The eye; w: the seconds run.
  cam: vec4f,
  // Across and up the view, each as long as half the view is wide or tall one metre ahead; w: near, far.
  right: vec4f,
  up: vec4f,
  // Ahead; w: from night (0) to day (1).
  fwd: vec4f,
  // Toward the sun; w: the surface's light (caustics, shafts), 0 when off.
  sun: vec4f,
  // Exposure, the shafts' strength, and how far the water has moved under a watched animal (x, z).
  misc: vec4f,
  // The scene's size in pixels; z: 1 for black and white.
  size: vec4f,
}
@group(0) @binding(0) var<uniform> g: G;
// The water texture (fsWater): r caustics, g the shafts' pattern, b a the surface's slope.
@group(0) @binding(3) var tW: texture_2d<f32>;
@group(0) @binding(4) var sR: sampler;

const TAU = 6.2831853;
// How fast light dies along a metre of water (red first), and how fast daylight dies with a metre of depth.
const SIG = vec3f(.052, .024, .019);
const KD = vec3f(.047, .023, .0165);
const SUNC = vec3f(1.7, 1.6, 1.45);

// From night to day, how brightly things in the water are lit, and how brightly the water itself glows. By night
// the water goes nearly black and what swims in it keeps its light: the animals are the bright part of a dark sea.
// By day the water glows and they are the dark shapes in it.
fn day() -> f32 {
  return mix(.9, .7, g.fwd.w);
}
fn glow() -> f32 {
  return mix(.1, 1., g.fwd.w);
}
fn wcol() -> vec3f {
  return mix(vec3f(.07, .25, .6), vec3f(.15, .55, .9), g.fwd.w);
}

// The water's own glow along `d` metres of a ray: daylight scattered toward the eye, less of it the deeper the ray
// runs. The sum along the ray has a closed form, so nothing is marched.
fn inscat(ro: vec3f, rd: vec3f, d: f32) -> vec3f {
  let a = SIG - KD * rd.y;
  let i = (1. - exp(-a * d)) / a;
  let mu = max(dot(rd, g.sun.xyz), 0.);
  let m2 = mu * mu;
  return wcol() * SIG * exp(KD * ro.y) * i * (1.15 + .35 * m2 * m2) * glow();
}

// A lit colour at `wp` as the eye sees it through the water. Only the stretch under water counts: with the eye
// above the surface, the ray's first share `dry` is air.
fn fog(c: vec3f, wp: vec3f) -> vec3f {
  let v = wp - g.cam.xyz;
  let d = length(v);
  let dry = clamp(g.cam.y / max(g.cam.y - wp.y, .001), 0., 1.);
  let wet = d * (1. - dry);
  return c * exp(-SIG * wet) + inscat(g.cam.xyz + v * dry, v / d, wet);
}

// The ray through a pixel of the scene.
fn ray(pos: vec2f) -> vec3f {
  let x = pos.x / g.size.x * 2. - 1.;
  let y = 1. - pos.y / g.size.y * 2.;
  return normalize(g.fwd.xyz + g.right.xyz * x + g.up.xyz * y);
}

// One triangle over the whole target, as far as the depth goes.
@vertex fn vsFull(@builtin(vertex_index) v: u32) -> @builtin(position) vec4f {
  return vec4f(f32((v << 1u) & 2u) * 2. - 1., f32(v & 2u) * 2. - 1., 1., 1.);
}
