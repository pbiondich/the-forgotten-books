// Reads the pack's indexed pictures for a test: a dot is its colour's number, and 16 is see-through.
import { readFileSync } from 'node:fs'; import { inflateSync } from 'node:zlib'; import type { Art } from '../../page/screen.ts';
export function readArt(path: string | URL): Art {
  const f = readFileSync(path), idat: Buffer[] = []; let w = 0, h = 0, at = 8;
  while (at < f.length) { const n = f.readUInt32BE(at), kind = f.toString('latin1', at + 4, at + 8), body = f.subarray(at + 8, at + 8 + n); if (kind === 'IHDR') { w = body.readUInt32BE(0); h = body.readUInt32BE(4); } if (kind === 'IDAT') idat.push(body); at += 12 + n; }
  const raw = inflateSync(Buffer.concat(idat)), dots = new Uint8Array(w * h); for (let y = 0; y < h; y++) { if (raw[y * (w + 1)]) throw new Error('filtered'); dots.set(raw.subarray(y * (w + 1) + 1, (y + 1) * (w + 1)), y * w); } return { w, h, dots };
}
