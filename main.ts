// Semantic Gravity hand-in program (Node 22, standard library only).
// Copies this repository's game/ and screenshots/ into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR locally) and writes dossier.json
// with the kit's vendored buildDossier, so the judge reads exactly the game
// and screenshots committed here. Both runs write identical bytes: the copy
// is a plain file copy and the dossier is built from file contents alone.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntryTree(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoDir, 'screenshots'))) {
    cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
}

function makeOutputsReadable(dir: string): void {
  // The collector reads outputs as another user; keep files world-readable.
  // Best effort only: a permission failure must never fail the hand-in.
  try {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      try {
        chmodSync(path, entry.isDirectory() ? 0o755 : 0o644);
      } catch {
        // leave the mode as written
      }
      if (entry.isDirectory()) makeOutputsReadable(path);
    }
  } catch {
    // output directory unreadable here; the copy above already reported real errors
  }
}

copyEntryTree();
try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
makeOutputsReadable(outputDir);
