// demo.js — scripted scenes for Pinisi Builder.
// buildDemoBridge() is the "Contoh" button: a working bridge + cart the
// player can improve. applyShot(name) stages a deterministic scene for a
// screenshot (?shot=cover|build|sail|collapse), runs a fixed number of
// physics steps, then freezes the frame so the capture is stable.

import { buildBeam, buildWheel, buildRope, buildWeight, buildSail, buildHull, buildBall, buildCrate, partCenter } from './parts.js';
import { SEA_Y, updateScore } from './world.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A sturdy truss bridge across the chasm + a wheeled cart + the hero ball.
export function buildDemoBridge(world) {
  const P = world.physics;
  // Two truss chords: bottom chord along y=470, top chord zig-zag.
  const left = { x: 400, y: 470 }, right = { x: 800, y: 470 };
  const span = right.x - left.x;
  const n = 5;
  const bottom = [];
  for (let i = 0; i <= n; i++) {
    const x = left.x + (span / n) * i;
    bottom.push({ x, y: 470 });
  }
  for (let i = 0; i < n; i++) {
    buildBeam(world, bottom[i].x, bottom[i].y, bottom[i + 1].x, bottom[i + 1].y);
  }
  // Top chord + diagonals (triangulation = strong bridge).
  const top = [];
  for (let i = 0; i <= n; i++) {
    const x = left.x + (span / n) * i;
    top.push({ x, y: 470 - (i % 2 === 0 ? 54 : 54) });
  }
  for (let i = 0; i < n; i++) {
    buildBeam(world, top[i].x, top[i].y, top[i + 1].x, top[i + 1].y);
    buildBeam(world, bottom[i].x, bottom[i].y, top[i + 1].x, top[i + 1].y);
    buildBeam(world, top[i].x, top[i].y, bottom[i + 1].x, bottom[i + 1].y);
  }
  // Cart: two beams + two wheels, parked on the left island by the bridge.
  const c1 = buildBeam(world, 150, 440, 250, 440);
  buildBeam(world, 150, 440, 150, 408);
  buildBeam(world, 250, 440, 250, 408);
  buildBeam(world, 150, 408, 250, 408);
  if (c1) {
    buildWheel(world, 170, 452, c1.a);
    buildWheel(world, 230, 452, c1.b);
  }
  // Extra ball on the cart deck.
  const ball = buildBall(world, 200, 380);
  world.balls.push(ball);
  P.wind = world.wind;
  return true;
}

// A standing frame tower on the left island: two anchored posts per story,
// cross beams and diagonals. The base posts are planted on the ground, so
// the frame stands until the weight smashes it.
export function buildDemoTower(world, rand) {
  void rand;
  const x1 = 220, x2 = 320;
  // Weak joints (breakAt 0.3): the frame stands on its own, but a heavy
  // weight dropped on top snaps it apart — that is the collapse shot.
  const weak = { breakAt: 0.3 };
  // Story 1: posts 470 -> 390, cross beams, both diagonals.
  buildBeam(world, x1, 470, x1, 390, weak);
  buildBeam(world, x2, 470, x2, 390, weak);
  buildBeam(world, x1, 440, x2, 440, weak);
  buildBeam(world, x1, 390, x2, 390, weak);
  buildBeam(world, x1, 470, x2, 390, weak);
  buildBeam(world, x2, 470, x1, 390, weak);
  // Story 2: posts 390 -> 320, slightly narrower, one diagonal.
  buildBeam(world, x1 + 8, 390, x1 + 8, 320, weak);
  buildBeam(world, x2 - 8, 390, x2 - 8, 320, weak);
  buildBeam(world, x1 + 8, 320, x2 - 8, 320, weak);
  buildBeam(world, x1 + 8, 390, x2 - 8, 320, weak);
  // A heavy weight + a ball dropped from high above to start the topple.
  buildWeight(world, 270, 120);
  buildBall(world, 180, 240);
  return true;
}

// A Pinisi boat with a big sail, floating on the sea. First a wooden yard
// (a horizontal beam) is rigged across the mast top — its middle welds to
// the mast — and the sail cloth hangs from that yard, so the sail stands
// up in the wind instead of collapsing into the water.
export function buildDemoBoat(world, x = 620, y = SEA_Y - 8) {
  const hull = buildHull(world, x, y);
  if (hull) {
    buildBeam(world, hull.mastTop.x - 70, hull.mastTop.y, hull.mastTop.x + 70, hull.mastTop.y);
    buildSail(world, hull.mastTop.x - 70, hull.mastTop.y, hull.mastTop.x + 70, hull.mastTop.y + 4, { height: 52 });
  }
  return hull;
}

const DT = 1 / 60;

function runSteps(world, n) {
  for (let i = 0; i < n; i++) {
    world.physics.step(DT);
    world.time += DT;
    updateScore(world, DT);
  }
}

// Stage a named scene, run it a fixed number of steps, freeze it.
// Returns a label for the HUD, or null when the name is unknown.
export function applyShot(world, name) {
  const rand = mulberry32(name === 'collapse' ? 77 : name === 'sail' ? 31 : 11);
  if (name === 'cover') {
    buildDemoBridge(world);
    buildDemoBoat(world, 880, SEA_Y - 8);
    // A ball rolling right along the flat right island toward the flag.
    const roller = buildBall(world, 820, 457);
    roller.ball.px = roller.ball.x - 2.6;
    world.balls.push(roller);
    // A weight dropped past the flag, so it never blocks the rolling ball.
    buildWeight(world, 1240, 380);
    world.mode = 'play';
    runSteps(world, 260); // ~4.3s: ball at the flag, boat sailing
    return 'COVER — jembatan + gerobak + perahu layar';
  }
  if (name === 'build') {
    // Half-built tower + a beam ghost is drawn by main.js from view.ghost.
    buildDemoTower(world, rand);
    world.mode = 'build';
    runSteps(world, 30);
    return 'BUILD — menara setengah jadi, grid + ghost balok';
  }
  if (name === 'sail') {
    buildDemoBoat(world, 560, SEA_Y - 8);
    buildDemoBoat(world, 900, SEA_Y - 8);
    world.wind = 12;
    world.physics.wind = 12;
    world.mode = 'play';
    runSteps(world, 260); // boats heeled over, sails full, moving right
    return 'SAIL — dua Pinisi berlayar kena angin';
  }
  if (name === 'collapse') {
    buildDemoTower(world, rand);
    // Rain three weights onto the crate platform: the crates scatter off
    // the stage. Each crate also gets a sideways shove so they fly apart.
    buildWeight(world, 1020, 200);
    buildWeight(world, 1080, 150);
    buildWeight(world, 1140, 200);
    for (const c of world.crates) {
      for (const p of c.particles) {
        const cx = partCenter(c).x;
        p.px = p.x - (cx < 1080 ? -1.5 : 1.5);
      }
    }
    world.mode = 'play';
    runSteps(world, 170); // ~2.8s: weights smash down, crates fly off
    return 'COLLAPSE — pemberat menghantam peti di panggung';
  }
  return null;
}
