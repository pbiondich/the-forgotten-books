// What the player who never tires (bot.ts) does in Kelfor Castle and in the Warlord's fortress. In the castle he goes round both floors: every chest, every lock he has the key for, ice on every
// water, the people, the plant, and out. In the fortress he goes for the Compendium and out with it. He knows the maps, secret ways and all, and walks round the one trap that is no use to him.
import type { Game } from '../src/game.ts'; import { groundOf, tileOf } from '../src/castle.ts'; import { trace, TREAD, tryStep, under } from '../src/guards.ts'; import { CHESTS } from '../src/pack/castle.ts'; import { EXHIBIT, ITEM, type Dir, type State } from '../src/state.ts'; import type { Answer, Question } from '../src/turn.ts';

const WAYS = [0, 1, 2, 3] as const, KEYS: Record<number, number> = { 192: ITEM.ironKey, 193: ITEM.stoneKey, 218: ITEM.stoneKey, 230: ITEM.copperKey, 231: ITEM.brassKey };
/** Water by the square beside it: one square of it, to see whether it is frozen. */
const WATER: Record<number, readonly [number, number]> = { 228: [44, 9], 229: [44, 29], 194: [40, 67], 242: [53, 6], 232: [86, 25], 233: [29, 25] };
const SIDES = [[-1, 2], [-3, -1], [-1, -2], [1, -1]], FAMILIES = [195, 205, 212, 219, 237];
/** The shut chest that can be opened from a square, by its number, or -1. */
export function chestFrom(s: State, x: number, y: number): number { const t = under(groundOf(s), x, y), base = FAMILIES.find((b) => t > b && t < b + 5); if (base === undefined) return -1; const [dx, dy] = SIDES[t - base - 1]; return CHESTS.findIndex((c) => c.x >= x + dx && c.x < x + dx + 4 && c.y >= y + dy && c.y < y + dy + 4 && tileOf(s, c.x, c.y) === 153); }
/** The treads by the original's numbers. */
export const STAIRS = 4, ONWARD = 5, WIPE = 6, GAS_TRAP = 7, TRAPS = [8, 9], TUNNEL = 10, SHOVE = 11, DOWN = 13, WARLORD = 16;
type There = (x: number, y: number) => boolean;
/** The shortest way on foot to a square that is wanted, or to a step that comes to one of `treads`. Null if there is none. Squares that carry one off, and those that spoil the way through the dark room, are walked round. `past` does not see the guards. */
export function wayIn(s: State, there: There, treads: readonly number[] = [], past = false): Dir[] | null {
  const v = s.castle!, g = groundOf(s), w = g.width, from = v.x + v.y * w, back = new Map<number, [number, Dir]>([[from, [-1, 0]]]), list = [from], trail = (c: number, last: Dir[]) => { for (let b = back.get(c)!; b[0] >= 0; b = back.get(b[0])!) last.unshift(b[1]); return last; }, no = s.place === 'castle' ? [STAIRS, WIPE, GAS_TRAP] : [...TRAPS, TUNNEL, SHOVE, DOWN, WARLORD];
  for (let i = 0; i < list.length; i++) { const c = list[i], x = c % w, y = Math.floor(c / w); if (there(x, y)) return trail(c, []); for (const way of WAYS) { const t = tryStep(g, past ? [] : v.guards, past ? 0 : v.acting, x, y, way); if (treads.includes(t.tread)) return trail(c, [way]); if (t.tread === TREAD.wall || t.tread === TREAD.guard || t.tread === TREAD.out || no.includes(t.tread)) continue; const to = t.x + t.y * w; if (!back.has(to)) { back.set(to, [c, way]); list.push(to); } } }
  return null;
}

/** What somebody comes to the castle for: chests by their numbers, and people by their squares. He takes what else he needs to get there, and goes when he has it. */
export interface Errands { chests: number[]; people: number[]; /** Gold to be taken on the way out, when the rest is done and he is still well. */ gold?: number[] }
const UPPER = 28, KEY_CHESTS = [[0, ITEM.stoneKey], [37, ITEM.copperKey], [40, ITEM.brassKey], [37, ITEM.brassKey], [40, ITEM.copperKey]] as const, FLOOR_OF: Record<number, number> = { 211: 1, 204: 2, 210: 2 };

export class Castellan {
  g: Game; done = ''; tally = { turns: 0, chests: 0, locks: 0, frozen: 0, floors: 0, jailed: 0 }; private path: Dir[] = []; private spoken = new Set<number>(); private been = new Set<number>();
  /** `quick`: leaves the castle without going round it; from the fortress there is no quick way. */
  quick: boolean; private plan: Errands | null; private fleeing = false; private trips = 0;
  constructor(g: Game, quick = false, plan: Errands | null = null) { this.g = g; this.quick = quick; this.plan = plan; }
  private use(item: number): boolean { return this.g.s.held === item ? this.g.do('use') : this.g.do('hold', item); }
  /** One call. False if it did not know what to do. */
  tick(): boolean {
    const g = this.g, s = g.s, v = s.castle!, h = s.hero; this.tally.turns++; this.been.add(v.floor); if (this.path.length && this.meant !== `${v.floor} ${v.x} ${v.y}`) this.path = []; if ((h.hp < h.maxHp * 0.45 || v.held === 1) && s.items[ITEM.herbs]) return this.use(ITEM.herbs); if (v.held === 1) { this.path = []; return g.move(1); } // without a herb: until the spell lets go of him, or somebody ends it
    // He runs from the guards, who can only strike from the front or the side of somebody who keeps moving, and strikes who stands in the way.
    if (s.place === 'castle' && v.alarm && v.guise === 'none' && s.items[ITEM.seeds] && this.plan) return this.use(ITEM.seeds); return s.place !== 'castle' ? this.fortress() : this.plan ? this.errands(this.plan) : this.castle();
  }
  /** The nearest thing he came for; if none can be got at, what may open the way to it; the other floor, if something is there; and out. Out at once when it goes badly. */
  private errands(plan: Errands): boolean {
    const g = this.g, s = g.s, v = s.castle!, h = s.hero, it = s.items, t = under(groundOf(s), v.x, v.y); if (h.hp < h.maxHp * 0.5 && !it[ITEM.herbs]) this.fleeing = true;
    const chests = plan.chests.filter((c) => s.chests[c] > 0), people = plan.people.filter((p) => !this.spoken.has(p) && (p !== 210 || h.gold >= 2500 /* the Wizard's price */)), seeds = !!it[ITEM.stoneKey] && !it[ITEM.seeds] && v.seedsLeft && v.floor === 1; if (!chests.length && !people.length && h.hp + it[ITEM.herbs] * h.maxHp / 2 > h.maxHp) chests.push(...(plan.gold ?? []).filter((c) => s.chests[c] > 0));
    const floors = new Set([...chests.map((c) => (c > UPPER ? 2 : 1)), ...people.map((p) => FLOOR_OF[p])]); if (floors.has(2)) for (const [c, key] of KEY_CHESTS) if (!it[key] && s.chests[c] > 0) chests.push(c);
    const here = (x: number, y: number) => chests.includes(chestFrom(s, x, y)) || people.includes(under(groundOf(s), x, y)), opens = (x: number, y: number) => { const t = under(groundOf(s), x, y); return !!(KEYS[t] || WATER[t] || t === 203) && !!this.job(x, y); }, plant = (x: number, y: number) => under(groundOf(s), x, y) === 224;
    if (!this.fleeing && this.trips < 5) {
      if (here(v.x, v.y)) { this.path = []; if (people.includes(t)) { this.spoken.add(t); return g.do('speak'); } this.tally.chests++; return g.do('open'); }
      if (seeds && t === 224) { this.path = []; return g.do('take'); }
      if (this.path.length) return this.step(); if (floors.size) {
        if (seeds && this.trips < 1) { if (this.go(plant)) return this.step(); if (KEYS[t] === ITEM.stoneKey && this.job(v.x, v.y)) return this.job(v.x, v.y)!(); if (this.go((x, y) => under(groundOf(s), x, y) === 218)) return this.step(); } // first of all what makes one invisible
        if (this.go(here)) return this.step(); if (opens(v.x, v.y)) return this.job(v.x, v.y)!(); if (this.go(opens)) return this.step(); if (v.floor === 2 && chests.includes(40) && tileOf(s, 8, 10) > 31 && this.go(() => false, [ONWARD])) return this.step();
        if (floors.has(3 - v.floor) && this.go(() => false, [STAIRS])) { this.trips++; return this.step(); }
      }
    } else if (this.path.length) return this.step();
    if (this.go(() => false, [v.floor === 1 ? TREAD.out : STAIRS])) return this.step(); const ice = this.job(v.x, v.y); if (ice) return ice(); if (this.go(opens)) return this.step(); this.done = `no way out of the castle from ${v.floor}: ${v.x},${v.y}`; return false;
  }
  /** Which way somebody can be struck from here, if he is the right one. */
  private facing(who: (i: number) => boolean, x = this.g.s.castle!.x, y = this.g.s.castle!.y): Dir | null { const s = this.g.s, v = s.castle!; return WAYS.find((w) => { const m = trace(groundOf(s), v.guards, v.acting, x, y, w, 1); return m.what === 'guard' && who(m.at); }) ?? null; }
  private strike(way: Dir): boolean { const s = this.g.s; this.path = []; let best = -1; s.arms.slice(0, 5).forEach((a, i) => { if (a.kind && a.kind !== 6 && a.kind !== 8 && a.kind > (best < 0 ? 0 : s.arms[best].kind)) best = i; }); if (best >= 0 && s.weapon.kind !== s.arms[best].kind) return this.g.do('weapon', best); return this.g.do('fight', way); }
  /** A step along the path. Whoever stands in it is struck, and if something carried him elsewhere he looks for a new way. */
  private step(): boolean {
    const s = this.g.s, v = s.castle!, way = this.path[0], t = tryStep(groundOf(s), v.guards, v.acting, v.x, v.y, way), here = `${v.floor} ${v.x} ${v.y}`;
    if (t.tread === TREAD.guard) { const rest = this.path, m = trace(groundOf(s), v.guards, v.acting, v.x, v.y, way, 1), at = m.what === 'guard' ? way : this.facing(() => true), struck = at === null ? this.g.pass() : this.strike(at); this.path = rest; this.meant = here; return struck; }
    if (t.tread === TREAD.wall) { this.path = []; return this.g.pass(); } this.path.shift(); this.meant = `${v.floor} ${t.x} ${t.y}`; return this.g.move(way);
  }
  private meant = ''; private goal = '';
  /** The way there: round the guards, unless that is much longer than through them. */
  private go(there: There, treads: readonly number[] = []): boolean { const s = this.g.s, v = s.castle!, round = wayIn(s, there, treads), past = wayIn(s, there, treads, true), p = round && past && round.length <= past.length + 8 ? round : past ?? round; if (!p?.length) return false; this.path = p; this.meant = `${v.floor} ${v.x} ${v.y}`; return true; }

  /** What there is to do on a square of the castle. */
  private job(x: number, y: number): (() => boolean) | null {
    const g = this.g, s = g.s, v = s.castle!, t = under(groundOf(s), x, y); if (t < 192) return null; const w = WATER[t]; if (w && s.items[ITEM.magicIce] && tileOf(s, ...w) > 31 && (t === 194 || t === 228 || t === 229) === (v.floor === 1)) return () => { if (s.held === ITEM.magicIce) this.tally.frozen++; return this.use(ITEM.magicIce); };
    const shut = () => { for (let b = y - 1; b < y + 4; b++) for (let a = x - 1; a < x + 5; a++) { const c = tileOf(s, a, b); if (c > 164 && c < 172) return true; } return false; }, key = KEYS[t]; if (key && s.items[key] && shut()) return () => { if (s.held === key) this.tally.locks++; return this.use(key); }; if (t === 203 && s.story.exhibits[EXHIBIT.guardian] && shut()) return () => { this.tally.locks++; return g.do('speak'); };
    if (chestFrom(s, x, y) >= 0) return () => { this.tally.chests++; return g.do('open'); }; if (t === 224 && v.seedsLeft && !s.items[ITEM.seeds]) return () => g.do('take'); if ((t === 204 || t === 210 || t === 211) && !this.spoken.has(t)) return () => { this.spoken.add(t); return g.do('speak'); }; return null;
  }
  private castle(): boolean {
    const g = this.g, s = g.s, v = s.castle!, job = this.quick ? null : this.job(v.x, v.y); if (job) { this.path = []; return job(); } if (this.path.length) return this.step();
    if (!this.quick && this.go((x, y) => !!this.job(x, y))) return this.step(); if (!this.quick && v.floor === 2 && tileOf(s, 8, 10) > 31 && this.go(() => false, [ONWARD])) return this.step(); if (!this.been.has(3 - v.floor) && !this.quick && this.go(() => false, [STAIRS])) { this.tally.floors++; return this.step(); }
    if (v.floor === 1 && this.go(() => false, [TREAD.out])) return this.step(); if (this.go(() => false, [STAIRS])) return this.step(); const ice = this.job(v.x, v.y); if (ice) return ice(); if (this.quick) { this.quick = false; return g.pass(); } this.done = `no way out of the castle from ${v.floor}: ${v.x},${v.y}`; return false;
  }
  private fortress(): boolean {
    const g = this.g, s = g.s, v = s.castle!, it = s.items, t = under(groundOf(s), v.x, v.y), can = (there: There, ...treads: number[]) => { const goal = `${there} ${treads}`; if (this.goal === goal && this.path.length) return this.step(); this.path = []; if (!this.go(there, treads)) return false; this.goal = goal; return this.step(); }, on = (n: number): There => Object.assign((x: number, y: number) => n === under(groundOf(s), x, y), { toString: () => `on ${n}` });
    if (v.floor === 1) {
      if (t === 208 && tileOf(s, 25, 50) === 79) { this.tally.jailed++; return g.do('speak'); } if (t === 210 || (v.x > 24 && v.x < 30 && v.y > 44 && v.y < 50 && tileOf(s, 25, 50) === 79)) { const way = this.facing((i) => i === 18); if (way !== null) return this.strike(way); if (can((x, y) => this.facing((i) => i === 18, x, y) !== null)) return true; this.done = 'shut in, and nobody to strike'; return false; }
      if (!v.frozen && it[ITEM.magicIce] && t === 209) return this.use(ITEM.magicIce); if (t === 195 && !v.box) return g.do('open'); if (t === 195 && v.box === 1) return g.do('take');
      if (!v.box && can(on(195))) return true; if (can(() => false, WARLORD, DOWN)) return true; if (!v.frozen && it[ITEM.magicIce] && can(on(209))) return true; if (can(() => false, ...TRAPS) || can(() => false, TUNNEL)) return true; if (can(() => false, SHOVE)) return true; this.done = `no way on in the fortress from ${v.x},${v.y}`; return false;
    }
    if (v.warlord > 0) { const way = this.facing((i) => i === 0); if (way !== null) return this.strike(way); if (can((x, y) => this.facing((i) => i === 0, x, y) !== null)) return true; }
    if (it[ITEM.compendium]) { if (can(() => false, TREAD.out)) return true; this.done = `no way out with it from ${v.x},${v.y}`; return false; }
    if (t === 223) return v.attack ? it[ITEM.guardJewel] ? this.use(ITEM.guardJewel) : g.pass() : g.do('take'); if (t === 225 && it[ITEM.magicIce] && tileOf(s, 13, 34) > 31) return this.use(ITEM.magicIce); if (can(on(223)) || can(on(225)) || can(() => false, TREAD.out)) return true; this.done = `no way on below the fortress from ${v.x},${v.y}`; return false;
  }
  /** An answer to a question of the castle's, or null if it is not one. The bot gives most of them along with the call. */
  answer(q: Question): Answer | null { if (!q.id.startsWith('castle.')) return null; return q.ask === 'pick' ? q.usual : q.ask === 'way' ? this.facing(() => true) ?? 0 : null; }
}
