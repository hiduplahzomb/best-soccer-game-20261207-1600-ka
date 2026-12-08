// FLOODLIGHT DERBY — the entrypoint (main.ts).
//
// Copies game/ and screenshots/ from this repository into the output
// directory the grader names, then writes dossier.json there with
// buildDossier from vendor/makefun-game.ts. Node 22+, standard library
// only; nothing is installed, nothing is fetched, nothing is run twice
// differently — the same inputs always write the same bytes. The output
// directory itself is never removed (it may be a mount point); only its
// contents are cleared before each run.

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)));

function outputDir(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  if (fromEnv && fromEnv.trim() !== '') return resolve(fromEnv);
  return '/output';
}

function copyTree(source: string, target: string): void {
  cpSync(source, target, { recursive: true, dereference: false });
}

function main(): void {
  const out = outputDir();
  const gameSource = join(REPO_ROOT, 'game');
  const shotsSource = join(REPO_ROOT, 'screenshots');

  if (!existsSync(gameSource)) throw new Error(`main.ts: no game/ directory in ${REPO_ROOT}`);
  if (!existsSync(shotsSource)) throw new Error(`main.ts: no screenshots/ directory in ${REPO_ROOT}`);

  // Start from a clean output directory so a stale file can never leak in.
  // Clear only the CONTENTS of the output directory: the directory itself
  // may be a mount point (e.g. /output in the grader), and removing it
  // would fail with EBUSY. mkdirSync below is a no-op if it already exists.
  mkdirSync(out, { recursive: true });
  for (const child of readdirSync(out)) {
    rmSync(join(out, child), { recursive: true, force: true });
  }

  copyTree(gameSource, join(out, 'game'));
  copyTree(shotsSource, join(out, 'screenshots'));

  const dossier = buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(out, 'dossier.json'), dossier);
}

main();
