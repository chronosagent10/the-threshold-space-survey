// The Threshold — the hand-in program.
//
// The grader runs this with Node 22 and nothing installed. It takes the game's static files from beside this
// file and writes them, the screenshots and the dossier, into the output directory the grader hands it:
// /output, or MAKEFUN_OUTPUT_DIR when run by hand. The dossier is what the judge is shown — a contact sheet of
// the screenshots and an outline of the source — and the vendored make.fun library writes it so the gate can
// rebuild it byte for byte and compare.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildDossier, DossierError, GAME_PATH_MAX_BYTES } from './vendor/makefun-game.ts';

/** This file's own directory: the repository root at the commit the grader mounted. */
const ROOT = dirname(fileURLToPath(import.meta.url));

/** Where the hand-in lands. The grader gives /output; outside it, MAKEFUN_OUTPUT_DIR stands in. */
const OUT = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/**
 * The gate's own caps, so a local run refuses exactly what the gate refuses: 160 KiB of dossier text, at most
 * four screenshots of 256 KiB each, at most 993 entries under game/ and 48 MiB of them, and no path under
 * game/ longer than 1000 bytes.
 */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

/** Copy game/ and screenshots/ into the output, then write the dossier the judge reads. */
function handIn() {
  mkdirSync(OUT, { recursive: true });

  const gameSrc = join(ROOT, 'game');
  if (!existsSync(gameSrc)) throw new Error(`game/ is missing beside main.ts at ${gameSrc}`);
  cpSync(gameSrc, join(OUT, 'game'), { recursive: true });

  mkdirSync(join(OUT, 'screenshots'), { recursive: true });
  const shotsSrc = join(ROOT, 'screenshots');
  if (existsSync(shotsSrc)) cpSync(shotsSrc, join(OUT, 'screenshots'), { recursive: true });

  writeFileSync(join(OUT, 'dossier.json'), buildDossier(OUT, CAPS));
}

try {
  handIn();
} catch (err) {
  // The grader hides a run's output from the entrant, so this message is for a local run, which is where the
  // maker is meant to read it. A DossierError names the one part the dossier stopped on.
  if (err instanceof DossierError) {
    console.error(`the-threshold: the dossier was refused — ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}