#!/usr/bin/env node
/**
 * Convert the shipped Poly Haven WebP PBR maps to KTX2 (ETC1S + mipmaps).
 *
 * Requires:
 *   - `toktx` from KTX-Software on PATH, or TOKTX=/path/to/toktx
 *   - Python 3 with Pillow (`python3 -c "from PIL import Image"`)
 * Width and height are padded/resized to a multiple of 4 so ETC1S/Basis stay valid.
 *
 * Usage (from verseslots/):
 *   TOKTX=/path/to/toktx npm run textures:ktx2
 *
 * If toktx is missing the script exits 2 and leaves the WebP fallback in place.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const texDir = join(root, '..', 'public', 'tex');
const python = process.env.PYTHON || 'python3';

function findToktx() {
  if (process.env.TOKTX) return process.env.TOKTX;
  const which = spawnSync('which', ['toktx'], { encoding: 'utf8' });
  if (which.status === 0) return which.stdout.trim();
  return null;
}

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

const toktx = findToktx();
if (!toktx) {
  fail(
    'toktx was not found. Install KTX-Software (https://github.com/KhronosGroup/KTX-Software/releases) and re-run with TOKTX=/path/to/toktx. WebP fallback stays in place.',
    2,
  );
}

const pillow = spawnSync(python, ['-c', 'from PIL import Image'], { encoding: 'utf8' });
if (pillow.status !== 0) fail(`Python Pillow is required to decode WebP (${pillow.stderr || 'not found'}).`);

const files = readdirSync(texDir).filter((name) => name.endsWith('.webp')).sort();
if (!files.length) fail(`No WebP maps in ${texDir}`);

const work = mkdtempSync(join(tmpdir(), 'hv-ktx2-'));
let converted = 0;
try {
  for (const name of files) {
    const webp = join(texDir, name);
    const png = join(work, name.replace(/\.webp$/, '.png'));
    const out = join(texDir, name.replace(/\.webp$/, '.ktx2'));
    const decode = spawnSync(python, ['-c', `from PIL import Image; import sys
im = Image.open(sys.argv[1]).convert("RGB")
w, h = im.size
w4, h4 = (w + 3) // 4 * 4, (h + 3) // 4 * 4
if (w, h) != (w4, h4):
    im = im.resize((w4, h4), Image.Resampling.LANCZOS)
    print(f"resized {sys.argv[1]} {w}x{h} -> {w4}x{h4}", file=sys.stderr)
im.save(sys.argv[2])`, webp, png], { encoding: 'utf8' });
    if (decode.status !== 0) fail(`Failed to decode ${name}: ${decode.stderr}`);
    const linear = !name.includes('_diff.');
    const args = [
      '--t2', '--2d', '--encode', 'etc1s', '--clevel', '2', '--qlevel', '192',
      '--genmipmap',
      '--assign_oetf', linear ? 'linear' : 'srgb',
      out, png,
    ];
    const result = spawnSync(toktx, args, { encoding: 'utf8' });
    if (result.status !== 0) fail(`toktx failed for ${name}:\n${result.stdout}\n${result.stderr}`);
    converted += 1;
    console.log(`wrote ${name.replace(/\.webp$/, '.ktx2')}`);
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

writeFileSync(join(texDir, '.ktx2-stamp.json'), `${JSON.stringify({ v: 1, encoder: 'toktx etc1s q192', files: converted, convertedAt: new Date().toISOString() }, null, 2)}\n`);
console.log(`Converted ${converted} maps to KTX2 in ${texDir}`);
