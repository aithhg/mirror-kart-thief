// Mirror Kart Thief — hand-in program (Node 22, standard library only).
//
// The game is the static site under game/ (game/index.html plus ES modules,
// no build step, no network). This program copies game/ and screenshots/ to
// the output directory and writes dossier.json with the kit's vendored
// buildDossier, exactly as the bounty requires. Outside the grader,
// MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game in one line: every lap steals your steering and mirrors it —
// left becomes right — and your previous lap's ghost holds your hands
// until you bump it, pass it, or spend a steering token.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, type DossierCaps } from './vendor/makefun-game.ts';

const ENTRY_NAME = 'MIRROR KART THIEF';
const SCALE_LINE = '2,592 races = 24 circuits x 36 karts x 3 difficulties; 864 medals = 24 x 36';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: Math.min(4, DOSSIER_MAX_IMAGES), max_bytes: Math.min(262144, DOSSIER_MAX_BYTES) },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`${ENTRY_NAME}: dossier written (${dossier.length} bytes)`);
  console.log(SCALE_LINE);
} catch (err) {
  console.error(`${ENTRY_NAME}: no dossier written: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
}
