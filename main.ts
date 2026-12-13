// Moonline Night Fishing — entry hand-in program.
//
// The game itself lives in game/ as plain static files (index.html plus its
// script and stylesheet, no build step, no network). This program is only
// the courier: it copies game/ and screenshots/ next to itself into the
// output directory and writes dossier.json there with the vendored
// make.fun library, which is the summary the judge reads.
//
// The grader runs this with /output as the destination. Locally, point
// MAKEFUN_OUTPUT_DIR at a scratch folder instead:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// and serve the game itself with `node serve.ts`.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's reference limits: at most 4 screenshots of
// 256 KiB each, a game tree of at most 993 entries / 48 MiB with no path
// over 1000 bytes, and dossier text capped at 160 KiB. Staying inside
// them here means the grader's own rebuild accepts the same dossier.
const limits: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(root, name);
  if (!existsSync(from)) {
    throw new Error(`main.ts: ${name}/ is missing beside main.ts, nothing to hand in`);
  }
  cpSync(from, join(destination, name), { recursive: true });
}

mkdirSync(destination, { recursive: true });
copyTree('game');
copyTree('screenshots');

try {
  const dossier = buildDossier(destination, limits);
  writeFileSync(join(destination, 'dossier.json'), dossier);
  console.log(`main.ts: handed in game/ + screenshots/, dossier.json ${Buffer.byteLength(dossier)} bytes -> ${destination}`);
} catch (err) {
  if (err instanceof DossierError) {
    // The grader keeps a run's output, so this message is for local runs:
    // fix the named file (too many/large screenshots, oversized game tree)
    // and run again before submitting.
    console.error(`main.ts: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
