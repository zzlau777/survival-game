// Emberwild hand-in program (Node 22, standard library only).
//
// The game itself is the static site in game/ — index.html and its ES
// modules, no build step, no network. This program hands it in: it copies
// game/ and screenshots/ from beside this file into the output directory
// (/output in the grader, or $MAKEFUN_OUTPUT_DIR outside it) and writes
// dossier.json there with the vendored make.fun library, byte for byte
// what the scorer rebuilds and compares.
//
// Run it locally before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, openSync, readdirSync, readSync, closeSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this bounty: they shape the dossier's text cap and
// refuse anything the gate would refuse (too many screenshots or game
// files, an oversize file, an over-long path).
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
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; list them all so a local run
  // shows everything to fix at once, then exit nonzero without a dossier.
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// ---- refusal report -------------------------------------------------------
// A compact walk of the output tree collecting every cap the dossier would
// break, in the same terms buildDossier uses, so the message printed on a
// refusal names each offending path and the cap it crossed.

function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const found: string[] = [];
  const isDir = (p: string): boolean => {
    try {
      return lstatSync(p).isDirectory();
    } catch {
      return false;
    }
  };

  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    found.push('game/ is missing or not a directory');
  } else {
    let entries = 0;
    let bytes = 0;
    let indexBytes = -1;
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        found.push(`game/${rel} cannot be read`);
        continue;
      }
      for (const e of listing) {
        const path = rel === '' ? e.name : `${rel}/${e.name}`;
        entries += 1;
        if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
          found.push(`game/${path}: path over ${caps.game_path_max_bytes} bytes`);
        }
        const st = lstatSync(join(gameDir, path));
        if (st.isDirectory()) stack.push(path);
        else if (st.isFile()) {
          bytes += st.size;
          if (path === 'index.html') indexBytes = st.size;
        } else {
          found.push(`game/${path}: not a plain file or directory`);
        }
      }
    }
    if (entries > (caps.game_max_files ?? 993)) found.push(`game/ has ${entries} entries (max ${caps.game_max_files})`);
    if (bytes > (caps.game_max_bytes ?? 50331648)) found.push(`game/ totals ${bytes} bytes (max ${caps.game_max_bytes})`);
    if (indexBytes < 0) found.push('game/index.html is missing');
    else if (indexBytes > 1048576) found.push(`game/index.html is ${indexBytes} bytes (max 1048576)`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!isDir(shotsDir)) {
    found.push('screenshots/ is missing or not a directory');
  } else {
    const names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (names.length === 0) found.push('screenshots/ holds no image');
    if (names.length > (caps.screenshots?.max ?? 4)) found.push(`screenshots/ has ${names.length} files (max ${caps.screenshots?.max})`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      const path = join(shotsDir, name);
      const size = lstatSync(path).size;
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`screenshots/${name}: bad file name`);
      if (size > (caps.screenshots?.max_bytes ?? 262144)) found.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots?.max_bytes})`);
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      if (!head.equals(pngHead) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither PNG nor JPEG`);
      }
    }
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: ${found.length} refusal(s):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first: ${err.message})`,
  ].join('\n');
}
