// main.js — Pinisi Builder entry point: game loop, modes, HUD, toolbar
// wiring and the ?shot= scene stager used for the entry screenshots.
// The canvas is a fixed 1280x720 world, scaled by CSS to the stage.

import { createWorld, resetWorld, clearPlayerParts, updateScore, updateEffects, spawnDebris, WORLD_W, WORLD_H } from './world.js';
import { drawScene } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { buildDemoBridge, applyShot } from './demo.js';

const canvas = document.getElementById('cv');
const ctx = canvas.getContext('2d');
const world = createWorld();
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let frozen = false; // a staged shot freezes the sim so the capture is stable
let shotLabel = '';

const els = {
  playBtn: document.getElementById('playBtn'),
  demoBtn: document.getElementById('demoBtn'),
  clearBtn: document.getElementById('clearBtn'),
  wind: document.getElementById('wind'),
  windVal: document.getElementById('windVal'),
  modeBadge: document.getElementById('modeBadge'),
  toast: document.getElementById('toast'),
  hint: document.getElementById('hint'),
  fps: document.getElementById('fps'),
};

let toastTimer = 0;
function toast(msg) {
  els.toast.textContent = msg;
  els.toast.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.style.opacity = '0'; }, 2600);
}

const input = createInput(world, canvas, {
  onTool: (name) => {
    const names = { beam: 'Balok kayu', wheel: 'Roda', rope: 'Tali', weight: 'Pemberat', sail: 'Layar Pinisi', hull: 'Perahu', ball: 'Bola kayu', crate: 'Peti', erase: 'Hapus' };
    els.hint.textContent = `Alat: ${names[name] || name} — ${world.mode === 'build' ? 'gambar di kanvas' : 'jeda dulu untuk membangun (Spasi)'}`;
  },
  toast,
  sound: (n, a) => audio.play(n, a),
  togglePlay: () => togglePlay(),
  reset: () => doReset(),
});

// Break + impact sounds from the physics world.
world.physics.onBreak = (c) => {
  world.broken++;
  spawnDebris(world, (c.a.x + c.b.x) / 2, (c.a.y + c.b.y) / 2, 5);
  audio.play('break');
};
world.physics.onImpact = (p, impact) => {
  if (impact > 9) audio.play('thud', impact);
};

function setMode(mode) {
  world.mode = mode;
  world.paused = mode === 'build';
  els.playBtn.textContent = mode === 'play' ? '⏸ JEDA' : '▶ PLAY';
  els.playBtn.classList.toggle('running', mode === 'play');
  els.modeBadge.textContent = mode === 'play'
    ? '▶ MODE PLAY — seret part untuk melempar!'
    : '🔨 MODE BUILD — gambar bangunanmu';
  els.modeBadge.style.borderColor = mode === 'play' ? '#66bb6a' : '#ffd166';
  els.modeBadge.style.color = mode === 'play' ? '#7be495' : '#ffd166';
  document.getElementById('stStatus').textContent = mode.toUpperCase();
}

function togglePlay() {
  if (frozen) { toast('Adegan screenshot dibekukan — muat ulang tanpa ?shot= untuk bermain'); return; }
  setMode(world.mode === 'play' ? 'build' : 'play');
}

function doReset() {
  resetWorld(world);
  input.history = [];
  setMode('build');
  toast('Galangan di-reset 🔄');
}

els.playBtn.addEventListener('click', togglePlay);
els.demoBtn.addEventListener('click', () => {
  if (world.mode !== 'build') setMode('build');
  buildDemoBridge(world);
  toast('Contoh dibangun: jembatan + gerobak! Tekan PLAY ▶');
});
els.clearBtn.addEventListener('click', () => {
  clearPlayerParts(world);
  input.history = [];
  toast('Bangunan dibersihkan 🧹');
});
els.wind.addEventListener('input', () => {
  world.wind = Number(els.wind.value);
  world.physics.wind = world.wind;
  els.windVal.textContent = (world.wind >= 0 ? '+' : '') + world.wind;
});

// ---- HUD -----------------------------------------------------------------
const hud = {
  stParts: document.getElementById('stParts'),
  stJoints: document.getElementById('stJoints'),
  stBroken: document.getElementById('stBroken'),
  stEnergy: document.getElementById('stEnergy'),
  stTime: document.getElementById('stTime'),
  goalBridge: document.getElementById('goalBridge'),
  goalBridgeStat: document.getElementById('goalBridgeStat'),
  goalTower: document.getElementById('goalTower'),
  goalTowerStat: document.getElementById('goalTowerStat'),
  goalSail: document.getElementById('goalSail'),
  goalSailStat: document.getElementById('goalSailStat'),
  ftWood: document.getElementById('ftWood'),
  ftWheel: document.getElementById('ftWheel'),
  ftSail: document.getElementById('ftSail'),
  ftHull: document.getElementById('ftHull'),
  ftBreak: document.getElementById('ftBreak'),
};

let lastWin = { bridge: false, tower: false, sail: false };
function updateHud() {
  const phys = world.physics;
  const counts = { beam: 0, wheel: 0, sail: 0, hull: 0 };
  for (const p of world.parts) if (counts[p.kind] !== undefined) counts[p.kind]++;
  hud.stParts.textContent = world.parts.length;
  hud.stJoints.textContent = phys.constraints.filter((c) => !c.broken).length;
  hud.stBroken.textContent = world.broken;
  hud.stEnergy.textContent = Math.round(phys.impactEnergy).toLocaleString('id-ID');
  hud.stTime.textContent = world.time.toFixed(1).replace('.', ',') + ' dtk';
  hud.ftWood.textContent = counts.beam;
  hud.ftWheel.textContent = counts.wheel;
  hud.ftSail.textContent = counts.sail;
  hud.ftHull.textContent = counts.hull;
  hud.ftBreak.textContent = world.broken;
  const s = world.score;
  hud.goalBridge.classList.toggle('done', s.bridgeDone);
  hud.goalBridgeStat.textContent = s.bridgeDone
    ? `✔ Selesai dalam ${s.bridgeTime.toFixed(1)} dtk!`
    : 'Bola belum sampai finis';
  hud.goalTower.classList.toggle('done', s.cratesDown >= s.cratesTotal);
  hud.goalTowerStat.textContent = `${s.cratesDown} / ${s.cratesTotal} peti jatuh`;
  hud.goalSail.classList.toggle('done', s.sailDone);
  hud.goalSailStat.textContent = s.sailDone
    ? '✔ Sampai garis layar!'
    : (s.sailDistance > 0 ? `Berlayar ${Math.round(s.sailDistance)} px` : 'Perahu belum berlayar');
  if (s.bridgeDone && !lastWin.bridge) { audio.play('win'); toast('🏁 JEMBATAN SELESAI! Bola sampai finis!'); }
  if (s.cratesDown >= s.cratesTotal && !lastWin.tower) { audio.play('win'); toast('💥 MENARA RUNTUH SEMUA!'); }
  if (s.sailDone && !lastWin.sail) { audio.play('win'); toast('⛵ PINISI SAMPAI GARIS LAYAR!'); }
  lastWin = { bridge: s.bridgeDone, tower: s.cratesDown >= s.cratesTotal, sail: s.sailDone };
}

// ---- main loop ------------------------------------------------------------
const DT = 1 / 60;
let last = performance.now();
let fpsCount = 0, fpsTime = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!frozen && world.mode === 'play' && !world.paused) {
    const steps = Math.max(1, Math.round(dt / DT));
    for (let i = 0; i < steps; i++) {
      if (input.dragPart) {
        world.physics.dragParticle(input.dragPart, input.mouse.x, input.mouse.y, 0.5);
      }
      world.physics.step(DT);
      world.time += DT;
      updateScore(world, DT);
    }
    updateEffects(world, dt);
  } else {
    updateEffects(world, dt);
  }
  ctx.clearRect(0, 0, WORLD_W, WORLD_H);
  drawScene(ctx, world, input);
  updateHud();
  fpsCount++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    els.fps.textContent = Math.round(fpsCount / fpsTime) + ' fps';
    fpsCount = 0; fpsTime = 0;
  }
  requestAnimationFrame(frame);
}

// ---- staged screenshot scenes --------------------------------------------
if (shotName) {
  shotLabel = applyShot(world, shotName) || '';
  if (shotLabel) {
    frozen = true;
    world.paused = true;
    setMode(world.mode); // keep the staged mode (play scenes show PLAY)
    els.hint.textContent = shotLabel;
    document.title = `Pinisi Builder — ${shotLabel}`;
    if (shotName === 'build') {
      // Show a beam ghost mid-drag so the build screenshot reads as building.
      input.ghost = { kind: 'beam', x1: 330, y1: 300, x2: 470, y2: 260, r: 14, snap: { x: 470, y: 260 } };
    }
    if (shotName === 'sail') {
      // Sync the wind slider with the shot's strong wind.
      els.wind.value = '12';
      els.windVal.textContent = '+12';
    }
  }
} else {
  setMode('build');
}
requestAnimationFrame(frame);

// Debug handle for automated play-testing (not part of the game UI).
window.Pinisi = {
  world, input,
  state() {
    return {
      mode: world.mode,
      parts: world.parts.length,
      particles: world.physics.particles.length,
      constraints: world.physics.constraints.filter((c) => !c.broken).length,
      broken: world.broken,
      time: world.time,
      score: { ...world.score },
      shot: shotName,
      frozen,
    };
  },
};
