// A short, optional introduction: one line at a time, each when it first applies, beside what it is about and gone once it has been done.
import { handsNow, onHands, prefs, setPrefs, type Hands } from './comforts.ts';
import { hpCap } from './rules.ts';
import type { State } from './game.ts';
export interface Coach { state(): State; /** something else has the picture, or the hero is at a counter on a small screen */ busy(): boolean; /** the map has been looked at */ menu(): boolean; /** the page of the menu last opened */ page(): string; button(label: Node | string, on: () => void, o?: { cls?: string; k?: string }): HTMLElement }
interface From { x: number; y: number; hp: number }
/** `low`: it is about the bar of buttons, or belongs in a fight, so it stands at the foot of the picture. */
interface Tip { id: string; low?: boolean; say: Record<Hands, string>; when(s: State): boolean; done(s: State, c: Coach, from: From): boolean }
const things = (s: State) => s.hero.weapons.filter(Boolean).length + s.hero.armors.filter(Boolean).length + s.hero.spells.filter(Boolean).length;
const free = (s: State) => !s.fight && !s.over;
const same = (t: string): Record<Hands, string> => ({ keys: t, touch: t, pad: t }), far = (s: State, _c: Coach, f: From) => Math.abs(s.x - f.x) + Math.abs(s.y - f.y) >= 10;
const ROUGH = 'Forests, swamps and mountains hide worse than open field. With no spell left, your Book of Magic still casts one, paid for in hit points.';
const TIPS: Tip[] = [
  { id: 'fight', low: true, say: { keys: 'F strikes once. G fights on by itself, and stops before you are in danger.', touch: 'Attack strikes once. Fight it out carries on by itself, and stops before you are in danger.', pad: 'Choose with the stick and A. X fights on by itself, and stops before you are in danger.' }, when: (s) => !!s.fight && !s.fight.stranger && !s.fight.offer, done: (s) => !s.fight },
  { id: 'walk', say: { keys: 'Walk with the arrow keys, or click where you want to go.', touch: 'Put your thumb on the picture and lean it to walk. Or tap where you want to go.', pad: 'Walk with the left stick or the cross.' }, when: (s) => free(s) && !s.town && !s.delve, done: (s, _c, f) => Math.abs(s.x - f.x) + Math.abs(s.y - f.y) >= 3 || !!s.town },
  { id: 'town', say: { keys: 'The town\'s shops are listed beside the picture. Press a number, or click one, to walk to its counter.', touch: 'The town\'s shops are listed here. Tap one to walk to its counter.', pad: 'Press A to step into the list of shops, choose one, and press A again to walk to its counter.' }, when: (s) => free(s) && !!s.town && s.town.id < 13 && !s.town.hostile, done: (s, _c, f) => !s.town || Math.abs(s.x - f.x) + Math.abs(s.y - f.y) >= 6 },
  { id: 'hurt', low: true, say: same('Hit points do not come back by themselves. A healer sells them, and a night at an inn gives a few.'), when: (s) => free(s) && s.hero.wins > 0 && s.hero.rank < 4 && s.hero.hp < hpCap(s.hero.rank), done: far },
  { id: 'rough', low: true, say: { keys: `${ROUGH} B opens it.`, touch: `${ROUGH} It is in your Satchel, and beside the other buttons in a fight.`, pad: `${ROUGH} It is in your satchel, and beside the other buttons in a fight.` }, when: (s) => free(s) && s.hero.rank < 4 && s.hero.hp < hpCap(s.hero.rank) / 2, done: far },
  { id: 'map', low: true, say: { keys: 'M opens the map and closes it again. It fills in as you explore.', touch: 'Map shows where you are. It fills in as you explore.', pad: 'Y opens the map. It fills in as you explore.' }, when: (s) => free(s), done: (_s, c) => c.menu() },
  { id: 'heard', low: true, say: { keys: 'What people tell you is kept in your journal. Q opens it.', touch: 'What people tell you is kept in your Journal.', pad: 'What people tell you is kept in your journal, one page along from the map.' }, when: (s) => free(s) && !!s.heard?.length, done: (_s, c) => c.page() === 'journal' },
  { id: 'satchel', low: true, say: { keys: 'What you own is in your satchel. I opens it, and you can change weapon and armour there.', touch: 'What you own is in your Satchel. You can change weapon and armour there.', pad: 'The left shoulder opens your satchel. You can change weapon and armour there.' }, when: (s) => free(s) && things(s) > 3, done: (_s, c) => c.page() === 'satchel' },
];
let now: Tip | null = null, asking = false, on = false, from: From = { x: 0, y: 0, hp: 0 }, box: HTMLElement | null = null, host: Coach | null = null, since = 0;
const next = () => TIPS.find((t) => !prefs.tips.includes(t.id) && t.when(host!.state())) ?? null;
/** Begin, asking first or going straight to it. */
export function teach(c: Coach, ask = false) { host = c; asking = ask; on = !ask; now = null; if (!ask) setPrefs({ taught: false, tips: [] }); draw(); if (on) watch(); }
/** Take up again for someone who asked for tips and has not seen them all. */
export function resume(c: Coach) { host = c; if (!prefs.taught && prefs.tips.length) { on = true; watch(); } }
export function stopTeaching() { on = asking = false; now = null; draw(); }
/** A controller answers the introduction without leaving the picture: `yes` for the first button, no for the second. */
export const teaching = () => (asking ? 'ask' : now && box && !box.hidden ? 'tip' : null);
export function answer(yes: boolean) { const all = box?.querySelectorAll('button'); if (all?.length) (yes ? all[0] : all[all.length - 1]).click(); }
const finish = () => { setPrefs({ taught: true }); stopTeaching(); };
/** This one is learned. The next waits until it applies. */
function learned() { if (!now) return; const tips = [...prefs.tips, now.id]; now = null; setPrefs({ tips, taught: tips.length >= TIPS.length }); if (tips.length >= TIPS.length) on = false; since = performance.now(); draw(); }
function draw() { const had = !!box?.contains(document.activeElement); dress(); if (had && document.activeElement === document.body) document.getElementById('view')?.focus({ preventScroll: true }); }
function dress() {
  if (!host) return; if (!box) { box = document.createElement('div'); box.id = 'coach'; box.setAttribute('role', 'status'); document.getElementById('stage')!.append(box); } if (!asking && !now) { box.hidden = true; box.replaceChildren(); return; }
  box.hidden = false; box.dataset.low = String(!!now?.low); box.dataset.tip = now?.id ?? 'ask'; const p = document.createElement('p'), row = document.createElement('div'); row.className = 'row';
  if (asking) { p.textContent = 'First time here? A few short tips can show you the controls, each when you need it.'; row.append(host.button('Show me', () => teach(host!), { cls: 'main', k: 'teachme' }), host.button('I know my way', finish, { k: 'noteach' })); }
  else { p.textContent = now!.say[handsNow()]; row.append(host.button('Got it', () => { learned(); watch(); }, { k: 'nexttip' }), host.button('No more tips', finish, { k: 'skiptips', cls: 'quiet' })); }
  box.replaceChildren(p, row); if (asking && handsNow() === 'keys') (row.firstChild as HTMLElement).focus({ preventScroll: true }); // Enter or Space answers it
}
onHands(() => { if (now) draw(); });
setInterval(() => watch(), 400); // some things come to pass without anyone doing anything
/** Look, after every action, whether the present tip has been followed, and whether another applies. */
export function watch() {
  if (!host || !on) return; const s = host.state(), t = performance.now(), wait = host.busy(); if (box && now && box.hidden !== wait) box.hidden = wait;
  if (now && t - since > 700 && now.done(s, host, from)) learned(); if (now && now.id !== 'fight' && s.fight) { now = null; draw(); }
  if (!now && on && !wait && (t - since > 1500 || s.fight)) { const n = next(); if (n) { now = n; since = t; from = { x: s.x, y: s.y, hp: s.hero.hp }; draw(); } }
}
