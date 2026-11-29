# ⛵ Pinisi Builder — Build, Launch & Break — Physics Sandbox

[![make.fun bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/memelljk/physics-sandbox-game-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![make.fun reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/memelljk/physics-sandbox-game-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox set in a Bugis boatyard. Build bridges, carts,
towers and Pinisi sailing boats from wooden beams, wheels, ropes, sails and
iron weights — then press PLAY and watch your construction hold, roll, sail,
or collapse. A hand-rolled Verlet physics engine (no libraries) powers it all:
particles, rod/rope constraints, breakable joints, buoyancy and wind.

Play it: open `game/index.html` in desktop Chrome (or `node serve.ts` and
visit http://localhost:8080). No network requests, no build step.

## How to play

- **BUILD mode** — pick a tool from the toolbar (keys 1–9) and draw on the
  canvas. Beams snap to a 20px grid and weld onto nearby joints, so structures
  connect into one machine. A beam end planted on the ground becomes a fixed
  foundation anchor.
- **PLAY mode** — Space or the PLAY button. Gravity, collapse and sailing take
  over. Drag any part to grab and fling it. Joints snap under heavy strain.
- **Tools** — 🪵 Balok (beam), 🛞 Roda (wheel), 🪢 Tali (rope), ⚫ Pemberat
  (iron weight), ⛵ Layar (Pinisi sail cloth), 🚣 Perahu (boat hull + mast),
  🔴 Bola (wooden ball), 📦 Peti (crate), 🧽 Hapus (erase).
- **Wind slider** — fills the sails and pushes boats across the sea.

## The three boatyard challenges

1. **Seberangi Jurang** — bridge the chasm and roll the wooden ball to the
   finish flag on the right island. The demo bridge holds a cart: improve it,
   or build your own truss — triangulated beams hold, flat spans sag and snap.
2. **Jatuhkan Peti** — knock all four crates off the stage with weights
   and balls.
3. **Layar Pinisi** — rig a hull with a sail and let the wind carry it past
   the sailing finish line in the sea. A sail only works when its yard is
   tied to the mast — rig it like a real boat.

The sidebar tracks your construction score live: parts placed, joints,
broken joints, collapse energy and simulation time. `Contoh` builds a demo
truss bridge + cart; `Ctrl+Z` undoes; `R` resets the yard.

## How it works (source tour)

- `game/src/physics.js` — Verlet engine: particles, distance constraints
  (rod / rope / spring), circle collisions, one-sided ground segments,
  buoyancy, water drag and wind.
- `game/src/parts.js` — part factories: beam, wheel, rope, weight, ball,
  crate, sail cloth, boat hull (with mast stays).
- `game/src/world.js` — the boatyard: terrain, sea, the three challenges
  and the live scoring.
- `game/src/render.js` — all canvas art, drawn in code: sky, sea, cliffs,
  wood grain, sail cloth, effects.
- `game/src/input.js` — mouse + keyboard, snap-to-grid placement, welding,
  dragging and flinging.
- `game/src/audio.js` — synthesized WebAudio effects (no audio files).
- `game/src/demo.js` — the `Contoh` demo bridge and the staged screenshot
  scenes (`?shot=cover|build|sail|collapse`).
- `game/src/main.js` — game loop, modes, HUD and the debug handle.
- `main.ts` — the make.fun hand-in program (Node 22 stdlib only): copies
  `game/` + `screenshots/` and writes `dossier.json`.

## Entry

- Competition: [Make the best physics sandbox game](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) (`best-physics-sandbox-game-20261129-0300`)
- License: MIT

## License

MIT — see [LICENSE](LICENSE).
