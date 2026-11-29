// render.js — every pixel of Pinisi Builder: sky, sea, wooden terrain,
// textured beams, cloth sails, wheels, particles and impact effects.
// Canvas 2D only, no images, no network: all art is drawn code.

import { WORLD_W, WORLD_H, SEA_Y } from './world.js';
import { partCenter } from './parts.js';

export function drawScene(ctx, world, view) {
  drawSky(ctx, world);
  drawSea(ctx, world);
  drawTerrain(ctx, world);
  drawFinishFlag(ctx, world);
  drawSailFinish(ctx, world);
  drawParts(ctx, world);
  drawEffects(ctx, world);
  drawGhost(ctx, world, view);
  drawLabels(ctx, world);
}

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, 620);
  g.addColorStop(0, '#7ec8f7');
  g.addColorStop(0.55, '#bfe6fb');
  g.addColorStop(0.8, '#ffe9b8');
  g.addColorStop(1, '#ffd9a0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Sun with rays.
  ctx.save();
  ctx.translate(1120, 90);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255, 220, 120, .8)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + world.time * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
    ctx.stroke();
  }
  ctx.restore();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  for (const [bx, by, s] of [[180, 80, 1], [520, 130, 0.7], [820, 60, 0.85], [1040, 180, 0.6]]) {
    const cx = ((bx + world.time * 6) % 1400) - 60;
    ctx.beginPath();
    ctx.ellipse(cx, by, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, by + 6, 36 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 32 * s, by + 7, 30 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant Pinisi silhouette on the horizon.
  ctx.save();
  ctx.translate(300, 540);
  ctx.fillStyle = 'rgba(60, 80, 110, .35)';
  ctx.beginPath();
  ctx.moveTo(-70, 0); ctx.lineTo(70, 0); ctx.lineTo(48, 18); ctx.lineTo(-48, 18); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(0, -64); ctx.lineTo(52, -6); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, 0); ctx.lineTo(-4, -48); ctx.lineTo(-44, -6); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawSea(ctx, world) {
  const g = ctx.createLinearGradient(0, SEA_Y, 0, WORLD_H);
  g.addColorStop(0, '#2a9db8');
  g.addColorStop(0.25, '#1d7f9e');
  g.addColorStop(1, '#0d4a66');
  ctx.fillStyle = g;
  ctx.fillRect(0, SEA_Y, WORLD_W, WORLD_H - SEA_Y);
  // Wave lines.
  ctx.strokeStyle = 'rgba(255,255,255,.45)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row++) {
    const y = SEA_Y + 14 + row * 34;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 16) {
      const yy = y + Math.sin(x * 0.02 + world.time * 2 + row * 2) * 4;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Wind streaks on the water.
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 1.5;
  const wind = world.wind || 0;
  for (let i = 0; i < 8; i++) {
    const x = ((i * 173 + world.time * wind * 14) % 1400 + 1400) % 1400 - 60;
    const y = SEA_Y + 30 + (i % 3) * 36;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 34, y); ctx.stroke();
  }
}

function drawTerrain(ctx, world) {
  // Grass-topped cliffs and the crate platform.
  drawGroundBlock(ctx, -40, 470, 470, 596, false);
  drawGroundBlock(ctx, 800, 470, 1320, 596, true);
  // Platform legs.
  ctx.fillStyle = '#8a6a3b';
  ctx.fillRect(980, 400, 12, 70);
  ctx.fillRect(1168, 400, 12, 70);
  ctx.fillStyle = '#a87f45';
  ctx.fillRect(976, 392, 208, 12);
  ctx.fillStyle = '#c9a35e';
  ctx.fillRect(976, 392, 208, 4);
  // Island labels, placed clear of the cart and the crate platform.
  ctx.fillStyle = 'rgba(20,40,20,.75)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('PULAU KIRI', 300, 452);
  ctx.fillText('PULAU KANAN', 800, 452);
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('LAUT — rakit perahumu di sini', 520, 640);
}

function drawGroundBlock(ctx, x1, top, x2, bottom, right) {
  const w = x2 - x1;
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#7fae5a');
  g.addColorStop(0.12, '#5d8a42');
  g.addColorStop(0.14, '#8a6a3b');
  g.addColorStop(1, '#5d4120');
  ctx.fillStyle = g;
  ctx.fillRect(Math.min(x1, x2), top, Math.abs(w) || 1, bottom - top);
  // Grass tufts.
  ctx.strokeStyle = '#4c7a35';
  ctx.lineWidth = 2;
  for (let x = x1 + 8; x < x2 - 4; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, top); ctx.lineTo(x - 4, top - 9);
    ctx.moveTo(x + 6, top); ctx.lineTo(x + 10, top - 8);
    ctx.stroke();
  }
  // Rock speckles.
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  for (let i = 0; i < 24; i++) {
    const rx = (right ? 820 : 20) + ((i * 53) % (right ? 460 : 400));
    const ry = top + 26 + ((i * 37) % 90);
    ctx.beginPath(); ctx.ellipse(rx, ry, 9, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFinishFlag(ctx, world) {
  const f = world.finish;
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.strokeStyle = '#5d4120';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -78); ctx.stroke();
  const wave = Math.sin(world.time * 4) * 4;
  ctx.fillStyle = '#e63946';
  ctx.beginPath();
  ctx.moveTo(0, -78);
  ctx.quadraticCurveTo(24, -74 + wave, 46, -68 + wave);
  ctx.quadraticCurveTo(24, -60 + wave, 0, -56);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('FINIS', -14, 18);
  ctx.restore();
}

function drawSailFinish(ctx, world) {
  // Buoy line marking the sailing finish in the sea.
  const x = world.sailFinishX;
  ctx.save();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(x, SEA_Y + 6); ctx.lineTo(x, WORLD_H - 8); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath(); ctx.arc(x, SEA_Y + 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('GARIS LAYAR', x - 38, SEA_Y + 34);
  ctx.restore();
}

function drawParts(ctx, world) {
  const phys = world.physics;
  // Ropes + sail cloth first (under wood).
  for (const c of phys.constraints) {
    if (c.broken) continue;
    if (c.rope && !c.sail) {
      ctx.strokeStyle = '#8a6a3b';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(c.a.x, c.a.y); ctx.lineTo(c.b.x, c.b.y); ctx.stroke();
    }
  }
  for (const part of world.parts) {
    if (part.kind === 'sail') drawSail(ctx, part);
  }
  for (const part of world.parts) {
    if (part.kind === 'beam') drawBeam(ctx, part);
    else if (part.kind === 'crate') drawCrate(ctx, part);
    else if (part.kind === 'hull') drawHull(ctx, part);
  }
  for (const part of world.parts) {
    if (part.kind === 'wheel') drawWheel(ctx, part);
    else if (part.kind === 'weight') drawWeight(ctx, part);
    else if (part.kind === 'ball') drawBall(ctx, part);
  }
  // Joint dots on top of wood.
  for (const c of phys.constraints) {
    if (c.broken || !c.wood) continue;
    for (const p of [c.a, c.b]) {
      ctx.fillStyle = '#3d2c12';
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawBeam(ctx, part) {
  const a = part.a, b = part.b;
  if (!a || !b) return;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  // Wood plank with grain.
  const g = ctx.createLinearGradient(0, -7, 0, 7);
  g.addColorStop(0, '#d9a75e');
  g.addColorStop(0.5, '#b98a4a');
  g.addColorStop(1, '#8a6a3b');
  ctx.fillStyle = g;
  ctx.fillRect(0, -7, len, 14);
  ctx.strokeStyle = '#6d4f22';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, -7, len, 14);
  ctx.strokeStyle = 'rgba(109,79,34,.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, -3); ctx.lineTo(len - 4, -3);
  ctx.moveTo(4, 3); ctx.lineTo(len - 4, 3);
  ctx.stroke();
  ctx.restore();
}

function drawSail(ctx, part) {
  const grid = part.grid;
  if (!grid) return;
  ctx.fillStyle = '#f7ead0';
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const top = grid[0], bottom = grid[grid.length - 1];
  ctx.moveTo(top[0].x, top[0].y);
  for (const p of top) ctx.lineTo(p.x, p.y);
  for (let r = grid.length - 1; r >= 0; r--) {
    const row = grid[r];
    ctx.lineTo(row[row.length - 1].x, row[row.length - 1].y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Red pinisi stripe across the cloth.
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 5;
  const mid = grid[Math.floor(grid.length / 2)];
  ctx.beginPath();
  ctx.moveTo(mid[0].x, mid[0].y);
  for (const p of mid) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  // Cloth seams.
  ctx.strokeStyle = 'rgba(120,90,40,.35)';
  ctx.lineWidth = 1;
  for (const row of grid) {
    ctx.beginPath();
    ctx.moveTo(row[0].x, row[0].y);
    for (const p of row) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function drawCrate(ctx, part) {
  const cs = part.corners;
  if (!cs || cs.length < 4) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cs[0].x, cs[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(cs[i].x, cs[i].y);
  ctx.closePath();
  ctx.fillStyle = '#c98f4e';
  ctx.fill();
  ctx.strokeStyle = '#7a5222';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cs[0].x, cs[0].y); ctx.lineTo(cs[2].x, cs[2].y);
  ctx.moveTo(cs[1].x, cs[1].y); ctx.lineTo(cs[3].x, cs[3].y);
  ctx.stroke();
  ctx.restore();
}

function drawHull(ctx, part) {
  const ps = part.particles;
  if (ps.length < 6) return;
  const [l, r, rb, lb] = ps;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(l.x, l.y);
  ctx.lineTo(r.x, r.y);
  ctx.lineTo(rb.x, rb.y);
  ctx.lineTo(lb.x, lb.y);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, l.y, 0, rb.y + 10);
  g.addColorStop(0, '#b98a4a');
  g.addColorStop(1, '#6d4f22');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = '#3d2c12';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Mast.
  const mb = part.mastBase, mt = part.mastTop;
  if (mb && mt) {
    ctx.strokeStyle = '#5d4120';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(mb.x, mb.y); ctx.lineTo(mt.x, mt.y); ctx.stroke();
  }
  ctx.restore();
}

function drawWheel(ctx, part) {
  const rim = part.rim, hub = part.hub;
  if (!rim) return;
  ctx.save();
  ctx.strokeStyle = '#3d2c12';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(rim.x, rim.y, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#8a6a3b';
  ctx.beginPath(); ctx.arc(rim.x, rim.y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rim.x * 0.01;
    ctx.moveTo(rim.x, rim.y);
    ctx.lineTo(rim.x + Math.cos(a) * 12, rim.y + Math.sin(a) * 12);
  }
  ctx.stroke();
  if (hub) {
    ctx.fillStyle = '#3d2c12';
    ctx.beginPath(); ctx.arc(hub.x, hub.y, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawWeight(ctx, part) {
  const p = part.ball;
  if (!p) return;
  ctx.save();
  const g = ctx.createRadialGradient(p.x - 5, p.y - 6, 2, p.x, p.y, 16);
  g.addColorStop(0, '#8d9bb0');
  g.addColorStop(0.6, '#4a5568');
  g.addColorStop(1, '#1f2733');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.7)';
  ctx.beginPath(); ctx.arc(p.x - 5, p.y - 6, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBall(ctx, part) {
  const p = part.ball;
  if (!p) return;
  ctx.save();
  const g = ctx.createRadialGradient(p.x - 4, p.y - 5, 2, p.x, p.y, 14);
  g.addColorStop(0, '#ffb26b');
  g.addColorStop(0.6, '#e07b2e');
  g.addColorStop(1, '#9a4a12');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6d3410';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(p.x, p.y, 8, -2.4, -0.6); ctx.stroke();
  ctx.restore();
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const a = Math.max(0, e.life / e.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.size * a + 1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGhost(ctx, world, view) {
  if (!view || !view.ghost || world.mode !== 'build') return;
  const gh = view.ghost;
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.setLineDash([8, 6]);
  if (gh.kind === 'beam' || gh.kind === 'rope') {
    ctx.strokeStyle = gh.kind === 'beam' ? '#ffd166' : '#e8c88a';
    ctx.lineWidth = gh.kind === 'beam' ? 10 : 3;
    ctx.beginPath(); ctx.moveTo(gh.x1, gh.y1); ctx.lineTo(gh.x2, gh.y2); ctx.stroke();
  } else if (gh.kind === 'sail') {
    ctx.strokeStyle = '#f7ead0';
    ctx.lineWidth = 3;
    ctx.strokeRect(Math.min(gh.x1, gh.x2), Math.min(gh.y1, gh.y2), Math.abs(gh.x2 - gh.x1), Math.abs(gh.y2 - gh.y1) * 0.4 + 40);
  } else {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(gh.x2, gh.y2, gh.r || 14, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Snap target highlight.
  if (gh.snap) {
    ctx.fillStyle = '#35d6c5';
    ctx.beginPath(); ctx.arc(gh.snap.x, gh.snap.y, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawLabels(ctx, world) {
  // Floating score popups for finished goals.
  const s = world.score;
  ctx.save();
  ctx.font = 'bold 16px system-ui, sans-serif';
  if (s.bridgeDone) {
    ctx.fillStyle = '#1d7d32';
    ctx.fillText(`✔ JEMBATAN SELESAI — ${s.bridgeTime.toFixed(1)} dtk`, 480, 110);
  }
  if (s.cratesDown >= s.cratesTotal) {
    ctx.fillStyle = '#b3541e';
    ctx.fillText('✔ MENARA RUNTUH SEMUA!', 820, 330);
  }
  if (s.sailDone) {
    ctx.fillStyle = '#0d6e7d';
    ctx.fillText('✔ PINISI SAMPAI GARIS LAYAR!', 700, 560);
  }
  ctx.restore();
}
