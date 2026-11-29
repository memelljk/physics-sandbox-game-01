// world.js — the boatyard scene: terrain, sea, challenges and scoring.
// The yard is one fixed stage: left island, a chasm with the sea below,
// right island with a finish flag and a crate tower on a platform.

import { PhysicsWorld } from './physics.js';
import { buildCrate, buildBall, resetPartSeq, partCenter } from './parts.js';

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const SEA_Y = 596;
export const GRID = 20;

export function createWorld() {
  const physics = new PhysicsWorld(WORLD_W, WORLD_H);
  physics.waterLevel = SEA_Y;
  physics.wind = 6;
  const world = {
    physics,
    parts: [],
    time: 0,
    mode: 'build', // 'build' | 'play'
    paused: false,
    broken: 0,
    score: {
      bridgeDone: false,
      bridgeTime: 0,
      cratesDown: 0,
      cratesTotal: 4,
      sailDistance: 0,
      sailDone: false,
      bestSail: 0,
    },
    effects: [], // {x,y,vx,vy,life,kind}
    balls: [],
    crates: [],
    finish: { x: 950, y: 470 },
    sailFinishX: 1180,
    gridOn: true,
    wind: 6,
  };
  buildTerrain(world);
  buildChallengeProps(world);
  return world;
}

function buildTerrain(world) {
  const g = world.physics.ground;
  // Left island: flat top, cliff down into the chasm.
  g.push({ x1: -40, y1: 470, x2: 430, y2: 470 });
  g.push({ x1: 430, y1: 470, x2: 470, y2: 596 }); // left cliff
  // Chasm floor is the sea itself (no ground) — fall in and you float.
  // Right island: cliff up, flat top, far wall.
  g.push({ x1: 760, y1: 596, x2: 800, y2: 470 }); // right cliff
  g.push({ x1: 800, y1: 470, x2: 1320, y2: 470 });
  // Crate platform on the right island (a wooden stage). The stage is wide
  // enough that four crates sit 44px apart: crate corners collide at 12px,
  // so closer spacing makes the row explode off the stage on its own.
  g.push({ x1: 980, y1: 470, x2: 980, y2: 400 });
  g.push({ x1: 980, y1: 400, x2: 1180, y2: 400 });
  g.push({ x1: 1180, y1: 400, x2: 1180, y2: 470 });
}

function buildChallengeProps(world) {
  resetPartSeq();
  // The hero ball waits on the left island, clear of the cart; the player
  // bridges the chasm and rolls it to the flag on the right island.
  const ball = buildBall(world, 300, 430);
  world.balls.push(ball);
  // Crates on the platform: a row of four, 48px apart, the leftmost clear
  // of the stage's left leg (a crate spawned exactly over the leg gets
  // shoved sideways off the stage by its own collision).
  const spots = [[1004, 384], [1052, 384], [1100, 384], [1148, 384]];
  for (const [x, y] of spots) world.crates.push(buildCrate(world, x, y, 32));
  world.score.cratesTotal = world.crates.length;
}

export function resetWorld(world) {
  // Full reset: wipe every particle, constraint and part, then rebuild the
  // challenge props (hero ball + crate tower) from scratch.
  world.physics.particles = [];
  world.physics.constraints = [];
  world.parts = [];
  world.balls = [];
  world.crates = [];
  world.time = 0;
  world.broken = 0;
  world.physics.brokenCount = 0;
  world.physics.impactEnergy = 0;
  world.effects = [];
  world.score = {
    bridgeDone: false, bridgeTime: 0,
    cratesDown: 0, cratesTotal: 4,
    sailDistance: 0, sailDone: false, bestSail: 0,
  };
  buildChallengeProps(world);
}

export function clearPlayerParts(world) {
  for (const p of [...world.parts]) {
    if (p.kind === 'ball' || p.kind === 'crate') continue;
    world.physics.constraints = world.physics.constraints.filter((c) => !p.constraints.includes(c));
    const shared = new Set();
    for (const c of world.physics.constraints) { shared.add(c.a); shared.add(c.b); }
    const removable = p.particles.filter((q) => !shared.has(q));
    world.physics.particles = world.physics.particles.filter((q) => !removable.includes(q));
    world.parts = world.parts.filter((q) => q !== p);
  }
  world.broken = 0;
  world.physics.brokenCount = 0;
}

// ---- scoring -------------------------------------------------------------

export function updateScore(world, dt) {
  const s = world.score;
  // Bridge: any ball within 46px of the finish flag.
  for (const b of world.balls) {
    const c = partCenter(b);
    if (!s.bridgeDone && Math.hypot(c.x - world.finish.x, c.y - world.finish.y) < 52) {
      s.bridgeDone = true;
      s.bridgeTime = world.time;
      spawnBurst(world, world.finish.x, world.finish.y - 30, 26, '#ffd166');
    }
  }
  // Tower: crates that fell off the platform (below y 430 or off its x range).
  let down = 0;
  for (const c of world.crates) {
    const p = partCenter(c);
    if (p.y > 440 || p.x < 980 || p.x > 1180) down++;
  }
  if (down > s.cratesDown) {
    spawnBurst(world, 1075, 380, 10 + down * 4, '#ff9e64');
    s.cratesDown = down;
  }
  // Sail: how far each hull has sailed from where it was launched.
  let best = 0;
  let bestAbs = 0;
  for (const part of world.parts) {
    if (part.kind !== 'hull') continue;
    const c = partCenter(part);
    if (c.y > SEA_Y - 40) {
      best = Math.max(best, c.x - (part.spawnX ?? c.x));
      bestAbs = Math.max(bestAbs, c.x);
    }
  }
  if (best > 0) {
    s.sailDistance = best;
    s.bestSail = Math.max(s.bestSail, best);
    if (!s.sailDone && bestAbs >= world.sailFinishX) {
      s.sailDone = true;
      spawnBurst(world, bestAbs, SEA_Y - 60, 30, '#35d6c5');
    }
  }
}

export function spawnBurst(world, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 180;
    world.effects.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2, color,
      size: 2 + Math.random() * 4,
    });
  }
}

export function spawnDebris(world, x, y, n = 6) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    world.effects.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color: '#b98a4a',
      size: 2 + Math.random() * 3,
    });
  }
}

export function updateEffects(world, dt) {
  for (const e of world.effects) {
    e.life -= dt;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vy += 300 * dt;
  }
  world.effects = world.effects.filter((e) => e.life > 0);
}

// Snap a point to the build grid (20px) when grid is on.
export function snapPoint(world, x, y) {
  if (!world.gridOn) return { x, y };
  return { x: Math.round(x / GRID) * GRID, y: Math.round(y / GRID) * GRID };
}
