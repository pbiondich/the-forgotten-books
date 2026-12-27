// The things the story turns on: a small picture of each, and the moment you find one. The things are the original's, which
// knew them only by name; the pictures (web/art/relics.png, 96 by 96 dots each, put there by tools/treasures.py) and the moment are invented.
import * as Q from './story.ts';
import art from '../web/art/relics.png';
import type { Effects } from './fx3d.ts';

const DOTS = 96, sheet = new Image(); sheet.src = art;
/** The picture of a thing, as a fresh canvas to put on the page. */
export function relic(i: number) {
  const c = document.createElement('canvas'); c.className = 'relic'; c.setAttribute('aria-hidden', 'true'); c.width = c.height = DOTS;
  const put = () => c.getContext('2d')!.drawImage(sheet, i * DOTS, 0, DOTS, DOTS, 0, 0, DOTS, DOTS); if (sheet.complete && sheet.naturalWidth) put(); else sheet.addEventListener('load', put, { once: true }); return c;
}
/** The colour each one shines, for the light it throws. */
const SHINE: Record<number, [number, number, number]> = { [Q.EMERALD]: [0.25, 1, 0.5], [Q.RUBY]: [1, 0.3, 0.3], [Q.SAPPHIRE]: [0.35, 0.5, 1], [Q.SILVER]: [0.75, 0.85, 1], [Q.OPAL]: [0.85, 0.8, 1], [Q.ONYX]: [0.55, 0.5, 0.8], [Q.BLACK]: [0.9, 0.25, 0.4], [Q.WAND]: [0.45, 0.7, 1], [Q.ORB]: [0.35, 0.8, 1], [Q.AMULET]: [0.65, 0.8, 1], [Q.GOBLET]: [0.6, 0.9, 1], [Q.DIAMOND]: [0.8, 0.95, 1] };

let card: HTMLElement | null = null, timer = 0;
/** Hold it up for all to see: the thing itself, its name and what it is for. It never gets in the way of a key or a tap. */
export function behold(i: number, note: string, still: boolean, long = 4200) {
  if (!card) { card = document.createElement('div'); card.id = 'find'; card.setAttribute('aria-hidden', 'true'); document.getElementById('stage')!.append(card); }
  clearTimeout(timer); const [r, g, b] = SHINE[i] ?? [1, 0.8, 0.4], halo = document.createElement('i'), name = document.createElement('b'), said = document.createElement('small'); name.textContent = Q.ITEMS[i]?.name ?? 'Something'; said.textContent = note;
  card.style.setProperty('--shine', `${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)}`); card.replaceChildren(halo, relic(i), name, said); card.className = ''; void card.offsetWidth; card.style.setProperty('--long', long + 'ms'); card.className = still ? 'on calm' : 'on'; timer = window.setTimeout(unhold, long);
}
export function unhold() { clearTimeout(timer); if (card) card.className = ''; }
/** The light it throws on whoever holds it, in the 3D world. */
export function acclaim(fx: Effects, y: number, x: number, z: number, i: number, calm: boolean) {
  const color = SHINE[i] ?? [1, 0.8, 0.4], [r, g, b] = color; fx.flare({ x, y: y + 1.6, z: z + 0.5, color, power: 5, reach: 7, life: 2600 }); fx.shape({ kind: 'circle', x, y: y + 0.03, z, size: 1.3, life: 2600, color: [r * 0.6, g * 0.6, b * 0.6], lie: 'ground' }); if (calm) return;
  fx.shape({ kind: 'column', x, y: y + 1.6, z: z - 0.3, size: 1.8, wide: 0.55, life: 1900, color: [r * 0.3, g * 0.3, b * 0.3], lie: 'stand' }); for (let k = 0; k < 2; k++) fx.shape({ kind: 'ring', x, y: y + 0.03, z, size: 2.2 + k * 1.4, life: 900 + k * 300, delay: k * 180, color, lie: 'ground' });
  fx.sparks(44, () => { const a = Math.random() * 6.28, d = 0.3 + Math.random() * 0.7; return { x: x + Math.cos(a) * d, y: y + Math.random() * 0.3, z: z + Math.sin(a) * d * 0.6, vx: -Math.sin(a) * 0.5, vy: 0.8 + Math.random() * 1.5, vz: Math.cos(a) * 0.3, drag: 0.5, life: 1.1 + Math.random() * 1.1, c0: [r * 1.3, g * 1.3, b * 1.3], c1: [1, 0.75, 0.35], s0: 0.075, s1: 0.015 }; });
}
