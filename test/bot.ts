// A player who never gets tired: plays the whole story through the same actions a person has, one action to a tick.
// Used headless by test/playthrough.ts to judge pace and balance, and inside the real page by test/page.mjs.
// It knows the maps (as a player with a guide would) but obeys every rule, spends only what it has, and can die.
import * as R from '../src/rules.ts';
import * as Q from '../src/story.ts';
import * as W from '../src/world.ts';
import * as D from '../src/dungeon.ts';
import type { Game } from '../src/game.ts';
import { terms } from '../src/ease.ts';

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
type Spot = [number, number];
/** Rough seconds a person takes over each kind of action, for judging pace. */
export const COST = { step: 0.14, blow: 0.6, shop: 3, scene: 8, delve: 0.35, think: 5, dice: 3 }; // dice: a roll once the bet stands, timed on the page
export interface Mark { what: string; secs: number; day: number; hp: number; gold: number; rank: number; deaths: number }

const q0 = (s: Game['s']) => s.quest.stage > 0;
export class Bot {
  secs = 0; ticks = 0; deaths = 0; marks: Mark[] = []; notes: string[] = []; stuck = 0; done = ''; errand: { id: number; why: string } | null = null; tally: Record<string, number> = {}; by: Record<string, number> = {};
  private lastKey = ''; private seen = new Set<string>(); private shut = new Set<string>(); private bought = 0; private prayed: unknown = null; private rolling: unknown = null;
  g: Game; until: (g: Game) => boolean;
  constructor(g: Game, until: (g: Game) => boolean = () => false) { this.g = g; this.until = until; }
  private spend(kind: keyof typeof COST) { this.secs += COST[kind]; this.tally[kind] = (this.tally[kind] ?? 0) + 1; const s = this.g.s, at = s.fight ? 'fights' : s.delve ? 'dungeon' : s.town ? (this.g.townDef?.kind ?? 'town') : 'road'; this.by[at] = (this.by[at] ?? 0) + COST[kind]; }
  mark(what: string) { if (this.seen.has(what)) return; this.seen.add(what); const h = this.g.s.hero; this.marks.push({ what, secs: Math.round(this.secs), day: h.day, hp: h.hp, gold: h.gold + h.bank, rank: h.rank, deaths: this.deaths }); }

  /** One action. Returns false when there is nothing left to do. */
  tick(): boolean {
    const g = this.g, s = g.s; if (this.done) return false; W.setLand(s.land); this.ticks++;
    if (this.until(g)) { this.done = 'reached'; return false; }
    for (const i of s.quest.has) if (i !== Q.GOLD) this.mark(`has ${Q.ITEMS[i].name}`); if (s.quest.stage) this.mark(`stage ${s.quest.stage}`); if (s.town) this.mark(`in ${g.townDef!.name}`); if (s.delve) this.mark(`dungeon ${s.delve.id} level ${s.delve.level + 1}`); if (s.hero.rope) this.mark('rope');
    const key = `${s.x},${s.y},${s.town?.id},${s.hero.hp},${s.hero.gold},${s.hero.food},${s.fight?.foes.map((f) => f.hp)},${s.delve?.x},${s.delve?.y},${s.delve?.dir},${s.delve?.level},${s.quest.has.length},${s.quest.bread},${s.town?.people.map((p) => p.hp + p.x)}`;
    if (key === this.lastKey) { if (++this.stuck > 60) { this.done = `stuck: ${this.where()} ${this.errand?.why ?? ''}; last said "${s.log.at(-1)?.t}"`; return false; } } else this.stuck = 0; this.lastKey = key;
    if (s.over) { this.fell(); if (g.second) g.retry(); else g.resurrect(!(s.land && Q.goal(s.quest, 1).land === 0)); this.secs += 15; return true; }
    if (g.spare >= 0) { g.equip('armor', g.spare); return true; } // the button by the picture says so
    if (s.fight) this.fight(); else if (s.delve) this.delve(); else if (s.town) this.town(); else this.road();
    for (const e of g.events) if (e.e === 'scene') this.spend('scene'); return true;
  }
  /** Take in a death, and think again about what to do. The page calls this too, where the button on the page brings the hero back. */
  fell() { const s = this.g.s; this.deaths++; this.note(`died (${s.log.at(-2)?.t})`); this.errand = null; this.path = []; }
  where() { const s = this.g.s; return s.delve ? `dungeon ${s.delve.id} L${s.delve.level + 1} ${s.delve.x},${s.delve.y}` : `${this.g.townDef?.name ?? W.LANDS[s.land].name} ${s.x},${s.y}`; }
  note(t: string) { this.notes.push(`${Math.round(this.secs / 60)}m day ${this.g.s.hero.day} ${this.where()}: ${t}`); }

  // ---- fights in the open --------------------------------------------------------------------------------
  private fight() {
    const g = this.g, s = g.s, h = s.hero, f = s.fight!; this.spend('blow'); this.mark('first fight');
    if (f.offer) { if (f.offer.kind === 'hp' && h.gold >= f.offer.cost && h.hp < 0.7 * R.hpCap(h.rank)) g.accept(); else g.decline(); return; }
    if (f.stranger) { if (h.hp < 0.7 * R.hpCap(h.rank) && h.gold > 40) g.talk(); else g.flee(); return; }
    if (this.mend(0.3)) return;
    const alive = f.foes.filter((q) => q.hp > 0).length;
    const k = terms(s), m = f.monster, blow = k.force * (g.aim(m) / 100) * (((h.strength - (h.weapon ? 0 : 5)) * (Math.trunc(h.weapon / 3) + 2)) * (s.land ? 0.19 : 0.32)), left = f.foes.reduce((n, q) => n + Math.max(0, q.hp), 0);
    const takes = (Math.min(1, R.monsterHitChance(m, h) / 102) * Math.max(1, (0.625 * R_str(m)) / ((h.armor + 2) * h.stamina))) * k.force * alive * (left / Math.max(1, blow)) * 0.6;
    if (!f.boss && h.spells[2] && takes > 90) { g.cast(2); return; }
    if ((f.boss || takes > h.hp * 0.5) && h.spells[1]) { g.cast(1); return; }
    if ((f.boss || takes > h.hp * 0.5) && h.spells[0]) { g.cast(0); return; }
    if (f.boss ? takes > this.pages(1) && this.bleed(1, 60) : takes > 150 && this.bleed(2, 100)) return;
    if (takes > Math.min(150, h.hp * 0.6 - 5)) g.flee(); else g.attack();
  }
  /** The Book of Magic, for want of a spell of one's own: what reading a bolt for as long as this fight lasts would cost, and reading one if that leaves `keep` hit points. */
  book = true;
  private pages(spell: number) { const f = this.g.s.fight!; return Math.ceil(f.foes.reduce((n, q) => n + Math.max(0, q.hp), 0) / (91 * terms(this.g.s).force)) * R.BLOOD[spell]; }
  private bleed(spell: number, keep: number): boolean { const g = this.g; if (!this.book || g.s.hero.hp < R.BLOOD[spell] + keep || g.unread(spell)) return false; g.read(spell, g.s.fight?.foes.findIndex((q) => q.hp > 0) ?? 0); return true; }
  /** Bread or the Wand, when hit points fall under a share of the most you can have. */
  private mend(share: number): boolean {
    const g = this.g, h = g.s.hero, q = g.s.quest, cap = Math.min(900, R.hpCap(h.rank)); if (h.hp >= cap * share) return false;
    if (Q.holds(q, Q.BREAD) && q.bread) { g.use(Q.BREAD); return true; } if (Q.holds(q, Q.WAND) && q.wand && h.hp < cap - 150) { g.use(Q.WAND); return true; } return false;
  }

  // ---- what to do next -------------------------------------------------------------------------------------
  private shops(id: number) { return W.TOWNS[id]?.shops ?? []; }
  private open(land: number) { return W.LANDS[land].gates.filter((e) => e.id <= 24 && !(W.TOWNS[e.id]?.kind) && !(e.id === W.CRAMFORD && this.g.s.quest.stage >= 4) && !(e.id === W.SEACREST && this.g.s.quest.clock > 0 && this.g.s.quest.clock <= Q.LOST)); }
  private nearest(ok: (id: number) => boolean): { id: number; n: number } | null {
    let best: { id: number; n: number } | null = null; for (const e of this.open(this.g.s.land)) { if (!ok(e.id) || this.shut.has(`${e.id}`)) continue; const p = this.route(e.id); if (p && (!best || p.length < best.n)) best = { id: e.id, n: p.length }; } return best;
  }
  private wants(id: number): { type: number; slot: number; price: number } | null {
    const h = this.g.s.hero, mod = W.TOWNS[id].mod, spare = h.gold - 25; let best: { type: number; slot: number; price: number } | null = null;
    for (const q of this.shops(id)) { if (!q.stock) continue;
      if (q.type === 3 && h.weapon > 2) q.stock.forEach((r, i) => { if (r <= h.rank && i > h.armor && R.armorPrice(i, mod) <= spare && (!best || best.type !== 3 || i > best.slot)) best = { type: 3, slot: i, price: R.armorPrice(i, mod) }; });
      if (q.type === 2 && best?.type !== 3) q.stock.forEach((r, i) => { if (r <= h.rank && Math.trunc(i / 3) > Math.trunc(h.weapon / 3) && R.weaponPrice(i, mod) <= spare && (!best || i > best.slot)) best = { type: 2, slot: i, price: R.weaponPrice(i, mod) }; });
      if (q.type === 1 && !best) for (const i of [1, 2]) if (q.stock[i] <= h.rank && h.spells[i] < this.magic(i) && R.spellPrice(i, mod) + 75 <= spare) best = { type: 1, slot: i, price: R.spellPrice(i, mod) };
      if (q.type === 4 && !h.rope && h.rank >= 3 && q.stock[0] <= h.rank && spare > R.goodsPrice(0, mod)) best = { type: 4, slot: 0, price: 60 }; // the Realm needs it
    }
    return best;
  }
  /** How many of a spell to carry. Magic is the original's answer to the castle's chests and the tombs ("Time Sap the guards."), and the game says so at both:
   *  with 400 hit points and ten Fireballs the first chest kills one hero in five instead of all of them, and the tomb hardly any instead of half. */
  private magic(spell: number): number {
    const s = this.g.s, q = s.quest, has = (i: number) => Q.holds(q, i); if (spell === 2) return q.stage >= 3 && q.stage < 7 && s.hero.gold > 700 ? 3 : 0; // Sonic Whines, for the packs of four in the Realm
    return s.land || q.stage < 1 || q.stage > 2 || has(Q.ORB) ? 0 : q.stage === 1 && !has(Q.EMERALD) ? 12 : 8;
  }
  /** The last road costs some 5,700 hit points on the original's numbers, and the demons in the way as much again, so go to it with 14,000. */
  private last() { const s = this.g.s; return s.hero.rank >= 4 && s.quest.stage >= 7; }
  private cap() { return this.last() ? (terms(this.g.s).soft ? 4800 : 14000) : Math.min(900, R.hpCap(this.g.s.hero.rank)); }
  /** Twilight Tomb, all the way to the Black Key and back: 440 food on the original's numbers. */
  private deep() { const q = this.g.s.quest; return this.goal() === W.TWILIGHT && this.g.s.land === 1 && Q.holds(q, Q.ONYX) && Q.holds(q, Q.FLAME) && !Q.holds(q, Q.BLACK); }
  private plan(): { id: number; why: string } {
    const g = this.g, s = g.s, h = s.hero, q = s.quest, cap = this.cap(), has = (t: number) => (id: number) => this.shops(id).some((a) => a.type === t), siege = q.clock > 0 && q.clock < Q.LOST;
    if (!siege) { const t = h.food > 45 && h.hp > 60 ? this.nearest((id) => !!this.wants(id)) : null; const far = h.weapon < 3 || h.spells[1] < this.magic(1) ? 170 : [26, 27].includes(this.goal()) && (!h.rope || h.gold > 1200) ? 400 : 90; if (t && t.n < far && t.n * 0.45 < h.food) return { id: t.id, why: 'gear' }; } // as poor as in 1988, a weapon comes before a full belly
    if (!siege && h.gold >= 15 && h.gold < (h.weapon < 3 ? 250 : this.last() && h.hp < cap * 0.9 ? cap * 0.97 - h.hp : 600)) { const t = this.nearest(wheel); if (t && t.n * 0.45 < h.food + h.hp / 20) return { id: t.id, why: 'casino' }; } // Wizard's Squares pays the player: how money was made in 1988
    if (h.food < (this.deep() ? 450 : 45) && h.gold > (this.deep() ? 150 : 10)) { const t = this.nearest(has(6)); if (t) return { id: t.id, why: 'food' }; }
    if (!siege && [26, 27, 28, W.RIVERCREST, W.TWILIGHT].includes(this.goal()) && h.hp < cap * (this.last() ? 0.85 : 0.7) && h.gold > 60) { const t = this.nearest(has(18)); if (t) return { id: t.id, why: 'healer' }; } // go below in good health
    if (h.hp < Math.max(80, cap * (h.weapon > 2 ? 0.35 : 0.2)) && h.gold > 40) { const t = this.nearest(has(18)); if (t) return { id: t.id, why: 'healer' }; }
    if (!siege) { const t = this.nearest((id) => !!this.wants(id)); if (t && t.n < 70) return { id: t.id, why: 'gear' }; }
    return { id: this.goal(), why: 'story' };
  }
  /** The place the story needs next. */
  private goal(): number {
    const s = this.g.s, q = s.quest, h = s.hero, has = (...i: number[]) => i.every((k) => Q.holds(q, k)), home = W.CASTLE; const far = (id: number) => (s.land ? id : has(Q.ORB) && q.stage < 7 && !has(Q.BLACK) && s.riding !== 1 && !(s.parked[1] && !s.parked[1].land) ? W.RIVERCREST : id);
    if (q.stage === 0) return home; if (q.stage === 1) return has(Q.WAND) ? home : has(Q.EMERALD) ? W.RIVERCREST : home;
    if (q.stage === 2) return has(Q.ORB) ? home : has(Q.BRASS) ? home : W.RIVERCREST;
    if (q.stage === 3) return has(Q.AGATE) || has(Q.OPAL) ? home : far(26);
    if (q.stage === 4) return q.been.includes(30) ? home : !has(Q.ONYX) ? far(26) : !has(Q.FLAME) ? far(28) : far(W.TWILIGHT);
    if (q.stage === 5) return q.clock === Q.SAVED || q.clock === Q.LOST ? home : W.SEACREST;
    if (q.stage === 6) return has(Q.BLACK) ? home : !has(Q.FLAME) ? far(28) : far(W.TWILIGHT); void h; return far(27);
  }

  // ---- the open land ---------------------------------------------------------------------------------------
  /** The way to a place's gate, or to somewhere beside it when flying. */
  private route(id: number): Spot[] | null {
    const g = this.g, s = g.s, at = W.ENTRANCES.find((e) => e.id === id); if (!at) return null; let best: Spot[] | null = null; const try_ = (x: number, y: number) => { const p = W.findPath(W.ISLE.w, W.ISLE.h, s.x, s.y, x, y, (a, b) => g.open(a, b), 1e6); if (p && (!best || p.length < best.length)) best = p; };
    for (let j = 0; j < at.h; j++) for (let i = 0; i < at.w; i++) try_(at.x + i, at.y + j); return best;
  }
  private path: Spot[] = []; private to = -1;
  private road() {
    const g = this.g, s = g.s; if (!this.errand) { this.errand = this.plan(); this.path = []; } const want = this.errand.id;
    if (this.mend(0.35)) return; if (s.hero.gold >= this.purse) this.purse = 0; if (q0(s) && s.hero.gold < 15) this.purse = Math.max(this.purse, 60);
    if (this.purse && !['food', 'healer', 'gear'].includes(this.errand.why)) { this.hunt(); return; }
    const w = W.whereIs(want)!; if (w.land !== s.land) { this.cross(); return; }
    const at = W.ENTRANCES.find((e) => e.id === want)!, near = s.x >= at.x - 1 && s.x <= at.x + at.w && s.y >= at.y - 1 && s.y <= at.y + at.h && (s.x >= at.x && s.x < at.x + at.w || s.y >= at.y && s.y < at.y + at.h);
    if (s.riding === 1 && near && g.dismount()) return;
    if (!this.path.length || this.to !== want || Math.abs(this.path[0][0] - s.x) + Math.abs(this.path[0][1] - s.y) !== 1) { this.path = this.route(want) ?? []; this.to = want; }
    if (!this.path.length && s.riding === 2 && this.land(at)) return;
    if (!this.path.length) { const k = this.getAbout(want); if (!k) { this.shut.add(`${want}`); this.note(`no way to ${want}`); this.errand = null; this.stuck += 5; g.wait(); } return; }
    const [x, y] = this.path.shift()!; this.spend('step'); const res = g.step(DIRS.findIndex(([a, b]) => s.x + a === x && s.y + b === y)); if (res !== 'moved') this.path = [];
  }
  private purse = 0; // the gold to earn by fighting before going on
  /** Walk about in the open until something attacks. */
  private hunt() {
    const g = this.g, s = g.s; this.spend('step'); this.errand = null; if (s.riding && g.dismount()) return;
    for (let i = 0; i < 4; i++) { const d = (((this.ticks / 9) | 0) + i) & 3, x = s.x + DIRS[d][0], y = s.y + DIRS[d][1]; if (W.inside(W.ISLE, x, y) && g.open(x, y) && (W.isleTerrain(x, y) === R.FIELD || W.isleTerrain(s.x, s.y) !== R.FIELD)) { g.step(d); return; } } g.wait();
  }
  /** Sail to the nearest shore that has a walk to the gate, and step off. */
  private land(at: { x: number; y: number; w: number; h: number }): boolean {
    const g = this.g, s = g.s, { w, h } = W.ISLE, dry = (x: number, y: number) => R.stepRule(0, W.isleTerrain(x, y), s.hero.rope) === 'ok' && W.isleTerrain(x, y) !== R.TOWN;
    const flood = (from: Spot[], ok: (x: number, y: number) => boolean) => { const n = new Map<number, number>(from.map(([x, y]) => [y * w + x, 0])), todo = [...from]; for (let i = 0; i < todo.length; i++) { const [x, y] = todo[i], d = n.get(y * w + x)!; for (const [a, b] of DIRS) { const u = x + a, v = y + b; if (W.inside(W.ISLE, u, v) && !n.has(v * w + u) && ok(u, v)) { n.set(v * w + u, d + 1); todo.push([u, v]); } } } return n; };
    const gate: Spot[] = []; for (let j = 0; j < at.h; j++) for (let i = 0; i < at.w; i++) gate.push([at.x + i, at.y + j]);
    const walk = flood(gate, dry), sail = flood([[s.x, s.y]], (x, y) => g.open(x, y)); let best: { x: number; y: number; d: number; n: number } | null = null; void h;
    for (const [k, n] of sail) { const x = k % w, y = (k / w) | 0; DIRS.forEach(([a, b], d) => { const m = walk.get((y + b) * w + x + a); if (m !== undefined && dry(x + a, y + b) && (!best || n + m < best.n)) best = { x, y, d, n: n + m }; }); }
    if (!best) return false; const { x, y, d } = best as { x: number; y: number; d: number }; this.spend('step'); if (x === s.x && y === s.y) { g.dismount(); g.step(d); return true; }
    const p = W.findPath(w, W.ISLE.h, s.x, s.y, x, y, (a, b) => g.open(a, b), 1e6); if (!p?.length) return false; g.step(DIRS.findIndex(([a, b]) => s.x + a === p[0][0] && s.y + b === p[0][1])); return true;
  }
  /** No way there as we travel: climb aboard something, or go and buy it. */
  private getAbout(want: number): boolean {
    const g = this.g, s = g.s, h = s.hero, ropes = (id: number) => this.shops(id).some((q) => q.type === 4 && !h.rope && q.stock![0] <= h.rank && h.gold > R.goodsPrice(0, W.TOWNS[id].mod) + 25);
    if (!s.riding) { const t = this.nearest(ropes); if (t) { this.errand = { id: t.id, why: 'travel' }; return true; } } // a rope first: aboard the boat again, no town that sells one may be in reach
    if (s.riding === 2 && !this.nearest(ropes)) for (const e of this.open(s.land)) if (ropes(e.id) && this.land(e)) return true;
    for (const k of [1, 2]) { const p = s.parked[k]; if (p && (p.land ?? 0) === s.land) { const r = W.findPath(W.ISLE.w, W.ISLE.h, s.x, s.y, p.x, p.y, (a, b) => g.open(a, b), 1e6); if (r?.length) { this.path = r; const [x, y] = this.path.shift()!; this.spend('step'); g.step(DIRS.findIndex(([a, b]) => s.x + a === x && s.y + b === y)); this.path = []; return true; } } }
    const t = this.nearest((id) => this.shops(id).some((q) => q.type === 4 && ((!h.rope && q.stock![0] <= h.rank) || (q.stock![4] <= h.rank && h.gold > 1700) || (q.stock![5] <= h.rank && h.gold > 3300)))); void want;
    if (!t) return false; this.errand = { id: t.id, why: 'travel' }; return true;
  }
  /** Over the edge of the map, by eagle or boat; or by the sudden way, when there is no money for either. */
  private cross() {
    const g = this.g, s = g.s, h = s.hero;
    if (!s.land && Q.holds(s.quest, Q.ORB) && s.quest.stage < 7 && !Q.holds(s.quest, Q.BLACK) && s.riding !== 1 && !(s.parked[1] && !s.parked[1].land)) { this.errand = { id: W.RIVERCREST, why: 'crossing' }; return; }
    if (s.riding === 1 || s.riding === 2) {
      if (g.horizon) { this.spend('think'); g.crossSea(); return; } let best: Spot[] | null = null; const m = W.ISLE; for (let i = 0; i < m.w; i++) for (const [x, y] of [[i, 0], [i, m.h - 1], [0, i], [m.w - 1, i]]) { if (Math.abs(x - s.x) + Math.abs(y - s.y) > (best?.length ?? 999)) continue; const p = W.findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => g.open(a, b), 1e6); if (p && (!best || p.length < best.length)) best = p; }
      if (!best) { this.stuck += 5; g.dismount(); return; } this.spend('step'); if (!best.length) { g.step(s.y === 0 ? 0 : s.y === m.h - 1 ? 2 : s.x === 0 ? 3 : 1); return; } const [x, y] = best[0]; g.step(DIRS.findIndex(([a, b]) => s.x + a === x && s.y + b === y)); return;
    }
    for (const k of [1, 2]) { const p = s.parked[k]; if (p && (p.land ?? 0) === s.land) { const r = W.findPath(W.ISLE.w, W.ISLE.h, s.x, s.y, p.x, p.y, (a, b) => g.open(a, b), 1e6); if (r?.length) { this.spend('step'); g.step(DIRS.findIndex(([a, b]) => s.x + a === r[0][0] && s.y + b === r[0][1])); return; } } }
    const t = this.nearest((id) => this.shops(id).some((q) => q.type === 4 && ((q.stock![5] <= h.rank && h.gold > R.goodsPrice(5, W.TOWNS[id].mod)) || (q.stock![4] <= h.rank && h.gold > R.goodsPrice(4, W.TOWNS[id].mod)))));
    if (t) { this.errand = { id: t.id, why: 'crossing' }; return; }
    this.mark('no fare'); this.purse = 1300; this.hunt();
  }

  // ---- inside --------------------------------------------------------------------------------------------------
  private way: Spot[] | null = null; private wayTo = '';
  private goTo(x: number, y: number, blind = true): boolean {
    const g = this.g, s = g.s, m = g.townDef!.map, key = `${s.town!.id},${x},${y}`;
    if (this.way && this.wayTo === key && this.way.length && Math.abs(this.way[0][0] - s.x) + Math.abs(this.way[0][1] - s.y) === 1 && (g.townOpen(...this.way[0]) || this.canPush(...this.way[0]))) { const [a, b] = this.way.shift()!; this.spend('step'); if (g.step(DIRS.findIndex(([i, j]) => s.x + i === a && s.y + j === b)) !== 'moved') this.way = null; return true; }
    const free = (a: number, b: number) => (g.townOpen(a, b) || (blind && this.canPush(a, b))) && !g.rules?.out?.(g, a, b), p = W.findPath(m.w, m.h, s.x, s.y, x, y, free, 1e6); if (!p?.length) return false; this.way = p.slice(1); this.wayTo = key;
    this.spend('step'); g.step(DIRS.findIndex(([a, b]) => s.x + a === p[0][0] && s.y + b === p[0][1])); return true;
  }
  /** Squares that open when walked into, or hold a foe who can be cut down. */
  private canPush(a: number, b: number) { const g = this.g, f = g.s.town!.flags ?? {}, id = g.s.town!.id, p = g.personAt(a, b); if (p) return p.kind === 'beast' || (p.kind === 'guard' && g.s.town!.hostile && p.cast !== 'mantor'); /* nobody cuts down Mantor: walk round him */ if (id === W.RIVER_TOMB) return a === 80 && b === 129 && !f.gate && Q.holds(g.s.quest, Q.EMERALD); if (id === W.TWILIGHT_TOMB) return b === 10 && a >= 94 && a <= 96 && !f.flame && Q.holds(g.s.quest, Q.FLAME); return false; }
  private leave() {
    const g = this.g, s = g.s, m = g.townDef!.map, rule = g.rules, key = `${s.town!.id},out`;
    if (this.way && this.wayTo === key && this.way.length && Math.abs(this.way[0][0] - s.x) + Math.abs(this.way[0][1] - s.y) === 1 && (g.townOpen(...this.way[0]) || this.canPush(...this.way[0]) || (this.way.length === 1 && !!rule?.out))) { const [a, b] = this.way.shift()!; this.spend('step'); if (g.step(DIRS.findIndex(([i, j]) => s.x + i === a && s.y + j === b)) !== 'moved') this.way = null; return; } let best: Spot[] | null = null, out = -1; const free = (a: number, b: number) => (g.townOpen(a, b) || this.canPush(a, b)) && !rule?.out?.(g, a, b);
    const try_ = (x: number, y: number, d: number) => { if (Math.abs(x - s.x) + Math.abs(y - s.y) > (best?.length ?? 1e9)) return; const p = W.findPath(m.w, m.h, s.x, s.y, x, y, free, 1e6); if (p && (!best || p.length < best.length)) { best = p; out = d; } };
    if (rule?.out) { for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (rule.out(g, x, y)) try_(x, y, -1); } else for (let i = 0; i < Math.max(m.w, m.h); i++) for (const [x, y, d] of [[i, 0, 0], [m.w - 1, i, 1], [i, m.h - 1, 2], [0, i, 3]]) if (W.inside(m, x, y) && ((x === s.x && y === s.y) || g.townOpen(x, y))) try_(x, y, d);
    this.spend('step'); if (!best) { this.stuck += 3; g.wait(); return; } if (!(best as Spot[]).length) { g.step(out >= 0 ? out : [0, 1, 2, 3].find((d) => g.townOpen(s.x + DIRS[d][0], s.y + DIRS[d][1]) || rule?.out?.(g, s.x + DIRS[d][0], s.y + DIRS[d][1])) ?? 0); this.way = null; return; } this.way = (best as Spot[]).slice(1); this.wayTo = key; const [x, y] = (best as Spot[])[0]; g.step(DIRS.findIndex(([a, b]) => s.x + a === x && s.y + b === y));
  }
  private town() {
    const g = this.g, s = g.s, h = s.hero, id = s.town!.id, kind = g.townDef!.kind;
    if (this.mend(0.4)) return;
    if (kind === 'conclave' && g.here?.title === 'Inside the circle') return this.conclave(); // nothing else matters now
    if (kind === 'tomb' && h.spells[1] && g.targets(4).some((t) => t.p.kind === 'beast')) { this.spend('blow'); g.cast(1); return; }
    if (kind === 'tomb' && !h.spells[1] && h.hp < 900 && g.targets(4).some((t) => t.p.kind === 'beast') && this.bleed(0, 60)) { this.spend('blow'); return; }
    if (s.town!.hostile || kind === 'tomb') { const t = g.targets()[0]; if (t && (t.p.kind === 'guard' || t.p.kind === 'beast' || (t.p.cast === 'mantor' && kind !== 'conclave')) && !(kind === 'conclave' && t.p.cast === 'mantor')) { this.spend('blow'); const far = g.targets(6)[0]; if (h.spells[1]) g.cast(1); else g.townStrike(t.p); void far; return; } }
    if (kind === 'castle') return this.castle(); if (kind === 'cathedral') return this.church(id); if (kind === 'tomb') return this.tomb(id); if (kind === 'fortress') return this.fortress(); if (kind === 'conclave') return this.conclave();
    const mantor = s.town!.people.find((p) => p.cast === 'mantor'); if (mantor) { if (!this.goTo(mantor.x, mantor.y)) { this.stuck += 2; g.wait(); } return; }
    if (s.town!.hostile || !this.shops(id).length) { this.errand = null; return this.leave(); }
    const cap = this.cap(), todo: [number, () => void][] = []; // shop type, and what to do at its counter
    const w = this.wants(id); if (h.food < (this.deep() ? 450 : h.gold > 150 ? 200 : 60) && h.gold > 10) todo.push([6, () => g.buyFood(Math.ceil(Math.min(((this.deep() ? 500 : 250) - h.food) / R.foodPerGold(h), h.gold * (h.gold > 90 ? 0.6 : 0.8))))]); if (h.hp < (this.last() ? cap * 0.97 : Math.max(100, cap * (h.gold > 200 ? 0.8 : 0.4))) && h.gold > 40 && this.shops(id).some((q) => q.type === 18)) todo.push([18, () => g.buyHealing(Math.ceil(Math.min(cap * (h.gold > 200 ? 1 : 0.6) - h.hp, h.gold - 20)))]);
    if (w) todo.unshift([w.type, () => { g.buy(w.slot); if (w.type !== 1) this.note(`bought ${w.type === 3 ? R.ARMORS[w.slot] : w.type === 2 ? R.WEAPONS[w.slot] : 'rope'}`); else if (h.spells[w.slot] === this.magic(w.slot)) this.note(`has ${h.spells[w.slot]} ${R.SPELLS[w.slot]}s`); }]);
    if (this.errand?.why === 'casino' && this.errand.id === id && h.gold >= 10 && h.gold < (this.last() ? cap + 2000 : 2500)) { todo.length = 0; this.bought = 0; todo.push([11, () => { this.spend('dice'); const bet = Math.min(R.MAX_BET, Math.max(5, Math.trunc(h.gold / 6))); g.settle(bet, R.squaresPay(3, R.rollBall(g.r).at(-1)!)); }]); }
    const e = this.errand; if (e && (e.why === 'crossing' || e.why === 'travel') && e.id === id) { const q = this.shops(id).find((a) => a.type === 4); if (q) { const mod = W.TOWNS[id].mod; if (e.why === 'travel' && !h.rope && q.stock![0] <= h.rank) todo.unshift([4, () => g.buy(0)]); else if (q.stock![5] <= h.rank && h.gold >= R.goodsPrice(5, mod)) todo.unshift([4, () => { g.buy(5); this.errand = null; this.note('bought an eagle'); }]); else if (q.stock![4] <= h.rank && h.gold >= R.goodsPrice(4, mod)) todo.unshift([4, () => { g.buy(4); this.errand = null; this.note('bought a boat'); }]); } }
    const key = `${id}:${h.day >> 2}`; if (this.bought > 20) { todo.length = 0; } void key;
    if (!todo.length) { this.bought = 0; if (this.errand?.id === id) this.errand = null; return this.leave(); }
    const [type, act] = todo[0], q = this.shops(id).find((a) => a.type === type)!;
    if (g.shop && g.townDef!.shops.indexOf(g.shop) === W.TOWNS[id].shops.indexOf(q)) { if (type !== 11 || this.rolling !== s.town) this.spend('shop'); this.rolling = type === 11 ? s.town : null; /* the bet stays for the next roll, so only the first is a visit to a counter */ this.bought++; const had = JSON.stringify(h); act(); if (JSON.stringify(h) === had) { this.bought = 99; this.errand = null; } return; }
    let best: Spot | null = null, n = 1e9; const m = g.townDef!.map; for (let y = q.y1; y <= q.y2; y++) for (let x = q.x1; x <= q.x2; x++) if (g.townOpen(x, y)) { const p = W.findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => g.open(a, b)); if (p && p.length < n) { n = p.length; best = [x, y]; } }
    if (!best || !this.goTo(...best)) { this.stuck += 2; g.wait(); }
  }
  private inRect(x1: number, y1: number, x2: number, y2: number) { const s = this.g.s; return s.x >= x1 && s.x <= x2 && s.y >= y1 && s.y <= y2; }
  /** Stand beside a thing and open it. */
  private openAt(x: number, y: number): boolean {
    const g = this.g, s = g.s, d = DIRS.findIndex(([a, b]) => (s.x + a === x || (s.x + a === x + 1 && g.cell(x + 1, y) !== g.cell(x, y) && !!g.rules)) && s.y + b === y && true); if (d >= 0) { this.spend('step'); if (s.dir !== d) g.step(d); if (g.ahead) { g.take(); return true; } }
    return this.goTo(x, y);
  }
  private castle() {
    const g = this.g, s = g.s, q = s.quest, has = (i: number) => Q.holds(q, i), go = (x: number, y: number) => { if (!this.goTo(x, y)) { this.stuck += 2; g.wait(); } };
    if (s.town!.hostile) { this.errand = null; return this.leave(); }
    const ready = Q.vision(structuredClone(s.hero), structuredClone(q)).rose;
    if (ready) { if (g.room === 'visions') { g.vision(); return; } return go(39, 33); }
    const need = (q.stage === 1 && !has(Q.EMERALD) && !has(Q.WAND)) || (q.stage === 2 && !has(Q.COPPER) && has(Q.BRASS) && !has(Q.ORB));
    if (need && s.hero.spells[1] < this.magic(1) * 0.6 && s.hero.gold > 900 && this.nearest((id) => this.wants(id)?.type === 1)) { this.errand = null; return this.leave(); } // the chest asks for Fireballs: fetch some first
    if (need) { const m = g.townDef!.map; let best: Spot | null = null, n = 1e9; if (s.hero.hp < 0.5 * Math.min(900, R.hpCap(s.hero.rank)) && s.hero.gold > 100) { this.errand = null; return this.leave(); } for (let i = 0; i < m.cells.length; i++) if (g.cell(i % m.w, (i / m.w) | 0) === 74) { const x = i % m.w, y = (i / m.w) | 0, p = W.findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => g.open(a, b), 1e6); if (p && p.length < n) { n = p.length; best = [x, y]; } } if (best) { this.openAt(...(best as Spot)); return; } this.stuck += 2; }
    if (q.stage === 2 && has(Q.BRASS) && has(Q.COPPER) && !has(Q.ORB)) { if (g.ahead?.kind === 'orb') { g.take(); return; } return go(3, 29); }
    this.errand = null; this.leave();
  }
  private church(id: number) {
    const g = this.g, s = g.s, h = s.hero, q = s.quest, has = (i: number) => Q.holds(q, i); if (s.town!.hostile) { this.errand = null; return this.leave(); }
    const holy = ({ 13: [10, 18], 14: [5, 5], 15: [17, 5], 25: [14, 19] } as Record<number, Spot>)[id], relic = ({ 14: Q.CHALICE, 15: Q.HORN, 25: Q.GOBLET } as Record<number, number>)[id];
    if (has(Q.AMULET) && this.prayed !== s.town) { const w = g.here, buy = w?.who === 'holyone' ? w.choices.filter((c) => c.go && !c.off).at(-1) : null; if ((relic !== undefined && has(relic)) || (h.gold > 350 && q.bread < 6 && !(w?.who === 'holyone' && !buy))) { if (buy) { this.spend('shop'); buy.go!(g); return; } if (w?.who !== 'holyone' && this.goTo(...holy)) return; } if (w?.who === 'holyone' || h.gold > 350) this.prayed = s.town; }
    const down = id === W.RIVERCREST ? this.river() !== null : id === W.TWILIGHT ? (q.stage === 4 && !q.been.includes(30) && has(Q.ONYX)) || (has(Q.ONYX) && has(Q.FLAME) && !has(Q.BLACK) && q.stage < 7) : false;
    if (down && h.hp < 0.4 * Math.min(900, R.hpCap(h.rank)) && h.gold > 60) { this.errand = null; return this.leave(); } // up from the tomb wounded: out to a healer, not up and down the stairs until the food is gone
    if (down) { /* `plan` has been to a healer first, if there was the money */ const [x, y] = id === W.RIVERCREST ? [18, 3] : [8, 20]; if (!this.goTo(x, y)) { this.stuck += 2; g.wait(); } return; }
    this.errand = null; this.leave();
  }
  /** What Rivercrest Tomb is wanted for now. */
  private river(): 'wand' | 'moral' | 'send' | null { const q = this.g.s.quest, has = (i: number) => Q.holds(q, i); if (q.stage === 1 && has(Q.EMERALD) && !has(Q.WAND)) return 'wand'; if (q.stage === 2 && !has(Q.BRASS) && !has(Q.ORB)) return 'moral'; if (q.stage >= 3 && q.stage < 7 && !has(Q.BLACK) && has(Q.ORB) && this.g.s.riding !== 1 && !(this.g.s.parked[1] && !this.g.s.parked[1].land) && W.whereIs(this.goal())!.land !== undefined && ![W.CASTLE, W.SEACREST].includes(this.wantFar())) return 'send'; return null; }
  private wantFar() { const s = this.g.s, was = s.land; s.land = 1; const id = this.goal(); s.land = was; return id; }
  private tomb(id: number) {
    const g = this.g, s = g.s, h = s.hero, q = s.quest, f = s.town!.flags ?? {}, has = (i: number) => Q.holds(q, i), go = (x: number, y: number) => { if (!this.goTo(x, y)) { this.stuck += 2; g.wait(); } }; this.mark(`tomb ${id}`);
    const near = s.town!.people.filter((p) => p.beast !== undefined && Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) === 1); if (near.length && !g.targets()[0]) { this.spend('blow'); g.wait(); return; } // let the one on the corner come round
    if (h.hp < 0.25 * Math.min(900, R.hpCap(h.rank)) && !this.pressing()) { this.errand = null; return this.leave(); }
    if (id === W.RIVER_TOMB) {
      const why = this.river(); if (!has(Q.AMULET) && !this.shut.has('amulet')) { if (this.openAt(12, 8)) return; this.shut.add('amulet'); }
      if (why === 'wand') { if (!this.openAt(90, 147)) { this.stuck += 2; g.wait(); } return; }
      if (why === 'moral' || why === 'send') { if (!f.paid) { const w = g.here; if (w?.who === 'blindpriest') { const c = w.choices.find((a) => a.main && !a.off); if (c) { this.spend('shop'); c.go!(g); return; } this.note('cannot pay the blind priest'); this.shut.add('priest'); this.errand = null; return this.leave(); } return go(90, 3); } if (g.here?.who === 'morle' && why === 'send') { this.spend('think'); g.here.choices[0].go!(g); this.errand = null; return; } return go(112, 22); }
    } else { if (has(Q.ONYX) && has(Q.FLAME) && !has(Q.BLACK)) { if (!this.openAt(13, 155)) { this.stuck += 2; g.wait(); } return; } }
    this.errand = null; this.leave();
  }
  private pressing() { return false; }
  private fortress() {
    const g = this.g, s = g.s, q = s.quest, has = (i: number) => Q.holds(q, i), go = (x: number, y: number) => { if (!this.goTo(x, y)) { this.stuck += 2; this.note(`no way to ${x},${y}`); g.wait(); } };
    if (s.hero.hp < 0.2 * Math.min(900, R.hpCap(s.hero.rank))) { this.errand = null; return this.leave(); }
    const opal = has(Q.OPAL), chest = !opal && !has(Q.FLAME) && (!has(Q.SAPPHIRE) ? [7, 21] : !has(Q.RUBY) ? [38, 38] : null) as Spot | null; if (chest) { if (!this.openAt(...chest)) { this.stuck += 2; g.wait(); } return; }
    if (!has(Q.FLAME)) { if (g.ahead?.kind === 'flame') { g.take(); return; } if (!this.openAt(37, 12)) { this.stuck += 2; g.wait(); } return; }
    if (!opal && has(Q.AGATE) && has(Q.RUBY)) { const w = g.here; if (w?.who === 'kelfar') { this.spend('think'); w.choices[0]?.go?.(g); return; } return go(16, 11); }
    this.errand = null; this.leave();
  }
  private conclave() {
    const g = this.g; this.mark('the Conclave'); if (g.s.hero.hp < 350 && !this.last() && this.mend(0.39)) return; const w = g.here; if (w?.title === 'Inside the circle') { this.spend('think'); w.choices[0].go!(g); this.mark('THE END'); this.done = 'finished the game'; return; }
    if (!this.goTo(36, 13)) { this.stuck += 2; g.wait(); }
  }

  // ---- the dungeons --------------------------------------------------------------------------------------------------
  private peered = new Set<string>();
  private delve() {
    const g = this.g, s = g.s, h = s.hero, d = s.delve!, q = s.quest; this.spend('delve'); if (this.mend(0.35)) return;
    const beside = [0, 1, 2, 3].filter((w) => D.mobAt(d, d.x + DIRS[w][0], d.y + DIRS[w][1]) && D.wallAt(d, d.x, d.y, w) !== 1); if (beside.length) { if (!D.inSight(g, 1)) { D.turn(g, ((beside[0] - d.dir + 5) & 3) - 1); return; } this.spend('blow'); if (h.spells[1] && h.hp < 300) D.cast(g, 1); else D.strike(g); return; }
    if (D.treasure(g)) { D.open(g); return; }
    const deep = d.id === 27, want = deep ? 'pit' : [[2, Q.SCROLL], [3, Q.GOBLET], [5, Q.AGATE], [7, Q.ONYX]].find(([, i]) => !Q.holds(q, i) && !(i === Q.AGATE && Q.holds(q, Q.OPAL)) && !(i === Q.GOBLET && q.worthy.includes(W.TWILIGHT))), poor = this.errand?.why === 'gold' && h.gold < 3300;
    const cap = Math.min(900, R.hpCap(h.rank)), flee = !deep && (h.hp < cap * 0.2 || h.food < 15) /* no way back up out of the Dungeon of Despair */, goal = (l: number, x: number, y: number) => { const c = D.cellAt(d, x, y, l); if (flee) return c === D.URN && l === d.level || (!l && c === D.UP); if (want === 'pit') return l === 7 && c === D.PIT; if (want) return c === D.CHEST && l === (want as number[])[0]; return poor ? c === D.CHEST : !l && c === D.UP; };
    if (!want && !poor && d.level === 0 && D.cellAt(d, d.x, d.y) === D.UP) { D.climb(g); if (!s.delve) this.errand = null; return; } if (flee && d.level === 0 && D.cellAt(d, d.x, d.y) === D.UP) { D.climb(g); this.errand = null; return; }
    if (want === 'pit' && goal(d.level, d.x, d.y)) { D.climb(g); return; }
    // breadth first through squares, ladders, holes and pits
    const id = (l: number, x: number, y: number) => l * 256 + y * 16 + x, from = new Map<number, number>([[id(d.level, d.x, d.y), -1]]), todo: number[] = [id(d.level, d.x, d.y)]; let end = -1;
    for (const at of todo) { const l = at >> 8, y = (at >> 4) & 15, x = at & 15; if (at !== todo[0] && goal(l, x, y)) { end = at; break; } const add = (n: number) => { if (!from.has(n)) { from.set(n, at); todo.push(n); } }, c = D.cellAt(d, x, y, l); for (let w = 0; w < 4; w++) if (D.wallAt(d, x, y, w, l) !== 1 && D.cellAt(d, x + DIRS[w][0], y + DIRS[w][1], l) !== D.ROCK) { const k = D.cellAt(d, x + DIRS[w][0], y + DIRS[w][1], l); if (k === 4) { if (l < 7) add(id(l + 1, x + DIRS[w][0], y + DIRS[w][1])); } else add(id(l, x + DIRS[w][0], y + DIRS[w][1])); } if (l && (c === D.UP || (c === D.HOLE && h.rope))) add(id(l - 1, x, y)); if (l < 7 && (c === D.DOWN || c === D.PIT)) add(id(l + 1, x, y)); }
    if (end < 0) { if (this.errand?.why === 'gold') this.errand = null; this.stuck += 5; this.note(`no way on in the dungeon, wanting ${want}`); D.rest(g); return; } let n = end; while (from.get(n) !== todo[0]) n = from.get(n)!; const nl = n >> 8, ny = (n >> 4) & 15, nx = n & 15;
    if (nx === d.x && ny === d.y) { D.climb(g); if (!s.delve) this.errand = null; return; } void nl; const w = DIRS.findIndex(([a, b]) => d.x + a === nx && d.y + b === ny); if (w !== d.dir) { D.turn(g, ((w - d.dir + 5) & 3) - 1); return; }
    const spot = `${d.id}:${d.level}:`, seen = spot + (d.y * 16 + d.x) + ':' + d.dir; if (!this.peered.has(seen)) { for (let i = 0; i < 4; i++) this.peered.add(spot + ((d.y + DIRS[d.dir][1] * i) * 16 + d.x + DIRS[d.dir][0] * i) + ':' + d.dir); D.examine(g); return; } // look before you walk
    D.forward(g);
  }
}
import { DATA } from '../src/data.ts';
const wheel = (id: number) => (W.TOWNS[id]?.shops ?? []).some((q) => q.type === 11 && !!(q.games! & 2));
const R_str = (m: number) => DATA.monsters.str[m];
