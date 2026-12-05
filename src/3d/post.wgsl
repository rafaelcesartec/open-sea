// After the scene: the shafts of light in the water, then the picture as a screen shows it.

@group(0) @binding(5) var tS: texture_2d<f32>;
@group(0) @binding(6) var tD: texture_depth_2d;

// A different number for every pixel, evenly spread: each pixel starts its march a little further on or back.
fn jitter(p: vec2f) -> f32 {
  return fract(52.9829189 * fract(dot(p, vec2f(.06711056, .00583715))));
}

@fragment fn fsPost(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let px = vec2i(pos.xy);
  var c = textureLoad(tS, px, 0).rgb;
  if (g.sun.w > 0.) {
    // SHAFTS: sixteen samples along the pixel's ray, as far as what it hit (or the surface): at each, how much sun
    // the surface's pattern lets down there, and how much of it reaches the eye.
    let rd = ray(pos.xy);
    let near = g.right.w;
    let far = g.up.w;
    let ahead = near * far / (far - textureLoad(tD, px, 0) * (far - near));
    // The march starts where the ray goes under water.
    let dry = max(g.cam.y, 0.) / max(0. - rd.y, .001);
    let dt = clamp(ahead / dot(rd, g.fwd.xyz) - dry, 0., 60.) / 16.;
    let j = jitter(pos.xy);
    var acc = vec3f(0.);
    for (var n = 0; n < 16; n++) {
      let t = (f32(n) + j) * dt;
      let p = g.cam.xyz + rd * (dry + t);
      let q = p.xz - g.sun.xz * (p.y / g.sun.y) + g.misc.zw;
      let pat = smoothstep(.35, .8, textureSampleLevel(tW, sR, q / 19., 0.).g) * smoothstep(.2, .7, textureSampleLevel(tW, sR, q.yx / 7.3 + .3, 0.).g);
      acc += exp(KD * (p.y / g.sun.y) - SIG * t) * (.012 + pat * 5.);
    }
    // Brightest looking toward the sun: water scatters light mostly onward.
    let mu = max(dot(rd, g.sun.xyz), 0.);
    c += acc * dt * SIG * wcol() * SUNC * (.25 + 1.8 * mu * mu * mu) * g.misc.y * g.sun.w * glow();
  }
  c *= g.misc.x;
  // Bright light rolls off instead of clipping (the ACES fit), then the screen's curve.
  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), vec3f(0.), vec3f(1.));
  c = pow(c, vec3f(1. / 2.2));
  if (g.size.z > .5) {
    c = vec3f(dot(c, vec3f(.2126, .7152, .0722)));
  }
  return vec4f(c, 1.);
}
