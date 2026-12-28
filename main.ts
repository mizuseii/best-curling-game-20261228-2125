// Lantern House Curling Club — hand-in program (Node standard library only).
// Copies game/ and screenshots/ from beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR, else /output) and writes dossier.json
// there with the vendored make.fun library, under the scorer's caps.
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally with: node serve.ts   then open http://localhost:8080

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// My own refusal report: buildDossier stops at its first refusal, so walk
// the output tree once and list every cap or rule this entry breaks, each
// with the measured value — the difference between guessing and fixing.
function refusalReport(dir: string, caps: DossierCaps, first: Error): string {
  const lines: string[] = [];
  const num = (v: number): string => v.toLocaleString('en-US');

  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  let hasIndex = false;
  const walk = (rel: string): void => {
    let listing;
    try {
      listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch {
      lines.push(`dossier: game/${rel} cannot be read`);
      return;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      const pathBytes = Buffer.byteLength(path);
      if (pathBytes > (caps.game_path_max_bytes ?? 1000)) {
        lines.push(`dossier cap: game/${path} path is ${num(pathBytes)} bytes (max ${num(caps.game_path_max_bytes ?? 1000)})`);
      }
      const stats = lstatSync(join(gameDir, path));
      if (stats.isDirectory()) walk(path);
      else if (stats.isFile()) {
        bytes += stats.size;
        if (path === 'index.html') hasIndex = true;
      } else {
        lines.push(`dossier: game/${path} is a link or special file (plain files only)`);
      }
    }
  };
  if (existsSync(gameDir)) walk('');
  else lines.push('dossier: game/ is missing');
  if (entries > (caps.game_max_files ?? 993)) {
    lines.push(`dossier cap: game/ has ${num(entries)} entries (max ${num(caps.game_max_files ?? 993)})`);
  }
  if (bytes > (caps.game_max_bytes ?? 50331648)) {
    lines.push(`dossier cap: game/ files total ${num(bytes)} bytes (max ${num(caps.game_max_bytes ?? 50331648)})`);
  }
  if (existsSync(gameDir) && !hasIndex) lines.push('dossier: game/index.html is missing');

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    lines.push('dossier: screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length === 0) lines.push('dossier: screenshots/ holds no image');
    if (shots.length > maxShots) {
      lines.push(`dossier cap: screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    }
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxBytes) {
        lines.push(`dossier cap: screenshots/${name} is ${num(size)} bytes (max ${num(maxBytes)})`);
      }
    }
  }

  return [
    'main.ts: no dossier.json written — this entry breaks:',
    ...lines.map((line) => `  ${line}`),
    `  (buildDossier stopped first at: ${first.message})`,
  ].join('\n');
}
