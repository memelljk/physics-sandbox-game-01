// physics.js — hand-rolled 2D Verlet physics engine for Pinisi Builder.
// No library: particles, distance constraints (rod / rope / spring), circle
// collisions, segment ground, water buoyancy and breakable joints.

export function makeParticle(x, y, opts = {}) {
  return {
    x, y, px: x, py: y,
    invMass: opts.fixed ? 0 : 1 / (opts.mass || 1),
    radius: opts.radius || 4,
    fixed: !!opts.fixed,
    buoy: opts.buoy || 0, // 0 sinks, ~2.5 floats with rim at the waterline
    sail: !!opts.sail, // cloth that catches the wind above the water
    windK: opts.windK || 0, // wind-catching area: sail cloth 1, hull 0.8
    id: opts.id || 0,
    group: opts.group || 0,
    inWater: false,
    dead: false,
  };
}

export function makeConstraint(a, b, opts = {}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  return {
    a, b,
    rest: opts.rest !== undefined ? opts.rest : Math.hypot(dx, dy),
    stiff: opts.stiff !== undefined ? opts.stiff : 1,
    kind: opts.kind || 'rod', // 'rod' | 'rope' (pull only) | 'spring'
    breakAt: opts.breakAt || 0, // strain ratio that snaps the joint, 0 = unbreakable
    broken: false,
    wood: !!opts.wood,
    rope: !!opts.rope,
    sail: !!opts.sail,
  };
}

export class PhysicsWorld {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.particles = [];
    this.constraints = [];
    this.ground = []; // {x1,y1,x2,y2}
    this.gravity = 900;
    this.airDrag = 0.999;
    this.waterLevel = height + 9999; // y of sea surface; disabled by default
    this.wind = 0;
    this.iterations = 12;
    this.brokenCount = 0;
    this.impactEnergy = 0;
    this.nextId = 1;
    this.onBreak = null;
    this.onImpact = null;
  }

  addParticle(p) { p.id = this.nextId++; this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }

  removeParticles(list) {
    const set = new Set(list);
    this.particles = this.particles.filter((p) => !set.has(p));
    this.constraints = this.constraints.filter((c) => !set.has(c.a) && !set.has(c.b));
  }

  removeConstraint(c) { c.broken = true; }

  // ---- integration -------------------------------------------------------
  step(dt) {
    const g = this.gravity * dt * dt;
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      let vx = (p.x - p.px) * this.airDrag;
      let vy = (p.y - p.py) * this.airDrag;
      // Water drag: heavy, so splashes settle instead of sliding forever.
      // Kept light enough (0.97) that a sailing hull can still make way.
      if (p.y > this.waterLevel) { vx *= 0.97; vy *= 0.97; }
      p.px = p.x; p.py = p.y;
      let ax = 0, ay = g;
      if (p.y > this.waterLevel) {
        // Buoyancy: a buoyant particle finds its waterline, a dense one sinks.
        const depth = Math.min(60, p.y - this.waterLevel);
        ay = g * (1 - (p.buoy || 0) * (depth / 30));
        ax += this.wind * dt * dt * 0.25;
      } else if (p.windK) {
        // Wind on sail cloth and hull: the factor is large because Verlet
        // accelerations scale with dt^2 — this is what makes a Pinisi move.
        ax += this.wind * dt * dt * 20 * p.windK;
      } else if (p.y > this.waterLevel - 26) {
        ax += this.wind * dt * dt * 0.12; // anything skimming the surface
      }
      p.x += vx + ax;
      p.y += vy + ay;
    }
    for (let i = 0; i < this.iterations; i++) this.satisfyConstraints();
    this.collideGround();
    this.collideCircles();
    this.breakOverstrained();
  }

  satisfyConstraints() {
    for (const c of this.constraints) {
      if (c.broken) continue;
      const a = c.a, b = c.b;
      let dx = b.x - a.x, dy = b.y - a.y;
      let dist = Math.hypot(dx, dy);
      if (dist === 0) continue;
      if (c.kind === 'rope' && dist < c.rest) continue; // rope goes slack
      const diff = (dist - c.rest) / dist;
      const w1 = a.invMass, w2 = b.invMass, wSum = w1 + w2;
      if (wSum === 0) continue;
      const k = c.stiff * (c.kind === 'spring' ? 0.35 : 1);
      const ox = dx * diff * k, oy = dy * diff * k;
      a.x += ox * (w1 / wSum); a.y += oy * (w1 / wSum);
      b.x -= ox * (w2 / wSum); b.y -= oy * (w2 / wSum);
    }
  }

  collideGround() {
    for (const p of this.particles) {
      if (p.fixed || p.dead) continue;
      // world walls
      if (p.x < p.radius) { p.x = p.radius; }
      if (p.x > this.w - p.radius) { p.x = this.w - p.radius; }
      if (p.y > this.h - p.radius) { p.y = this.h - p.radius; }
      if (p.y < p.radius) { p.y = p.radius; }
      // Ground segments: one-sided push along the segment normal, using the
      // side the particle came from (its previous position). That keeps a
      // box from ever tunnelling through a thin platform: a corner that was
      // above the plank stays above it, instead of being ejected downward.
      for (const s of this.ground) {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const segLen = Math.hypot(dx, dy);
        if (segLen === 0) continue;
        const nx = -dy / segLen, ny = dx / segLen;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / (segLen * segLen);
        t = Math.max(0, Math.min(1, t));
        const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
        let ox = p.x - cx, oy = p.y - cy;
        const d = Math.hypot(ox, oy);
        if (d >= p.radius) continue;
        if (t > 0 && t < 1) {
          // Interior of the segment: push along the normal, from the side
          // the particle arrived from. When it spawned exactly on the line
          // (previous side 0), default to pushing UP — never let a first
          // gravity step eject it downward through the plank.
          const sp = (p.px - cx) * nx + (p.py - cy) * ny;
          const side = sp !== 0 ? Math.sign(sp) : (ny !== 0 ? -Math.sign(ny) : -1);
          ox = nx * side; oy = ny * side;
        } else if (d === 0) {
          ox = 0; oy = -1;
        } else {
          ox /= d; oy /= d;
        }
        const push = p.radius - d;
        p.x += ox * push; p.y += oy * push;
        // Contact response: damp the normal velocity a little (soft landing)
        // and apply only light rolling friction tangentially, so balls and
        // wheels keep rolling instead of stopping dead on the ground.
        const vx = p.x - p.px, vy = p.y - p.py;
        const vn = vx * ox + vy * oy;
        if (vn < 0) {
          const impact = -vn;
          if (impact > 6 && this.onImpact) this.onImpact(p, impact);
          this.impactEnergy += impact * impact * p.radius * 0.01;
        }
        const tx = -oy, ty = ox;
        const vt = vx * tx + vy * ty;
        const vn2 = vn < 0 ? -vn * 0.15 : vn;
        const vt2 = vt * 0.995;
        p.px = p.x - (ox * vn2 + tx * vt2);
        p.py = p.y - (oy * vn2 + ty * vt2);
      }
    }
  }

  collideCircles() {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead) continue;
        if (a.group !== 0 && a.group === b.group) continue; // same rigid body
        const minD = a.radius + b.radius;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        const w1 = a.invMass, w2 = b.invMass, wSum = w1 + w2;
        if (wSum === 0) continue;
        const ox = dx * push, oy = dy * push;
        a.x -= ox * (w1 / wSum); a.y -= oy * (w1 / wSum);
        b.x += ox * (w2 / wSum); b.y += oy * (w2 / wSum);
      }
    }
  }

  breakOverstrained() {
    for (const c of this.constraints) {
      if (c.broken || !c.breakAt) continue;
      const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
      const dist = Math.hypot(dx, dy);
      const strain = (dist - c.rest) / c.rest;
      if (strain > c.breakAt) {
        c.broken = true;
        this.brokenCount++;
        if (this.onBreak) this.onBreak(c);
      }
    }
  }

  // Drag a particle toward a point with a soft spring (mouse grab).
  // A grabbed particle is pulled hard but keeps its momentum, so a player
  // can fling a beam or a ball across the yard.
  dragParticle(p, tx, ty, strength = 0.55) {
    if (!p || p.fixed) return;
    const nx = p.x + (tx - p.x) * strength;
    const ny = p.y + (ty - p.y) * strength;
    p.px = p.x - (nx - p.x) * 0.4;
    p.py = p.y - (ny - p.y) * 0.4;
    p.x = nx; p.y = ny;
  }

  nearestParticle(x, y, maxDist = 26, filter = null) {
    let best = null, bestD = maxDist;
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      if (filter && !filter(p)) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  nearestJoint(x, y, maxDist = 18) {
    // joints = particles that belong to a wood constraint endpoint
    return this.nearestParticle(x, y, maxDist, (p) =>
      this.constraints.some((c) => !c.broken && c.wood && (c.a === p || c.b === p)));
  }

  particleVelocity(p) {
    return { x: p.x - p.px, y: p.y - p.py };
  }

  kineticEnergy() {
    let e = 0;
    for (const p of this.particles) {
      if (p.fixed) continue;
      const vx = p.x - p.px, vy = p.y - p.py;
      e += (vx * vx + vy * vy) / Math.max(p.invMass, 0.001);
    }
    return e;
  }
}
