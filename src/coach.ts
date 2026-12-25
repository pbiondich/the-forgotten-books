// A short, optional introduction: one line at a time over the picture, each gone as soon as it has been done.
import { handsNow, onHands, setPrefs, type Hands } from './comforts.ts';
import type { State } from './game.ts';
export interface Coach { state(): State; menu(): boolean; button(label: Node | string, on: () => void, o?: { cls?: string; k?: string }): HTMLElement }
interface Tip { say: Record<Hands, string>; done(s: State, c: Coach, from: { x: number; y: number }, looked: boolean): boolean }
const TIPS: Tip[] = [
  { say: { keys: 'Walk with the arrow keys, or click where you want to go.', touch: 'Put your thumb on the picture and lean it to walk. Or tap where you want to go.', pad: 'Walk with the left stick or the cross.' }, done: (s, _c, f) => Math.abs(s.x - f.x) + Math.abs(s.y - f.y) >= 3 || !!s.town },
  { say: { keys: 'Press M to see the map. The gold ring marks where your quest leads.', touch: 'Tap Map to see where you are. The gold ring marks where your quest leads.', pad: 'Press Y to see the map. The gold ring marks where your quest leads.' }, done: (_s, _c, _f, looked) => looked },
  { say: { keys: 'A town lies just north of where you began. Walk onto it to go in.', touch: 'A town lies just north of where you began. Walk onto it to go in.', pad: 'A town lies just north of where you began. Walk onto it to go in.' }, done: (s) => !!s.town },
  { say: { keys: 'Click a shopkeeper to go to the counter. The satchel, I, holds what you own.', touch: 'Tap a shopkeeper to go to the counter. The satchel holds what you own.', pad: 'Walk up to a counter to trade. A chooses, B steps away, and the left shoulder opens your satchel.' }, done: () => false },
];
let at = -1, from = { x: 0, y: 0 }, looked = false, box: HTMLElement | null = null, host: Coach | null = null, since = 0;
export function teach(c: Coach, ask = false) { host = c; at = ask ? -2 : 0; since = performance.now(); looked = false; const s = c.state(); from = { x: s.x, y: s.y }; draw(); }
export function stopTeaching() { at = -1; if (box) box.hidden = true; }
/** A controller answers the introduction without leaving the picture: `yes` for the first button, no for the second. */
export const teaching = () => (at === -2 ? 'ask' : at >= 0 && box && !box.hidden ? 'tip' : null);
export function answer(yes: boolean) { const all = box?.querySelectorAll('button'); if (all?.length) (yes ? all[0] : all[all.length - 1]).click(); }
const finish = () => { setPrefs({ taught: true }); stopTeaching(); };
function draw() {
  if (!host) return; if (!box) { box = document.createElement('div'); box.id = 'coach'; box.setAttribute('role', 'status'); document.getElementById('stage')!.append(box); } if (at === -1) { box.hidden = true; return; } box.hidden = false; const p = document.createElement('p'), row = document.createElement('div'); row.className = 'row';
  if (at === -2) { p.textContent = 'First time here? Four short tips will show you the controls as you play.'; row.append(host.button('Show me', () => { at = 0; since = performance.now(); draw(); }, { cls: 'main', k: 'teachme' }), host.button('I know my way', finish, { k: 'noteach' })); }
  else { p.textContent = TIPS[at].say[handsNow()]; const n = document.createElement('small'); n.textContent = `${at + 1} of ${TIPS.length}`; p.prepend(n); row.append(host.button(at === TIPS.length - 1 ? 'Got it' : 'Next', () => { if (at < TIPS.length - 1) { at++; since = performance.now(); draw(); } else finish(); }, { k: 'nexttip' })); if (at < TIPS.length - 1) row.append(host.button('Skip', finish, { k: 'skiptips', cls: 'quiet' })); }
  box.replaceChildren(p, row);
}
onHands(() => { if (at >= 0) draw(); });
/** Look, after every action, whether the present tip has been followed. */
export function watch() { if (!host || at < 0) return; const s = host.state(); if (host.menu()) { looked = true; return; } if (performance.now() - since > 700 && TIPS[at].done(s, host, from, looked)) { since = performance.now(); if (at < TIPS.length - 1) { at++; from = { x: s.x, y: s.y }; draw(); } else finish(); } }
