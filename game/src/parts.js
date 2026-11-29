// parts.js — builders for every placeable part in Pinisi Builder.
// Each part is a set of Verlet particles + constraints registered in the
// world, plus a small record the renderer and the scorer read back.
// Parts snap together: a beam endpoint placed near an existing joint reuses
// that joint particle, so structures weld into one connected machine.

import { makeParticle, makeConstraint } from './physics.js';

let partSeq = 1;

export function resetPartSeq() { partSeq = 1; }

function newPart(world, kind, label) {
  const part = { id: partSeq++, kind, label, particles: [], constraints: [], group: partSeq * 97 };
  world.parts.push(part);
  return part;
}

function addP(world, part, x, y, opts = {}) {
  const p = makeParticle(x, y, { ...opts, group: part.group });
  world.physics.addParticle(p);
  part.particles.push(p);
  return p;
}

function addC(world, part, a, b, opts = {}) {
  const c = makeConstraint(a, b, opts);
  world.physics.addConstraint(c);
  part.constraints.push(c);
  return c;
}

// Distance from a point to a ground segment (for foundations).
function distToGround(world, x, y) {
  let best = Infinity;
  for (const s of world.physics.ground) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((x - s.x1) * dx + (y - s.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
    best = Math.min(best, Math.hypot(x - cx, y - cy));
  }
  return best;
}

// A wooden beam: two end joints + a mid joint, rigid rods, breakable under
// heavy strain. Ends snap to nearby joints (welding). An end planted on
// the ground becomes a fixed foundation anchor, so bridges and towers stand.
export function buildBeam(world, x1, y1, x2, y2, opts = {}) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 24) return null;
  const part = newPart(world, 'beam', 'Balok kayu');
  const snap = (x, y) => world.physics.nearestJoint(x, y, 20);
  let a = snap(x1, y1);
  let b = snap(x2, y2);
  if (!a) a = addP(world, part, x1, y1, { mass: 2.2, radius: 6, buoy: 1.5, fixed: distToGround(world, x1, y1) < 12 });
  if (!b) b = addP(world, part, x2, y2, { mass: 2.2, radius: 6, buoy: 1.5, fixed: distToGround(world, x2, y2) < 12 });
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const m = addP(world, part, mx, my, { mass: 1.0, radius: 5, buoy: 1.5 });
  // reuse welded joints: the endpoints may belong to another part already,
  // only the middle particle is always new.
  if (!part.particles.includes(a)) part.particles.push(a);
  if (!part.particles.includes(b)) part.particles.push(b);
  addC(world, part, a, m, { stiff: 1, wood: true, breakAt: opts.breakAt ?? 0.55 });
  addC(world, part, m, b, { stiff: 1, wood: true, breakAt: opts.breakAt ?? 0.55 });
  addC(world, part, a, b, { stiff: 1, wood: true, breakAt: opts.breakAt ?? 0.8 });
  part.length = len;
  part.a = a; part.b = b; part.mid = m;
  return part;
}

// A wheel: one heavy rim particle that rolls, pinned to a joint.
export function buildWheel(world, x, y, joint = null) {
  const part = newPart(world, 'wheel', 'Roda');
  const anchor = joint || world.physics.nearestJoint(x, y, 26);
  const cx = anchor ? anchor.x : x, cy = anchor ? anchor.y : y;
  const hub = anchor || addP(world, part, cx, cy, { mass: 1.5, radius: 5, buoy: 0.5 });
  if (!part.particles.includes(hub)) part.particles.push(hub);
  const rim = addP(world, part, cx, cy + 16, { mass: 3.5, radius: 15, buoy: 1.0 });
  addC(world, part, hub, rim, { stiff: 0.9, breakAt: 0.9 });
  part.hub = hub; part.rim = rim;
  part.x = cx; part.y = cy;
  return part;
}

// A rope: chain of small particles, pull-only constraints, anchored at both
// ends to joints when close enough.
export function buildRope(world, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 20) return null;
  const part = newPart(world, 'rope', 'Tali');
  const n = Math.max(3, Math.min(14, Math.round(len / 16)));
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * 6;
    let p = null;
    if (i === 0) p = world.physics.nearestJoint(x, y, 20);
    if (i === n) p = world.physics.nearestJoint(x, y, 20);
    if (!p) p = addP(world, part, x, y, { mass: 0.35, radius: 3, buoy: 1.0 });
    else if (!part.particles.includes(p)) part.particles.push(p);
    if (prev) addC(world, part, prev, p, { kind: 'rope', stiff: 1, rope: true });
    prev = p;
  }
  part.a = part.particles[0]; part.b = part.particles[part.particles.length - 1];
  return part;
}

// A heavy iron weight: one dense ball that smashes towers.
export function buildWeight(world, x, y) {
  const part = newPart(world, 'weight', 'Pemberat');
  const p = addP(world, part, x, y, { mass: 14, radius: 15, buoy: 0.05 });
  part.ball = p;
  return part;
}

// A wooden ball: light, rolls, the hero of the bridge challenge.
export function buildBall(world, x, y) {
  const part = newPart(world, 'ball', 'Bola kayu');
  const p = addP(world, part, x, y, { mass: 2.5, radius: 13, buoy: 2.0 });
  part.ball = p;
  return part;
}

// A crate: 4-corner rigid box that stacks and topples.
export function buildCrate(world, x, y, size = 34) {
  const part = newPart(world, 'crate', 'Peti muatan');
  const h = size / 2;
  const corners = [
    addP(world, part, x - h, y - h, { mass: 3, radius: 6, buoy: 1.2 }),
    addP(world, part, x + h, y - h, { mass: 3, radius: 6, buoy: 1.2 }),
    addP(world, part, x + h, y + h, { mass: 3, radius: 6, buoy: 1.2 }),
    addP(world, part, x - h, y + h, { mass: 3, radius: 6, buoy: 1.2 }),
  ];
  const [a, b, c, d] = corners;
  addC(world, part, a, b, { stiff: 1, wood: true, breakAt: 1.4 });
  addC(world, part, b, c, { stiff: 1, wood: true, breakAt: 1.4 });
  addC(world, part, c, d, { stiff: 1, wood: true, breakAt: 1.4 });
  addC(world, part, d, a, { stiff: 1, wood: true, breakAt: 1.4 });
  addC(world, part, a, c, { stiff: 0.8, wood: true, breakAt: 1.6 });
  addC(world, part, b, d, { stiff: 0.8, wood: true, breakAt: 1.6 });
  part.corners = corners;
  part.cx = x; part.cy = y;
  return part;
}

// A Pinisi sail: cloth grid hung between two mast points. The top edge is
// pinned to the mast line; wind pushes every cloth particle sideways.
// The cloth hangs DOWN from the top edge by opts.height (default: wide sails).
export function buildSail(world, x1, y1, x2, y2, opts = {}) {
  const w = Math.hypot(x2 - x1, y2 - y1);
  if (w < 40) return null;
  const part = newPart(world, 'sail', 'Layar Pinisi');
  const cols = Math.max(3, Math.min(7, Math.round(w / 18)));
  const rows = 5;
  const height = opts.height !== undefined ? opts.height : Math.min(150, w * 1.1);
  const grid = [];
  for (let r = 0; r <= rows; r++) {
    grid[r] = [];
    for (let c = 0; c <= cols; c++) {
      const t = c / cols;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t + (r / rows) * height;
      let p = null;
      if (r === 0) p = world.physics.nearestJoint(x, y, 22);
      if (!p) p = addP(world, part, x, y, { mass: 0.28, radius: 3, buoy: 1.5, sail: true, windK: 1 });
      else if (!part.particles.includes(p)) part.particles.push(p);
      grid[r][c] = p;
    }
  }
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      if (c < cols) addC(world, part, grid[r][c], grid[r][c + 1], { kind: 'rope', stiff: 0.9, sail: true });
      if (r < rows) addC(world, part, grid[r][c], grid[r + 1][c], { kind: 'rope', stiff: 0.9, sail: true });
    }
  }
  part.grid = grid; part.cols = cols; part.rows = rows;
  part.topA = grid[0][0]; part.topB = grid[0][cols];
  return part;
}

// A boat hull: trapezoid of wood that floats on the sea, with a mast joint
// on top where a sail can be tied.
export function buildHull(world, x, y) {
  const part = newPart(world, 'hull', 'Lambung perahu');
  const pts = [
    [-58, -6], [58, -6], [44, 22], [-44, 22], // hull rim (trapezoid)
    [0, -6], [0, -58], // mast base + mast top
  ];
  const ps = pts.map(([dx, dy]) => addP(world, part, x + dx, y + dy, { mass: 2.4, radius: 6, buoy: 2.6, windK: 0.8 }));
  const [l, r, rb, lb, mb, mt] = ps;
  addC(world, part, l, r, { stiff: 1, wood: true, breakAt: 0.9 });
  addC(world, part, r, rb, { stiff: 1, wood: true, breakAt: 0.9 });
  addC(world, part, rb, lb, { stiff: 1, wood: true, breakAt: 0.9 });
  addC(world, part, lb, l, { stiff: 1, wood: true, breakAt: 0.9 });
  addC(world, part, l, rb, { stiff: 0.7, wood: true, breakAt: 1.1 });
  addC(world, part, r, lb, { stiff: 0.7, wood: true, breakAt: 1.1 });
  addC(world, part, mb, mt, { stiff: 1, wood: true, breakAt: 0.7 });
  addC(world, part, l, mb, { stiff: 0.8, wood: true, breakAt: 0.9 });
  addC(world, part, r, mb, { stiff: 0.8, wood: true, breakAt: 0.9 });
  // Forestay + backstay: the mast is triangulated to the hull rim so it
  // cannot swing over like a hinge when the sail pulls on it.
  addC(world, part, mt, l, { stiff: 1, wood: true, breakAt: 0.9 });
  addC(world, part, mt, r, { stiff: 1, wood: true, breakAt: 0.9 });
  part.mastTop = mt; part.mastBase = mb;
  part.cx = x; part.cy = y;
  part.spawnX = x; // sailing distance is measured from the launch point
  return part;
}

// Remove a whole part: drop its constraints, then remove only the
// particles no other part still uses (welded joints stay for their owner).
export function erasePart(world, part) {
  const other = world.physics.constraints.filter((c) => !part.constraints.includes(c));
  const shared = new Set();
  for (const c of other) { shared.add(c.a); shared.add(c.b); }
  world.physics.constraints = other;
  const removable = part.particles.filter((p) => !shared.has(p));
  world.physics.particles = world.physics.particles.filter((p) => !removable.includes(p));
  world.parts = world.parts.filter((q) => q !== part);
}

// Centroid of a part (for scoring + labels).
export function partCenter(part) {
  let x = 0, y = 0, n = 0;
  for (const p of part.particles) { if (!p.dead) { x += p.x; y += p.y; n++; } }
  return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
}
