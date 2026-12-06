// Threshold — the entry program.
//
// This is the file the grader runs. It hands in the game and writes the dossier the judge reads.
//
// What it does, in order:
//   1. resolve where the output goes (the grader's /output, or MAKEFUN_OUTPUT_DIR by hand)
//   2. copy game/ across, and screenshots/ beside it
//   3. build dossier.json with the vendored make.fun library, under the gate's own caps
//
// The dossier is rebuilt byte for byte by the gate, so nothing here may touch it after it is written.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError, GAME_PATH_MAX_BYTES } from './vendor/makefun-game.ts';

const REPOSITORY = dirname(fileURLToPath(import.meta.url));
const OUTPUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

function copyGame() {
  const source = join(REPOSITORY, 'game');
  if (!existsSync(source)) {
    throw new Error('no game/ directory beside the entry program');
  }
  cpSync(source, join(OUTPUT, 'game'), { recursive: true });
}

function copyScreenshots() {
  mkdirSync(join(OUTPUT, 'screenshots'), { recursive: true });
  const source = join(REPOSITORY, 'screenshots');
  if (existsSync(source)) {
    cpSync(source, join(OUTPUT, 'screenshots'), { recursive: true });
  }
}

function writeDossier() {
  const dossier = buildDossier(OUTPUT, GATE_CAPS);
  writeFileSync(join(OUTPUT, 'dossier.json'), dossier);
}

function submit() {
  mkdirSync(OUTPUT, { recursive: true });
  copyGame();
  copyScreenshots();
  writeDossier();
}

try {
  submit();
} catch (error) {
  if (error instanceof DossierError) {
    console.error('the dossier was refused:', error.message);
    process.exitCode = 1;
  } else {
    throw error;
  }
}