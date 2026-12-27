// The player's own preferences, kept apart from the saved game, and the small line drawings on the buttons.
import { badge } from './badges.ts';
export interface Prefs { walk: 'steady' | 'brisk' | 'swift'; text: 'normal' | 'large' | 'largest'; still: boolean; hand: 'right' | 'left'; stick: boolean; buzz: boolean; taught: boolean; /** the tips already seen */ tips: string[] }
const STORE = 'questron2-comforts';
export const prefs: Prefs = { walk: 'steady', text: 'normal', still: false, hand: 'right', stick: true, buzz: true, taught: false, tips: [] };
try { Object.assign(prefs, JSON.parse(localStorage.getItem(STORE) ?? '{}')); } catch { /* storage may be blocked */ }
/** Less motion, by the device's own wish or by the player's. */
export const calmly = () => prefs.still || matchMedia('(prefers-reduced-motion: reduce)').matches;
export const STEPS = { steady: 135, brisk: 100, swift: 70 };
/** How the player is playing just now: it decides which hints are shown. */
export type Hands = 'keys' | 'touch' | 'pad';
let hands: Hands = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; const heard = new Set<() => void>();
export const handsNow = () => hands;
export const onHands = (f: () => void) => heard.add(f);
export function setHands(h: Hands) { if (h === hands) return; hands = h; dress(); for (const f of heard) f(); }
export function dress() { const b = document.body.dataset; b.hands = hands; b.text = prefs.text; b.still = String(prefs.still); b.hand = prefs.hand; }
export function setPrefs(p: Partial<Prefs>) { Object.assign(prefs, p); dress(); try { localStorage.setItem(STORE, JSON.stringify(prefs)); } catch { /* convenience only */ } }
dress();
addEventListener('pointerdown', (e) => setHands(e.pointerType === 'mouse' ? 'keys' : 'touch'), { capture: true }); addEventListener('keydown', (e) => { if (e.isTrusted) setHands('keys'); }, { capture: true });

const LINES: Record<string, string> = {
  menu: 'M4 7h16M4 12h16M4 17h16', close: 'M6 6l12 12M18 6L6 18', more: 'M6 15l6-6 6 6', play: 'M8 5l11 7-11 7z', leave: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', back: 'M15 6l-6 6 6 6',
  visit: 'M12 3v18M12 5h6l2.5 2.5L18 10h-6M12 11.500H6L3.500 14 6 16.500h6M8 21h8', save: 'M7 4h9l3 3v13H5V4zM8 4v5h7V4M8 20v-6h8v6', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5a2 2 0 110 4 2 2 0 010-4zM9 15a2 2 0 110 4 2 2 0 010-4z', help: 'M9 9a3 3 0 114 2.8c-.8.4-1 1-1 2.2M12 17.5v.5M12 3a9 9 0 110 18 9 9 0 010-18z',
};
/** The picture for a button: a pixel picture for the four pages of the menu, a line drawing for the rest. */
export function icon(name: string): SVGElement {
  const b = badge(name); if (b) return b;
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' })) s.setAttribute(k, v); p.setAttribute('d', LINES[name] ?? LINES.menu); s.append(p); return s;
}
