// Sunnypatch Valley — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ into /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the kit
// asks. Before it writes anything it runs its own preflight, written here for
// this entry: it checks the game page exists, every screenshot is a real PNG or
// JPEG inside the size caps, and nothing in the game reaches for the network.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// A failed preflight prints each problem on its own line and exits non-zero,
// so a broken entry is caught here, on this machine, instead of at the gate.

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

/** The long and short side of a PNG or JPEG, read from its header bytes. */
function imageDimensions(path: string): { width: number; height: number } | null {
  const head = readFileSync(path);
  if (head.length >= 24 && head[0] === 0x89 && head[1] === 0x50) {
    // PNG: width and height are big-endian uint32 at offsets 16 and 20.
    return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
  }
  if (head.length >= 4 && head[0] === 0xff && head[1] === 0xd8) {
    // JPEG: walk the markers until the frame header (SOF0/SOF2) gives the size.
    let offset = 2;
    while (offset + 9 < head.length) {
      if (head[offset] !== 0xff) break;
      const marker = head[offset + 1];
      const length = head.readUInt16BE(offset + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: head.readUInt16BE(offset + 7), height: head.readUInt16BE(offset + 5) };
      }
      offset += 2 + length;
    }
  }
  return null;
}

/**
 * The second half of the network check: every .js/.mjs file under game/ is
 * scanned for a string that would reach outside the game — an http(s) URL, a
 * protocol-relative //host path, or a fetch of one — and for eval / new
 * Function, which the hosted site's content policy blocks outright. Only
 * quoted string literals are read, so the // in an ordinary code comment can
 * never trip it; a data: URI is fine, since it loads nothing.
 */
function networkReferencesInGame(): string[] {
  const problems: string[] = [];
  const literal = /['"`]([^'"`\n]{0,512})['"`]/g;
  const walk = (dir: string): string[] => {
    const found: string[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) found.push(...walk(path));
      else if (entry.isFile() && (entry.name.endsWith('.js') || entry.name.endsWith('.mjs'))) found.push(path);
    }
    return found;
  };
  for (const path of walk(gameDir)) {
    const rel = path.slice(gameDir.length + 1);
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(literal)) {
      const value = match[1];
      if (/^https?:\/\//i.test(value) || /^\/\/[^/]/.test(value)) {
        problems.push(`preflight: game/${rel} names a network address: ${value.slice(0, 80)}`);
      }
    }
    if (/\beval\s*\(/.test(source)) problems.push(`preflight: game/${rel} calls eval, which the hosted site blocks`);
    if (/\bnew\s+Function\s*\(/.test(source)) problems.push(`preflight: game/${rel} uses new Function, which the hosted site blocks`);
  }
  return problems;
}

/**
 * Every problem the preflight finds, one line each: a missing page, a shot
 * outside the caps, or a reference in the game that would load over the
 * network. An empty list means the entry is ready to hand in.
 */
function preflightProblems(): string[] {
  const problems: string[] = [];
  problems.push(...networkReferencesInGame());
  const indexPath = join(gameDir, 'index.html');
  if (!existsSync(indexPath)) {
    problems.push('preflight: game/index.html is missing (the page a browser opens)');
  } else {
    const page = readFileSync(indexPath, 'utf8');
    const external = /(?:src|href)\s*=\s*["'](?:https?:)?\/\//i.exec(page);
    if (external) problems.push(`preflight: game/index.html loads over the network: ${external[0]}`);
    if (statSync(indexPath).size > 1048576) problems.push('preflight: game/index.html is over the 1 MiB cap');
  }
  if (!existsSync(shotsDir)) {
    problems.push('preflight: screenshots/ is missing (it holds the game screenshots)');
    return problems;
  }
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
  if (shots.length < 3 || shots.length > DOSSIER_MAX_IMAGES) {
    problems.push(`preflight: screenshots/ holds ${shots.length} images, the gate wants 3 or 4`);
  }
  for (const name of shots) {
    const path = join(shotsDir, name);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`preflight: screenshots/${name}: a name is letters, digits and . _ -, not starting with . or -`);
    }
    if (statSync(path).size > DOSSIER_MAX_BYTES) {
      problems.push(`preflight: screenshots/${name} is over the 256 KiB cap`);
    }
    const size = imageDimensions(path);
    if (!size) {
      problems.push(`preflight: screenshots/${name} is neither a whole PNG nor a JPEG`);
    } else if (Math.max(size.width, size.height) > 1280 || Math.min(size.width, size.height) < 480) {
      problems.push(`preflight: screenshots/${name} is ${size.width}x${size.height}; the long side must be at most 1280 and the short side at least 480`);
    }
  }
  return problems;
}

const problems = preflightProblems();
if (problems.length > 0) {
  for (const problem of problems) console.error(problem);
  console.error(`main.ts: preflight found ${problems.length} problem${problems.length === 1 ? '' : 's'}; no dossier.json written.`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(gameDir, join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(shotsDir, join(out, 'screenshots'), { recursive: true });

// The scorer's own caps, as the kit's reference/gate.json states them: only
// text_max_bytes shapes the dossier's bytes; the others refuse an entry the
// scorer would refuse, so the run fails here first, with the library's words.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`main.ts: wrote ${out}/dossier.json for Sunnypatch Valley.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
