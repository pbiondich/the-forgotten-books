// The map: a parchment that fills itself in as the hero explores. It draws from a list of lands, so a new one needs only
// an entry in LANDS. Coasts, woods and peaks are worked out from the original map; the parchment and the lettering are invented.
import { CRAMFORD, LANDS as WORLD, SEACREST, inside, tileAt, type Grid, type Town } from './world.ts';
import { FIELD, FOREST, MOUNTAIN, SWAMP, TOWN, TRANSPORTS, WATER, terrainOf } from './rules.ts';
import type { State } from './game.ts';
import { LOST } from './story.ts';
import { guideOf, journal, toldOf } from './rumours.ts';

export interface Place { x: number; y: number; w: number; h: number; id: number; name: string; kind: 'town' | 'cathedral' | 'castle' | 'dungeon' | 'ruin' }
export interface Land { id: number; name: string; w: number; h: number; terrain(x: number, y: number): number; seen(s: State): string; places: Place[] }
const kindOf = (id: number): Place['kind'] => (id === 16 || id === 28 ? 'castle' : id === 26 || id === 27 || id >= 29 ? 'dungeon' : (id >= 13 && id <= 15) || id === 25 ? 'cathedral' : 'town');
export const LANDS: Land[] = WORLD.map((l, id) => {
  const at = (x: number, y: number) => l.gates.find((e) => x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
  return { id, name: l.name, w: l.grid.w, h: l.grid.h, terrain: (x, y) => (!inside(l.grid, x, y) ? WATER : at(x, y) ? TOWN : terrainOf(tileAt(l.grid, x, y))), seen: (s) => (id ? s.far : s.seen), places: l.gates.map((e) => ({ ...e, kind: kindOf(e.id) })) };
});
/** The land the hero is in. */
export const landOf = (s: State): Land => LANDS[s.land ?? 0] ?? LANDS[0];
/** Mantor's work shows on the map too. */
const ruinedNow = (p: Place, s: State) => (p.id === CRAMFORD && s.quest.stage > 3) || (p.id === SEACREST && s.quest.clock === LOST);
export const known = (l: Land, s: State, x: number, y: number) => l.seen(s)[y * l.w + x] === '1';
/** Where the quest leads, if that is in this land. */
export function aim(l: Land, s: State) { const g = journal(s); return g.land === l.id ? g.at : null; }
export const placeAt = (l: Land, x: number, y: number) => l.places.find((p) => x >= p.x - 0.5 && x < p.x + p.w + 0.5 && y >= p.y - 0.5 && y < p.y + p.h + 0.5);
/** The places the hero has set eyes on, and the one the quest names. */
export const placesKnown = (l: Land, s: State) => { const a = aim(l, s), q = a && placeAt(l, a.x, a.y), told = guideOf(s) === 'mesron' ? null : toldOf(s); return l.places.filter((p) => p.id === q?.id || told?.has(p.id) || known(l, s, p.x, p.y) || known(l, s, p.x + p.w - 1, p.y)).map((p) => (ruinedNow(p, s) ? { ...p, kind: 'ruin' as const } : p)); };

const T = 12; // dots of parchment to a square
const hash = (x: number, y: number) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
function noise(x: number, y: number) { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** The whole land drawn as if it were all known; made once. */
const inked = new Map<number, HTMLCanvasElement>();
function ink(l: Land): HTMLCanvasElement {
  let c = inked.get(l.id); if (c) return c; c = canvas(l.w * T, l.h * T); inked.set(l.id, c); const g = c.getContext('2d')!, W = c.width, H = c.height, d = g.createImageData(W, H), a = d.data;
  const kind = new Uint8Array(l.w * l.h); for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) kind[y * l.w + x] = l.terrain(x, y); const at = (x: number, y: number) => (x < 0 || y < 0 || x >= l.w || y >= l.h ? WATER : kind[y * l.w + x]);
  const TINT: Record<number, [number, number, number]> = { [FIELD]: [226, 200, 142], [FOREST]: [186, 183, 112], [SWAMP]: [176, 168, 122], [MOUNTAIN]: [205, 176, 140] }, plain: [number, number, number] = [226, 200, 142];
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const x = px / T - 0.5 + (noise(px / 9, py / 9) - 0.5) * 0.7, y = py / T - 0.5 + (noise(px / 9 + 80, py / 9 + 40) - 0.5) * 0.7, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    let land = 0, r = 0, gr = 0, b = 0; for (const [q, w] of [[at(i, j), (1 - u) * (1 - v)], [at(i + 1, j), u * (1 - v)], [at(i, j + 1), (1 - u) * v], [at(i + 1, j + 1), u * v]] as const) if (q !== WATER) { const t = TINT[q] ?? plain; land += w; r += t[0] * w; gr += t[1] * w; b += t[2] * w; }
    const o = (py * W + px) * 4, grain = (noise(px / 2.3, py / 2.3) - 0.5) * 14 + (noise(px / 40, py / 40) - 0.5) * 22;
    if (land > 0.5) { const k = 1 / land, edge = Math.max(0, 1 - (land - 0.5) / 0.3) * 0.28; a[o] = r * k * (1 - edge) + 120 * edge + grain; a[o + 1] = gr * k * (1 - edge) + 82 * edge + grain; a[o + 2] = b * k * (1 - edge) + 44 * edge + grain; if (land < 0.62) { a[o] = 74; a[o + 1] = 48; a[o + 2] = 34; } }
    else { const line = (land > 0.3 && land < 0.36) || (land > 0.1 && land < 0.14), s = land * 26; a[o] = 118 + s + grain * 0.8; a[o + 1] = 148 + s + grain * 0.8; a[o + 2] = 160 + s * 0.5 + grain * 0.7; if (line) { a[o] -= 34; a[o + 1] -= 30; a[o + 2] -= 22; } }
    a[o + 3] = 255;
  }
  g.putImageData(d, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
  for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
    const t = kind[y * l.w + x], r = hash(x, y), X = (x + 0.5 + (r - 0.5) * 0.4) * T, Y = (y + 0.5 + (hash(y, x) - 0.5) * 0.3) * T;
    if (t === WATER && r > 0.955 && [-2, -1, 0, 1, 2].every((i) => at(x + i, y) === WATER && at(x + i, y - 1) === WATER)) { g.strokeStyle = '#4d6b7ca0'; g.lineWidth = 1.2; g.beginPath(); for (const i of [0, 1]) { g.moveTo(X - 9 + i * 9, Y); g.quadraticCurveTo(X - 4.5 + i * 9, Y - 5, X + i * 9, Y); } g.stroke(); }
    if (t === FOREST) { const s = 0.8 + r * 0.45; g.fillStyle = r > 0.5 ? '#6f7d3e' : '#7f8b48'; g.strokeStyle = '#3f3a20'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y + 5 * s); g.lineTo(X, Y + 1); g.stroke(); g.beginPath(); g.ellipse(X, Y - 2.5 * s, 4.6 * s, 5 * s, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3f3a2055'; g.beginPath(); g.ellipse(X + 1.6 * s, Y - 1.4 * s, 2.6 * s, 3.4 * s, 0, 0, 7); g.fill(); }
    if (t === SWAMP && r > 0.3) { g.strokeStyle = '#4e5a38'; g.lineWidth = 1.1; g.beginPath(); for (const i of [-3, 0, 3]) { g.moveTo(X + i * 0.6, Y + 2); g.lineTo(X + i, Y - 4); } g.moveTo(X - 5, Y + 3); g.lineTo(X + 5, Y + 3); g.stroke(); }
    if (t === MOUNTAIN) { const s = 0.85 + r * 0.6; g.lineWidth = 1.2; g.strokeStyle = '#4a3226'; g.fillStyle = '#dcc7a2'; g.beginPath(); g.moveTo(X - 8 * s, Y + 5); g.lineTo(X - 1, Y - 8 * s); g.lineTo(X + 8 * s, Y + 5); g.fill(); g.fillStyle = '#7b5a48b0'; g.beginPath(); g.moveTo(X - 1, Y - 8 * s); g.lineTo(X + 8 * s, Y + 5); g.lineTo(X + 1, Y + 5); g.lineTo(X + 2.4, Y - 1); g.fill(); g.beginPath(); g.moveTo(X - 8 * s, Y + 5); g.lineTo(X - 1, Y - 8 * s); g.lineTo(X + 8 * s, Y + 5); g.stroke(); }
  }
  return c;
}
/** Bare parchment, with a compass where the land is unknown. */
let bareSheet: HTMLCanvasElement | null = null;
function bare(): HTMLCanvasElement {
  if (bareSheet) return bareSheet; const c = (bareSheet = canvas(360, 360)), g = c.getContext('2d')!, d = g.createImageData(360, 360), a = d.data, wrap = (x: number, y: number, s: number) => { const n = 360 / s, i = x / s, j = y / s, u = i / n, v = j / n; return noise(i, j) * (1 - u) * (1 - v) + noise(i - n, j) * u * (1 - v) + noise(i, j - n) * (1 - u) * v + noise(i - n, j - n) * u * v; };
  for (let i = 0; i < 129600; i++) { const x = i % 360, y = (i / 360) | 0, n = (wrap(x, y, 60) - 0.5) * 30 + (wrap(x, y, 9) - 0.5) * 10 + (hash(x, y) - 0.5) * 7; a[i * 4] = 214 + n; a[i * 4 + 1] = 188 + n; a[i * 4 + 2] = 138 + n * 0.9; a[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
/** The parchment as far as it is filled in, one for each land. Every step into unknown land adds to it, so only the part around what is new is drawn again. */
interface Sheet { seen: string; c: HTMLCanvasElement; veil: HTMLCanvasElement; d: ImageData }
const sheets = new Map<number, Sheet>();
export function parchment(l: Land, s: State): HTMLCanvasElement {
  const seen = l.seen(s), old = sheets.get(l.id); if (old?.seen === seen) return old.c; const full = ink(l), { w, h } = l;
  let x0 = 0, y0 = 0, x1 = w, y1 = h; if (old) { x0 = w; y0 = h; x1 = y1 = 0; for (let i = 0; i < w * h; i++) if (seen[i] !== old.seen[i]) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x - 1); x1 = Math.max(x1, x + 2); y0 = Math.min(y0, y - 1); y1 = Math.max(y1, y + 2); } x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(w, x1); y1 = Math.min(h, y1); }
  const c = old?.c ?? canvas(full.width, full.height), veil = old?.veil ?? canvas(w * 3, h * 3), q = veil.getContext('2d')!, d = old?.d ?? q.createImageData(w * 3, h * 3), g = c.getContext('2d')!; sheets.set(l.id, { seen, c, veil, d });
  const on = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || seen[y * w + x] === '1'; // a soft, ragged edge between the drawn and the undrawn
  for (let y = y0 * 3; y < y1 * 3; y++) for (let x = x0 * 3; x < x1 * 3; x++) { const X = (x / 3) | 0, Y = (y / 3) | 0; let v = 0; if (seen[Y * w + X] === '1') { v = 1; for (const [i, j] of ROUND) if (!on(X + i, Y + j)) v = Math.min(v, 0.25 + 0.9 * hash(x, y)); } d.data[(y * w * 3 + x) * 4 + 3] = v * 255; }
  q.putImageData(d, 0, 0, x0 * 3, y0 * 3, (x1 - x0) * 3, (y1 - y0) * 3); g.save(); g.beginPath(); g.rect((x0 - 1) * T, (y0 - 1) * T, (x1 - x0 + 2) * T, (y1 - y0 + 2) * T); g.clip(); // the soft edge reaches a little further than the squares themselves
  g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(veil, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.drawImage(full, 0, 0); g.globalCompositeOperation = 'destination-over';
  g.fillStyle = g.createPattern(bare(), 'repeat')!; g.fillRect(0, 0, c.width, c.height); g.restore(); return c;
}
const ROUND = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]];
/** The small chart beside the journal. */
export function smallChart(g: CanvasRenderingContext2D, s: State) {
  const l = landOf(s), c = g.canvas, k = c.width / l.w, near = Math.min(l.w, 46), x0 = Math.max(0, Math.min(l.w - near, s.x - near / 2)), y0 = Math.max(0, Math.min(l.h - near, s.y - near / 2)), z = l.w / near; g.imageSmoothingEnabled = true; g.drawImage(parchment(l, s), x0 * T, y0 * T, near * T, near * T, 0, 0, c.width, c.height); const at = (x: number, y: number) => [(x - x0) * k * z, (y - y0) * k * z] as const;
  for (const p of placesKnown(l, s)) { const [x, y] = at(p.x + p.w / 2, p.y + p.h / 2); if (x > 0 && y > 0 && x < c.width && y < c.height) glyph(g, p, x, y, c.width / 46); }
  const a = aim(l, s); if (a) { const [x, y] = at(a.x + 1, a.y + 0.5), m = c.width * 0.05, X = Math.max(m, Math.min(c.width - m, x)), Y = Math.max(m, Math.min(c.height - m, y)); if (X === x && Y === y) ring(g, X, Y, c.width * 0.045, 0); else arrow(g, X, Y, Math.atan2(y - c.height / 2, x - c.width / 2), c.width * 0.05); }
  if (a) { const [x, y] = at(a.x + 1, a.y + 0.5), m = c.width * 0.05, to = placeAt(l, a.x, a.y)?.name; if (to && (x < m || y < m || x > c.width - m || y > c.height - m)) { const X = Math.max(m, Math.min(c.width - m, x)), Y = Math.max(m, Math.min(c.height - m, y)), size = c.width * 0.058; g.font = `400 ${size}px "Pirata One", Georgia, serif`; const w = g.measureText(to).width / 2 + size * 0.3; letter(g, to, Math.max(w, Math.min(c.width - w, X)), Y < c.height / 2 ? Y + size * 1.25 : Y - size * 1.25, size); } } // where the arrow points
  const [hx, hy] = at(s.x + 0.5, s.y + 0.5); pin(g, hx, hy, c.width / 40); g.strokeStyle = '#3d2417'; g.lineWidth = 2; g.strokeRect(1, 1, c.width - 2, c.height - 2);
}
function arrow(g: CanvasRenderingContext2D, x: number, y: number, turn: number, r: number) { g.save(); g.translate(x, y); g.rotate(turn); g.beginPath(); g.moveTo(r * 0.8, 0); g.lineTo(-r * 0.6, -r * 0.75); g.lineTo(-r * 0.25, 0); g.lineTo(-r * 0.6, r * 0.75); g.closePath(); g.lineWidth = r * 0.3; g.strokeStyle = '#2b1410'; g.stroke(); g.fillStyle = '#ffce52'; g.fill(); g.restore(); }
export function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, q: number) { for (const [w, c] of [[r * 0.55, '#2b1410'], [r * 0.3, '#ffc93f']] as const) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } if (q > 0 && q < 1) { g.globalAlpha = 1 - q; g.lineWidth = r * 0.2; g.strokeStyle = '#b3261e'; g.beginPath(); g.arc(x, y, r * (1 + q * 1.3), 0, 7); g.stroke(); g.globalAlpha = 1; } }
export function pin(g: CanvasRenderingContext2D, x: number, y: number, r: number) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#c4261d'; g.fill(); g.lineWidth = r * 0.45; g.strokeStyle = '#fff6e0'; g.stroke(); g.beginPath(); g.arc(x, y, r * 1.3, 0, 7); g.lineWidth = Math.max(1, r * 0.22); g.strokeStyle = '#2b1410'; g.stroke(); }
/** A town, a cathedral, a castle or a dungeon mouth, in ink. `u` is about a third of its width. */
function glyph(g: CanvasRenderingContext2D, p: Place, x: number, y: number, u: number) {
  g.save(); g.translate(x, y); g.scale(u, u); g.lineWidth = 0.28; g.lineJoin = 'round'; g.strokeStyle = '#2f1a12'; const shape = (fill: string, ...pts: number[]) => { g.beginPath(); for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); };
  if (p.kind === 'castle') { shape('#c9675a', -2, 1.2, -2, -1.5, -1.3, -1.5, -1.3, -0.6, 1.3, -0.6, 1.3, -1.5, 2, -1.5, 2, 1.2); shape('#e8b04a', -0.7, -0.6, -0.7, -2, 0.7, -2, 0.7, -0.6); shape('#8f1f1c', -0.9, -2, 0, -3.1, 0.9, -2); shape('#2f1a12', -0.4, 1.2, -0.4, 0.3, 0.4, 0.3, 0.4, 1.2); }
  else if (p.kind === 'cathedral') { shape('#efe2c4', -1.4, 1.2, -1.4, -0.4, 0, -1.4, 1.4, -0.4, 1.4, 1.2); shape('#efe2c4', -0.45, -1, -0.45, -2, 0.45, -2, 0.45, -1); shape('#4a5a8c', -0.6, -2, 0, -3.2, 0.6, -2); }
  else if (p.kind === 'dungeon') { shape('#6c5547', -1.8, 1.2, -1.3, -0.8, 0, -1.7, 1.3, -0.8, 1.8, 1.2); shape('#1d100c', -0.7, 1.2, -0.7, 0, 0, -0.7, 0.7, 0, 0.7, 1.2); }
  else { const roof = p.kind === 'ruin' ? '#7c6a5c' : '#b3452f'; shape('#efdcb4', -1.9, 1.1, -1.9, -0.1, -0.2, -0.1, -0.2, 1.1); shape(roof, -2.2, -0.1, -1.05, -1.3, 0.1, -0.1); shape('#efdcb4', 0.1, 1.2, 0.1, -0.5, 1.7, -0.5, 1.7, 1.2); if (p.kind !== 'ruin') shape(roof, -0.2, -0.5, 0.9, -1.9, 2, -0.5); }
  g.restore();
}
function letter(g: CanvasRenderingContext2D, t: string, x: number, y: number, size: number, color = '#2f1410') { g.font = `400 ${size}px "Pirata One", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = '#ecd9aee8'; g.strokeText(t, x, y); g.fillStyle = color; g.fillText(t, x, y); }

/** A map one can move about and look closely at. */
export class Atlas {
  readonly view = document.createElement('canvas'); private x = 0; private y = 0; private z = 1; private fit = 1; private hands = new Map<number, { x: number; y: number }>(); private moved = false; private frame = 0; private to: { x: number; y: number; z: number } | null = null; private shown = false;
  picked: Place | null = null; onPick: (p: Place | null) => void = () => {};
  /** Draws the inside of a town, castle or dungeon in place of the land; gives its size. */ indoors: ((g: CanvasRenderingContext2D, w: number, h: number) => void) | null = null;
  constructor(private s: () => State, private route: () => [number, number][], private calm: boolean) {
    const v = this.view; v.id = 'atlas'; v.tabIndex = 0; v.setAttribute('role', 'img'); v.setAttribute('aria-label', 'Map. Use the arrow keys to pan, and plus or minus to zoom.');
    v.addEventListener('pointerdown', (e) => { v.setPointerCapture(e.pointerId); this.hands.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (this.hands.size === 1) this.moved = false; this.to = null; });
    v.addEventListener('pointermove', (e) => { const h = this.hands.get(e.pointerId); if (!h || this.indoors) return; const all = [...this.hands.values()], gap = () => (all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0), was = gap(), dx = e.offsetX - h.x, dy = e.offsetY - h.y; if (!this.moved && all.length < 2 && Math.hypot(dx, dy) < 7) return; this.moved = true; h.x = e.offsetX; h.y = e.offsetY; this.x -= dx / this.z / all.length; this.y -= dy / this.z / all.length; if (was) this.zoom(gap() / was, (all[0].x + all[1].x) / 2, (all[0].y + all[1].y) / 2); this.hold(); });
    const up = (e: PointerEvent) => { if (this.hands.delete(e.pointerId) && !this.moved && e.type === 'pointerup' && !this.indoors) this.tap(e.offsetX, e.offsetY); }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up);
    v.addEventListener('wheel', (e) => { e.preventDefault(); this.to = null; if (!this.indoors) this.zoom(Math.exp(-e.deltaY * 0.0016), e.offsetX, e.offsetY); }, { passive: false });
    v.addEventListener('keydown', (e) => { const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; if (d) this.push(d[0] * 60, d[1] * 60); else if (e.key === '+' || e.key === '=') this.zoom(1.3); else if (e.key === '-') this.zoom(1 / 1.3); else return; e.preventDefault(); });
    new ResizeObserver(() => { if (this.shown) this.lay(false); }).observe(v);
  }
  /** Which land is on the table; the hero's own unless another was asked for. */ showing: number | null = null;
  private get land() { return LANDS[this.showing ?? this.s().land ?? 0]; }
  private get here() { return this.land.id === (this.s().land ?? 0); }
  /** Begin, with the hero in the middle. */
  open() { this.shown = true; this.picked = null; this.to = null; this.lay(true); void document.fonts?.load('400 30px "Pirata One"'); cancelAnimationFrame(this.frame); const tick = (t: number) => { if (!this.shown || !this.view.isConnected) { this.shown = false; return; } this.draw(t); this.frame = requestAnimationFrame(tick); }; this.frame = requestAnimationFrame(tick); }
  shut() { this.shown = false; this.hands.clear(); }
  private lay(fresh: boolean) { const v = this.view, r = v.getBoundingClientRect(), k = devicePixelRatio || 1; v.width = Math.max(1, r.width * k); v.height = Math.max(1, r.height * k); const l = this.land; this.fit = Math.min(r.width / l.w, r.height / l.h) * 0.98; if (fresh) { const s = this.s(), at = s.town ? s.back : s; this.z = this.here ? Math.max(this.fit, Math.min(r.width, r.height) / 46) : this.fit; this.x = at.x + 0.5; this.y = at.y + 0.5; } this.hold(); }
  private hold() { const l = this.land, r = this.view, k = devicePixelRatio || 1; this.z = Math.max(this.fit, Math.min(64, this.z)); const hw = r.width / k / this.z / 2, hh = r.height / k / this.z / 2, m = 1; this.x = hw * 2 > l.w + m * 2 ? l.w / 2 : Math.max(hw - m, Math.min(l.w + m - hw, this.x)); this.y = hh * 2 > l.h + m * 2 ? l.h / 2 : Math.max(hh - m, Math.min(l.h + m - hh, this.y)); }
  zoom(by: number, cx?: number, cy?: number) { const k = devicePixelRatio || 1, w = this.view.width / k, h = this.view.height / k, a = (cx ?? w / 2) - w / 2, b = (cy ?? h / 2) - h / 2, was = this.z; this.z = Math.max(this.fit, Math.min(64, was * by)); this.x += a / was - a / this.z; this.y += b / was - b / this.z; this.hold(); }
  push(dx: number, dy: number) { this.to = null; this.x += dx / this.z; this.y += dy / this.z; this.hold(); }
  whole() { const l = this.land; this.to = { x: l.w / 2, y: l.h / 2, z: this.fit }; }
  look(x: number, y: number) { this.to = { x, y, z: Math.max(this.z, this.fit * 1.9) }; }
  pick(p: Place | null) { this.picked = p; if (p) this.look(p.x + p.w / 2, p.y + p.h / 2); this.onPick(p); }
  private tap(px: number, py: number) { const k = devicePixelRatio || 1, x = (px - this.view.width / k / 2) / this.z + this.x, y = (py - this.view.height / k / 2) / this.z + this.y; let best: Place | null = null, near = Math.max(1.6, 26 / this.z); for (const p of placesKnown(this.land, this.s())) { const d = Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y); if (d < near) { near = d; best = p; } } this.picked = best; this.onPick(best); }
  private draw(now: number) {
    const v = this.view, g = v.getContext('2d')!, k = devicePixelRatio || 1, W = v.width / k, H = v.height / k; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#0d0b1c'; g.fillRect(0, 0, W, H); if (this.indoors) { this.indoors(g, W, H); return; }
    if (this.to) { const q = this.calm ? 1 : 0.16, t = this.to; this.x += (t.x - this.x) * q; this.y += (t.y - this.y) * q; this.z += (t.z - this.z) * q; if (Math.abs(t.x - this.x) + Math.abs(t.y - this.y) < 0.03 && Math.abs(t.z - this.z) < 0.02) this.to = null; this.hold(); }
    const l = this.land, s = this.s(), z = this.z, X = (x: number) => (x - this.x) * z + W / 2, Y = (y: number) => (y - this.y) * z + H / 2, at = s.town ? s.back : s; g.save(); g.shadowColor = '#000'; g.shadowBlur = 30; g.fillStyle = '#d6bc8a'; g.fillRect(X(-1), Y(-1), (l.w + 2) * z, (l.h + 2) * z); g.restore(); g.save(); g.beginPath(); g.rect(X(-1), Y(-1), (l.w + 2) * z, (l.h + 2) * z); g.clip(); const pat = g.createPattern(bare(), 'repeat')!; pat.setTransform(new DOMMatrix([z / T, 0, 0, z / T, X(0), Y(0)])); g.fillStyle = pat; g.fillRect(X(-1), Y(-1), (l.w + 2) * z, (l.h + 2) * z); g.restore();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(parchment(l, s), X(0), Y(0), l.w * z, l.h * z); g.strokeStyle = '#6d3f20'; g.lineWidth = Math.max(1.5, z * 0.16); g.strokeRect(X(-0.55), Y(-0.55), (l.w + 1.1) * z, (l.h + 1.1) * z);
    const way = this.route(); if (way.length && !s.town && this.here) { g.setLineDash([z * 0.5, z * 0.55]); g.lineCap = 'round'; g.lineWidth = Math.max(2, z * 0.26); g.strokeStyle = '#a3231c'; g.beginPath(); g.moveTo(X(s.x + 0.5), Y(s.y + 0.5)); for (const [x, y] of way) g.lineTo(X(x + 0.5), Y(y + 0.5)); g.stroke(); g.setLineDash([]); }
    s.parked.forEach((p, i) => { if (!p || (p.land ?? 0) !== l.id) return; const x = X(p.x + 0.5), y = Y(p.y + 0.5), r = Math.max(4, z * 0.42); g.fillStyle = '#2c4f7c'; g.strokeStyle = '#f5e6c3'; g.lineWidth = r * 0.35; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); g.stroke(); if (z > 13) letter(g, TRANSPORTS[i] ?? '', x, y + r + 10, 15, '#1f3d63'); });
    const a = aim(l, s), all = placesKnown(l, s), size = Math.max(15, Math.min(30, z * 1.3)), used: number[][] = [], sorted = [...all].sort((p, q) => rank(q) - rank(p)); function rank(p: Place) { return (a && placeAt(l, a.x, a.y)?.id === p.id ? 8 : 0) + (p.kind === 'castle' ? 2 : p.kind === 'town' ? 1 : 0); }
    for (const p of all) glyph(g, p, X(p.x + p.w / 2), Y(p.y + p.h / 2), Math.max(4.4, z * 0.52) * (p.id === this.picked?.id ? 1.25 : 1));
    if (a) {
      const x = X(a.x + 1), y = Y(a.y + 0.6), m = 26, ex = Math.max(m, Math.min(W - m, x)), ey = Math.max(m, Math.min(H - m, y));
      if (ex === x && ey === y) ring(g, x, y, Math.max(13, z * 1.35), this.calm ? 0 : (now / 1600) % 1);
      else { arrow(g, ex, ey, Math.atan2(y - ey, x - ex), 17); const name = placeAt(l, a.x, a.y)?.name; if (name) { g.font = '400 20px "Pirata One", Georgia, serif'; const w = g.measureText(name).width / 2 + 8; letter(g, name, Math.max(w, Math.min(W - w, ex)), ey + (ey > H / 2 ? -30 : 30), 20, '#8c1712'); } }
    }
    if (this.here) { const r = Math.max(5, z * 0.4) * 1.3, x = X(at.x + 0.5), y = Y(at.y + 0.5); used.push([x - r, y - r, x + r, y + r]); } // no name lies under the hero's pin
    for (const p of sorted) { const big = p.id === this.picked?.id ? size * 1.15 : size; g.font = `400 ${big}px "Pirata One", Georgia, serif`; const w = g.measureText(p.name).width, x = X(p.x + p.w / 2), up = Math.max(16, z * 1.7), spots = [Y(p.y + p.h / 2) + up, Y(p.y + p.h / 2) - up - big * 0.4]; const y = spots.find((y) => !used.some(([a, b, c, d]) => x - w / 2 < c && x + w / 2 > a && y - big / 2 < d && y + big / 2 > b)); if (y === undefined && p.id !== this.picked?.id) continue; used.push([x - w / 2, (y ?? spots[0]) - big / 2, x + w / 2, (y ?? spots[0]) + big / 2]); letter(g, p.name, x, y ?? spots[0], big, a && placeAt(l, a.x, a.y)?.id === p.id ? '#8c1712' : undefined); }
    if (this.here) pin(g, X(at.x + 0.5), Y(at.y + 0.5), Math.max(5, z * 0.4) * (this.calm ? 1 : 1 + Math.sin(now / 300) * 0.09));
  }
}
/** The plan of a town or castle from its own tiles, with names over the counters and rooms. */
export function plan(g: CanvasRenderingContext2D, W: number, H: number, def: Town, s: State, tile: (g: CanvasRenderingContext2D, x: number, y: number, X: number, Y: number, z: number) => void, names: { x: number; y: number; name: string; main?: boolean }[]) {
  const m: Grid = def.map, big = m.w > 64, room = big ? Math.min(m.w, W > H ? 84 : 52) : m.w, tall = big ? Math.min(m.h, Math.round((room * H) / W)) : m.h, z = Math.min(W / (room + 1.4), H / (tall + 1.4)), x0 = big ? Math.max(0, Math.min(m.w - room, Math.round(s.x - room / 2))) : 0, y0 = big ? Math.max(0, Math.min(m.h - tall, Math.round(s.y - tall / 2))) : 0, ox = (W - room * z) / 2 - x0 * z, oy = (H - tall * z) / 2 - y0 * z, L = ox + x0 * z, T_ = oy + y0 * z;
  g.save(); g.shadowColor = '#000'; g.shadowBlur = 30; g.fillStyle = '#d6bc8a'; g.fillRect(L - z * 0.5, T_ - z * 0.5, (room + 1) * z, (tall + 1) * z); g.restore(); g.imageSmoothingEnabled = true;
  for (let y = y0; y < y0 + tall; y++) for (let x = x0; x < x0 + room; x++) tile(g, x, y, ox + x * z, oy + y * z, z);
  if (!big) { g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = '#e0ae5a90'; g.fillRect(L, T_, room * z, tall * z); g.restore(); } g.strokeStyle = '#6d3f20'; g.lineWidth = 2; g.strokeRect(L, T_, room * z, tall * z);
  const size = Math.max(14, Math.min(24, z * 1.25)), used: number[][] = []; for (const n of names) { g.font = `400 ${size}px "Pirata One", Georgia, serif`; const w = g.measureText(n.name).width, x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, ox + (n.x + 0.5) * z)); let y = oy + (n.y + 0.5) * z; for (let k = 0; k < 6 && used.some(([a, b, c, d]) => x - w / 2 < c && x + w / 2 > a && y - size / 2 < d && y + size / 2 > b); k++) y += size * 0.55; used.push([x - w / 2, y - size / 2, x + w / 2, y + size / 2]); letter(g, n.name, x, y, size, n.main ? '#8c1712' : undefined); }
  pin(g, ox + (s.x + 0.5) * z, oy + (s.y + 0.5) * z, Math.max(5, z * 0.42));
}
