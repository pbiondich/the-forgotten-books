// Heroes in the middle of a game and in the middle of a town, for test/town.test.ts: anything the rules allow, with a liking for what is rare.
import { groundOf, houseAt, swapRoof, tileOf } from '../src/town/ground.ts'; import { thinStock } from '../src/town.ts'; import { TOWNS } from '../src/pack/town.ts';
import { GONE, howMany, under } from '../src/guards.ts'; import { ITEM, newState, type State, type TownVisit } from '../src/state.ts'; import type { Tape } from './original/beside.ts'; import type { Command } from '../src/turn.ts'; import type { Dir } from '../src/state.ts';

const pick = <T>(t: Tape, a: readonly T[]) => a[Math.floor(t.rnd() * a.length)];
/** A hero who may turn up at a town. */
export function hero(t: Tape): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => pick(t, a), s = newState('T', 0), h = s.hero, r = s.road; s.place = 'town';
  Object.assign(h, { level: one([1, 2, 3, 4, 5, 6, 7, 8, 10]), hp: one([5 + n(30), 60 + n(90), 100 + t.rnd() * 900]), food: one([0.05, n(60), 40 + t.rnd() * 400]), gold: one([0, n(80), t.rnd() * 300, 1000 + t.rnd() * 6000, 40000]), bank: one([0, n(3000), 5000 + n(4000), 40000]), strength: 12 + n(40), agility: 10 + n(40), endurance: 10 + n(40), charm: 15 + n(40), intelligence: 12 + n(40) }); h.maxHp = Math.max(200, Math.ceil(h.hp) + one([0, 0, 40, 500])); if (t.rnd() < 0.2) h.hp = h.maxHp;
  s.turns = one([n(500), n(6000), n(25000)]); s.days = one([n(2000), t.rnd() * 900]); s.items = s.items.map((_, i) => (t.rnd() < 0.35 ? (i >= ITEM.flame ? one([1 + n(20), 95 + n(6)]) : i === ITEM.herbs ? 1 + n(40) : 1) : 0)); s.items[0] = 0; s.held = one([0, ITEM.climbingGear, ITEM.herbs, ITEM.herbs, ITEM.compass, ITEM.armband]); if (s.held) s.items[s.held] ||= 1; s.magic = one([0, 0, ITEM.flame, ITEM.firebolt, ITEM.seek, ITEM.killFlash]);
  const full = t.rnd(), kinds = [0, 1, 2, 3, 4].map(() => (t.rnd() < full ? 1 + n(8) : 0)), armor = [0, 1, 2].map(() => (t.rnd() < full ? 9 + n(5) : 0)), arms = [...kinds, ...armor].map((kind) => ({ kind, quality: n(5) })), rank = (a: { kind: number; quality: number }) => (a.kind || 255) * 8 + a.quality;
  s.arms = [...arms.slice(0, 5).sort((a, b) => rank(a) - rank(b)), ...arms.slice(5).sort((a, b) => rank(a) - rank(b))]; const wear = (from: number, to: number) => { const have: number[] = []; for (let i = from; i <= to; i++) if (s.arms[i].kind) have.push(i); if (!have.length || t.rnd() < 0.2) return { slot: null, kind: 0 }; const i = one(have); return { slot: i, kind: s.arms[i].kind }; }; s.weapon = wear(0, 4); s.armor = wear(5, 7);
  s.story.exhibits[4] = one([0, 0, 1, 5, 6, 7, 97, 98, 99, 100]); s.story.coins = [one([0, 17, 18, 19]), one([0, 20, 23]), one([0, 18])]; s.story.guardians = one([0, 0, 1, 2, 3, 4]); if (s.story.guardians > 1) s.items[ITEM.guardJewel] = one([0, 3, 4, 4]); for (const i of [4, 9, 10]) s.story.healerGone[i] = t.rnd() < 0.2;
  Object.assign(s.dealings, { loan: one([0, 0, 1 + n(3000)]), mint: one([1500, 1200, 80, 0]), mailTo: one([null, null, n(11)]), fortune: 1 + n(36), bankDay: Math.floor(Math.max(0, s.days - one([0, n(900)]))) }); s.dealings.loanDue = s.dealings.loan ? Math.floor(Math.max(0, s.days + one([-200, -1, 0, 1, 10, 15.5, 16, 120]))) : one([-1, 100]); s.items[ITEM.mail] = s.dealings.mailTo === null ? 0 : 1;
  Object.assign(r, { x: 80 + n(90), y: 80 + n(90), raftsBought: n(6), rafts: r.rafts.map((_, i) => (t.rnd() < 0.4 ? { x: 70 + i, y: 80 + n(30) } : null)) }); return s;
}
/** Squares of a town a hero can stand on, houses open or not: by the highest tile there, so that the rare counters come up as often as the street. */
export function spots(v: TownVisit): Map<number, { x: number; y: number }[]> { const g = groundOf(v), out = new Map<number, { x: number; y: number }[]>(); for (let y = 1; y < 38; y++) for (let x = 1; x < 78; x++) { if ([[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => { const c = tileOf(v, x + a, y + b); return (c >= 0x2d && c < 0xc0) || c === 218; })) continue; const u = under(g, x, y), k = u >= 192 ? u : u >= 32 && u < 45 ? 32 + Number(u > 39) : 0; out.set(k, [...(out.get(k) ?? []), { x, y }]); } return out; }
/** The same hero in the middle of a visit, anywhere in any town. */
export function inTown(t: Tape, id = Math.floor(t.rnd() * 12)): State {
  const n = (k: number) => Math.floor(t.rnd() * k), one = <T>(a: readonly T[]) => pick(t, a), s = hero(t), T = TOWNS[id], few = () => (t.rnd() < 0.6 ? 0 : n(4));
  if (s.dealings.mailTo !== null && id < 11 && t.rnd() < 0.5) s.dealings.mailTo = id;
  const people = T.people.map((p) => ({ x: p?.x ?? GONE, y: p?.y ?? GONE, hp: Math.ceil(T.guardHp * one([1, 1, t.rnd() + 0.01])) })), v: TownVisit = (s.town = {
    id, x: 0, y: 0, alarm: t.rnd() < 0.35, guards: people, acting: howMany(people), guardsLeft: 0, close: n(4), indoors: false, changed: {}, opened: [], lifted: [], house: null, behind: {}, stock: thinStock(t, T.stock), cell: !!T.jail && t.rnd() < 0.8, theft: t.rnd() < 0.2 ? one([1, n(20), 18, 19]) : 0, mailOnArrival: one([null, null, 3]), fortunes: n(4),
    taken: { food: one([0, t.rnd() * 2]), bank: few(), weapons: few(), armor: few(), other: few(), mint: t.rnd() < 0.3 }, lenderWaits: t.rnd() < 0.2 });
  // Houses: one you may be in, and some that were left open. Then somewhere to stand, and who else is about.
  for (const d of T.doors) if (t.rnd() < 0.35) { const h = houseAt(v, d.x, d.y)!; if (!v.lifted.includes(h)) swapRoof(v, d.x, d.y, true); } const d = one(T.doors), h = houseAt(v, d.x, d.y)!; if (t.rnd() < 0.8) { if (!v.lifted.includes(h)) swapRoof(v, d.x, d.y, t.rnd() < 0.3); else v.house = h; v.indoors = t.rnd() < 0.95; }
  const at = spots(v), kinds = [...at.keys()]; const served = kinds.filter((x) => x >= 200); let k = served.length && t.rnd() < 0.6 ? one(served) : one(kinds); if (t.rnd() < 0.2 && at.has(33)) k = one([32, 33].filter((x) => at.has(x))); Object.assign(v, one(at.get(k)!));
  for (let i = 0; i < v.acting; i++) if (t.rnd() < 0.12) Object.assign(v.guards[i], { x: GONE, y: GONE, hp: 0 }); else if (t.rnd() < 0.3) { const line = t.rnd() < 0.5, far = 2 + n(8), way = one([[0, -1], [1, 0], [0, 1], [-1, 0]]), x = line ? v.x + way[0] * far : v.x + n(13) - 6, y = line ? v.y + way[1] * far : v.y + n(13) - 6; if (x > 0 && y > 1 && x < 78 && y < 38 && Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) > 1 && ![[0, 0], [1, 0], [0, 1], [1, 1]].some(([a, b]) => { const c = tileOf(v, x + a, y + b); return c >= 0x2d && c < 0xc0; })) Object.assign(v.guards[i], { x, y }); }
  v.guardsLeft = v.guards.slice(0, v.acting).filter((g) => g.x !== GONE).length; return s;
}
/** Something to do there: mostly what the place is for. */
export function call(t: Tape, s: State): Dir | Command {
  const v = s.town!, u = under(groundOf(v), v.x, v.y), a = t.rnd(); if (a < 0.2) return Math.floor(t.rnd() * 4) as Dir; if (u >= 200 && a < 0.8) return !v.alarm && !v.theft && t.rnd() < 0.9 ? 'speak' : 'rob'; if (a < 0.35) return Math.floor(t.rnd() * 4) as Dir; if (a < 0.85) return pick(t, ['fight', 'fight', 'magic'] as const);
  return pick(t, ['armor', 'hold', 'leave', 'pass', 'rob', 'speak', 'use', 'weapon', 'xamine', 'magic', 'fight'] as const);
}
