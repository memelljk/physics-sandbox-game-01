// Pinisi Builder — make.fun hand-in program (Node 22, standard library only).
// Copies this repo's game/ and screenshots/ into the output directory and
// writes dossier.json with the kit's vendored buildDossier library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed gate enforces (see the competition RULES.txt):
// dossier text 160 KiB, at most 4 screenshots of 256 KiB each, game/ at
// most 993 entries / 48 MiB, paths at most 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(src, dest) {
  cpSync(src, dest, { recursive: true });
}

function countTree(dir) {
  let files = 0, bytes = 0;
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) { files++; bytes += statSync(p).size; }
    }
  };
  walk(dir);
  return { files, bytes };
}

function main() {
  mkdirSync(outDir, { recursive: true });
  const gameSrc = join(repoRoot, 'game');
  const shotsSrc = join(repoRoot, 'screenshots');
  if (!existsSync(join(gameSrc, 'index.html'))) {
    console.error('main.ts: game/index.html is missing — nothing to hand in');
    process.exitCode = 1;
    return;
  }
  if (!existsSync(shotsSrc) || readdirSync(shotsSrc).filter((n) => !n.startsWith('.')).length === 0) {
    console.error('main.ts: screenshots/ holds no image — the entry needs 3 or 4');
    process.exitCode = 1;
    return;
  }
  copyTree(gameSrc, join(outDir, 'game'));
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) copyTree(shotsSrc, join(outDir, 'screenshots'));
  const gameStats = countTree(join(outDir, 'game'));
  const shotStats = countTree(join(outDir, 'screenshots'));
  console.log(`main.ts: game/ ${gameStats.files} files, ${gameStats.bytes} bytes; screenshots/ ${shotStats.files} files, ${shotStats.bytes} bytes`);
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier refused the entry: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  const dossierBytes = statSync(join(outDir, 'dossier.json')).size;
  console.log(`main.ts: wrote dossier.json (${dossierBytes} bytes)`);
}

main();
