// The two dungeons of the Realm of Sorcerers, eight levels each, seen through the hero's eyes. Rules only, no drawing.
// Mazes, monsters, traps, chests and odds are the original's (docs/original-endgame.md). Two things are gentler here:
// you remember your last thirty squares even without the Scroll of Scalna, which stands in for a player's own notes on paper,
// and spare armour goes on by itself when a bear trap ruins what you wear.
import * as R from './rules.ts';
import { DUNGEON } from './dungeon-data.ts';
import type { Game } from './game.ts';
import { terms } from './ease.ts';
import { tombRisk } from './warn.ts';
import { RIVER_TOMB, TWILIGHT_TOMB } from './world.ts';

export const SPIKES = 1, BEAR = 2, ROCKS = 3, HOLE = 7, PIT = 8, UP = 9, DOWN = 10, CHEST = 11, COFFIN = 12, URN = 13, GAP = 14, ROCK = 15;
const OPAL = 1, ONYX = 7, AGATE = 9, BLACK = 11, GOBLET = 17, SCROLL = 21;
const N = 16, WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const, RECALL = 30;
/** What a chest on each level holds until you have it, counting levels from 0. */
const RELIC: Record<number, number> = { 2: SCROLL, 3: GOBLET, 5: AGATE, 7: ONYX };
const RELICS: Record<number, string> = { [SCROLL]: 'Scroll of Scalna', [GOBLET]: 'Crystal Goblet', [AGATE]: 'Agate Key', [ONYX]: 'Onyx Key' };
export const PLACES: Record<number, string> = { 26: 'The Nameless Dungeon', 27: 'The Dungeon of Despair' };

export interface Mob { id: number; kind: number; level: number; x: number; y: number; hp: number; max: number }
export interface Delve {
  id: 26 | 27; level: number; x: number; y: number; dir: number;
  cells: string[]; // what lies on each square now, a level to a string
  seen: string[]; trail: number[]; // squares charted with the Scroll, and the last steps you took
  mobs: Mob[]; next: number; frozen: number; count: number;
}
/** What the screen should show. `id` is a monster. */
export type Deed = 'step' | 'bump' | 'turn' | 'climb' | 'fall' | 'trap' | 'open' | 'spawn' | 'strike' | 'hit' | 'miss' | 'slay' | 'lunge' | 'whine' | 'freeze' | 'swing';

const maze = (id: number) => (DUNGEON.mazes as Record<string, readonly { walls: string; cells: string }[]>)[id];
const name = (d: Delve, m: Mob) => DUNGEON.names[look(d, m)];
/** Which of the sixteen creatures it is: the first kind changes on every second level. */
export const look = (d: Delve, m: Mob) => (m.kind === 1 && d.level & 1 ? 7 : m.kind - 1) + (d.id === 27 ? 8 : 0);
export const wallAt = (d: Delve, x: number, y: number, dir: number, level = d.level): number => +maze(d.id)[level].walls[(y * N + x) * 4 + dir];
export const cellAt = (d: Delve, x: number, y: number, level = d.level): number => (x < 0 || y < 0 || x >= N || y >= N ? ROCK : parseInt(d.cells[level][y * N + x], 16));
const put = (d: Delve, x: number, y: number, k: number) => { const s = d.cells[d.level], i = y * N + x; d.cells[d.level] = s.slice(0, i) + k.toString(16) + s.slice(i + 1); };
export const mobsHere = (d: Delve) => d.mobs.filter((m) => m.level === d.level);
export const mobAt = (d: Delve, x: number, y: number) => d.mobs.find((m) => m.level === d.level && m.x === x && m.y === y);
export const hasScroll = (g: Game) => g.s.quest.has.includes(SCROLL);
const tell = (g: Game, what: Deed, more: { id?: number; amount?: number; x?: number; y?: number; kind?: number } = {}) => g.events.push({ e: 'delve', what, ...more });
const the = (n: string) => (/^(A |The )/.test(n) ? n : `The ${n}`), low = (t: string) => t[0].toLowerCase() + t.slice(1);
const known = (k: number) => k >= 1 && k <= 4;

/** Steps from the stairs of a tomb to the farthest thing the story wants of it, measured on its map. */
const DEPTH: Record<number, number> = { [RIVER_TOMB]: 246, [TWILIGHT_TOMB]: 881 };
/** INVENTED: what somebody ought to say at the way down into a dungeon or a tomb, or null. The original says nothing. Without a rope most of the
 *  dungeon in the east has no way out, and Morle sends you there on foot; the last road asks for more hit points than anything before it; and the
 *  far end of Twilight Tomb is a walk of 881 steps, with nothing on sale. */
export function danger(g: Game, id: number): string | null {
  const s = g.s, h = s.hero, toll = terms(s).toll, walk = DEPTH[id] && Math.ceil((DEPTH[id] * 2 * terms(s).pace) / 200) * 10; // there and back; 20 points of travel eat one food
  const hunger = walk && h.food < walk ? `Reaching the far end of this tomb and getting back takes about ${walk} food. You’re carrying ${h.food}, and there are no shops down there.` : '', risk = id === RIVER_TOMB ? tombRisk(s) : null;
  if (hunger || risk) return [hunger, risk].filter(Boolean).join(' ');
  if (id === 26 && !h.rope) return 'You don’t have Rope & Hooks. Most ways back up are holes in the ceiling; drop down a level or two and you’ll be stuck for good.';
  if (id === 27 && s.quest.has.includes(BLACK) && h.rank > 3 && h.hp < toll) return `Mantor will scorch you at every step of the final road. Bring at least ${toll.toLocaleString('en')} hit points (you have ${h.hp.toLocaleString('en')}). Any healer sells them, and a Knight has no health cap.`;
  return null;
}
/** Go in by the entrance on the land. The Dungeon of Despair asks for the Black Key and the rank of Knight. */
export function enterDungeon(g: Game, id: number): 'moved' | 'stopped' {
  const s = g.s; if (id !== 26 && id !== 27) return 'stopped';
  if (id === 27 && !s.quest.has.includes(BLACK)) { g.say('A huge black door blocks your way.', 'bad'); return 'stopped'; }
  if (id === 27 && s.hero.rank < 4) { g.say('Only a Knight bearing the Black Key may enter.', 'bad'); return 'stopped'; }
  s.back = { x: s.x, y: s.y }; s.delve = { id, level: 0, x: 1, y: 1, dir: 2, cells: maze(id).map((l) => l.cells), seen: Array.from({ length: 8 }, () => '0'.repeat(N * N)), trail: [], mobs: [], next: 2, frozen: 0, count: 0 };
  if (id === 27) g.say('Your Black Key turns, and the huge door swings open.', 'gold');
  g.say(`You climb down into ${low(PLACES[id])}.`); g.remind(); chart(g, s.delve); g.events.push({ e: 'enter' }); return 'moved';
}
export function leaveDungeon(g: Game) { if (!g.s.delve) return; g.s.delve = null; g.say('You climb out into the open air.', 'good'); g.events.push({ e: 'leave' }); g.look(); }

function chart(g: Game, d: Delve) {
  const at = d.y * N + d.x; d.trail = d.trail.filter((n) => n !== at + d.level * 256).concat(at + d.level * 256).slice(-RECALL);
  if (hasScroll(g)) d.seen[d.level] = d.seen[d.level].slice(0, at) + '1' + d.seen[d.level].slice(at + 1);
}
export const charted = (d: Delve, x: number, y: number) => d.seen[d.level][y * N + x] === '1' || d.trail.includes(y * N + x + d.level * 256);

// ---- the hero's actions ----------------------------------------------------------------------------
/** Turn by quarter turns, or right round. In the original it takes a turn, like a step; INVENTED: not on the Casual setting. */
export function turn(g: Game, by: number) { const d = g.s.delve; if (!d || g.s.over) return; d.dir = (d.dir + by + 4) & 3; tell(g, 'turn', { amount: by }); if (!terms(g.s).soft) after(g); }
export function forward(g: Game): boolean {
  const s = g.s, d = s.delve; if (!d || s.over) return false; const [dx, dy] = WAYS[d.dir], x = d.x + dx, y = d.y + dy;
  if (wallAt(d, d.x, d.y, d.dir) === 1 || cellAt(d, x, y) === ROCK) { tell(g, 'bump'); return false; }
  const m = mobAt(d, x, y); if (m) { g.say(`${the(name(d, m))} blocks your way.`, 'dim'); tell(g, 'bump'); return false; }
  if (wallAt(d, d.x, d.y, d.dir) === 2) g.events.push({ e: 'door' });
  d.x = x; d.y = y; tell(g, 'step'); chart(g, d); arrive(g, d); if (!s.over && s.delve) after(g); return true;
}
function arrive(g: Game, d: Delve) {
  const k = cellAt(d, d.x, d.y);
  if (k === 5 || k === 6) g.say(`You avoid the ${k === 5 ? 'spikes' : 'bear trap'}.`, 'dim');
  if (known(k)) spring(g, d, k);
}
const SPRUNG = ['', 'Spikes shoot up out of the floor!', 'A bear trap snaps shut on you!', 'Rocks crash down from the roof!', 'The floor gives way beneath you!', 'You jump down into the pit.'];
/** A trap does more harm to a hero in good health: it takes a share of what you have. */
function spring(g: Game, d: Delve, k: number) {
  const h = g.s.hero; let harm = (100 - h.agility + (g.r() & 31)) * (h.hp >> 8 < 5 ? (h.hp >> 8) + 1 : h.hp >> 8); if (h.armor >= 0) harm = Math.trunc(harm / (h.armor + 2));
  if (k < 5) put(d, d.x, d.y, k === ROCKS ? 0 : k + 4); g.say(`${SPRUNG[k]} HP -${harm}.`, 'bad'); tell(g, 'trap', { kind: k }); g.hurt(harm);
  if (g.checkDeath()) return;
  // INVENTED: the Casual setting never takes your only suit of a kind.
  if (k === BEAR && h.armor >= 0 && (!terms(g.s).soft || h.armors[h.armor] > 1)) { const a = h.armor; h.armors[a]--; if (!h.armors[a]) h.armor = h.armors.reduce((best, n, i) => (n ? i : best), -1); g.say(`Your ${R.ARMORS[a]} is ruined.${h.armor < 0 ? ' You have no armour left!' : h.armor !== a ? ` You put on your ${R.ARMORS[h.armor]}.` : ''}`, 'bad'); }
  if (k >= 4) sink(g, d, 'fall');
}
function sink(g: Game, d: Delve, how: 'fall' | 'climb') {
  if (d.level >= 7) { deepest(g); return; }
  d.level++; tell(g, how, { amount: 1 }); chart(g, d); const k = cellAt(d, d.x, d.y); if (known(k)) spring(g, d, k);
}
/** Below the last level lies the Conclave of Sorcerers. */
function deepest(g: Game) { g.s.delve = null; g.enterPlace(31); }

export type Climb = 'up' | 'down' | 'jump' | null;
/** What the square you stand on lets you do. */
export function climbs(g: Game): Climb { const d = g.s.delve; if (!d) return null; const k = cellAt(d, d.x, d.y); return k === UP || k === HOLE ? 'up' : k === DOWN ? 'down' : k === PIT ? (g.s.hero.rope ? 'down' : 'jump') : null; }
export function climb(g: Game) {
  const s = g.s, d = s.delve, way = climbs(g); if (!d || s.over) return; if (!way) { g.say('There is nothing to climb here.', 'dim'); return; }
  const k = cellAt(d, d.x, d.y); if (k === HOLE && !s.hero.rope) { g.say('You need Rope & Hooks to reach the hole above.', 'dim'); return; }
  if (way === 'up') { if (!d.level) { leaveDungeon(g); return; } d.level--; tell(g, 'climb', { amount: -1 }); chart(g, d); }
  else if (way === 'jump') { spring(g, d, 5); if (s.over || !s.delve) return; } else { sink(g, d, 'climb'); if (s.over || !s.delve) return; }
  after(g);
}
/** Look hard at the four squares ahead. Traps you find can no longer surprise you. */
export function examine(g: Game) {
  const d = g.s.delve; if (!d || g.s.over) return; const [dx, dy] = WAYS[d.dir]; let x = d.x, y = d.y, n = 0;
  for (let i = 0; i < 4; i++) { if (wallAt(d, x, y, d.dir) === 1) break; x += dx; y += dy; const k = cellAt(d, x, y); if (k === ROCK) break; if (known(k)) { put(d, x, y, k === ROCKS ? 0 : k + 4); n++; } }
  g.say(n ? `You spot ${n > 1 ? `${n} traps` : 'a trap'} ahead.` : 'All clear. No traps ahead.', n ? 'good' : 'dim'); after(g);
}
/** The chest, coffin or urn on this square. */
export function treasure(g: Game): number { const d = g.s.delve, k = d ? cellAt(d, d.x, d.y) : 0; return k >= CHEST && k <= URN ? k : 0; }
export function open(g: Game) {
  const s = g.s, h = s.hero, q = s.quest, d = s.delve, k = treasure(g); if (!d || !k || s.over) return; const deep = d.id === 27, r = g.r;
  put(d, d.x, d.y, 0); tell(g, 'open', { x: d.x, y: d.y, kind: k });
  if (k === URN) {
    const v = r() & 31; if (v > 1) { const n = 10 * (v + 20); g.say(`You find fragrant herbs. HP +${g.heal(n)}.`, 'good'); g.events.push({ e: 'prize' }); } else { const n = 10 * ((r() & (deep ? 15 : 3)) + 20); g.say(`The urn flares with blinding light. HP -${n}.`, 'bad'); g.hurt(n); if (g.checkDeath()) return; }
  } else if (k === COFFIN) coffin(g); else {
    g.events.push({ e: 'chest' }); const relic = RELIC[d.level];
    if ((r() & 3) === 0) supplies(g, deep);
    else if (relic && !q.has.includes(relic) && !(relic === AGATE && q.has.includes(OPAL))) { q.has.push(relic); g.say(`You found ${/^[AO]/.test(RELICS[relic]) ? 'an' : 'a'} ${RELICS[relic]}!`, 'gold'); g.events.push({ e: 'prize' }); if (relic === SCROLL) { g.say('It draws the dungeon for you as you walk.', 'good'); chart(g, d); } }
    else { let n = 10 * ((r() & (deep ? 63 : 31)) + 10) + (r() & 1) * 5; n -= n >> 2; g.earn(n); g.say(`You find ${n} gold.`, 'gold'); }
  }
  after(g);
}
function supplies(g: Game, deep: boolean) {
  const h = g.s.hero, r = g.r, v = r() & 7, own = v === 0 ? h.weapons : h.armors;
  if (v < 2) { const best = own.reduce((b, n, i) => (n ? i : b), 0), i = r() % (best + 1); own[i]++; if (v && h.armor < 0) h.armor = i; g.say(`You found ${v ? `a suit of ${R.ARMORS[i]}` : `a ${R.WEAPONS[i]}`}.`, 'good'); return; }
  const n = 10 * (5 + (r() & (deep ? 63 : 31))); h.food = Math.min(65535, h.food + n); g.say(`You find ${n} food.`, 'good');
}
/** Fourteen coffins, always in the same order, however many dungeons you visit. */
function coffin(g: Game) {
  const s = g.s, h = s.hero, q = s.quest, i = q.coffins ?? 0, up = (k: 'strength' | 'agility' | 'intelligence' | 'stamina', n: number) => { h[k] = Math.min(80, h[k] + n); };
  if (i >= DUNGEON.coffins.length) { g.say('The coffin is empty.', 'dim'); return; } q.coffins = i + 1; const bad = [3, 5, 8, 10, 12].includes(i);
  g.say(DUNGEON.coffins[i].replace(/\s+/g, ' '), bad ? 'bad' : 'good'); if (!bad) g.events.push({ e: 'prize' });
  if (i === 0) g.heal(400); else if (i === 1) up('strength', 3); else if (i === 2) up('agility', 2); else if (i === 4) g.earn(1000); else if (i === 5) up('agility', -1); else if (i === 6) up('intelligence', 5);
  else if (i === 7) h.weapons[7]++; else if (i === 8) { g.hurt(150); g.checkDeath(); } else if (i === 9) up('agility', 3); else if (i === 10) up('stamina', -1); else if (i === 11) h.weapons[9]++; else if (i === 12) h.gold = (h.gold >> 1) & 0x7f00; else h.armors[4]++;
}

// ---- fighting --------------------------------------------------------------------------------------
/** The first monster straight ahead that you could hit. Walls and doors stop everything. */
export function inSight(g: Game, range = Math.min(4, R.weaponRange(g.s.hero.weapon))): { m: Mob; d: number } | null {
  const d = g.s.delve; if (!d) return null; const [dx, dy] = WAYS[d.dir]; let x = d.x, y = d.y;
  for (let i = 1; i <= range; i++) { const w = wallAt(d, x, y, d.dir); if (w === 1 || (w && i > 1)) return null; /* one in the doorway before you can be struck: it can strike you, and you cannot get by */ x += dx; y += dy; if (cellAt(d, x, y) === ROCK) return null; const m = mobAt(d, x, y); if (m) return { m, d: i }; } return null;
}
export function strike(g: Game) {
  const s = g.s, t = inSight(g); if (!s.delve || s.over) return; tell(g, 'swing', { amount: t?.d ?? 1 });
  if (!t) g.say('You swing at empty air.', 'dim'); else { const n = R.townAttack(g.r, s.hero, t.d, s.land) * terms(s).force; if (n) wound(g, t.m, n); else { g.say(`You miss ${low(the(name(s.delve, t.m)))}.`, 'dim'); tell(g, 'miss', { id: t.m.id }); } } after(g);
}
function wound(g: Game, m: Mob, n: number) {
  const d = g.s.delve!, who = low(the(name(d, m))); m.hp -= n;
  if (m.hp > 0) { g.say(`You hit ${who} for ${n}.`); tell(g, 'hit', { id: m.id, amount: n }); return; }
  tell(g, 'slay', { id: m.id, amount: n }); d.mobs.splice(d.mobs.indexOf(m), 1); g.s.hero.wins++; g.say(`You kill ${who}.`, 'good');
}
export function cast(g: Game, spell: number) {
  const s = g.s, h = s.hero, d = s.delve; if (!d || s.over || !h.spells[spell]) return;
  if (spell < 2) {
    const t = inSight(g, 4); if (!t) { g.say('There is nothing in sight to cast that on.', 'dim'); return; } h.spells[spell]--;
    const n = R.boltDamage(g.r, h, spell as 0 | 1, t.d) * terms(s).force; g.events.push({ e: 'bolt', tx: t.m.x, ty: t.m.y, spell }); if (n) wound(g, t.m, n + 20); else g.say('The spell fizzles out.', 'dim');
  } else if (spell === 2) {
    h.spells[2]--; tell(g, 'whine'); g.events.push({ e: 'aura', spell }); const near = mobsHere(d).filter((m) => Math.abs(m.x - d.x) + Math.abs(m.y - d.y) === 1);
    for (const m of near) { tell(g, 'slay', { id: m.id, amount: m.hp }); d.mobs.splice(d.mobs.indexOf(m), 1); h.wins++; } g.say(near.length ? 'The monsters dissolve.' : 'The whine dies away in the dark.', near.length ? 'good' : 'dim'); d.next = Math.max(1, d.next - 25);
  } else {
    h.spells[3]--; const t = R.timeSap(g.r); g.events.push({ e: 'aura', spell }); if (t.backfire) { g.say('Your Time Sap backfires! You’re frozen solid!', 'bad'); for (let i = 0; i < t.turns && !s.over; i++) monsters(g); return; } d.frozen = t.turns; tell(g, 'freeze'); g.say('Your Time Sap freezes the monsters!', 'good');
  }
  after(g);
}
export function rest(g: Game) { if (g.s.delve && !g.s.over) after(g); }

/** Everything that follows an action: hunger, then the monsters. */
export function after(g: Game) { g.tire(2); if (!g.s.over && g.s.delve) monsters(g); }
function monsters(g: Game) {
  const s = g.s, d = s.delve!, h = s.hero; if (d.frozen > 0) { d.frozen--; if (!d.frozen) g.say('The monsters thaw out and move again!', 'dim'); return; }
  for (let i = 3; i >= 0; i--) { // the one you face strikes last
    const w = (d.dir + 4 - i) & 3, m = mobAt(d, d.x + WAYS[w][0], d.y + WAYS[w][1]); if (!m || (terms(s).soft && wallAt(d, d.x, d.y, w) === 1)) continue; /* the original lets them hit you through solid walls */ const n = look(d, m), side = (w - d.dir + 4) & 3, from = ['', ' from the right', ' from behind', ' from the left'][side];
    if (R.rnd(g.r) < Math.trunc(DUNGEON.skill[n] / h.agility)) { let dmg = Math.trunc(DUNGEON.strength[n] / (2 + (g.r() & 1))); if (g.r() & 1) dmg *= 2; dmg = Math.max(1, Math.trunc(dmg / ((h.armor + 2) * h.stamina))); tell(g, 'lunge', { id: m.id }); g.say(`${the(DUNGEON.names[n])} hits you${from} for ${dmg}.`, 'bad'); g.hurt(dmg); if (g.checkDeath()) return; }
    else { tell(g, 'lunge', { id: m.id }); if (side) g.say(`${the(DUNGEON.names[n])} attacks${from} and misses.`, 'dim'); g.events.push({ e: 'foeMiss' }); }
  }
  const can = (x: number, y: number) => cellAt(d, x, y) !== ROCK && !mobAt(d, x, y) && !(x === d.x && y === d.y);
  for (const m of mobsHere(d)) { if (Math.abs(m.x - d.x) + Math.abs(m.y - d.y) === 1) continue; const sx = Math.sign(d.x - m.x), sy = Math.sign(d.y - m.y); if (sx && can(m.x + sx, m.y)) m.x += sx; else if (sy && can(m.x, m.y + sy)) m.y += sy; }
  if (--d.next < 0) {
    d.next = 40 - d.level; if (mobsHere(d).length >= 6) return;
    for (let t = 0; t < 400; t++) { const x = 1 + (g.r() % 14), y = 1 + (g.r() % 14); if (!can(x, y)) continue; const kind = g.r() & 7; if (!kind) return; const b = DUNGEON.hp[kind - 1], hp = b + (g.r() % b); d.mobs.push({ id: ++d.count, kind, level: d.level, x, y, hp, max: hp }); tell(g, 'spawn', { id: d.count }); return; }
  }
}
