// The scene: the water texture, the animals, and the open water behind them (the surface seen from below).

// Each animal's spine, a frame every STEPM metres from the snout back: where (x, z) and which way it swims (x, z).
@group(0) @binding(1) var<storage, read> spine: array<vec4f>;
// Each instance, 3 vec4: (its first frame, how many, its depth as y, strokes swum), (length, how far it beats up
// and down and sways side to side as shares of the length, how far its nose is tipped up in radians), (the belly's
// colour, 0).
@group(0) @binding(2) var<storage, read> beasts: array<vec4f>;

const STEPM = .0625;

// THE WATER TEXTURE, made anew each frame. It tiles: every wave below runs a whole number of times across it.
@fragment fn fsWater(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = pos.xy / 256. * TAU;
  let t = g.cam.w;
  // Caustics: three sets of crossing ripples, each bent by the one before; light gathers along their lines.
  var q = p;
  var c = 0.;
  for (var n = 0; n < 3; n++) {
    let f = f32(n);
    q = p * (f + 1.) + 1.25 * vec2f(sin(q.y + t * (.62 + .21 * f) + f * 2.1), cos(q.x + t * (.53 + .17 * f) + f * 1.3));
    c += abs(sin(q.x) * cos(q.y));
  }
  let ca = pow(clamp(1.08 - c / 3., 0., 1.), 7.);
  // The shafts' pattern: soft patches, drifting.
  let sh = .5 + .5 * sin(p.x + 1.4 * sin(p.y + t * .21) + t * .13) * sin(p.y * 2. + 1.1 * sin(p.x + t * .17) + 4. + t * .09);
  // The surface's slope: four swells.
  let s = vec2f(1., 2.) * cos(p.x + 2. * p.y + t * .9) + vec2f(2., 1.) * .8 * cos(2. * p.x + p.y + 1.7 + t * 1.1)
    + vec2f(3., 1.) * .5 * cos(3. * p.x + p.y + 4.2 + t * 1.5) + vec2f(1., 3.) * .5 * cos(p.x + 3. * p.y + 2.9 + t * 1.3);
  return vec4f(ca, sh, clamp(.5 + s * .11, vec2f(0.), vec2f(1.)));
}

// THE ANIMALS. A vertex is a place on a body (mesh.ts): `p` is metres behind the snout, to the side, up.
struct VIn {
  @location(0) p: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec4f,
  @location(3) w: vec2f,
}
struct VOut {
  @builtin(position) pos: vec4f,
  @location(0) wp: vec3f,
  @location(1) n: vec3f,
  @location(2) c: vec4f,
  @location(3) @interpolate(flat) inst: u32,
  // The normal's upward part on the body itself: the belly is below whichever way the body rolls.
  @location(4) ny: f32,
}

@vertex fn vsBeast(v: VIn, @builtin(instance_index) inst: u32) -> VOut {
  let b0 = beasts[inst * 3u];
  let b1 = beasts[inst * 3u + 1u];
  let base = u32(b0.x);
  let last = u32(b0.y) - 1u;
  // The two frames it lies between; past the last (or ahead of the first), straight on the way that one points.
  // Climbing or diving, the body tips about a point a little ahead of its middle: what is behind it drops (or
  // rises), and what is above the spine moves back (or forward).
  let u = clamp(v.p.x / b1.x, 0., 1.2);
  let wave = pow(u, 1.7) * sin(TAU * (b0.w - .75 * u));
  let up = v.p.z + b1.x * b1.y * wave + v.w.x * sin(TAU * (b0.w - v.w.y));
  let tc = cos(b1.w);
  let ts = sin(b1.w);
  let behind = v.p.x - .45 * b1.x;
  let s = .45 * b1.x + behind * tc + up * ts;
  let y = up * tc - behind * ts;
  let at = s / STEPM;
  let i0 = min(u32(max(at, 0.)), last);
  let i1 = min(i0 + 1u, last);
  let f0 = spine[base + i0];
  let f1 = spine[base + i1];
  let t = at - f32(i0);
  var dir = f0.zw;
  var mid = f0.xy - dir * (t * STEPM);
  if (i1 > i0) {
    dir = normalize(mix(f0.zw, f1.zw, t));
    mid = mix(f0.xy, f1.xy, t);
  }
  let side = vec2f(-dir.y, dir.x);
  // The stroke runs back along the body, growing toward the tail: up and down for flukes (in `up`), side to side
  // for a fish.
  let x = v.p.y + b1.x * b1.z * wave;
  var o: VOut;
  o.wp = vec3f(mid.x + side.x * x, b0.z + y, mid.y + side.y * x);
  o.pos = g.vp * vec4f(o.wp, 1.);
  // The normal's first part runs back along the body: against `dir`.
  let nb = v.n.x * tc + v.n.z * ts;
  o.n = vec3f(side.x * v.n.y - dir.x * nb, v.n.z * tc - v.n.x * ts, side.y * v.n.y - dir.y * nb);
  o.c = v.c;
  o.inst = inst;
  o.ny = v.n.z;
  return o;
}

@fragment fn fsBeast(i: VOut) -> @location(0) vec4f {
  // Fins are flat and seen from both sides: the normal faces the eye.
  var n = normalize(i.n);
  if (dot(n, i.wp - g.cam.xyz) > 0.) {
    n = n * (0. - 1.);
  }
  let belly = beasts[i.inst * 3u + 2u].rgb;
  let base = mix(i.c.rgb, belly, i.c.a * (1. - smoothstep(-.5, .15, i.ny)));
  let depth = 0. - i.wp.y;
  // Sunlight, what is left of it this deep, gathered by the surface's ripples on whatever faces up.
  let q = i.wp.xz - g.sun.xz * (i.wp.y / g.sun.y) + g.misc.zw;
  let ripple = textureSampleLevel(tW, sR, q / 3.1, 0.).r * 2.4 + textureSampleLevel(tW, sR, q.yx / 6.7 + .37, 0.).r * 1.2;
  let ca = mix(1., ripple, g.sun.w * smoothstep(-.1, .5, n.y));
  // Lit all round, most on the side toward the sun: in water the light comes from everywhere above.
  let lit = .5 + .5 * dot(n, g.sun.xyz);
  let sun = SUNC * exp(-KD * depth / g.sun.y) * lit * lit * (.25 + .75 * ca);
  // Daylight scattered by the water: most from above, a little from all round.
  let sky = wcol() * exp(-KD * depth) * (.3 + .4 * (.5 + .5 * n.y));
  return vec4f(fog(base * (sun + sky) * day(), i.wp), 1.);
}

// THE OPEN WATER behind everything: the water's own glow, from where the eye's ray goes under (every ray points
// down: the camera looks down from above).
@fragment fn fsBack(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let rd = ray(pos.xy);
  let dry = max(g.cam.y, 0.) / max(0. - rd.y, .001);
  return vec4f(inscat(g.cam.xyz + rd * dry, rd, 400.), 1.);
}
