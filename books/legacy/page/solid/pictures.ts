// The original's pictures as the solid world hangs them: what is behind the glass of a display, in the painted colours, dot for dot. Six of them move, as in
// page/flat.ts (`behind`), which this follows.
import * as T from 'three';
import type { Arts } from '../art.ts';
import type { Art } from '../screen.ts';
import views from '../pack/views.json' with { type: 'json' };
import { PAINTED } from './colours.ts';
import { dotted } from './kit.ts';

const W = 120, H = 64, SHOWS = views.moving.shows as Record<string, { every: number; frames: number[] }>;
export interface Picture { key: string; texture: T.DataTexture }
const kept = new Map<string, Picture>(), PIXEL = PAINTED.map((c) => [c >> 16, (c >> 8) & 255, c & 255] as const);
/** A piece of a sheet of dots as a texture, transparent where the sheet is. */
export function cut(sheet: Art, x: number, y: number, w: number, h: number, tint?: number): T.DataTexture { const px = new Uint8Array(w * h * 4); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = sheet.dots[(y + j) * sheet.w + x + i], o = ((h - 1 - j) * w + i) * 4; if (c > 15) continue; const [r, g, b] = PIXEL[tint ?? c]; px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255; } return dotted(new T.DataTexture(px, w, h, T.RGBAFormat)); }
function cell(sheet: Art, name: string, n: number): Picture { const key = name + n, had = kept.get(key); if (had) return had; const row = Math.floor(sheet.w / W), p = { key, texture: cut(sheet, (n % row) * W, Math.floor(n / row) * H, W, H) }; kept.set(key, p); return p; }
export function pictureOf(a: Arts, d: number, second: boolean, ending: number | null, clock: number): Picture {
  if (ending) return cell(a.ending, 'ending', ending - 1); const o = SHOWS[d ? String(d) : second ? '0b' : '']; if (o && clock) return cell(a.moving, 'moving', o.frames[Math.floor(clock / o.every) % o.frames.length]); return cell(a.exhibits, 'exhibit', d > 1 ? d + 2 : d * 2 + (second ? 1 : 0));
}
