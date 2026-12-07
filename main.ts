// Floodlight Derby hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ to the output folder and writes dossier.json with the kit's
// vendored library. No clock, no randomness: two runs write the same bytes.
// Locally: MAKEFUN_OUTPUT_DIR=out node main.ts (the grader uses /output).
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repo = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's limits for this bounty.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(repo, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repo, 'screenshots'))) {
  cpSync(join(repo, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  console.log(`Floodlight Derby handed in to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier.json not written: ${err.message}`);
  process.exitCode = 1;
}
