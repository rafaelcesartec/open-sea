// src/school.ts
var TURN = 7;
var EASE = 6;
var DART = 14;
var CAUGHT = 0.8;
var CALM = 1.1;
function stepSchool(s, animals, dt, random) {
  const k = KINDS[s.kind];
  const fish = s.fish;
  if (fish.length === 0)
    return;
  const bl = k.length;
  const near = bl * 0.8;
  const along = bl * 2.5;
  const around = bl * 3;
  const { x: cx, y: cy } = middleOf(fish);
  const threats = [];
  for (const o of animals) {
    if (o === s || KINDS[o.kind].plan === "school")
      continue;
    const ko = KINDS[o.kind];
    if (Math.hypot(o.x - cx, o.y - cy) > ko.length * 1.3 + 500)
      continue;
    for (const c of discsOf(o))
      threats.push({ x: c.x, y: c.y, r: c.r + bl * 1.5, depth: o.depth });
    threats.push({ x: o.x + Math.cos(o.heading) * o.speed * 0.5, y: o.y + Math.sin(o.heading) * o.speed * 0.5, r: ko.reach * 0.7 + bl * 2, depth: o.depth });
  }
  if (Math.hypot(s.x - cx, s.y - cy) > bl * 5) {
    s.pace = Math.min(s.pace, 0.6);
    s.paceFor = 0.3;
  }
  const cruise = Math.max(s.speed, k.speed * 0.6);
  const next = fish.map((f) => {
    let sx = 0;
    let sy = 0;
    let ax = 0;
    let ay = 0;
    let n = 0;
    let mx = 0;
    let my = 0;
    let m = 0;
    let caught = 0;
    for (const g of fish) {
      if (g === f)
        continue;
      const dx = g.x - f.x;
      const dy = g.y - f.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > around * around)
        continue;
      mx += g.x;
      my += g.y;
      m += 1;
      if (d2 > along * along)
        continue;
      ax += g.vx;
      ay += g.vy;
      n += 1;
      if (g.alarm > caught)
        caught = g.alarm;
      if (d2 > near * near || d2 === 0)
        continue;
      const d = Math.sqrt(d2);
      sx -= dx / d * (1 - d / near);
      sy -= dy / d * (1 - d / near);
    }
    let wx = 0;
    let wy = 0;
    if (n > 0) {
      const a = Math.hypot(ax, ay) || 1;
      wx += ax / a * 1;
      wy += ay / a * 1;
    }
    if (m > 0) {
      const tx = mx / m - f.x;
      const ty = my / m - f.y;
      const t = Math.hypot(tx, ty) || 1;
      wx += tx / t * 0.35;
      wy += ty / t * 0.35;
    }
    wx += sx * 2.2;
    wy += sy * 2.2;
    const lx = s.x - f.x;
    const ly = s.y - f.y;
    const l = Math.hypot(lx, ly) || 1;
    const stray = Math.min(1.6, Math.max(0, (l - bl * 1.2) / (bl * 3)));
    wx += Math.cos(s.heading) * 0.45 + lx / l * stray;
    wy += Math.sin(s.heading) * 0.45 + ly / l * stray;
    let fear = 0;
    const fd = fishDepth(s, f);
    for (const c of threats) {
      if (Math.abs(fd - c.depth) >= APART)
        continue;
      const dx = f.x - c.x;
      const dy = f.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= c.r)
        continue;
      const push = 1 - d / c.r;
      wx += dx / d * push * 6;
      wy += dy / d * push * 6;
      fear = Math.max(fear, push);
    }
    const fright = Math.max(fear, caught * CAUGHT);
    const alarm = fright > f.alarm ? f.alarm + (fright - f.alarm) * Math.min(1, dt * 14) : Math.max(fright, f.alarm - CALM * dt);
    const heading = Math.atan2(f.vy, f.vx);
    const want = Math.atan2(wy, wx);
    const round = Math.max(-TURN, Math.min(TURN, turnTo(heading, want) * (EASE + DART * alarm)));
    const turn = (f.turn + (round - f.turn) * Math.min(1, dt * (40 + 30 * alarm))) * dt;
    const beat = 1 + 0.08 * Math.sin(f.swum / (bl * 1.7) + f.deep * 60);
    const target = cruise * (1 + alarm * (k.sprint - 1)) * beat * (0.95 + random() * 0.1);
    const was = Math.hypot(f.vx, f.vy);
    const speed = was + (target - was) * Math.min(1, dt * (target > was ? 6 : 1.5));
    const h = heading + turn;
    const vx = Math.cos(h) * speed;
    const vy = Math.sin(h) * speed;
    return { x: f.x + vx * dt, y: f.y + vy * dt, vx, vy, swum: f.swum + speed * dt, turn: turn / dt, deep: f.deep, alarm };
  });
  s.fish = next;
}

// src/sim.ts
var M = 80;
var shark = { plan: "shark", trunk: 0.8, sway: 0.05, surge: 0, whim: 1, stay: [30, 90] };
var cetacean = { plan: "cetacean", widest: 0, snout: 0, fin: 0, trunk: 0.9, sway: 0.004, surge: 0, stay: [25, 80] };
var KINDS = [
  { ...shark, name: "white", length: 4.5 * M, girth: 40, widest: 0.33, snout: 0.62, fin: 83, reach: 125, speed: 62, beat: 2.6, turn: 0.6, sprint: 2.3, prey: ["blacktip", "dolphin", "turtle"], levels: [1, 2, 3] },
  { ...shark, name: "hammer", length: 4 * M, girth: 24, widest: 0.34, snout: 0.5, fin: 44, reach: 80, speed: 86, beat: 2, turn: 0.6, sprint: 2.3, hammer: true, prey: ["blacktip", "jacks"], levels: [2, 3] },
  { ...shark, name: "tiger", length: 3.8 * M, girth: 27, widest: 0.3, snout: 0.5, fin: 53, reach: 85, speed: 74, beat: 2.2, turn: 0.6, sprint: 2.3, prey: ["turtle", "blacktip", "jacks"], levels: [1, 2, 3] },
  { ...shark, name: "blacktip", length: 1.6 * M, girth: 10, widest: 0.32, snout: 0.6, fin: 23, reach: 36, speed: 100, beat: 0.9, turn: 0.6, sprint: 2.3, whim: 1.3, prey: [], levels: [1, 2] },
  { ...cetacean, name: "blue", length: 24 * M, girth: 0.06 * 24 * M, profile: [[0, 0.45], [0.05, 0.78], [0.15, 0.93], [0.35, 1], [0.6, 0.82], [0.8, 0.42], [0.9, 0.18]], reach: 330, speed: 128, beat: 6, turn: 0.8, sprint: 1.4, whim: 0.2, stay: [4, 14], prey: [], levels: [1, 2] },
  { ...cetacean, name: "orca", length: 7 * M, girth: 0.09 * 7 * M, profile: [[0, 0.4], [0.06, 0.8], [0.25, 1], [0.5, 0.9], [0.75, 0.45], [0.9, 0.17]], reach: 135, speed: 120, beat: 1.6, turn: 0.45, sprint: 2.5, whim: 1.2, prey: ["white", "tiger", "hammer", "blacktip", "dolphin", "manta"], levels: [1, 2] },
  { ...cetacean, name: "dolphin", length: 2.7 * M, girth: 0.093 * 2.7 * M, profile: [[0, 0.1], [0.05, 0.28], [0.09, 0.6], [0.3, 1], [0.55, 0.85], [0.78, 0.38], [0.9, 0.15]], reach: 50, speed: 140, beat: 0.8, turn: 0.3, sprint: 2.5, whim: 2.5, prey: ["jacks"], levels: [1, 2] },
  { name: "turtle", plan: "turtle", length: 1.2 * M, girth: 32, widest: 0, snout: 0, fin: 0, profile: [[0, 0.25], [0.1, 0.32], [0.17, 0.8], [0.42, 1], [0.7, 0.75], [0.88, 0.3], [1, 0.05]], reach: 64, speed: 48, beat: 2.4, turn: 0.5, trunk: 1, sway: 0, surge: 0.35, sprint: 3, whim: 0.8, stay: [30, 80], prey: [], levels: [1, 2] },
  { name: "manta", plan: "ray", length: 4.1 * M, girth: 2.75 * M, widest: 0, snout: 0, fin: 0, profile: [[0, 0.4], [0.06, 0.45], [0.33, 1], [0.58, 0.12], [0.63, 0.04], [1, 0.02]], reach: 2.75 * M + 10, speed: 76, beat: 3, turn: 0.6, trunk: 1, sway: 0.01, surge: 0.12, sprint: 1.7, whim: 0.7, stay: [30, 80], prey: [], levels: [1, 2] },
  { name: "squid", plan: "squid", length: 8 * M, girth: 22, widest: 0, snout: 0, fin: 0, profile: [[0, 0.35], [0.03, 1.1], [0.07, 0.8], [0.15, 1], [0.25, 0.9], [0.3, 1.05], [0.36, 0.85], [0.45, 1], [0.52, 0.5], [0.6, 0.18], [1, 0.12]], reach: 42, speed: 40, beat: 2.5, turn: 0.3, trunk: 1, sway: 0.03, surge: 0.6, sprint: 2.5, whim: 0.5, stay: [25, 60], prey: [], levels: [2, 3] },
  { name: "jacks", plan: "school", length: 0.6 * M, girth: 4, widest: 0, snout: 0, fin: 0, reach: 260, speed: 55, beat: 0.5, turn: 3.5, trunk: 1, sway: 0.1, surge: 0, sprint: 3, whim: 1, stay: [30, 70], prey: [], levels: [1, 2] },
  { ...shark, name: "whaleshark", length: 12 * M, girth: 125, widest: 0.3, snout: 0.3, fin: 170, reach: 260, speed: 60, beat: 3, turn: 0.4, sprint: 1.6, whim: 0.3, stay: [40, 90], prey: [], levels: [1, 2] },
  { ...cetacean, name: "humpback", length: 15 * M, girth: 0.1 * 15 * M, reach: 0.2 * 15 * M + 10, speed: 110, beat: 4, turn: 0.7, sprint: 1.6, whim: 0.4, stay: [15, 50], prey: [], levels: [1, 2] }
];
var STEP = 10;
var clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
var turnTo = (heading, target) => {
  let d = (target - heading) % (Math.PI * 2);
  if (d > Math.PI)
    d -= Math.PI * 2;
  if (d < -Math.PI)
    d += Math.PI * 2;
  return d;
};
function half(k, behind) {
  const u = behind / k.length;
  if (k.profile !== undefined) {
    const p = k.profile;
    let i = 1;
    while (i < p.length - 1 && p[i][0] < u)
      i += 1;
    const [u0, w0] = p[i - 1];
    const [u1, w1] = p[i];
    return Math.max(1, k.girth * (w0 + (w1 - w0) * clamp((u - u0) / (u1 - u0 || 1), 0, 1)));
  }
  if (u < k.widest) {
    const x = u / k.widest;
    if (k.hammer === true)
      return k.girth * (0.62 + 0.38 * Math.sin(x * Math.PI / 2));
    return k.girth * Math.pow(1 - (1 - x) * (1 - x), k.snout);
  }
  const t = Math.min(1, (u - k.widest) / (k.trunk - k.widest));
  return Math.max(1.5, k.girth * (0.11 + 0.89 * Math.pow(1 - t, 1.6)));
}
var strokes = (a) => a.swum / (KINDS[a.kind].speed * KINDS[a.kind].beat);
function poseOf(a) {
  const k = KINDS[a.kind];
  return { x: a.x, y: a.y, fx: Math.cos(a.heading), fy: Math.sin(a.heading), w: half(k, 0), u: 0 };
}
function spineOf(a) {
  const k = KINDS[a.kind];
  const frames = [];
  const phase = strokes(a);
  const spine = k.length * k.trunk;
  const effort = Math.max(0.75, Math.min(1.45, 0.6 + 0.4 * a.speed / k.speed));
  let p = a;
  let i = 0;
  let b = a.trail[0];
  let span = b === undefined ? 0 : Math.hypot(p.x - b.x, p.y - b.y);
  let into = 0;
  for (let behind = 0;behind <= spine + 0.01; behind += STEP / 2) {
    while (b !== undefined && into > span) {
      into -= span;
      p = b;
      i += 1;
      b = a.trail[i];
      span = b === undefined ? 0 : Math.hypot(p.x - b.x, p.y - b.y);
    }
    if (b === undefined || span === 0)
      break;
    const fx = (p.x - b.x) / span;
    const fy = (p.y - b.y) / span;
    const u = behind / k.length;
    const sway = k.length * k.sway * effort * Math.pow(u, 1.7) * Math.sin(2 * Math.PI * (phase - 0.75 * u));
    frames.push({ x: p.x - fx * into - fy * sway, y: p.y - fy * into + fx * sway, fx, fy, w: half(k, behind), u });
    into += STEP / 2;
  }
  return frames;
}
function discsOf(a) {
  const k = KINDS[a.kind];
  if (k.plan === "school")
    return a.fish.map((f) => ({ x: f.x, y: f.y, r: k.length }));
  const frames = spineOf(a);
  const discs = frames.filter((_, i) => i % 4 === 0).map((f) => ({ x: f.x, y: f.y, r: Math.max(4, f.w) }));
  const widest = frames.reduce((best, f) => f.w > best.w ? f : best, frames[0] ?? poseOf(a));
  discs.push({ x: widest.x, y: widest.y, r: k.reach });
  const last = frames.at(-1);
  if (last !== undefined && k.trunk < 1)
    discs.push({ x: last.x - last.fx * k.length * (1 - k.trunk) * 0.6, y: last.y - last.fy * k.length * (1 - k.trunk) * 0.6, r: k.length * (1 - k.trunk) * 0.6 });
  return discs;
}
function middleOf(fish) {
  let x = 0;
  let y = 0;
  for (const f of fish) {
    x += f.x;
    y += f.y;
  }
  return { x: x / fish.length, y: y / fish.length };
}
function tailOf(a) {
  if (a.fish.length > 0)
    return middleOf(a.fish);
  const k = KINDS[a.kind];
  let behind = 0;
  let last = a;
  for (const p of a.trail) {
    behind += Math.hypot(p.x - last.x, p.y - last.y);
    last = p;
    if (behind >= k.length * k.trunk)
      break;
  }
  return last;
}
function createSea(w, h) {
  return { w, h, animals: [], next: 0, gone: -1, atOnce: 4, allowed: new Set(KINDS.map((_, i) => i)) };
}
var depthOf = (level) => (level - 1) / 2;
var sizeOf = (depth) => 1 - 0.2 * depth;
var deepIn = (k, random) => depthOf(k.levels[Math.floor(random() * k.levels.length)]);
var APART = 0.25;
var apart = (a, b) => Math.abs(a.depth - b.depth) >= APART;
var fishDepth = (a, f) => Math.min(1, Math.max(0, a.depth + f.deep));
function make(kind, x, y, heading, to, random) {
  const k = KINDS[kind];
  const trail = [];
  for (let back = STEP;back <= k.length * 1.25; back += STEP)
    trail.push({ x: x - Math.cos(heading) * back, y: y - Math.sin(heading) * back });
  const a = { kind, x, y, heading, curve: 0, speed: k.speed, pace: 1, paceFor: 0, tight: 0, way: 0, wayFrom: 0, mode: "enter", modeFor: 0, prey: undefined, rest: 8 + random() * 12, to, stay: k.stay[0] + random() * (k.stay[1] - k.stay[0]), age: 0, seen: false, swum: random() * 500, trail, fish: [], depth: deepIn(k, random), dive: deepIn(k, random) };
  if (k.plan === "school") {
    for (let i = 0;i < 160; i += 1) {
      const back = Math.sqrt(random()) * 380;
      const side = (random() - 0.5) * 320;
      a.fish.push({ x: x - Math.cos(heading) * back - Math.sin(heading) * side, y: y - Math.sin(heading) * back + Math.cos(heading) * side, vx: Math.cos(heading) * k.speed, vy: Math.sin(heading) * k.speed, swum: random() * 50, turn: 0, deep: (random() * 2 - 1) * 0.3, alarm: 0 });
    }
  }
  return a;
}
function arrive(sea, random) {
  const here = new Set(sea.animals.map((a) => a.kind));
  const open = KINDS.map((_, i) => i).filter((i) => sea.allowed.has(i) && !here.has(i));
  const kinds = open.length > 1 ? open.filter((i) => i !== sea.gone) : open;
  const kind = kinds[Math.floor(random() * kinds.length)];
  if (kind === undefined)
    return;
  const k = KINDS[kind];
  const others = sea.animals.filter((o) => KINDS[o.kind].plan !== "school").map((o) => ({ o, discs: discsOf(o) }));
  for (let tries = 0;tries < 8; tries += 1) {
    const edge = Math.floor(random() * 4);
    const along = 0.1 + random() * 0.8;
    const off = 20 + k.reach + random() * 120;
    const x = edge === 0 ? -off : edge === 1 ? sea.w + off : along * sea.w;
    const y = edge === 2 ? -off : edge === 3 ? sea.h + off : along * sea.h;
    const to = { x: sea.w * (0.2 + random() * 0.6), y: sea.h * (0.2 + random() * 0.6) };
    const heading = Math.atan2(to.y - y, to.x - x);
    const path = [];
    for (let d = -k.length;d <= k.length; d += 40)
      path.push({ x: x + Math.cos(heading) * d, y: y + Math.sin(heading) * d });
    const clear = others.every(({ o, discs }) => discs.every((c) => path.every((p) => Math.hypot(p.x - c.x, p.y - c.y) > c.r + k.reach + KINDS[o.kind].reach * 0.5)));
    if (!clear)
      continue;
    const a = make(kind, x, y, heading, to, random);
    sea.animals.push(a);
    sea.next = 2 + random() * 5;
    return;
  }
  sea.next = 0.5;
}
function stepSea(sea, dt, tile, random = Math.random) {
  const inView = (p, margin) => p.x > -margin && p.x < sea.w + margin && p.y > -margin && p.y < sea.h + margin;
  sea.animals = sea.animals.filter((a) => {
    a.age += dt;
    const discs = discsOf(a);
    if (!a.seen && discs.some((c) => inView(c, -c.r * 0.5)))
      a.seen = true;
    const gone = a.stay < Infinity && (a.seen && discs.every((c) => !inView(c, c.r + tile)) || !a.seen && a.age > 40);
    if (gone) {
      sea.gone = a.kind;
      for (const o of sea.animals)
        if (o.prey === a)
          o.prey = undefined;
    }
    return !gone;
  });
  sea.next -= dt;
  if (sea.animals.length < sea.atOnce && sea.next <= 0)
    arrive(sea, random);
  for (const s of sea.animals) {
    const k = KINDS[s.kind];
    const step = Math.max(1, s.speed * dt);
    const tightest = k.length * k.turn;
    const before = s.curve;
    const steer = (to) => {
      s.curve = turnTo(s.heading, Math.atan2(to.y - s.y, to.x - s.x)) / Math.max(k.length * 0.5, tightest * 0.5);
    };
    s.modeFor -= dt;
    s.paceFor -= dt;
    s.rest -= dt;
    s.stay -= dt;
    if (s.paceFor <= 0)
      s.pace = 1;
    const chaser = sea.animals.find((o) => o.mode === "chase" && o.prey === s);
    if (chaser !== undefined) {
      const away = Math.atan2(s.y - chaser.y, s.x - chaser.x);
      steer({ x: s.x + Math.cos(away) * 300, y: s.y + Math.sin(away) * 300 });
      s.pace = k.sprint;
      s.paceFor = 0.6;
      if (s.mode === "chase")
        s.prey = undefined;
      if (s.mode !== "leave")
        s.mode = "roam";
    } else if (s.mode === "chase") {
      const prey = s.prey;
      const tail = prey === undefined ? undefined : tailOf(prey);
      const far = tail === undefined ? Infinity : Math.hypot(tail.x - s.x, tail.y - s.y);
      if (prey === undefined || tail === undefined || s.modeFor <= 0 || far > 760 || !inView(prey, 60)) {
        s.mode = "roam";
        s.prey = undefined;
        s.rest = 18 + random() * 17;
        s.pace = 0.65;
        s.paceFor = 3;
      } else {
        steer(tail);
        const top = 1 + (k.sprint - 1) * 0.6;
        s.pace = far < k.length * 0.5 + 60 ? Math.min(top, prey.speed / k.speed * 0.97) : top;
        s.paceFor = 0.3;
      }
    } else if (s.mode === "leave") {
      s.curve *= 0.98;
    } else if (s.mode === "enter" || s.mode === "return") {
      steer(s.to);
      if (s.x > 160 && s.x < sea.w - 160 && s.y > 140 && s.y < sea.h - 140)
        s.mode = "roam";
    } else if (s.stay <= 0) {
      s.mode = "leave";
    } else if (!inView(s, 110)) {
      s.mode = "return";
      s.to = { x: sea.w * (0.15 + random() * 0.7), y: sea.h * (0.2 + random() * 0.6) };
    } else {
      if (s.tight > 0) {
        s.tight -= step;
      } else {
        const scale = step / 20;
        s.curve = clamp(s.curve * Math.pow(0.9, scale) + (random() - 0.5) * 0.65 * Math.sqrt(scale) / tightest, -0.8 / tightest, 0.8 / tightest);
        if (random() < 0.007 * scale * k.whim) {
          s.curve = (random() < 0.5 ? -1 : 1) / tightest;
          s.tight = k.length * (0.5 + random());
        }
      }
      if (s.paceFor <= 0) {
        const roll = random();
        if (roll < 0.07 * dt * k.whim) {
          s.pace = 1 + (k.sprint - 1) * (0.5 + random() * 0.5);
          s.paceFor = 1.5 + random() * 1.5;
        } else if (roll < 0.1 * dt * k.whim) {
          s.pace = 0.65;
          s.paceFor = 3 + random() * 2;
        }
      }
      if (s.rest <= 0 && inView(s, 0)) {
        for (const prey of sea.animals) {
          if (!k.prey.includes(KINDS[prey.kind].name))
            continue;
          const far = Math.hypot(prey.x - s.x, prey.y - s.y);
          const off = Math.abs(turnTo(s.heading, Math.atan2(prey.y - s.y, prey.x - s.x)));
          if (far < 560 && far > k.length * 0.5 + 100 && off < 1 && Math.abs(turnTo(s.heading, prey.heading)) < 1 && inView(prey, -40) && !sea.animals.some((c) => c.mode === "chase" && c.prey === prey) && random() < 0.8 * dt) {
            s.mode = "chase";
            s.prey = prey;
            s.modeFor = 4 + random() * 3;
            break;
          }
        }
      }
    }
    const hx = Math.cos(s.heading);
    const hy = Math.sin(s.heading);
    const v = Math.max(s.speed, 1);
    const horizon = Math.max(4, k.length * 1.5 / v);
    let lo = Infinity;
    let hi = -Infinity;
    let first = Infinity;
    let clearBy = 0;
    let intoBody = false;
    let giant = false;
    for (const other of sea.animals) {
      const ko = KINDS[other.kind];
      if (other === s || k.plan === "school" || ko.plan === "school" || s.mode === "chase" && s.prey === other || ko.length < k.length * 0.3 || apart(s, other))
        continue;
      const big = ko.length > k.length * 2.5;
      const room = k.reach + ko.reach + tile;
      const vo = Math.max(other.speed, 1);
      const pad = room / v;
      const held = (px, py, from, until) => {
        const rx = px - s.x;
        const ry = py - s.y;
        const along = rx * hx + ry * hy;
        const across = ry * hx - rx * hy;
        const t = Math.max(0, along) / v;
        if (Math.abs(across) >= room || along < -room || t > horizon || t < from - pad || t > until + pad)
          return;
        lo = Math.min(lo, across - room);
        hi = Math.max(hi, across + room);
        first = Math.min(first, t);
        clearBy = Math.max(clearBy, until + pad);
        if (from === 0 && t > 0.3 && ko.length >= k.length * 0.8)
          intoBody = true;
        if (big)
          giant = true;
      };
      for (let ahead = 20;ahead <= vo * horizon; ahead += 20) {
        held(other.x + Math.cos(other.heading) * ahead, other.y + Math.sin(other.heading) * ahead, ahead / vo, (ahead + ko.length) / vo);
      }
      held(other.x, other.y, 0, ko.length / vo);
      let behind = 0;
      let since = 0;
      let last = other;
      for (const p of other.trail) {
        const d = Math.hypot(p.x - last.x, p.y - last.y);
        behind += d;
        since += d;
        last = p;
        if (behind > ko.length)
          break;
        if (since < 20)
          continue;
        since = 0;
        held(p.x, p.y, 0, (ko.length - behind) / vo);
      }
    }
    if (lo < 0 && hi > 0) {
      if (s.way === 0) {
        s.way = hi < -lo ? 1 : -1;
        s.wayFrom = s.heading;
      }
      const shift = s.way > 0 ? hi : lo;
      const swerve = Math.atan2(shift / Math.max(first, 0.8), v);
      const fair = giant ? 1.4 : 0.8;
      const off = turnTo(s.wayFrom, s.heading) * s.way;
      s.curve = off > fair ? 0 : clamp(swerve, -0.6, 0.6) / Math.max(k.length * 0.35, tightest * 0.6);
      s.tight = 0;
      if (giant && chaser === undefined) {
        s.pace = Math.max(s.pace, Math.min(k.sprint, 1.8));
        s.paceFor = 0.5;
      } else if ((Math.abs(swerve) > 0.6 || off > fair) && intoBody && chaser === undefined && s.mode !== "chase") {
        s.pace = clamp(first / clearBy, 0.35, 1);
        s.paceFor = 0.3;
      }
    } else {
      s.way = 0;
    }
    if (random() < 0.04 * dt)
      s.dive = deepIn(k, random);
    if (s.mode === "chase" && s.prey !== undefined)
      s.dive = s.prey.depth;
    s.depth += clamp(s.dive - s.depth, -0.1 * dt, 0.1 * dt);
    const want = k.speed * s.pace;
    s.speed += (want - s.speed) * (1 - Math.exp(-dt / (want > s.speed ? 0.3 : 1)));
    const ease = s.speed * dt / (tightest * Math.max(k.length * 0.15, tightest * 0.3));
    s.curve = clamp(before + clamp(s.curve - before, -ease, ease), -1 / tightest, 1 / tightest);
    const go = s.speed * dt * (1 + k.surge * Math.sin(2 * Math.PI * strokes(s)));
    s.trail.unshift({ x: s.x, y: s.y });
    s.heading += s.curve * go;
    s.x += Math.cos(s.heading) * go;
    s.y += Math.sin(s.heading) * go;
    s.swum += go;
    let length = 0;
    for (let i = 1;i < s.trail.length; i += 1) {
      length += Math.hypot(s.trail[i].x - s.trail[i - 1].x, s.trail[i].y - s.trail[i - 1].y);
      if (length > k.length * 1.25) {
        s.trail.length = i + 1;
        break;
      }
    }
    if (k.plan === "school")
      stepSchool(s, sea.animals, dt, random);
  }
}

// src/draw/common.ts
var EYE = "#1d1f22";
var at = (f, along, out) => [f.x + f.fx * along - f.fy * out, f.y + f.fy * along + f.fx * out];
function outline(ctx, frames, share) {
  ctx.beginPath();
  frames.forEach((f, i) => {
    const [x, y] = at(f, 0, f.w * share);
    if (i === 0)
      ctx.moveTo(x, y);
    else
      ctx.lineTo(x, y);
  });
  for (let i = frames.length - 1;i >= 0; i -= 1) {
    const [x, y] = at(frames[i], 0, -frames[i].w * share);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}
var near = (frames, u) => frames.reduce((best, f) => Math.abs(f.u - u) < Math.abs(best.u - u) ? f : best);

// src/draw/cetacean.ts
var STEP2 = 5;
var WHITE = "#e6e8e6";
function smooth(knots) {
  const h = knots.slice(1).map((k, i) => k[0] - knots[i][0]);
  const s = knots.slice(1).map((k, i) => (k[1] - knots[i][1]) / h[i]);
  const m = knots.map((_, i) => {
    if (i === 0)
      return s[0];
    if (i === knots.length - 1)
      return s[i - 1];
    const [s0, s1, h0, h1] = [s[i - 1], s[i], h[i - 1], h[i]];
    return s0 * s1 <= 0 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / s0 + (h1 + 2 * h0) / s1);
  });
  return (x) => {
    let i = 0;
    while (i < knots.length - 2 && x > knots[i + 1][0])
      i += 1;
    const [x0, y0] = knots[i];
    const y1 = knots[i + 1][1];
    const t = Math.min(1, Math.max(0, (x - x0) / h[i]));
    const [t2, t3] = [t * t, t * t * t];
    const [hi, m0, m1] = [h[i], m[i], m[i + 1]];
    return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * hi * m0 + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * hi * m1;
  };
}
function extend(frames, to) {
  const line = [...frames];
  const last = line[line.length - 1];
  const gap = Math.min(8, line.length - 1);
  const before = line[line.length - 1 - gap];
  const turn = Math.atan2(before.fx * last.fy - before.fy * last.fx, before.fx * last.fx + before.fy * last.fy) / gap;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  let p = last;
  while (line.length * STEP2 < to) {
    p = { x: p.x - p.fx * STEP2, y: p.y - p.fy * STEP2, fx: p.fx * c - p.fy * s, fy: p.fx * s + p.fy * c, w: 0, u: 0 };
    line.push(p);
  }
  return line;
}
var bend = (back, front) => Math.atan2(back.fx * front.fy - back.fy * front.fx, back.fx * front.fx + back.fy * front.fy);
function bez(path, [p0, c1, c2, p1, c3, c4, p2]) {
  path.moveTo(...p0);
  path.bezierCurveTo(...c1, ...c2, ...p1);
  path.bezierCurveTo(...c3, ...c4, ...p2);
  path.closePath();
}
function blob(ctx, x, y, rx, ry, rot) {
  ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}
var mirror = (pts) => pts.map(([u, v]) => [u, -v]);
var TIERS = [
  { n: 36, r: [60, 130], long: [1.2, 2], alpha: 0.11, dark: 0.5 },
  { n: 200, r: [14, 34], long: [1.3, 2.4], alpha: 0.2, dark: 0.45 },
  { n: 280, r: [4, 9], long: [1.1, 2.2], alpha: 0.24, dark: 0.2 }
];
var MOTTLE = (() => {
  let seed = 11;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  return TIERS.map((t) => Array.from({ length: t.n }, () => ({
    u: 0.02 + rand() * 0.93,
    v: (rand() * 2 - 1) * 1.05,
    r: t.r[0] + rand() * (t.r[1] - t.r[0]),
    long: t.long[0] + rand() * (t.long[1] - t.long[0]),
    dark: rand() < t.dark
  })));
})();
var FLUKE_MOTTLE = Array.from({ length: 30 }, (_, i) => ({
  x: 0.002 + i * 7 % 11 * 0.0055,
  y: (i * 13 % 17 / 8 - 1) * 0.12,
  r: i % 3 === 0 ? 20 : 8,
  dark: i % 4 === 0
}));
function paintBlue(ctx, b) {
  const L = b.L;
  ctx.fillStyle = "#5a7385";
  ctx.fill(b.strip(0.03, 0.9, -0.6, 0.6, 0.06));
  ctx.save();
  ctx.clip(b.body);
  ctx.lineWidth = 70;
  ctx.strokeStyle = "rgba(30,46,60,.2)";
  ctx.stroke(b.body);
  TIERS.forEach((tier, i) => {
    const spots = MOTTLE[i].map((m) => {
      const p = b.pose(m.u * L);
      const [x, y] = at(p, 0, m.v * p.w);
      return { x, y, rx: m.r * m.long, ry: m.r, rot: Math.atan2(p.fy, p.fx), dark: m.dark };
    });
    const layers = i < 2 ? [1, 0.66, 0.33] : [1];
    for (const dark of [false, true]) {
      const a = tier.alpha / layers.length;
      ctx.fillStyle = dark ? `rgba(62,84,100,${a * 1.3})` : `rgba(128,150,165,${a})`;
      for (const grow of layers) {
        ctx.beginPath();
        for (const m of spots)
          if (m.dark === dark)
            blob(ctx, m.x, m.y, m.rx * grow, m.ry * grow, m.rot);
        ctx.fill();
      }
    }
  });
  ctx.restore();
  ctx.save();
  ctx.clip(b.flukes);
  for (const dark of [false, true]) {
    ctx.beginPath();
    for (const m of FLUKE_MOTTLE) {
      if (m.dark !== dark)
        continue;
      const [x, y] = b.fluke(m.x, m.y);
      blob(ctx, x, y, m.r * 1.6, m.r, 0);
    }
    ctx.fillStyle = dark ? "rgba(62,84,100,.22)" : "rgba(128,150,165,.22)";
    ctx.fill();
  }
  ctx.restore();
  ctx.lineCap = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(170,195,210,.13)";
  ctx.beginPath();
  for (let u = 0.012;u <= 0.15; u += 0.01)
    ctx.lineTo(...at(b.pose(u * L), 0, 0));
  ctx.stroke();
  ctx.strokeStyle = "rgba(44,62,76,.3)";
  ctx.beginPath();
  for (let u = 0.8;u <= 0.935; u += 0.01)
    ctx.lineTo(...at(b.pose(u * L), 0, 0));
  ctx.stroke();
  const p = b.pose(L * 0.17);
  ctx.strokeStyle = "rgba(150,176,192,.45)";
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let t = -1;t <= 1.01; t += 0.25)
    ctx.lineTo(...at(p, 30 - 18 * t * t, 26 * t));
  ctx.stroke();
  ctx.strokeStyle = "#2b3a45";
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(...at(p, 10, side * 5));
    ctx.lineTo(...at(p, -14, side * 11));
    ctx.stroke();
  }
  ctx.fillStyle = "#41586a";
  ctx.fill(b.blade(0.738, 0.768, 10));
}
var HALF_SADDLE = [
  [0.505, 0],
  [0.52, 0.32],
  [0.55, 0.6],
  [0.6, 0.8],
  [0.655, 0.84],
  [0.7, 0.76],
  [0.73, 0.5],
  [0.765, 0.2],
  [0.78, 0]
];
var SADDLE = [...HALF_SADDLE, ...mirror(HALF_SADDLE.slice(1, -1)).reverse()];
var FLANK = [[0.6, 1.1], [0.62, 0.9], [0.66, 0.72], [0.71, 0.62], [0.76, 0.62], [0.8, 0.78], [0.83, 1.1]];
function paintOrca(ctx, b) {
  const L = b.L;
  ctx.fillStyle = "#2b2e33";
  ctx.fill(b.strip(0.03, 0.9, -0.45, 0.45, 0.1));
  ctx.save();
  ctx.clip(b.body);
  ctx.fillStyle = WHITE;
  ctx.fill(b.patch(FLANK));
  ctx.fill(b.patch(mirror(FLANK)));
  ctx.fillStyle = "#5f6469";
  ctx.fill(b.patch(SADDLE));
  ctx.fillStyle = "#8a8f94";
  ctx.fill(b.patch(SADDLE, 0.82));
  const p = b.pose(L * 0.15);
  ctx.beginPath();
  for (const side of [-1, 1]) {
    const [x, y] = at(p, 0, side * p.w * 0.9);
    blob(ctx, x, y, 21, 8, Math.atan2(p.fy, p.fx) + side * 0.3);
  }
  ctx.fillStyle = WHITE;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#141517";
  ctx.strokeStyle = "#3a3f45";
  ctx.lineWidth = 1.4;
  const fin = b.blade(0.37, 0.515, 12);
  ctx.stroke(fin);
  ctx.fill(fin);
}
var CAPE = smooth([
  [0, 1],
  [0.05, 0.95],
  [0.075, 0.62],
  [0.12, 0.5],
  [0.3, 0.58],
  [0.5, 0.62],
  [0.7, 0.7],
  [0.85, 0.9],
  [0.95, 1.05]
]);
function paintHumpback(ctx, b) {
  ctx.fillStyle = "#56626a";
  ctx.fill(b.strip(0.02, 0.97, -0.9, 0.9, 0.08));
  ctx.fillStyle = "#44505a";
  ctx.fill(b.strip(0.02, 0.97, -0.55, 0.55, 0.08));
}
function paintDolphin(ctx, b) {
  ctx.fillStyle = "#858d94";
  ctx.fill(b.strip(0.01, 0.98, -0.93, 0.93));
  ctx.fillStyle = "#7d858c";
  ctx.fill(b.strip(0.01, 0.98, -0.8, 0.8));
  ctx.fillStyle = "#656d74";
  ctx.fill(b.strip(0, 0.99, (u) => -CAPE(u) * 1.14, (u) => CAPE(u) * 1.14));
  ctx.fillStyle = "#4f565d";
  ctx.fill(b.strip(0, 0.99, (u) => -CAPE(u), CAPE));
  ctx.fillStyle = "#3b4248";
  ctx.fill(b.blade(0.44, 0.555, 3.6));
}
var LOOKS = {
  blue: {
    width: [
      [0, 0.2],
      [0.02, 0.45],
      [0.05, 0.62],
      [0.1, 0.78],
      [0.18, 0.9],
      [0.3, 0.99],
      [0.42, 1],
      [0.55, 0.97],
      [0.66, 0.88],
      [0.76, 0.7],
      [0.84, 0.5],
      [0.9, 0.3],
      [0.94, 0.14],
      [0.96, 0]
    ],
    tail: 0.96,
    skin: "#566f80",
    fin: "#566f80",
    rim: "#8aa1af",
    edge: "#3f5568",
    line: 3,
    flipper: {
      u: 0.235,
      theta: 0.6,
      len: 0.14,
      shape: [[-0.05, 0.06], [0.4, 0.18], [0.9, 0.08], [1.02, 0], [0.9, -0.07], [0.4, -0.14], [-0.05, -0.06]]
    },
    root: 0.925,
    flukes: [[0.04, 0], [0.05, 0.022], [0.065, 0.118], [0.056, 0.126], [0.047, 0.132], [-0.012, 0.06], [-0.04, 0.015]],
    pitch: 0.4,
    pivot: 0.68,
    paint: paintBlue
  },
  orca: {
    width: [
      [0, 0],
      [0.002, 0.18],
      [0.007, 0.33],
      [0.015, 0.46],
      [0.03, 0.6],
      [0.055, 0.74],
      [0.09, 0.86],
      [0.14, 0.95],
      [0.2, 0.99],
      [0.27, 1],
      [0.34, 1],
      [0.42, 0.97],
      [0.5, 0.9],
      [0.58, 0.78],
      [0.66, 0.62],
      [0.74, 0.48],
      [0.82, 0.36],
      [0.88, 0.29],
      [0.915, 0.25],
      [0.94, 0.2],
      [0.955, 0.08],
      [0.96, 0]
    ],
    tail: 0.96,
    skin: "#222428",
    fin: "#202225",
    edge: "#3c4147",
    line: 2.4,
    flipper: {
      u: 0.18,
      theta: 1,
      len: 0.16,
      shape: [[-0.05, 0.3], [0.3, 0.4], [0.98, 0.32], [1.04, 0], [0.98, -0.32], [0.45, -0.4], [-0.05, -0.3]]
    },
    root: 0.915,
    flukes: [[0.04, 0], [0.052, 0.03], [0.075, 0.09], [0.082, 0.135], [0.048, 0.125], [-0.015, 0.08], [-0.035, 0.024]],
    pitch: 0.5,
    pivot: 0.62,
    paint: paintOrca
  },
  dolphin: {
    width: [
      [0, 0],
      [0.004, 0.06],
      [0.015, 0.095],
      [0.035, 0.125],
      [0.055, 0.15],
      [0.07, 0.2],
      [0.085, 0.36],
      [0.1, 0.52],
      [0.13, 0.72],
      [0.17, 0.87],
      [0.22, 0.96],
      [0.3, 1],
      [0.38, 0.99],
      [0.47, 0.92],
      [0.56, 0.81],
      [0.65, 0.65],
      [0.74, 0.46],
      [0.82, 0.31],
      [0.88, 0.22],
      [0.915, 0.17],
      [0.935, 0.12],
      [0.95, 0.04],
      [0.955, 0]
    ],
    tail: 0.955,
    skin: "#8d959b",
    fin: "#454c52",
    edge: "#586067",
    line: 1.5,
    flipper: {
      u: 0.22,
      theta: 0.9,
      len: 0.12,
      shape: [[-0.05, 0.15], [0.3, 0.17], [0.7, 0.09], [1, -0.12], [0.75, -0.04], [0.35, -0.16], [-0.05, -0.13]]
    },
    root: 0.92,
    flukes: [[0.036, 0], [0.044, 0.03], [0.062, 0.08], [0.07, 0.11], [0.04, 0.105], [-0.01, 0.065], [-0.03, 0.017]],
    pitch: 0.55,
    pivot: 0.6,
    paint: paintDolphin
  },
  humpback: {
    width: [
      [0, 0.08],
      [0.012, 0.42],
      [0.035, 0.65],
      [0.08, 0.84],
      [0.14, 0.93],
      [0.2, 1],
      [0.35, 0.98],
      [0.5, 0.9],
      [0.62, 0.74],
      [0.72, 0.56],
      [0.8, 0.4],
      [0.86, 0.28],
      [0.91, 0.18],
      [0.95, 0.08],
      [0.975, 0]
    ],
    tail: 0.975,
    skin: "#3e4a52",
    fin: "#2b3138",
    edge: "#2a3238",
    line: 2,
    flipper: {
      u: 0.2,
      theta: 0.45,
      len: 0.2,
      shape: [[-0.05, 0.05], [0.45, 0.36], [0.95, 0.14], [1, 0], [0.95, -0.12], [0.45, -0.26], [-0.05, -0.05]]
    },
    root: 0.94,
    flukes: [[0.04, 0], [0.06, 0.03], [0.085, 0.14], [0.07, 0.16], [0.055, 0.165], [-0.01, 0.07], [-0.04, 0.015]],
    pitch: 0.45,
    pivot: 0.66,
    bumps: true,
    paint: paintHumpback
  }
};
function drawCetacean(ctx, a, tile) {
  const k = KINDS[a.kind];
  const look = LOOKS[k.name];
  const frames = spineOf(a);
  if (frames.length < 8)
    return;
  const L = k.length;
  const line = extend(frames, L + 2 * STEP2);
  const profile = smooth(look.width);
  const floor = (d) => tile === 0 ? 0 : tile * 0.5 * Math.max(0, Math.min(1, d / (tile * 1.5), (L * look.tail - d) / (tile * 1.5)));
  const wide = (d) => Math.max(k.girth * Math.max(0, profile(d / L)), floor(d));
  const phase = strokes(a) % 1;
  const pitch = (lag, gain) => look.pitch * gain * Math.sin(2 * Math.PI * (phase - lag));
  const pivot = L * look.pivot;
  const squash = 1 - Math.cos(pitch(0, 1));
  const shift = (d) => d > pivot ? squash * (d - pivot) ** 2 / (L - pivot) : 0;
  const pose = (d) => {
    const s = Math.max(0, d - shift(d)) / STEP2;
    const i = Math.min(line.length - 2, Math.floor(s));
    const t = s - i;
    const [f, g] = [line[i], line[i + 1]];
    const [fx, fy] = [f.fx + (g.fx - f.fx) * t, f.fy + (g.fy - f.fy) * t];
    const n = Math.hypot(fx, fy) || 1;
    return { x: f.x + (g.x - f.x) * t, y: f.y + (g.y - f.y) * t, fx: fx / n, fy: fy / n, w: wide(d), u: d / L };
  };
  const nose = L * 0.03;
  const grid = [];
  for (let i = 0;i < 12; i += 1)
    grid.push(nose * (i / 12) ** 2);
  for (let d = nose;d < L; d += Math.min(STEP2, L / 100))
    grid.push(d);
  const ribbon = (d0, d1, lo, hi) => {
    const ds = [d0, ...grid.filter((d) => d > d0 && d < d1), d1];
    const path = new Path2D;
    ds.forEach((d, i) => {
      const [x, y] = at(pose(d), 0, hi(d));
      if (i === 0)
        path.moveTo(x, y);
      else
        path.lineTo(x, y);
    });
    for (let i = ds.length - 1;i >= 0; i -= 1)
      path.lineTo(...at(pose(ds[i]), 0, lo(ds[i])));
    path.closePath();
    return path;
  };
  const share = (s, u) => typeof s === "number" ? s : s(u);
  const strip = (u0, u1, lo, hi, taper = 0) => {
    const round = (u) => {
      const t = taper === 0 ? 1 : Math.min(1, Math.max(0, Math.min(u - u0, u1 - u) / taper));
      return Math.sqrt(1 - (1 - t) ** 2);
    };
    const edge = (s) => (d) => share(s, d / L) * wide(d) * round(d / L);
    return ribbon(L * u0, L * u1, edge(lo), edge(hi));
  };
  const blade = (u0, u1, thick) => {
    const h = (d) => thick / 2 * Math.sin(Math.PI * Math.pow((d - L * u0) / (L * (u1 - u0)), 0.7));
    return ribbon(L * u0, L * u1, (d) => -h(d), h);
  };
  const patch = (pts, grow = 1) => {
    const cu = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const xy = pts.map(([u, v]) => {
      const p = pose((cu + (u - cu) * grow) * L);
      return at(p, 0, v * grow * p.w);
    });
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const path = new Path2D;
    path.moveTo(...mid(xy[xy.length - 1], xy[0]));
    xy.forEach((p, i) => path.quadraticCurveTo(...p, ...mid(p, xy[(i + 1) % xy.length])));
    path.closePath();
    return path;
  };
  const body = ribbon(0, L * look.tail, (d) => -wide(d), wide);
  const root = pose(L * look.root);
  const span = look.flukes[3][1];
  const chord = (r) => Math.cos(pitch(0, 1.1)) * (1 - r) + Math.cos(pitch(0.12, 1.3)) * r;
  const fluke = (x, y) => at(root, -x * L * chord(Math.abs(y) / span), y * L);
  const flukes = new Path2D;
  const [n, c1, c2, tip, c3, c4, r] = look.flukes;
  const m = (p, s) => fluke(p[0], p[1] * s);
  flukes.moveTo(...m(r, 1));
  flukes.bezierCurveTo(...m(c4, 1), ...m(c3, 1), ...m(tip, 1));
  flukes.bezierCurveTo(...m(c2, 1), ...m(c1, 1), ...m(n, 1));
  flukes.bezierCurveTo(...m(c1, -1), ...m(c2, -1), ...m(tip, -1));
  flukes.bezierCurveTo(...m(c3, -1), ...m(c4, -1), ...m(r, -1));
  flukes.closePath();
  const turn = bend(pose(L * 0.4), pose(L * 0.05));
  const fl = look.flipper;
  const flipperFrame = (s) => {
    const p = pose(L * fl.u);
    const th = fl.theta + s * Math.max(-0.3, Math.min(0.3, turn * 0.3));
    const [x, y] = at(p, 0, s * p.w * 0.97);
    return { base: { ...p, x, y }, ca: Math.cos(th), sa: Math.sin(th) };
  };
  const flipperPoint = (s, fs, ft, scale = [1, 1]) => {
    const { base, ca, sa } = flipperFrame(s);
    const [s0, t0] = [fs * scale[0] * fl.len * L, ft * scale[1] * fl.len * L];
    return at(base, -ca * s0 + sa * t0, s * (sa * s0 + ca * t0));
  };
  const flipper = (s, scale) => {
    const path = new Path2D;
    bez(path, fl.shape.map(([fs, ft]) => flipperPoint(s, fs, ft, scale)));
    return path;
  };
  const flippers = [flipper(-1, [1, 1]), flipper(1, [1, 1])];
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineWidth = look.line;
  ctx.strokeStyle = look.edge;
  for (const part of [flukes, ...flippers, body])
    ctx.stroke(part);
  ctx.fillStyle = look.skin;
  ctx.fill(body);
  look.paint(ctx, { L, body, flukes, pose, strip, patch, blade, fluke });
  for (const s of [-1, 1]) {
    const [rx, ry] = flipperPoint(s, 0, 0);
    const [tx, ty] = flipperPoint(s, 0.5, 0);
    const shade = ctx.createLinearGradient(rx, ry, tx, ty);
    shade.addColorStop(0, look.skin);
    shade.addColorStop(0.45, look.rim ?? look.fin);
    ctx.fillStyle = shade;
    ctx.fill(flippers[s === -1 ? 0 : 1]);
  }
  if (look.bumps) {
    const [p0, c1, c2, p1] = fl.shape;
    const edge = (t) => {
      const u = 1 - t;
      const at2 = (i) => u * u * u * p0[i] + 3 * u * u * t * c1[i] + 3 * u * t * t * c2[i] + t * t * t * p1[i];
      return [at2(0), at2(1)];
    };
    ctx.fillStyle = "#7c8890";
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.clip(flipper(s, [1, 1]));
      for (const t of [0.12, 0.26, 0.4, 0.54, 0.68, 0.82]) {
        const [fs, ft] = edge(t);
        const [x, y] = flipperPoint(s, fs, ft - 0.03);
        ctx.beginPath();
        ctx.arc(x, y, fl.len * L * 0.02, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.fillStyle = look.fin;
  ctx.fill(flukes);
  if (look.rim !== undefined)
    for (const s of [-1, 1])
      ctx.fill(flipper(s, [0.93, 0.62]));
  ctx.restore();
}

// src/draw/ray.ts
var BODY = "#24272b";
var EDGE = "#3f454c";
var HALF = 220;
var LENGTH = 328;
var ROOT = 190;
var AMP = 0.85;
var LAG_OUT = 0.14;
var LAG_BACK = 0.7;
function smooth2(pts, n) {
  const out = [];
  for (let i = 0;i < pts.length - 1; i += 1) {
    const [p0, p1, p2, p3] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let j = 0;j < n; j += 1) {
      const t = j / n;
      const c = (d) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t);
      out.push([c(0), c(1)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
var HEAD = smooth2([[0, 27], [12, 26.5], [24, 25]], 4);
var HORN = smooth2([[24, 25], [26, 14], [28, 5], [31, 0.5], [34, 1.5], [37, 9], [40, 18], [45, 27]], 4);
var LEAD = smooth2([
  [45, 27],
  [60, 29],
  [85, 35],
  [115, 46.5],
  [150, 60.5],
  [182, 74.5],
  [206, 88],
  [218, 99],
  [223, 106]
], 5);
var TRAIL = smooth2([
  [223, 106],
  [214, 102.5],
  [200, 103],
  [180, 108.5],
  [155, 119],
  [130, 132],
  [105, 146],
  [80, 160],
  [57, 174],
  [38, 185],
  [21, 192.5],
  [9, 196.5],
  [0, 198]
], 5);
var RIGHT = [...HEAD, ...HORN.slice(1), ...LEAD.slice(1), ...TRAIL.slice(1)];
var PATCH = smooth2([[10, 50], [40, 48.5], [66, 52.5], [87, 66], [70, 84], [40, 108], [10, 126], [9, 88], [10, 50]], 4);
function tilt(r, back, side, phase, roll) {
  const wave = Math.cos(2 * Math.PI * (phase - LAG_OUT * r - LAG_BACK * back / 200));
  return AMP * Math.min(1, r / 0.25) * (0.5 + 0.5 * r) * wave - side * roll;
}
function reach(out, back, side, phase, roll) {
  const steps = Math.max(1, Math.ceil(out / 8));
  const d = out / steps;
  let y = 0;
  for (let i = 0;i < steps; i += 1)
    y += d * Math.cos(tilt((i + 0.5) * d / HALF, back, side, phase, roll));
  return y;
}
function drawRay(ctx, a, tile) {
  const k = KINDS[a.kind];
  const pose = poseOf(a);
  const frames = spineOf(a);
  const phase = strokes(a) % 1;
  const roll = Math.max(-0.3, Math.min(0.3, a.curve * 60));
  const sx = k.girth / HALF;
  const sy = k.length / LENGTH;
  const place = (out, back, side) => at(pose, -back * sy, side * reach(out, back, side, phase, roll) * sx);
  const trace = (pts) => pts.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  const right = RIGHT.map(([o, b]) => place(o, b, 1));
  const left = RIGHT.map(([o, b]) => place(o, b, -1));
  const disc = () => {
    ctx.beginPath();
    trace([...right, ...[...left].reverse()]);
    ctx.closePath();
  };
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const behind = (f) => f.u * k.length;
  const tail = frames.filter((f) => behind(f) >= ROOT * sy - 0.01);
  const first = tail[0];
  if (first !== undefined && tail.length > 3) {
    const cos = first.fx * pose.fx + first.fy * pose.fy;
    const sin = first.fx * pose.fy - first.fy * pose.fx;
    const [rx, ry] = at(pose, -ROOT * sy, 0);
    const span = behind(tail[tail.length - 1]) - behind(first);
    const spine = tail.map((f) => {
      const [dx, dy] = [f.x - first.x, f.y - first.y];
      const [hx, hy] = [cos * f.fx - sin * f.fy, sin * f.fx + cos * f.fy];
      const t = (behind(f) - behind(first)) / span;
      const ripple = 3.5 * Math.pow(t, 1.5) * Math.sin(2 * Math.PI * (phase - 0.6 * t));
      return [rx + cos * dx - sin * dy - hy * ripple, ry + sin * dx + cos * dy + hx * ripple, t];
    });
    const edge = (side) => spine.map(([x, y, t], i) => {
      const [x0, y0] = spine[Math.max(0, i - 1)];
      const [x1, y1] = spine[Math.min(spine.length - 1, i + 1)];
      const l = Math.hypot(x1 - x0, y1 - y0) || 1;
      const w = side * (0.9 + 4.4 * Math.pow(1 - t, 1.1));
      return [x - (y1 - y0) / l * w, y + (x1 - x0) / l * w];
    });
    ctx.beginPath();
    trace([...edge(1), ...edge(-1).reverse()]);
    ctx.closePath();
    ctx.fillStyle = "#272b2f";
    ctx.fill();
  }
  const dome = ctx.createLinearGradient(...at(pose, -90, -HALF * sx), ...at(pose, -90, HALF * sx));
  dome.addColorStop(0, "#202327");
  dome.addColorStop(0.5, "#2a2e33");
  dome.addColorStop(1, "#202327");
  disc();
  ctx.fillStyle = BODY;
  ctx.fill();
  ctx.fillStyle = dome;
  ctx.fill();
  ctx.save();
  disc();
  ctx.clip();
  for (const [width, alpha] of [[16, 0.12], [8, 0.18], [3.5, 0.3]]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(139, 148, 154, ${alpha})`;
    ctx.beginPath();
    trace(right.slice(-TRAIL.length));
    trace(left.slice(-TRAIL.length));
    ctx.stroke();
  }
  for (const side of [1, -1]) {
    const grad = ctx.createLinearGradient(...place(10, 60, side), ...place(88, 70, side));
    grad.addColorStop(0, "#b4babb");
    grad.addColorStop(0.55, "#9aa1a3");
    grad.addColorStop(1, "#6d757a");
    ctx.beginPath();
    trace(PATCH.map(([o, b]) => place(o, b, side)));
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }
  for (const side of [1, -1]) {
    const tip = reach(HALF, 90, side, phase, roll);
    const sheen = ctx.createLinearGradient(...at(pose, -90 * sy, 0), ...at(pose, -90 * sy, side * tip * sx));
    for (let i = 0;i <= 8; i += 1) {
      const out = reach(i / 8 * HALF, 90, side, phase, roll);
      const alpha = 0.2 * Math.abs(Math.sin(tilt(i / 8, 90, side, phase, roll)));
      sheen.addColorStop(out / tip, `rgba(150, 168, 184, ${alpha})`);
    }
    ctx.beginPath();
    trace([at(pose, 50, 0), at(pose, -250, 0), at(pose, -250, side * 300), at(pose, 50, side * 300)]);
    ctx.closePath();
    ctx.fillStyle = sheen;
    ctx.fill();
  }
  ctx.beginPath();
  const front = [...left.slice(0, HEAD.length).reverse(), ...right.slice(1, HEAD.length)];
  trace(front.map(([x, y]) => [x - pose.fx * 4, y - pose.fy * 4]));
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "rgba(14, 16, 18, 0.55)";
  ctx.stroke();
  ctx.restore();
  disc();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = EDGE;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...at(pose, -172 * sy, 0));
  ctx.quadraticCurveTo(...at(pose, -182 * sy, 3.6), ...at(pose, -198 * sy, 0));
  ctx.quadraticCurveTo(...at(pose, -182 * sy, -3.6), ...at(pose, -172 * sy, 0));
  ctx.fillStyle = "#1b1d20";
  ctx.fill();
  for (const side of [1, -1]) {
    const [x, y] = place(57, 33, side);
    ctx.beginPath();
    ctx.arc(x, y, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = "#2d3136";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = EDGE;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fillStyle = EYE;
    ctx.fill();
  }
}

// src/draw/school.ts
var BACK = "#46545d";
var FLANK2 = "#a3afb5";
var FLASH = "#dde4e7";
var DISTANT = "#7f939d";
function drawSchool(ctx, a, tile) {
  const k = KINDS[a.kind];
  for (const f of a.fish) {
    const fd = fishDepth(a, f);
    const z = sizeOf(fd) / sizeOf(a.depth);
    const L = k.length * z;
    ctx.globalAlpha = 1 - 0.8 * Math.max(0, fd - a.depth);
    const speed = Math.hypot(f.vx, f.vy) || 1;
    const fx = f.vx / speed;
    const fy = f.vy / speed;
    const p = (along, out) => [f.x + fx * along - fy * out, f.y + fy * along + fx * out];
    const flash = Math.abs(f.turn) > 1.8;
    if (tile > 0) {
      ctx.strokeStyle = flash ? FLASH : DISTANT;
      ctx.lineWidth = tile;
      ctx.lineCap = "butt";
      ctx.beginPath();
      ctx.moveTo(...p(tile * 1.25 * z, 0));
      ctx.lineTo(...p(-tile * 1.25 * z, 0));
      ctx.stroke();
      continue;
    }
    const sway = Math.sin(2 * Math.PI * f.swum / (k.speed * k.beat)) * L * 0.07 * Math.min(1.7, 0.6 + 0.4 * speed / k.speed);
    const w = L * 0.075;
    const tail = L * 0.16;
    ctx.beginPath();
    ctx.moveTo(...p(L * 0.5, 0));
    ctx.quadraticCurveTo(...p(L * 0.44, w * 0.9), ...p(L * 0.25, w));
    ctx.quadraticCurveTo(...p(-L * 0.1, w * 0.95), ...p(-L * 0.3, sway * 0.4 + w * 0.2));
    ctx.lineTo(...p(-L * 0.36, sway * 0.7 + w * 0.12));
    ctx.quadraticCurveTo(...p(-L * 0.42, sway + tail * 0.5), ...p(-L * 0.52, sway + tail));
    ctx.quadraticCurveTo(...p(-L * 0.44, sway + tail * 0.3), ...p(-L * 0.43, sway));
    ctx.quadraticCurveTo(...p(-L * 0.44, sway - tail * 0.3), ...p(-L * 0.52, sway - tail));
    ctx.quadraticCurveTo(...p(-L * 0.42, sway - tail * 0.5), ...p(-L * 0.36, sway * 0.7 - w * 0.12));
    ctx.lineTo(...p(-L * 0.3, sway * 0.4 - w * 0.2));
    ctx.quadraticCurveTo(...p(-L * 0.1, -w * 0.95), ...p(L * 0.25, -w));
    ctx.quadraticCurveTo(...p(L * 0.44, -w * 0.9), ...p(L * 0.5, 0));
    ctx.closePath();
    ctx.fillStyle = flash ? FLASH : FLANK2;
    ctx.fill();
    ctx.beginPath();
    for (const side of [-1, 1]) {
      ctx.moveTo(...p(L * 0.22, side * w * 0.9));
      ctx.quadraticCurveTo(...p(L * 0.12, side * w * 2), ...p(L * 0.02, side * w * 2.1));
      ctx.quadraticCurveTo(...p(L * 0.1, side * w * 1.2), ...p(L * 0.14, side * w * 0.9));
    }
    ctx.fill();
    if (!flash) {
      ctx.beginPath();
      ctx.moveTo(...p(L * 0.47, 0));
      ctx.quadraticCurveTo(...p(L * 0.2, w * 0.62), ...p(-L * 0.33, sway * 0.6));
      ctx.quadraticCurveTo(...p(L * 0.2, -w * 0.62), ...p(L * 0.47, 0));
      ctx.fillStyle = BACK;
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// src/draw/shark.ts
var LOOKS2 = {
  white: { fringe: "#474e53", flank: "#7b8388", back: "#5c6469" },
  hammer: { fringe: "#55544b", flank: "#88877a", back: "#6c6b61" },
  tiger: { fringe: "#4a524d", flank: "#7b8580", back: "#5d6660", bar: "#363d38" },
  blacktip: { fringe: "#57544b", flank: "#8b877b", back: "#6e6a5f", tips: "#1a1b1d" },
  whaleshark: { fringe: "#2e3d48", flank: "#6b7d88", back: "#3d4e5a", spots: "#dfe7ea" }
};
function fins(ctx, look, f, reach, root) {
  for (const side of [-1, 1]) {
    const w = f.w;
    const p = (a, b) => at(f, a, side * b);
    ctx.beginPath();
    ctx.moveTo(...p(root * 0.5, w * 0.8));
    ctx.quadraticCurveTo(...p(-reach * 0.05, w + reach * 0.5), ...p(-reach * 0.62, w + reach * 0.72));
    ctx.quadraticCurveTo(...p(-reach * 0.32, w + reach * 0.3), ...p(-root * 0.5, w * 0.8));
    ctx.closePath();
    ctx.fillStyle = look.back;
    ctx.fill();
    if (look.tips !== undefined) {
      ctx.beginPath();
      ctx.arc(...p(-reach * 0.56, w + reach * 0.64), reach * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = look.tips;
      ctx.fill();
    }
  }
}
function drawShark(ctx, s, tile) {
  const k = KINDS[s.kind];
  const look = LOOKS2[k.name];
  const frames = spineOf(s);
  if (frames.length < 3)
    return;
  const L = k.length;
  const near2 = (u) => near(frames, u);
  const last = frames[frames.length - 1];
  const stock = last.w;
  const blade = L * (1 - k.trunk);
  const before = near2(k.trunk - 0.18);
  const bend = Math.atan2(before.fx * last.fy - before.fy * last.fx, before.fx * last.fx + before.fy * last.fy);
  const tall = Math.min(1, Math.max(0, (L - 230) / 120));
  const roll = Math.sin(Math.max(-0.9, Math.min(0.9, bend * 1.6)) * tall);
  const lobe = (along, out, thick) => {
    const l = Math.hypot(along, out);
    const [da, db] = [along / l, out / l];
    const p = (s, w) => at(last, da * s - db * w, db * s + da * w);
    ctx.beginPath();
    ctx.moveTo(...p(-2, -stock));
    ctx.bezierCurveTo(...p(l * 0.3, -thick * 1.7), ...p(l * 0.75, -thick * 0.9), ...p(l, 0));
    ctx.bezierCurveTo(...p(l * 0.75, thick * 0.9), ...p(l * 0.3, thick * 1.7), ...p(-2, stock));
    ctx.closePath();
    ctx.fillStyle = look.fringe;
    ctx.fill();
  };
  lobe(-blade, roll * blade * 0.9, stock);
  if (roll !== 0)
    lobe(-blade * 0.7, -roll * blade * 0.6, stock * 0.8);
  fins(ctx, look, near2(0.27), k.fin, L * 0.07);
  fins(ctx, look, near2(0.6), k.fin * 0.3, L * 0.03);
  outline(ctx, frames, 1);
  ctx.fillStyle = look.flank;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = look.fringe;
  ctx.stroke();
  outline(ctx, frames, 0.6);
  ctx.fillStyle = look.back;
  ctx.fill();
  if (look.spots !== undefined && tile === 0) {
    ctx.fillStyle = look.spots;
    ctx.beginPath();
    for (let i = 0;i < frames.length; i += 1) {
      const f = frames[i];
      for (let j = 0;j < 5; j += 1) {
        const r = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
        const u = r - Math.floor(r);
        const [x, y] = at(f, 0, (j % 2 === 0 ? -1 : 1) * f.w * (0.15 + 0.7 * u));
        ctx.moveTo(x + 1.6, y);
        ctx.arc(x, y, 1.1 + u * 0.9, 0, Math.PI * 2);
      }
    }
    ctx.fill();
  }
  if (look.bar !== undefined) {
    ctx.strokeStyle = look.bar;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const f of frames) {
      if (f.u < 0.22 || f.u > 0.72 || Math.abs(f.u * L % 26) > 2.6)
        continue;
      ctx.moveTo(...at(f, 0, f.w * 0.7));
      ctx.lineTo(...at(f, 0, -f.w * 0.7));
    }
    ctx.stroke();
  }
  const dorsal = near2(0.4);
  ctx.strokeStyle = look.tips ?? look.fringe;
  ctx.lineWidth = Math.max(2, k.girth * 0.13);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(...at(dorsal, L * 0.04, 0));
  ctx.lineTo(...at(dorsal, -L * 0.07, 0));
  ctx.stroke();
  const head = frames[0];
  ctx.fillStyle = EYE;
  if (k.hammer === true) {
    const span = L * 0.13;
    const deep = L * 0.028;
    const neck = near2(0.06).w;
    const side = [
      [1.3 * deep, 0],
      [1.25 * deep, 0.25 * span],
      [1.1 * deep, 0.5 * span],
      [0.85 * deep, 0.75 * span],
      [0.6 * deep, 0.9 * span],
      [0.3 * deep, 0.98 * span],
      [-0.1 * deep, span],
      [-0.5 * deep, 0.99 * span],
      [-0.8 * deep, 0.93 * span],
      [-0.95 * deep, 0.82 * span],
      [-1.02 * deep, 0.6 * span],
      [-1.08 * deep, Math.max(neck * 1.45, 0.38 * span)],
      [-1.3 * deep, neck * 1.15],
      [-1.8 * deep, neck * 1.03],
      [-2.6 * deep, neck]
    ];
    const pts = [...side, ...side.slice(1).reverse().map(([a, b]) => [a, -b])];
    ctx.beginPath();
    pts.forEach(([a, b], i) => i === 0 ? ctx.moveTo(...at(head, a, b)) : ctx.lineTo(...at(head, a, b)));
    ctx.closePath();
    ctx.fillStyle = look.back;
    ctx.fill();
    ctx.strokeStyle = look.fringe;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = EYE;
    for (const b of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(...at(head, -deep * 0.15, b * span * 0.93), 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const eye = near2(0.06);
    for (const b of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(...at(eye, 0, b * eye.w * 0.78), 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// src/draw/squid.ts
var MANTLE = [
  [0, 0.6],
  [0.006, 2.8],
  [0.015, 5.5],
  [0.03, 8.6],
  [0.05, 11.3],
  [0.075, 14],
  [0.1, 16.4],
  [0.14, 19],
  [0.18, 20.6],
  [0.21, 21.3],
  [0.235, 21],
  [0.248, 19.6],
  [0.256, 17.5]
];
var HEAD2 = [[0.245, 12.5], [0.262, 13.4], [0.28, 14], [0.3, 13.2], [0.318, 12.2], [0.326, 10.8]];
var TENTACLE = [
  [0.33, 3.3],
  [0.4, 3],
  [0.6, 2.7],
  [0.9, 2.5],
  [0.925, 3.4],
  [0.945, 5.6],
  [0.96, 6.2],
  [0.975, 5.4],
  [0.99, 3.4],
  [1, 0.4]
];
var FIN = 0.078;
var CROWN = 0.318;
var ARMS = [
  { out: 4.2, len: 108, fan: 1.4, tone: "#7a312b" },
  { out: 8.4, len: 118, fan: 2.5, tone: "#82352f" },
  { out: 8.6, len: 112, fan: 1.5, tone: "#8a3a33" },
  { out: 3.8, len: 104, fan: 0.6, tone: "#8f3f37" }
];
var smooth3 = (x) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
var squeeze = (phase) => phase < 0.17 ? smooth3(phase / 0.17) : 1 - smooth3((phase - 0.17) / 0.58);
var lookup = (table, u) => {
  if (u <= table[0][0])
    return table[0][1];
  for (let i = 1;i < table.length; i += 1) {
    const [u1, w1] = table[i];
    if (u <= u1) {
      const [u0, w0] = table[i - 1];
      return w0 + (w1 - w0) * (u - u0) / (u1 - u0);
    }
  }
  return table[table.length - 1][1];
};
function loop(ctx, pts) {
  const n = pts.length;
  const mid = (i) => {
    const [a, b] = [pts[i % n], pts[(i + 1) % n]];
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  };
  ctx.beginPath();
  ctx.moveTo(...mid(n - 1));
  for (let i = 0;i < n; i += 1)
    ctx.quadraticCurveTo(...pts[i], ...mid(i));
  ctx.closePath();
}
function ribbon(ctx, frames, i0, i1, mid, hw) {
  const left = [];
  const right = [];
  for (let i = i0;i <= i1; i += 1) {
    left.push(at(frames[i], 0, mid(i) + hw(i)));
    right.unshift(at(frames[i], 0, mid(i) - hw(i)));
  }
  loop(ctx, [...left, ...right]);
}
var hash = (i, j) => {
  const s = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
function flecks(ctx, frames, i0, i1, mid, hw, per) {
  for (const [colour, light] of [["#4b1a18", false], ["#b0604c", true]]) {
    ctx.beginPath();
    for (let i = i0;i <= i1; i += 1) {
      for (let j = 0;j < per; j += 1) {
        if (hash(i, j + 11) > 0.82 !== light)
          continue;
        const r = 0.4 + hash(i, j + 5) * 0.65;
        const [x, y] = at(frames[i], (hash(i, j + 7) - 0.5) * 4, mid(i) + (hash(i, j) * 2 - 1) * hw(i) * 0.9);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    ctx.globalAlpha = light ? 0.45 : 0.6;
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}
function drawSquid(ctx, a, tile) {
  const k = KINDS[a.kind];
  const frames = spineOf(a);
  if (frames.length < 3)
    return;
  const L = k.length;
  const phase = strokes(a) % 1;
  const jet = squeeze(phase);
  const open = 1 - jet;
  const idx = (u) => Math.min(frames.length - 1, Math.round(u / frames[1].u));
  const last = frames.length - 1;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    const mid = (i) => {
      const t = Math.max(0, (frames[i].u - 0.33) / 0.67);
      const spread = 3.2 + (3 + 8 * open) * Math.pow(t, 1.2);
      const flap = (4 + 7 * open) * Math.pow(t, 1.5) * Math.sin(2 * Math.PI * (phase - 1.3 * t + 0.3 * side));
      return side * spread + flap;
    };
    const hw = (i) => Math.max(lookup(TENTACLE, frames[i].u), tile * 0.5);
    ribbon(ctx, frames, idx(0.33), last, mid, hw);
    ctx.fillStyle = "#8a3a33";
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = "#4d1c1a";
    ctx.stroke();
    ctx.fillStyle = "#9d4c42";
    ctx.globalAlpha = 0.34;
    for (const from of [0.915, 0.93, 0.945]) {
      ribbon(ctx, frames, idx(from), last, mid, hw);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    for (let i = idx(0.945);i < last - 1; i += 1) {
      const [x, y] = at(frames[i], 0, mid(i) + (i % 2 === 0 ? 1.7 : -1.7));
      ctx.moveTo(x + 1.1, y);
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);
    }
    ctx.fillStyle = "#c48470";
    ctx.fill();
  }
  const step = frames[1].u * L;
  const start = idx(CROWN);
  ARMS.forEach((arm, rank) => {
    for (const side of [-1, 1]) {
      const n = Math.min(Math.round(arm.len / step), last - start);
      const t = (i) => (i - start) * step / arm.len;
      const mid = (i) => {
        const d = (i - start) * step;
        const wave = Math.sin(2 * Math.PI * (phase - 0.9 * t(i) + 0.17 * rank + (side > 0 ? 0 : 0.5)));
        const flutter = (0.8 + 2.2 * open) * t(i) * t(i) * wave;
        return side * (arm.out * (1 - 0.2 * t(i)) + arm.fan * (0.006 + 0.045 * open) * d) + flutter;
      };
      const hw = (i) => 4.3 * Math.pow(1 - Math.pow(t(i), 2.2), 0.7);
      ribbon(ctx, frames, start, start + n, mid, hw);
      ctx.fillStyle = arm.tone;
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = "#43181a";
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (rank === ARMS.length - 1)
        flecks(ctx, frames, start, start + n - 2, mid, hw, 1);
    }
  });
  const head = (share) => {
    const [i0, i1] = [idx(HEAD2[0][0]), idx(HEAD2[HEAD2.length - 1][0])];
    const w = (i) => lookup(HEAD2, frames[i].u) * share;
    const pts = [];
    for (let i = i0;i <= i1; i += 1)
      pts.push(at(frames[i], 0, w(i)));
    pts.push(at(frames[i1], -3, w(i1) * 0.6), at(frames[i1], -4.2, 0), at(frames[i1], -3, -w(i1) * 0.6));
    for (let i = i1;i >= i0; i -= 1)
      pts.push(at(frames[i], 0, -w(i)));
    loop(ctx, pts);
  };
  head(1);
  ctx.fillStyle = "#833630";
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "#4d1c1a";
  ctx.stroke();
  head(0.4);
  ctx.fillStyle = "#6f2a26";
  ctx.globalAlpha = 0.7;
  ctx.fill();
  ctx.globalAlpha = 1;
  const mw = (i) => {
    const u = frames[i].u;
    return lookup(MANTLE, u) * (1 - 0.18 * jet * (0.55 + 0.45 * smooth3(u / 0.15)));
  };
  const nFin = idx(FIN);
  const finEdge = (i) => {
    const u = frames[i].u;
    const psi = u / FIN;
    const span = 23.5 * (1 - 0.2 * jet);
    const ripple = 1 + 0.05 * Math.sin(2 * Math.PI * (phase - 0.9 * psi));
    return Math.max(mw(i) + 0.5, span * ripple * Math.pow(Math.sin(Math.PI * Math.pow(psi, 1.25 + 0.2 * jet)), 0.45));
  };
  for (const side of [-1, 1]) {
    const pts = [at(frames[0], 0, 0)];
    for (let i = 1;i <= nFin; i += 1)
      pts.push(at(frames[i], 0, side * finEdge(i)));
    pts.push(at(frames[nFin], 0, 0));
    loop(ctx, pts);
    ctx.fillStyle = "#9a4a40";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#5a2420";
    ctx.stroke();
    ctx.beginPath();
    for (let i = 2;i < nFin; i += 2) {
      ctx.moveTo(...at(frames[i], 0, side * mw(i) * 0.85));
      ctx.lineTo(...at(frames[i], -2.5, side * finEdge(i) * 0.94));
    }
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = "#7e352d";
    ctx.stroke();
  }
  const nM = idx(0.256);
  const mantle = (share) => {
    const e = frames[nM];
    const w = mw(nM) * share;
    const pts = [at(frames[0], 2.5, 0)];
    for (let i = 0;i <= nM; i += 1)
      pts.push(at(frames[i], 0, mw(i) * share));
    pts.push(at(e, -2.2, w * 0.7), at(e, -4, w * 0.3), at(e, -4.6, 0), at(e, -4, -w * 0.3), at(e, -2.2, -w * 0.7));
    for (let i = nM;i >= 0; i -= 1)
      pts.push(at(frames[i], 0, -mw(i) * share));
    loop(ctx, pts);
  };
  mantle(1);
  ctx.fillStyle = "#84352f";
  ctx.fill();
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = "#4d1c1a";
  ctx.stroke();
  mantle(0.82);
  ctx.fillStyle = "#7c2f2b";
  ctx.fill();
  mantle(0.64);
  ctx.fillStyle = "#722a26";
  ctx.fill();
  mantle(0.38);
  ctx.fillStyle = "#6a2622";
  ctx.fill();
  flecks(ctx, frames, 1, nM, () => 0, mw, 3);
  const e = frames[nM];
  ctx.beginPath();
  ctx.moveTo(...at(e, 0.5, mw(nM) * 0.97));
  ctx.quadraticCurveTo(...at(e, -9, 0), ...at(e, 0.5, -mw(nM) * 0.97));
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#4b1a18";
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;
  const f = near(frames, 0.282);
  const turn = Math.atan2(f.fy, f.fx);
  for (const side of [-1, 1]) {
    const ellipse = (out, along, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(...at(f, along, side * out), rx, ry, turn, 0, Math.PI * 2);
    };
    ellipse(13.3, 0, 10.8, 9.6);
    ctx.fillStyle = "#4a1a18";
    ctx.fill();
    ellipse(13.5, 0, 10, 8.8);
    ctx.fillStyle = "#9a8a80";
    ctx.fill();
    ellipse(14.4, 0, 8.7, 7.5);
    ctx.fillStyle = EYE;
    ctx.fill();
    ellipse(17.4, 2.8, 1.3, 0.8);
    ctx.fillStyle = "#9d948d";
    ctx.fill();
  }
  ctx.restore();
}

// src/draw/turtle.ts
var turtle = KINDS.find((k) => k.plan === "turtle");
var L = turtle.length;
var W = turtle.girth;
var SHELL = { base: "#6b5d3e", centre: "#8a7a50", seam: "#3f3524", ring: "#76684a" };
var STREAK = { pale: "rgba(160, 140, 85, 0.24)", dark: "rgba(63, 53, 36, 0.2)" };
var SKIN = { scale: "#5a5143", edge: "#b3a684", seam: "rgba(179, 166, 132, 0.45)", claw: "#d2c7a5" };
var clamp2 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function table(pts, x) {
  let i = 1;
  while (i < pts.length - 1 && pts[i][0] < x)
    i += 1;
  const [x0, y0] = pts[i - 1];
  const [x1, y1] = pts[i];
  return y0 + (y1 - y0) * clamp2((x - x0) / (x1 - x0), 0, 1);
}
var FRONT = 0.15 * L;
var SPAN = 0.78 * L;
var RING = 4.4;
function halfAt(t) {
  const [u, p] = t < 0.4 ? [1 - t / 0.4, 2.1] : [(t - 0.4) / 0.6, 1.75];
  return W * Math.pow(1 - Math.pow(Math.min(1, u), p), 1 / p);
}
var shell = (t, s) => [FRONT + t * SPAN, s * halfAt(t)];
function scute(corners, n) {
  const pts = [];
  corners.forEach(([t0, s0], i) => {
    const [t1, s1] = corners[(i + 1) % corners.length];
    for (let k = 0;k < 5; k += 1)
      pts.push(shell(t0 + (t1 - t0) * k / 5, s0 + (s1 - s0) * k / 5));
  });
  const c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
  const r = pts.reduce((s, p) => s + Math.hypot(p[0] - c[0], p[1] - c[1]), 0) / pts.length;
  const rays = Array.from({ length: 12 }, (_, k) => {
    const a = (k + n % 3 / 3) / 12 * Math.PI * 2;
    const far = r * 1.8;
    const tip = (da) => [c[0] + Math.cos(a + da) * far, c[1] + Math.sin(a + da) * far];
    return { tri: [c, tip(-0.12), tip(0.12)], dark: k % 2 === 0 };
  });
  return { pts, c, r, rays };
}
var TV = [0.11, 0.28, 0.44, 0.6, 0.77, 0.93];
var SV = [0.26, 0.21, 0.2, 0.2, 0.2, 0.12];
var SM = [0.3, 0.32, 0.31, 0.3, 0.26];
var scutes = [];
for (let i = 0;i < 5; i += 1) {
  const m = (TV[i] + TV[i + 1]) / 2;
  const [a, b, c, d] = [TV[i], TV[i + 1], SV[i], SV[i + 1]];
  scutes.push(scute([[a, -c], [m, -SM[i]], [b, -d], [b, d], [m, SM[i]], [a, c]], i));
}
var edge = [];
for (let i = 0;i < 6; i += 1) {
  edge.push([TV[i], SV[i]]);
  if (i < 5)
    edge.push([(TV[i] + TV[i + 1]) / 2, SM[i]]);
}
var seamAt = [0, 3, 5, 7, 10];
var seamOut = [0.09, 0.42, 0.575, 0.735, 0.93];
for (const side of [1, -1]) {
  for (let c = 0;c < 4; c += 1) {
    const corners = [[seamOut[c], 0.97], ...edge.slice(seamAt[c], seamAt[c + 1] + 1), [seamOut[c + 1], 0.97]];
    scutes.push(scute(corners.map(([t, s]) => [t, s * side]), 5 + c + 4 * (side > 0 ? 0 : 1)));
  }
}
var contour = [];
for (let i = 0;i <= 40; i += 1)
  contour.push(shell((1 - Math.cos(Math.PI * i / 40)) / 2, 1));
for (let i = 39;i >= 1; i -= 1)
  contour.push([contour[i][0], -contour[i][1]]);
var ticks = [];
var since = 0;
contour.forEach(([b, y], i) => {
  const [pb, py] = contour[(i + contour.length - 1) % contour.length];
  since += Math.hypot(b - pb, y - py);
  if (since < 8)
    return;
  since = 0;
  const cb = FRONT + 0.44 * SPAN - b;
  const d = Math.hypot(cb, y);
  ticks.push([[b, y], [b + cb / d * RING, y - y / d * RING]]);
});
var HEAD3 = [
  [0, 0],
  [0.7, 2.4],
  [2, 4],
  [4, 5.3],
  [6.5, 6.1],
  [9, 6.2],
  [11.5, 5.4],
  [13.5, 4.8],
  [16, 5.4],
  [19, 7],
  [22, 8.8],
  [26, 10]
];
var CROWN2 = [
  [[3.4, -3.4], [3.4, 3.4]],
  [[1, 0], [5.8, 0]],
  [[5.8, 0], [8.8, 3.6]],
  [[5.8, 0], [8.8, -3.6]],
  [[8.8, -4.8], [8.8, 4.8]]
];
var NECK = 26;
var FLIP = 0.42 * L;
var SHOULDER = [27, 24];
var FLIP_W = [[0, 7], [0.12, 8], [0.3, 7.8], [0.55, 6.6], [0.78, 4.9], [0.9, 3.2], [0.97, 1.6], [1, 0.5]];
var REAR = 0.17 * L;
var REAR_ROOT = [78, 13];
var REAR_W = [[0, 5], [0.25, 6], [0.6, 5], [0.85, 3], [1, 0.8]];
var SWEEP = [
  [0, 0.66, 0],
  [0.18, -0.12, -5],
  [0.38, -0.7, -0.6],
  [0.5, -0.78, 0],
  [0.62, -0.75, 0.5],
  [0.82, -0.2, 4.5]
];
var LIFT = [[0, 0.9, 0], [0.18, 0, -5], [0.38, -0.45, 0], [0.62, -0.12, 0.5], [0.82, 0.5, 3.5]];
var GLIDE = { sweep: -0.75, lift: -0.1 };
function ride(keys, phase) {
  const p = phase - Math.floor(phase);
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= p)
    i += 1;
  const [t0, v0, m0] = keys[i];
  const [next, v1, m1] = keys[(i + 1) % keys.length];
  const h = next + (i + 1 >= keys.length ? 1 : 0) - t0;
  const x = (p - t0) / h;
  const [x2, x3] = [x * x, x * x * x];
  return (2 * x3 - 3 * x2 + 1) * v0 + (x3 - 2 * x2 + x) * h * m0 + (3 * x2 - 2 * x3) * v1 + (x3 - x2) * h * m1;
}
function drawTurtle(ctx, a, tile) {
  const fine = tile === 0;
  const f = poseOf(a);
  const phase = strokes(a) % 1;
  const turn = clamp2(a.curve * L * turtle.turn, -1.3, 1.3);
  const P = (b, y) => at(f, -b, y);
  const line = (pts) => {
    pts.forEach(([b, y], i) => i === 0 ? ctx.moveTo(...P(b, y)) : ctx.lineTo(...P(b, y)));
  };
  const blob = (pts) => {
    const mid = (i) => {
      const [b0, y0] = pts[i % pts.length];
      const [b1, y1] = pts[(i + 1) % pts.length];
      return [(b0 + b1) / 2, (y0 + y1) / 2];
    };
    ctx.beginPath();
    ctx.moveTo(...P(...mid(pts.length - 1)));
    pts.forEach(([b, y], i) => ctx.quadraticCurveTo(...P(b, y), ...P(...mid(i))));
    ctx.closePath();
  };
  const trace = (pts) => {
    ctx.beginPath();
    line(pts);
    ctx.closePath();
  };
  const skin = () => {
    ctx.fillStyle = SKIN.scale;
    ctx.fill();
    ctx.lineWidth = 0.9;
    ctx.lineJoin = "round";
    ctx.strokeStyle = SKIN.edge;
    ctx.stroke();
  };
  blob([[84, 2.6], [89, 2.2], [92.5, 0.9], [92.5, -0.9], [89, -2.2], [84, -2.6]]);
  skin();
  for (const side of [1, -1]) {
    const angle = clamp2(0.42 + side * 0.45 * turn + 0.05 * Math.sin(2 * Math.PI * (phase + 0.1)), 0.1, 1);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const one = [];
    const other = [];
    for (let i = 0;i <= 8; i += 1) {
      const s = i / 8;
      const h = table(REAR_W, s);
      const b = REAR_ROOT[0] + cos * REAR * s;
      const y = side * (REAR_ROOT[1] + sin * REAR * s);
      one.push([b - side * sin * h, y + cos * h]);
      other.unshift([b + side * sin * h, y - cos * h]);
    }
    blob([...one, ...other]);
    skin();
  }
  const reach = 1.2 * Math.sin(2 * Math.PI * (phase + 0.05));
  const yaw = 0.2 * turn;
  const swing = (b, y) => {
    const ahead = NECK - b + reach;
    return [NECK - (ahead * Math.cos(yaw) - y * Math.sin(yaw)), ahead * Math.sin(yaw) + y * Math.cos(yaw)];
  };
  blob([...HEAD3.map(([b, h]) => swing(b, h)), ...HEAD3.slice(1, -1).reverse().map(([b, h]) => swing(b, -h))]);
  skin();
  if (fine) {
    ctx.strokeStyle = SKIN.seam;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const seam of CROWN2)
      line(seam.map(([b, y]) => swing(b, y)));
    ctx.stroke();
  }
  ctx.fillStyle = EYE;
  for (const side of [1, -1]) {
    ctx.beginPath();
    ctx.arc(...P(...swing(6.4, side * 5)), 1.15, 0, Math.PI * 2);
    ctx.fill();
  }
  const rate = (ride(SWEEP, phase + 0.01) - ride(SWEEP, phase - 0.01)) / 0.02;
  for (const side of [1, -1]) {
    const hold = side * turn > 0 ? clamp2(0.4 * Math.abs(turn), 0, 0.5) : 0;
    const sweep = ride(SWEEP, phase) * (1 - hold) + GLIDE.sweep * hold;
    const lift = ride(LIFT, phase) * (1 - hold) + GLIDE.lift * hold;
    const bend = -0.06 * rate * (1 - hold);
    const span = FLIP * Math.cos(lift);
    const chord = 1 - 0.2 * Math.abs(Math.sin(lift));
    const N = 14;
    const lead = [];
    const trail = [];
    const dir = [];
    let [b, y] = [SHOULDER[0], side * SHOULDER[1]];
    for (let i = 0;i <= N; i += 1) {
      const s = i / N;
      const angle = sweep + bend * (Math.pow(s, 1.5) - 0.4) - 0.25 * Math.pow(s, 1.5);
      const [nb, ny] = [-Math.cos(angle), -side * Math.sin(angle)];
      const h = table(FLIP_W, s) * chord;
      lead.push([b + nb * h * 0.82, y + ny * h * 0.82]);
      trail.push([b - nb * h * 1.18, y - ny * h * 1.18]);
      dir.push([-Math.sin(angle), side * Math.cos(angle)]);
      b += dir[i][0] * span / N;
      y += dir[i][1] * span / N;
    }
    blob([...lead, ...[...trail].reverse()]);
    skin();
    if (!fine)
      continue;
    ctx.strokeStyle = SKIN.seam;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (const [i, share] of [[3, 0.7], [6, 0.8], [9, 0.75], [12, 0.7]]) {
      const [lb, ly] = lead[i];
      const [tb, ty] = trail[i];
      line([[lb, ly], [lb + (tb - lb) * share, ly + (ty - ly) * share]]);
    }
    ctx.stroke();
    const [cb, cy] = lead[10];
    const out = trail[10];
    ctx.strokeStyle = SKIN.claw;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    line([[cb, cy], [cb + dir[10][0] * 2.2 + (cb - out[0]) * 0.1, cy + dir[10][1] * 2.2 + (cy - out[1]) * 0.1]]);
    ctx.stroke();
    ctx.lineCap = "butt";
  }
  ctx.save();
  trace(contour);
  ctx.clip();
  ctx.fillStyle = SHELL.ring;
  ctx.fill();
  for (const s of scutes) {
    trace(s.pts);
    const [cx, cy] = P(...s.c);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, s.r * 1.1);
    grad.addColorStop(0, SHELL.centre);
    grad.addColorStop(1, SHELL.base);
    ctx.fillStyle = grad;
    ctx.fill();
    if (!fine)
      continue;
    ctx.save();
    ctx.clip();
    for (const ray of s.rays) {
      trace(ray.tri);
      ctx.fillStyle = ray.dark ? STREAK.dark : STREAK.pale;
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.lineWidth = 0.9;
  ctx.lineJoin = "round";
  ctx.strokeStyle = SHELL.seam;
  ctx.beginPath();
  for (const s of scutes) {
    line(s.pts);
    ctx.closePath();
  }
  ctx.stroke();
  trace(contour);
  ctx.lineWidth = RING * 2 + 1.2;
  ctx.stroke();
  ctx.lineWidth = RING * 2;
  ctx.strokeStyle = SHELL.ring;
  ctx.stroke();
  if (fine) {
    ctx.lineWidth = 0.9;
    ctx.strokeStyle = SHELL.seam;
    ctx.beginPath();
    for (const tick of ticks)
      line(tick);
    ctx.stroke();
  }
  ctx.restore();
  trace(contour);
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = SHELL.seam;
  ctx.stroke();
}

// src/draw/all.ts
var DRAW = {
  shark: drawShark,
  cetacean: drawCetacean,
  turtle: drawTurtle,
  ray: drawRay,
  squid: drawSquid,
  school: drawSchool
};

// src/svg.ts
var num = (n) => String(Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n));
var finite = (...v) => v.every(Number.isFinite);
var frac = (n) => String(Math.round(n * 100) / 100);

class SvgPath {
  parts = [];
  polys = [];
  closed = [];
  open = false;
  k = 1;
  ox = 0;
  oy = 0;
  scaleAbout(k, ox = 0, oy = 0) {
    [this.k, this.ox, this.oy] = [k, ox, oy];
  }
  map(x, y) {
    return [this.ox + (x - this.ox) * this.k, this.oy + (y - this.oy) * this.k];
  }
  reset() {
    this.parts = [];
    this.polys = [];
    this.closed = [];
    this.open = false;
  }
  start(x, y) {
    this.polys.push([x, y]);
    this.closed.push(false);
  }
  to(x, y) {
    this.polys[this.polys.length - 1].push(x, y);
  }
  get here() {
    const p = this.polys[this.polys.length - 1];
    return [p[p.length - 2], p[p.length - 1]];
  }
  moveTo(x, y) {
    if (!finite(x, y))
      return;
    this.mv(...this.map(x, y));
  }
  lineTo(x, y) {
    if (!finite(x, y))
      return;
    const [px, py] = this.map(x, y);
    if (!this.open)
      return this.mv(px, py);
    this.ln(px, py);
  }
  quadraticCurveTo(cx, cy, x, y) {
    if (!finite(cx, cy, x, y))
      return;
    const [qx, qy] = this.map(cx, cy);
    const [px, py] = this.map(x, y);
    if (!this.open)
      this.mv(qx, qy);
    this.qd(qx, qy, px, py);
  }
  bezierCurveTo(c1x, c1y, c2x, c2y, x, y) {
    if (!finite(c1x, c1y, c2x, c2y, x, y))
      return;
    const [ax, ay] = this.map(c1x, c1y);
    const [bx, by] = this.map(c2x, c2y);
    const [px, py] = this.map(x, y);
    if (!this.open)
      this.mv(ax, ay);
    this.bz(ax, ay, bx, by, px, py);
  }
  mv(x, y) {
    this.parts.push(`M${num(x)} ${num(y)}`);
    this.start(x, y);
    this.open = true;
  }
  ln(x, y) {
    this.parts.push(`L${num(x)} ${num(y)}`);
    this.to(x, y);
  }
  qd(cx, cy, x, y) {
    this.parts.push(`Q${num(cx)} ${num(cy)} ${num(x)} ${num(y)}`);
    const [x0, y0] = this.here;
    for (let i = 1;i <= 6; i += 1) {
      const t = i / 6;
      const u = 1 - t;
      this.to(u * u * x0 + 2 * u * t * cx + t * t * x, u * u * y0 + 2 * u * t * cy + t * t * y);
    }
  }
  bz(c1x, c1y, c2x, c2y, x, y) {
    this.parts.push(`C${num(c1x)} ${num(c1y)} ${num(c2x)} ${num(c2y)} ${num(x)} ${num(y)}`);
    const [x0, y0] = this.here;
    for (let i = 1;i <= 8; i += 1) {
      const t = i / 8;
      const u = 1 - t;
      const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      this.to(a * x0 + b * c1x + c * c2x + d * x, a * y0 + b * c1y + c * c2y + d * y);
    }
  }
  closePath() {
    this.parts.push("Z");
    if (this.polys.length === 0)
      return;
    this.closed[this.closed.length - 1] = true;
    const p = this.polys[this.polys.length - 1];
    this.start(p[0], p[1]);
  }
  arc(x, y, r, a0, a1, ccw = false) {
    this.ellipse(x, y, r, r, 0, a0, a1, ccw);
  }
  ellipse(x, y, rx, ry, rot, a0, a1, ccw = false) {
    if (!finite(x, y, rx, ry, rot, a0, a1))
      return;
    const TAU = Math.PI * 2;
    let span = a1 - a0;
    if (!ccw)
      span = span >= TAU ? TAU : (span % TAU + TAU) % TAU;
    else
      span = span <= -TAU ? -TAU : -((-span % TAU + TAU) % TAU);
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const p = (t) => [x + c * rx * Math.cos(t) - s * ry * Math.sin(t), y + s * rx * Math.cos(t) + c * ry * Math.sin(t)];
    const dp = (t) => [-c * rx * Math.sin(t) - s * ry * Math.cos(t), -s * rx * Math.sin(t) + c * ry * Math.cos(t)];
    this.lineTo(...p(a0));
    const n = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2) - 1e-9));
    const dt = span / n;
    const k = 4 / 3 * Math.tan(dt / 4);
    for (let i = 0;i < n; i += 1) {
      const [t0, t1] = [a0 + dt * i, a0 + dt * (i + 1)];
      const [p0, p1, d0, d1] = [p(t0), p(t1), dp(t0), dp(t1)];
      this.bezierCurveTo(p0[0] + k * d0[0], p0[1] + k * d0[1], p1[0] - k * d1[0], p1[1] - k * d1[1], ...p1);
    }
  }
  get d() {
    return this.parts.join("");
  }
}

class SvgCtx extends SvgPath {
  fillStyle = "#000";
  strokeStyle = "#000";
  lineWidth = 1;
  lineCap = "butt";
  lineJoin = "round";
  globalAlpha = 1;
  into;
  stack = [];
  ids = 0;
  constructor(root) {
    super();
    this.into = root;
  }
  beginPath() {
    this.reset();
  }
  save() {
    const { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, into } = this;
    this.stack.push({ fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, into });
  }
  restore() {
    const s = this.stack.pop();
    if (s !== undefined)
      Object.assign(this, s);
  }
  id() {
    this.ids += 1;
    return `i${this.ids}`;
  }
  paint(style) {
    if (typeof style === "string")
      return style;
    const id = this.id();
    this.into.kids.push({ ...style.el, attrs: { ...style.el.attrs, id } });
    return `url(#${id})`;
  }
  shape(path, attrs) {
    const d = (path ?? this).d;
    if (d === "")
      return;
    if (this.globalAlpha < 1)
      attrs.opacity = frac(this.globalAlpha);
    this.into.kids.push({ tag: "path", attrs: { d, ...attrs }, kids: [] });
  }
  fill(path) {
    this.shape(path, { fill: this.paint(this.fillStyle) });
  }
  stroke(path) {
    const attrs = { fill: "none", stroke: this.paint(this.strokeStyle), "stroke-width": num(this.lineWidth) };
    if (this.lineCap !== "butt")
      attrs["stroke-linecap"] = this.lineCap;
    if (this.lineJoin !== "miter")
      attrs["stroke-linejoin"] = this.lineJoin;
    this.shape(path, attrs);
  }
  clip(path) {
    const id = this.id();
    this.into.kids.push({ tag: "clipPath", attrs: { id }, kids: [{ tag: "path", attrs: { d: (path ?? this).d }, kids: [] }] });
    const g = { tag: "g", attrs: { "clip-path": `url(#${id})` }, kids: [] };
    this.into.kids.push(g);
    this.into = g;
  }
  gradient(tag, attrs) {
    const el = { tag, attrs: { gradientUnits: "userSpaceOnUse", ...attrs }, kids: [] };
    return { el, addColorStop: (offset, color) => el.kids.push({ tag: "stop", attrs: { offset: frac(offset), "stop-color": color }, kids: [] }) };
  }
  createLinearGradient(x1, y1, x2, y2) {
    return this.gradient("linearGradient", { x1: num(x1), y1: num(y1), x2: num(x2), y2: num(y2) });
  }
  createRadialGradient(_x0, _y0, _r0, x, y, r) {
    return this.gradient("radialGradient", { cx: num(x), cy: num(y), r: num(r) });
  }
}
var fixed = (k, v) => k === "id" || v.includes("url(");
function signature(el) {
  const keys = Object.keys(el.attrs).sort().map((k) => fixed(k, el.attrs[k]) ? `${k}=${el.attrs[k]}` : k === "d" ? `d:${el.attrs.d.replace(/[^A-Z]/g, "")}` : k);
  return `${el.tag}(${keys.join(",")})[${el.kids.map(signature).join("")}]`;
}
var esc = (v) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
function merge(els, begin, dur, ids) {
  const first = els[0];
  const rename = (v) => v.replace(/url\(#/g, `url(#${ids}`);
  let attrs = "";
  let moves = "";
  for (const [k, v] of Object.entries(first.attrs)) {
    attrs += ` ${k}="${esc(k === "id" ? ids + v : rename(v))}"`;
    const values = els.map((e) => e.attrs[k]);
    if (values.some((x) => x !== v))
      moves += `<animate attributeName="${k}" values="${esc(values.join(";"))}" begin="${frac(begin)}s" dur="${frac(dur)}s" fill="freeze"/>`;
  }
  const kids = first.kids.map((_, i) => merge(els.map((e) => e.kids[i]), begin, dur, ids)).join("");
  return `<${first.tag}${attrs}>${moves}${kids}</${first.tag}>`;
}
function animate(moments, step) {
  const runs = [];
  moments.forEach((m, i) => {
    const last = runs[runs.length - 1];
    if (last !== undefined && signature(moments[last[0]]) === signature(m))
      last[1] = i;
    else
      runs.push([i, i]);
  });
  return runs.map(([a, b], r) => {
    const body = merge(moments.slice(a, b + 1), a * step, Math.max(step, (b - a) * step), `r${r}`);
    if (runs.length === 1)
      return body;
    const next = runs[r + 1];
    const show = r === 0 ? "" : `<set attributeName="visibility" to="visible" begin="${frac(a * step)}s"${next ? ` end="${frac(next[0] * step)}s"` : ""}/>`;
    const hide = r === 0 && next ? `<set attributeName="visibility" to="hidden" begin="${frac(next[0] * step)}s"/>` : "";
    return `<g${r === 0 ? "" : ' visibility="hidden"'}>${show}${hide}${body}</g>`;
  }).join("");
}

// src/mosaic.ts
var GLYPHS = "$%tSX8@:;#S%X8tS";
var SHADES = [1, 0.886, 0.776, 0.659];
var GLYPH_INK = 0.227;
var GLYPH_LIFT = 0.72;
var OCEAN_NIGHT = "#0a2034";
var OCEAN_DAY = "#2f86ad";
var MONO_NIGHT = "#191919";
var MONO_DAY = "#e6e6e6";
var CLEAR = 0.85;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 1831565813 >>> 0;
    let t = a;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function tileTable() {
  const rand = rng(7);
  const shade = [];
  const glyph = [];
  for (let i = 0;i < 256; i += 1) {
    const r = rand();
    shade.push(SHADES[r < 0.4 ? 0 : r < 0.7 ? 1 : r < 0.9 ? 2 : 3]);
    glyph.push(rand() < 0.86 ? GLYPHS[Math.floor(rand() * GLYPHS.length)] : "");
  }
  return { shade, glyph };
}
var NAMED = { transparent: [0, 0, 0, 0], black: [0, 0, 0, 1], white: [255, 255, 255, 1] };
function parseColor(s) {
  if (s.startsWith("#")) {
    const h = s.length === 4 ? [...s.slice(1)].map((c) => c + c).join("") : s.slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1];
  }
  if (/^rgba?\(/.test(s)) {
    const [r = 0, g = 0, b = 0, a = 1] = s.replace(/[^\d.,]/g, "").split(",").map(Number);
    return [r, g, b, a];
  }
  const named = NAMED[s.trim().toLowerCase()];
  if (named === undefined)
    throw new Error(`mosaic: no colour ${JSON.stringify(s)} here; add it to NAMED`);
  return named;
}

class Gradient {
  stops = [];
  at;
  constructor(at) {
    this.at = at;
  }
  addColorStop(offset, color) {
    this.stops.push([offset, parseColor(color)]);
    this.stops.sort((p, q) => p[0] - q[0]);
  }
  color(x, y) {
    const t = Math.max(0, Math.min(1, this.at(x, y)));
    const i = this.stops.findIndex(([o]) => o >= t);
    if (i <= 0)
      return (this.stops[i === 0 ? 0 : this.stops.length - 1] ?? [0, [0, 0, 0, 0]])[1];
    const [[o0, c0], [o1, c1]] = [this.stops[i - 1], this.stops[i]];
    const f = (t - o0) / (o1 - o0 || 1);
    return c0.map((v, k) => v + (c1[k] - v) * f);
  }
}
function rowSpans(polys, j0, j1, step) {
  const hits = Array.from({ length: Math.max(0, j1 - j0 + 1) }, () => []);
  for (const p of polys) {
    const n = p.length / 2;
    for (let i = 0;i < n; i += 1) {
      const e = (i + 1) % n;
      const [x0, y0, x1, y1] = [p[i * 2], p[i * 2 + 1], p[e * 2], p[e * 2 + 1]];
      if (y0 === y1)
        continue;
      const dir = y1 > y0 ? 1 : -1;
      const [lo, hi] = y1 > y0 ? [y0, y1] : [y1, y0];
      for (let j = Math.max(j0, Math.ceil(lo / step - 0.5));j <= Math.min(j1, Math.ceil(hi / step - 0.5) - 1); j += 1) {
        const y = (j + 0.5) * step;
        hits[j - j0].push(x0 + (y - y0) / (y1 - y0) * (x1 - x0), dir);
      }
    }
  }
  return hits.map((h) => {
    const order = Array.from({ length: h.length / 2 }, (_, k) => k).sort((p, q) => h[p * 2] - h[q * 2]);
    const out = [];
    let wind = 0;
    for (const k of order) {
      const was = wind;
      wind += h[k * 2 + 1];
      if (was === 0 !== (wind === 0))
        out.push(h[k * 2]);
    }
    return out;
  });
}
var within = (s, x) => {
  for (let k = 0;k < s.length; k += 2)
    if (x >= s[k] && x <= s[k + 1])
      return true;
  return false;
};
function bounds(polys, pad) {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of polys)
    for (let i = 0;i < p.length; i += 2) {
      l = Math.min(l, p[i]);
      r = Math.max(r, p[i]);
      t = Math.min(t, p[i + 1]);
      b = Math.max(b, p[i + 1]);
    }
  return [l - pad, t - pad, r + pad, b + pad];
}
var S = 2;

class RasterCtx extends SvgPath {
  fillStyle = "#000";
  strokeStyle = "#000";
  lineWidth = 1;
  lineCap = "butt";
  lineJoin = "round";
  globalAlpha = 1;
  clips = [];
  stamp;
  stroked = 0;
  stack = [];
  cols;
  rows;
  tile;
  w;
  h;
  r;
  g;
  b;
  a;
  box = [Infinity, Infinity, -Infinity, -Infinity];
  constructor(cols, rows, tile) {
    super();
    [this.cols, this.rows, this.tile] = [cols, rows, tile];
    this.w = cols * S;
    this.h = rows * S;
    const n = this.w * this.h;
    [this.r, this.g, this.b, this.a] = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    this.stamp = new Uint32Array(n);
  }
  beginPath() {
    this.reset();
  }
  save() {
    const { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, clips } = this;
    this.stack.push({ fillStyle, strokeStyle, lineWidth, lineCap, lineJoin, globalAlpha, clips });
  }
  restore() {
    const s = this.stack.pop();
    if (s !== undefined)
      Object.assign(this, s);
  }
  clip(path) {
    this.clips = [...this.clips, { polys: (path ?? this).polys }];
  }
  createLinearGradient(x1, y1, x2, y2) {
    const [dx, dy] = [x2 - x1, y2 - y1];
    const l2 = dx * dx + dy * dy || 1;
    return new Gradient((x, y) => ((x - x1) * dx + (y - y1) * dy) / l2);
  }
  createRadialGradient(_x0, _y0, _r0, x, y, r) {
    return new Gradient((px, py) => Math.hypot(px - x, py - y) / (r || 1));
  }
  fill(path) {
    const polys = (path ?? this).polys;
    const step = this.tile / S;
    const [, t, , b] = bounds(polys, 0);
    const paint = this.painter(this.fillStyle);
    const j0 = Math.max(0, Math.ceil(t / step - 0.5));
    const rows = rowSpans(polys, j0, Math.min(this.h - 1, Math.floor(b / step - 0.5)), step);
    for (let j = j0;j < j0 + rows.length; j += 1) {
      const s = rows[j - j0];
      for (let k = 0;k < s.length; k += 2)
        for (let i = Math.max(0, Math.ceil(s[k] / step - 0.5));i <= Math.min(this.w - 1, Math.floor(s[k + 1] / step - 0.5)); i += 1)
          paint(i, j);
    }
  }
  stroke(path) {
    const { polys, closed } = path ?? this;
    const step = this.tile / S;
    const half = this.lineWidth / 2;
    const paint = this.painter(this.strokeStyle);
    this.stroked += 1;
    polys.forEach((p, n) => {
      const count = p.length / 2;
      for (let s = 0;s < (closed[n] ? count : count - 1); s += 1) {
        const e = (s + 1) % count;
        const [x0, y0, x1, y1] = [p[s * 2], p[s * 2 + 1], p[e * 2], p[e * 2 + 1]];
        const [dx, dy] = [x1 - x0, y1 - y0];
        const l2 = dx * dx + dy * dy || 1;
        for (let j = Math.max(0, Math.ceil((Math.min(y0, y1) - half) / step - 0.5));j <= Math.min(this.h - 1, Math.floor((Math.max(y0, y1) + half) / step - 0.5)); j += 1) {
          for (let i = Math.max(0, Math.ceil((Math.min(x0, x1) - half) / step - 0.5));i <= Math.min(this.w - 1, Math.floor((Math.max(x0, x1) + half) / step - 0.5)); i += 1) {
            const [x, y] = [(i + 0.5) * step, (j + 0.5) * step];
            const u = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2));
            const [ex, ey] = [x0 + dx * u - x, y0 + dy * u - y];
            const k = j * this.w + i;
            if (ex * ex + ey * ey > half * half || this.stamp[k] === this.stroked)
              continue;
            this.stamp[k] = this.stroked;
            paint(i, j);
          }
        }
      }
    });
  }
  painter(style) {
    const step = this.tile / S;
    const flat = typeof style === "string" ? parseColor(style) : undefined;
    const alpha = this.globalAlpha;
    const clips = this.clips;
    const box = this.box;
    return (i, j) => {
      const [x, y] = [(i + 0.5) * step, (j + 0.5) * step];
      for (const c of clips) {
        if (c.rows === undefined) {
          const [, t, , b] = bounds(c.polys, 0);
          const j0 = Math.max(0, Math.ceil(t / step - 0.5));
          c.rows = { j0, spans: rowSpans(c.polys, j0, Math.min(this.h - 1, Math.floor(b / step - 0.5)), step) };
        }
        const s = c.rows.spans[j - c.rows.j0];
        if (s === undefined || !within(s, x))
          return;
      }
      const [cr, cg, cb, ca] = flat ?? style.color(x, y);
      const al = ca * alpha;
      const k = j * this.w + i;
      this.r[k] = cr * al + this.r[k] * (1 - al);
      this.g[k] = cg * al + this.g[k] * (1 - al);
      this.b[k] = cb * al + this.b[k] * (1 - al);
      this.a[k] = al + this.a[k] * (1 - al);
      if (i < box[0])
        box[0] = i;
      if (j < box[1])
        box[1] = j;
      if (i > box[2])
        box[2] = i;
      if (j > box[3])
        box[3] = j;
    };
  }
  cast(by, dark) {
    const [i0, j0, i1, j1] = this.box;
    if (i1 < i0)
      return;
    const [tx1, ty1] = [Math.min(this.cols - 1, Math.floor((i1 + by) / S)), Math.min(this.rows - 1, Math.floor((j1 + by) / S))];
    for (let ty = Math.floor((j0 + by) / S);ty <= ty1; ty += 1) {
      for (let tx = Math.floor((i0 + by) / S);tx <= tx1; tx += 1) {
        let a = 0;
        for (let j = Math.max(0, ty * S - by);j < (ty + 1) * S - by; j += 1)
          for (let i = Math.max(0, tx * S - by);i < (tx + 1) * S - by; i += 1)
            a += this.a[j * this.w + i];
        if (a / (S * S) >= 0.5)
          dark(ty * this.cols + tx);
      }
    }
  }
  take(lit) {
    const [i0, j0, i1, j1] = this.box;
    if (i1 < i0)
      return;
    for (let ty = Math.floor(j0 / S);ty <= Math.floor(j1 / S); ty += 1) {
      for (let tx = Math.floor(i0 / S);tx <= Math.floor(i1 / S); tx += 1) {
        let [r, g, b, a] = [0, 0, 0, 0];
        for (let dy = 0;dy < S; dy += 1)
          for (let dx = 0;dx < S; dx += 1) {
            const k = (ty * S + dy) * this.w + tx * S + dx;
            r += this.r[k];
            g += this.g[k];
            b += this.b[k];
            a += this.a[k];
          }
        if (a / (S * S) >= 0.5)
          lit(ty * this.cols + tx, r / a, g / a, b / a);
      }
    }
    for (let j = j0;j <= j1; j += 1) {
      const k = j * this.w;
      for (const buf of [this.r, this.g, this.b, this.a])
        buf.fill(0, k + i0, k + i1 + 1);
    }
    this.box = [Infinity, Infinity, -Infinity, -Infinity];
  }
}
function apart2(p, q) {
  const [lp, lq] = [p >>> 24, q >>> 24];
  const colour = Math.max(Math.abs((p >> 16 & 255) - (q >> 16 & 255)), Math.abs((p >> 8 & 255) - (q >> 8 & 255)), Math.abs((p & 255) - (q & 255)));
  return Math.max(colour * Math.max(lp, lq) / LEVELS, Math.abs(lp - lq) * 25);
}
var SAME = 14;
var LEVELS = 10;
function waterStyle(dark, light) {
  return `<style>.w{fill:${dark}}.ws{stroke:${dark}}.gl{fill-opacity:${1 - GLYPH_INK}}.ink{fill:#fff;fill-opacity:.2}.grid{stroke:#fff;stroke-opacity:.028}` + `@media (prefers-color-scheme:light){.w{fill:${light}}.ws{stroke:${light}}.gl{fill-opacity:${GLYPH_LIFT}}.ink{fill:#000;fill-opacity:.12}.grid{stroke:#000;stroke-opacity:.05}}</style>`;
}
function createMosaic(width, height, tile, texture = true) {
  const cols = Math.ceil(width / tile);
  const rows = Math.ceil(height / tile);
  const ctx = new RasterCtx(cols, rows, tile);
  const Q = 6;
  const q = (v, step) => Math.max(0, Math.min(255, Math.round(v / step) * step));
  const table = tileTable();
  const span = 16 * tile;
  let shades = "";
  let glyphs = "";
  for (const shade of SHADES) {
    let d = "";
    table.shade.forEach((s, i) => {
      if (s === shade)
        d += `M${i % 16 * tile} ${Math.floor(i / 16) * tile}h${tile}v${tile}h${-tile}z`;
    });
    if (shade < 1)
      shades += `<path fill-opacity="${Math.round((1 - shade) * 1000) / 1000}" d="${d}"/>`;
  }
  const [xs, ys] = [[], []];
  table.glyph.forEach((g, i) => {
    if (g === "")
      return;
    xs.push(i % 16 * tile + tile / 2);
    ys.push(Math.floor(i / 16) * tile + tile * 0.54);
    glyphs += g;
  });
  let gaps = "";
  for (let k = 0;k <= 16; k += 1)
    gaps += `M${k * tile} 0V${span}M0 ${k * tile}H${span}`;
  const rand = rng(99);
  let dashes = "";
  for (let i = 0;i < 120; i += 1)
    dashes += `M${Math.floor(rand() * cols) * tile + tile * 0.3} ${Math.floor(rand() * rows) * tile + tile * 0.45}h${tile * 0.4}v${tile * 0.1}h${-tile * 0.4}z`;
  const under = `<defs><pattern id="p" class="w" width="${span}" height="${span}" patternUnits="userSpaceOnUse">${shades}` + `<text class="gl" font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace" font-weight="700" font-size="${tile * 0.72}" text-anchor="middle" dominant-baseline="middle" x="${xs.join(" ")}" y="${ys.join(" ")}">${glyphs}</text>` + `<path class="ws" d="${gaps}" stroke-width="${tile * 0.12}"/></pattern>` + `<pattern id="grid" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse"><path class="grid" d="M0 0H${tile}M0 0V${tile}" fill="none"/></pattern></defs>` + (texture ? `<path class="ink" d="${dashes}"/>` : "");
  const whole = `<rect width="${width}" height="${height}" fill="url(#p)"/><rect width="${width}" height="${height}" fill="url(#grid)"/>`;
  const over = (lit) => {
    if (texture)
      return whole;
    let d = "";
    for (const c of lit)
      d += `M${c % 1024 * span} ${Math.floor(c / 1024) * span}h${span}v${span}h${-span}z`;
    return d === "" ? "" : `<path fill="url(#p)" d="${d}"/>`;
  };
  const paths = (tiles) => {
    const byColour = new Map;
    for (const [t, c] of tiles)
      (byColour.get(c) ?? byColour.set(c, []).get(c)).push(t);
    let out = "";
    for (const [c, ts] of byColour) {
      ts.sort((p, n) => p - n);
      let d = "";
      let [px, py] = [0, 0];
      for (let k = 0;k < ts.length; ) {
        let n = 1;
        while (k + n < ts.length && ts[k + n] === ts[k] + n && ts[k] % cols + n < cols)
          n += 1;
        const [x, y] = [ts[k] % cols, Math.floor(ts[k] / cols)];
        d += `${k === 0 ? `M${x} ${y}` : `m${x - px} ${y - py}`}h${n}`;
        [px, py] = [x + n, y];
        k += n;
      }
      const level = c >>> 24;
      const paint = c < 0 ? 'class="ws"' : `stroke="#${(c & 16777215).toString(16).padStart(6, "0")}"${level < LEVELS ? ` opacity="${level / LEVELS}"` : ""}`;
      out += `<path ${paint} d="${d}"/>`;
    }
    return out;
  };
  return {
    ctx,
    shot: () => new Int32Array(cols * rows).fill(-1),
    take(shot, depth, shadow = 0, off = 0) {
      if (shadow > 0)
        ctx.cast(Math.round(off * S / tile), (t) => void (shot[t] = shadow << 24));
      const level = Math.max(1, Math.round((1 - depth * CLEAR) * LEVELS));
      const step = Q * LEVELS / level;
      ctx.take((t, r, g, b) => {
        shot[t] = level << 24 | q(r, step) << 16 | q(g, step) << 8 | q(b, step);
      });
    },
    animate(shots, step) {
      const first = new Map;
      const lit = new Set;
      const light = (t) => void lit.add(Math.floor(t / cols / 16) * 1024 + Math.floor(t % cols / 16));
      shots[0].forEach((c, t) => {
        if (c === -1)
          return;
        first.set(t, c);
        light(t);
      });
      let body = paths(first);
      const shown = Int32Array.from(shots[0]);
      for (let k = 1;k < shots.length; k += 1) {
        const changed = new Map;
        const clear = new Map;
        shots[k].forEach((c, t) => {
          const was = shown[t];
          if (c === was || c !== -1 && was !== -1 && apart2(c, was) <= SAME)
            return;
          shown[t] = c;
          changed.set(t, c);
          if (c !== -1)
            light(t);
          if (c !== -1 && was !== -1 && c >>> 24 < LEVELS)
            clear.set(t, -1);
        });
        if (changed.size > 0)
          body += `<g visibility="hidden"><set attributeName="visibility" to="visible" begin="${Math.round(k * step * 100) / 100}s"/>${paths(clear)}${paths(changed)}</g>`;
      }
      return `${under}<g transform="scale(${tile}) translate(0 .5)" stroke-width="1" fill="none">${body}</g>${over(lit)}`;
    }
  };
}

// src/dots.ts
var SIZES = 12;
var WIDEST = 0.92;
function createDots(width, height, tile, look) {
  const cols = Math.ceil(width / tile);
  const rows = Math.ceil(height / tile);
  const ctx = new RasterCtx(cols, rows, tile);
  const [night, day] = [parseColor(MONO_NIGHT), parseColor(MONO_DAY)];
  const stops = look.ink.map(parseColor);
  const size = (far, weight) => {
    const l = (Math.min(1, far / 255 * weight) - look.cut) / (1 - look.cut);
    return Math.max(1, Math.round(Math.min(1, (Math.max(0, l) - 0.5) * look.contrast + 0.5) * SIZES));
  };
  const ink = (l) => {
    const t = Math.min(l * 3, 2.999);
    const [p, q] = [stops[Math.floor(t)], stops[Math.floor(t) + 1]];
    return `#${[0, 1, 2].map((i) => Math.round(p[i] + (q[i] - p[i]) * (t % 1)).toString(16).padStart(2, "0")).join("")}`;
  };
  const rules = (name, of) => {
    let css = "";
    for (let k = 1;k <= SIZES; k += 1)
      css += `.${name}${k}{stroke:${ink(of(k / SIZES))};stroke-width:${Math.min(WIDEST, Math.sqrt(k / SIZES) * 1.06).toFixed(2)}}`;
    return css;
  };
  const style = `<style>${rules("n", (l) => l)}@media (prefers-color-scheme:light){${rules("d", (l) => 0.7 * (1 - l))}}</style>`;
  const paths = (tiles) => {
    let out = "";
    for (const [c, ts] of tiles) {
      let d = "";
      let [px, py] = [0, 0];
      for (const t of ts) {
        const [x, y] = [t % cols, Math.floor(t / cols)];
        d += `m${x - px} ${y - py}h0`;
        [px, py] = [x, y];
      }
      out += `<path class="n${c >> 8} d${c & 255}" d="${d}"/>`;
    }
    return out;
  };
  const bare = (ts) => {
    let d = "";
    let [px, py] = [0, 0];
    for (let k = 0;k < ts.length; ) {
      let n = 1;
      while (k + n < ts.length && ts[k + n] === ts[k] + n && ts[k] % cols + n < cols)
        n += 1;
      const [x, y] = [ts[k] % cols, Math.floor(ts[k] / cols)];
      d += `m${x - px} ${y - py}h${n - 1}`;
      [px, py] = [x + n - 1, y];
      k += n;
    }
    return d === "" ? "" : `<path class="ws" stroke-linecap="square" stroke-width="1.06" d="${d}"/>`;
  };
  const add = (to, c, t) => void (to.get(c) ?? to.set(c, []).get(c)).push(t);
  return {
    ctx,
    shot: () => new Int32Array(cols * rows).fill(-1),
    take(shot, depth) {
      const clear = 1 - depth * CLEAR;
      ctx.take((t, r, g, b) => {
        const n = size(Math.hypot(r - night[0], g - night[1], b - night[2]) * clear, 1.2);
        const d = size(Math.hypot(r - day[0], g - day[1], b - day[2]) * clear, 0.9);
        shot[t] = n << 8 | d;
      });
    },
    animate(shots, step) {
      const first = new Map;
      shots[0].forEach((c, t) => {
        if (c !== -1)
          add(first, c, t);
      });
      let body = paths(first);
      const shown = Int32Array.from(shots[0]);
      for (let k = 1;k < shots.length; k += 1) {
        const lit = new Map;
        const gone = [];
        shots[k].forEach((c, t) => {
          const was = shown[t];
          if (c === was || c !== -1 && was !== -1 && Math.abs((c >> 8) - (was >> 8)) <= 1 && Math.abs((c & 255) - (was & 255)) <= 1)
            return;
          shown[t] = c;
          if (was !== -1 && (c === -1 || c >> 8 < was >> 8 || (c & 255) < (was & 255)))
            gone.push(t);
          if (c !== -1)
            add(lit, c, t);
        });
        if (gone.length > 0 || lit.size > 0)
          body += `<g visibility="hidden"><set attributeName="visibility" to="visible" begin="${Math.round(k * step * 100) / 100}s"/>${bare(gone)}${paths(lit)}</g>`;
      }
      return `${style}<g transform="scale(${tile}) translate(.5 .5)" stroke-width="1" stroke-linecap="round" fill="none">${body}</g>`;
    }
  };
}

// src/gpu/looks.ts
var shape = { glyphs: "", cell: [1.1, 1.1], contrast: 1.15, cut: 0.03, drift: 0 };
var SHAPES = [
  { ...shape, shape: "glyphs", mode: "glyphs", glyphs: " .:-=+*#%@", cell: [1, 1.8] },
  { ...shape, shape: "letters", mode: "tiles", glyphs: "ABCDEFGHKLMNOPRSTUVWXYZ", cell: [1.3, 1.3] },
  { ...shape, shape: "waves", mode: "glyphs", glyphs: " .-~=≈", cell: [1, 1.8], drift: 0.5 },
  { ...shape, shape: "braille", mode: "braille", cell: [0.8, 1.6] },
  { ...shape, shape: "dots", mode: "dots" },
  { ...shape, shape: "specks", mode: "specks" },
  { ...shape, shape: "dither", mode: "dither", cell: [0.35, 0.35] },
  { ...shape, shape: "studs", mode: "studs", cell: [1.6, 1.6], cut: 0 }
];
var colour = { across: false, flip: false, under: 0, glow: 0.2, scanlines: 0, vignette: 0.35, shimmer: 0, wake: 0, curve: 0, grain: 0, flicker: 0 };
var COLOURS = [
  { ...colour, colour: "sea", ink: "scene", paper: "water", under: 0.3 },
  { ...colour, colour: "chalk", ink: "#e9eef2", paper: "#0b0d10", flip: true, glow: 0.12, vignette: 0.25 },
  { ...colour, colour: "sonar", ink: ["#0b3b2c", "#1fa871", "#8df2b9", "#f1fff6"], paper: "#010805", glow: 0.45, scanlines: 0.5, vignette: 0.6, shimmer: 0.5, curve: 0.18, wake: 0.7 },
  { ...colour, colour: "lantern", ink: ["#4a2206", "#d9781c", "#ffc46b", "#fff4dc"], paper: "#080401", glow: 0.55, scanlines: 0.2, vignette: 0.5, wake: 0.35 },
  { ...colour, colour: "reel", ink: ["#17130f", "#6f6558", "#cbbfa9", "#fff7e6"], paper: "#0a0806", glow: 0.25, vignette: 0.75, grain: 0.14, flicker: 1 },
  { ...colour, colour: "current", ink: ["#0a2a4a", "#1c7fc4", "#6fd3f2", "#eafcff"], paper: "#020912", shimmer: 0.35, wake: 0.45 },
  { ...colour, colour: "plankton", ink: ["#0b3a4a", "#19c2b2", "#9af7e2", "#ffffff"], paper: "#01080c", glow: 0.6, vignette: 0.5, wake: 0.85 },
  { ...colour, colour: "tide", ink: ["#8ff3ff", "#2aa7ff", "#5b5bff", "#b14cff"], across: true, paper: "#03040c", under: 0.14, shimmer: 0.3, wake: 0.5 },
  { ...colour, colour: "sand", ink: ["#ffe3a3", "#ff9d5c", "#e0527a", "#6a2c9c"], across: true, paper: "#0b0508", under: 0.16, glow: 0 },
  { ...colour, colour: "bubbles", ink: ["#ffd6f2", "#ff7ac8", "#a25bff", "#3d5bff"], across: true, paper: "#07030d", under: 0.14, glow: 0.15, wake: 0.55 }
];
function look(shapeName, colourName) {
  const s = SHAPES.find((x) => x.shape === shapeName);
  const c = COLOURS.find((x) => x.colour === colourName);
  return s === undefined || c === undefined ? undefined : { ...s, ...c };
}

// src/backdrop.ts
globalThis.Path2D ??= SvgPath;
var STEP3 = 1 / 60;
var MARGIN = 20;
var RATE = 10;
var SPARE = 0.3;
var FRESH = 30;
var KEEP = 50;
var VERSION = 2;
var FADE = 0.8;
var SMOOTH_FITS = ["white", "hammer", "tiger", "blacktip", "orca", "dolphin", "manta"];
function createBackdrop(o = {}) {
  const mosaic = (o.style ?? "mosaic") === "mosaic";
  const [width, height, seconds, limit] = [o.width ?? 2400, o.height ?? 1500, o.seconds ?? 1.5, o.limit ?? 131072];
  const [water, lightWater] = [o.water ?? o.look?.paper ?? OCEAN_NIGHT, o.lightWater ?? (o.look === undefined ? OCEAN_DAY : MONO_DAY)];
  const sea = createSea(width, height);
  sea.atOnce = o.atOnce ?? (mosaic ? 4 : 1);
  const names = o.species ?? (mosaic ? KINDS.map((k) => k.name) : SMOOTH_FITS);
  sea.allowed = new Set(KINDS.map((k, i) => names.includes(k.name) ? i : -1).filter((i) => i >= 0));
  let seed = 0;
  const random = () => {
    seed = seed + 1831565813 >>> 0;
    let t = seed;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  let born = -Infinity;
  let now = -Infinity;
  const kept = [];
  const keep = () => {
    const animals = sea.animals.map((a) => ({ ...a, prey: a.prey === undefined ? -1 : sea.animals.indexOf(a.prey) }));
    kept.push(JSON.parse(JSON.stringify({ v: VERSION, born, at: now, random: seed, sea: { next: sea.next, gone: sea.gone, animals } })));
    if (kept.length > 2)
      kept.shift();
  };
  const begin = (at) => {
    [born, now, seed] = [at, at, at >>> 0];
    Object.assign(sea, { animals: [], next: 0, gone: -1 });
    kept.length = 0;
    keep();
  };
  const carryOn = (s) => {
    [born, now, seed] = [s.born, s.at, s.random];
    const saved = JSON.parse(JSON.stringify(s.sea.animals));
    const animals = saved.map((a) => ({ ...a, prey: undefined }));
    saved.forEach((a, i) => animals[i].prey = animals[a.prey]);
    Object.assign(sea, { animals, next: s.sea.next, gone: s.sea.gone });
    kept.length = 0;
    kept.push(s);
  };
  const usable = (s, from) => typeof s === "object" && s !== null && s.v === VERSION && s.at <= from && from - s.at <= FRESH * RATE;
  const inOrder = () => [...sea.animals].sort((p, q) => q.depth - p.depth);
  const cell = o.cell ?? 10;
  const tiles = o.look === undefined ? createMosaic(width, height, cell, o.texture ?? true) : createDots(width, height, cell * o.look.cell[0], o.look);
  const shoot = () => {
    const shot = tiles.shot();
    const ctx = tiles.ctx;
    for (const a of inOrder()) {
      const z = sizeOf(a.depth);
      ctx.scaleAbout(z, a.x, a.y);
      DRAW[KINDS[a.kind].plan](ctx, a, ctx.tile);
      tiles.take(shot, a.depth, a.depth < 0.5 ? 3 : 2, ctx.tile * (0.5 + a.depth));
    }
    ctx.scaleAbout(1);
    return shot;
  };
  const moment = () => {
    const root = { tag: "g", attrs: {}, kids: [] };
    const ctx = new SvgCtx(root);
    for (const a of inOrder()) {
      const g = { tag: "g", attrs: { opacity: String(Math.round((1 - a.depth * FADE) * 100) / 100) }, kids: [] };
      root.kids.push(g);
      ctx.into = g;
      ctx.scaleAbout(sizeOf(a.depth), a.x, a.y);
      DRAW[KINDS[a.kind].plan](ctx, a, 0);
    }
    ctx.scaleAbout(1);
    return root;
  };
  const wrap = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" color="#000" font-family="monospace">${waterStyle(water, lightWater)}<rect class="w" width="${width}" height="${height}"/>${body}</svg>`;
  function stream(take, draw) {
    const queue = [];
    let head = 0;
    const [n, spare] = [Math.round(seconds * RATE), Math.round(SPARE * RATE)];
    return (from, shared) => {
      const stale = from - now > FRESH * RATE;
      if (usable(shared, from) && (stale || shared.born < born || shared.born === born && shared.at > now)) {
        carryOn(shared);
        queue.length = 0;
      } else if (stale) {
        begin(from);
        queue.length = 0;
      }
      from = Math.max(from, queue.length > 0 ? head : now);
      queue.splice(0, from - head);
      head = from;
      while (queue.length <= n + spare) {
        for (const sample = head + queue.length;now < sample; ) {
          for (let t = 0;t < 1 / RATE - 1e-9; t += STEP3)
            stepSea(sea, STEP3, MARGIN, random);
          now += 1;
          if (now % KEEP === 0)
            keep();
        }
        queue.push(take());
      }
      for (const every of [1, 2, 3, 4, 5, 6, 10]) {
        const svg = wrap(draw(queue.filter((_, i) => i % every === 0), every / RATE));
        if (svg.length <= limit)
          return svg;
      }
      return wrap(draw([queue[0]], 1));
    };
  }
  return { sea, at: mosaic ? stream(shoot, tiles.animate) : stream(moment, animate), saved: (by) => kept.filter((k) => k.at <= by).pop() };
}
export {
  createBackdrop,
  look
};
