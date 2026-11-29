// input.js — mouse + keyboard for Pinisi Builder.
// Build mode: drag draws beams / ropes / sails, click drops wheels, balls,
// crates, hulls and weights. Play mode: drag any part to grab and fling it.
// Placement snaps to the 20px grid and welds beam ends onto nearby joints.

import { snapPoint } from './world.js';
import { buildBeam, buildWheel, buildRope, buildWeight, buildSail, buildHull, buildBall, buildCrate, erasePart, partCenter } from './parts.js';

export function createInput(world, canvas, hooks) {
  const input = {
    tool: 'beam',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,
    dragPart: null, // particle being flung in play mode
    ghost: null,
    history: [], // stack of placed parts for Ctrl+Z
  };

  function toWorld(e) {
    const r = canvas.getBoundingClientRect();
    const sx = 1280 / r.width, sy = 720 / r.height;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
  }

  function setTool(name) {
    input.tool = name;
    input.ghost = null;
    document.querySelectorAll('.tool').forEach((b) => b.classList.toggle('active', b.dataset.tool === name));
    hooks.onTool(name);
  }

  function placeClick(p) {
    const phys = world.physics;
    if (input.tool === 'wheel') {
      const joint = phys.nearestJoint(p.x, p.y, 30);
      if (!joint) { hooks.toast('Pasang roda di ujung balok — klik dekat sambungan 🛞'); return; }
      const part = buildWheel(world, joint.x, joint.y, joint);
      if (part) input.history.push(part);
    } else if (input.tool === 'weight') {
      const part = buildWeight(world, p.x, p.y);
      input.history.push(part);
      hooks.sound('drop');
    } else if (input.tool === 'ball') {
      const part = buildBall(world, p.x, p.y);
      world.balls.push(part);
      input.history.push(part);
      hooks.sound('drop');
    } else if (input.tool === 'crate') {
      const part = buildCrate(world, p.x, p.y, 34);
      input.history.push(part);
      hooks.sound('drop');
    } else if (input.tool === 'hull') {
      if (p.y < 560) { hooks.toast('Perahu hanya bisa ditaruh di atas air 🚣'); return; }
      const part = buildHull(world, p.x, p.y - 10);
      input.history.push(part);
      hooks.sound('splash');
    } else if (input.tool === 'erase') {
      const part = partAtPoint(world, p.x, p.y);
      if (part && part.kind !== 'ball' && part.kind !== 'crate') {
        erasePart(world, part);
        hooks.toast(`Dihapus: ${part.label} 🧽`);
      } else if (part) {
        hooks.toast('Peti & bola tantangan tidak bisa dihapus');
      }
    }
  }

  function placeDrag(a, b) {
    const s1 = snapPoint(world, a.x, a.y);
    const s2 = snapPoint(world, b.x, b.y);
    let part = null;
    if (input.tool === 'beam') {
      part = buildBeam(world, s1.x, s1.y, s2.x, s2.y);
      if (!part) { hooks.toast('Balok terlalu pendek — drag lebih jauh 🪵'); return; }
      hooks.sound('wood');
    } else if (input.tool === 'rope') {
      part = buildRope(world, s1.x, s1.y, s2.x, s2.y);
      if (!part) { hooks.toast('Tali terlalu pendek — drag lebih jauh 🪢'); return; }
    } else if (input.tool === 'sail') {
      part = buildSail(world, s1.x, s1.y, s2.x, s2.y);
      if (!part) { hooks.toast('Layar terlalu kecil — drag lebih lebar ⛵'); return; }
      hooks.sound('cloth');
    } else {
      return;
    }
    input.history.push(part);
  }

  function partAtPoint(world, x, y) {
    let best = null, bestD = 30;
    for (const part of world.parts) {
      const c = partCenter(part);
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < bestD) { bestD = d; best = part; continue; }
      for (const p of part.particles) {
        const pd = Math.hypot(p.x - x, p.y - y);
        if (pd < 16) { best = part; bestD = 0; break; }
      }
    }
    return best;
  }

  canvas.addEventListener('mousedown', (e) => {
    const p = toWorld(e);
    input.mouse = { ...p, down: true };
    if (world.mode === 'play') {
      const grabbed = world.physics.nearestParticle(p.x, p.y, 30);
      if (grabbed) input.dragPart = grabbed;
      return;
    }
    input.dragStart = p;
    // Click tools act on mousedown; drag tools wait for mouseup.
    if (['wheel', 'weight', 'ball', 'crate', 'hull', 'erase'].includes(input.tool)) {
      placeClick(snapPoint(world, p.x, p.y));
      input.dragStart = null;
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toWorld(e);
    input.mouse = { ...p, down: input.mouse.down };
    if (input.dragPart) return;
    if (input.dragStart && world.mode === 'build') {
      const s1 = snapPoint(world, input.dragStart.x, input.dragStart.y);
      const s2 = snapPoint(world, p.x, p.y);
      const snap = world.physics.nearestJoint(s2.x, s2.y, 20);
      input.ghost = { kind: input.tool, x1: s1.x, y1: s1.y, x2: s2.x, y2: s2.y, r: 14, snap };
    } else if (world.mode === 'build') {
      const s = snapPoint(world, p.x, p.y);
      const snap = world.physics.nearestJoint(s.x, s.y, 20);
      input.ghost = { kind: input.tool, x1: s.x, y1: s.y, x2: s.x, y2: s.y, r: 14, snap };
    }
  });

  canvas.addEventListener('mouseup', (e) => {
    const p = toWorld(e);
    input.mouse.down = false;
    if (input.dragPart) { input.dragPart = null; return; }
    if (input.dragStart && world.mode === 'build') {
      const moved = Math.hypot(p.x - input.dragStart.x, p.y - input.dragStart.y);
      if (moved > 8) placeDrag(input.dragStart, p);
      input.dragStart = null;
      input.ghost = null;
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseleave', () => {
    input.mouse.down = false;
    input.dragPart = null;
    input.dragStart = null;
    input.ghost = null;
  });

  document.querySelectorAll('.tool').forEach((b) => {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const keys = { 1: 'beam', 2: 'wheel', 3: 'rope', 4: 'weight', 5: 'sail', 6: 'hull', 7: 'ball', 8: 'crate', 9: 'erase' };
    if (keys[e.key]) setTool(keys[e.key]);
    else if (e.key === ' ') { e.preventDefault(); hooks.togglePlay(); }
    else if (e.key === 'g' || e.key === 'G') { world.gridOn = !world.gridOn; hooks.toast(world.gridOn ? 'Grid ON' : 'Grid OFF'); }
    else if (e.key === 'r' || e.key === 'R') { hooks.reset(); }
    else if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      e.preventDefault();
      const part = input.history.pop();
      if (part) { erasePart(world, part); hooks.toast('Urungkan: ' + part.label); }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      const part = partAtPoint(world, input.mouse.x, input.mouse.y);
      if (part && part.kind !== 'ball' && part.kind !== 'crate') erasePart(world, part);
    }
  });

  input.setTool = setTool;
  input.undo = () => {
    const part = input.history.pop();
    if (part) erasePart(world, part);
  };
  return input;
}
