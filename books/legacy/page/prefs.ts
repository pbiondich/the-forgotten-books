// The player's own preferences, kept apart from the saved game. After Landor's src/comforts.ts, with this book's own: the original's game speed.
import { badge } from './badges.ts';
export interface Prefs { /** Which defaults these were stored under. */ v: number; speed: 1 | 2 | 3 | 4 | 5; text: 'normal' | 'large' | 'largest'; still: boolean; stick: boolean; buzz: boolean; speech: 'letters' | 'pages'; sound: boolean; effects: number; music: number; /** The solid world, or the original's own picture. */ look: 'solid' | 'original'; /** A small readout of how fast the solid world is drawn. */ meter: boolean }
const STORE = 'forgotten-legacy-prefs';
const NOW = 2;
export const prefs: Prefs = { v: NOW, speed: 1, text: 'normal', still: false, stick: true, buzz: true, speech: 'letters', sound: true, effects: 0.8, music: 0.8, look: 'solid', meter: false };
/** Settings stored under older defaults move to the new speed once; whatever is chosen after that stays (Paul found the first draft too slow, 27 December 2026). */
export function brought(stored: Partial<Prefs>): Partial<Prefs> { return (stored.v ?? 1) < NOW ? { ...stored, v: NOW, speed: 1 } : stored; }
try { const had = localStorage.getItem(STORE); if (had) { Object.assign(prefs, brought(JSON.parse(had))); localStorage.setItem(STORE, JSON.stringify(prefs)); } } catch { /* storage may be refused */ }
const query = matchMedia('(prefers-reduced-motion: reduce)');
/** Less motion, by the device's own wish or by the player's. */
export const calmly = () => prefs.still || query.matches;
/** Times are for game speed 1; each slower one adds half as much again (docs/distinctives.md, 15). */
export const slower = () => 1 + (prefs.speed - 1) / 2;
/** How long the original waited for a key before it passed the turn: 8 times 256 rounds of its waiting loop for each step of game speed, and a round is 1,350 cycles of a 1.02 megahertz machine [SYS 49194, file 101 $AB6E]. */
export const PATIENCE = 2.7;
/** The fastest setting waits as long as the second: it is meant to be brisk, not to hurry whoever is reading. */
export const patience = () => PATIENCE * Math.max(2, prefs.speed) * 1000;
export type Hands = 'keys' | 'touch' | 'pad';
let hands: Hands = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; const heard = new Set<() => void>();
export const handsNow = () => hands, onPrefs = (f: () => void) => heard.add(f);
export function setHands(n: Hands) { if (n === hands) return; hands = n; dress(); for (const f of heard) f(); }
export function dress() { const b = document.body.dataset; b.hands = hands; b.text = prefs.text; b.still = String(calmly()); }
export function setPrefs(p: Partial<Prefs>) { Object.assign(prefs, p); dress(); try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch { /* a convenience only */ } for (const f of heard) f(); }
dress(); query.addEventListener?.('change', () => { dress(); for (const f of heard) f(); });
addEventListener('pointerdown', (e) => setHands(e.pointerType === 'mouse' ? 'keys' : 'touch'), { capture: true }); addEventListener('keydown', (e) => { if (e.isTrusted) setHands('keys'); }, { capture: true });

const LINES: Record<string, string> = {
  close: 'M6 6l12 12M18 6L6 18', play: 'M8 5l11 7-11 7z', leave: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', back: 'M15 6l-6 6 6 6', save: 'M7 4h9l3 3v13H5V4zM8 4v5h7V4M8 20v-6h8v6', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 110 4 2 2 0 010-4zM9 15a2 2 0 110 4 2 2 0 010-4z', help: 'M9 9a3 3 0 114 2.8c-.8.4-1 1-1 2.2M12 17.5v.5M12 3a9 9 0 110 18 9 9 0 010-18z',
  about: 'M12 11v6M12 7.500v.5M12 3a9 9 0 110 18 9 9 0 010-18z', turn: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v5h-5', up: 'M12 5l7 9H5z', right: 'M19 12l-9 7V5z', down: 'M12 19l-7-9h14z', left: 'M5 12l9-7v14z', note: 'M9 18V6l10-2v11M9 18a2.500 2.500 0 11-2.500-2.500A2.500 2.500 0 019 18zM19 15a2.500 2.500 0 11-2.500-2.500A2.500 2.500 0 0119 15z',
};
/** The picture for a button: a pixel picture for the pages of the menu, a line drawing for the rest. */
export function icon(name: string): SVGElement {
  const b = badge(name === 'journal' ? 'quest' : name); if (b) return b; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' })) s.setAttribute(k, v); p.setAttribute('d', LINES[name] ?? LINES.play); s.append(p); return s;
}
/** How much the letters of the menu are enlarged, as web/style.css has it: what must be a whole number of dots wide has to know. */
export const zoomNow = () => ({ normal: 1, large: 1.16, largest: 1.32 })[prefs.text] * (matchMedia('(min-width: 2300px) and (min-height: 1200px)').matches ? 1.5 : matchMedia('(min-width: 1500px) and (min-height: 860px)').matches ? 1.2 : 1);
