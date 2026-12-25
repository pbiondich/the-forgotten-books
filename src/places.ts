// The cathedrals and the tombs beneath them: who is there, what may be done, and what comes at you in the dark.
// Read from the original (docs/original-endgame.md) unless a line says it is invented. Each place answers through a few hooks
// that the game calls, so a new place is one more entry in RULES.
import type { Who } from './cast.ts';
import * as R from './rules.ts';
import * as Q from './story.ts';
import { terms } from './ease.ts';
import { look, sightOf } from './sight.ts';
import { LAIRS, TOMB_CREATURES, WORDS } from './words.ts';
import { DOOR_EW, DOOR_NS, RIVERCREST, RIVER_TOMB, TWILIGHT, TWILIGHT_TOMB, tileAt, type Zone } from './world.ts';
import type { Game, Person } from './game.ts';
import { fortress } from './fortress.ts';
import { guideOf, journal, knows } from './rumours.ts';
import { conclave } from './conclave.ts';

/** Something in front of you that you could open or take. `ask` is put to the player first. */
export interface Ahead { kind: string; x: number; y: number; label: string; ask?: { text: string; yes: string } }
export interface Choice { label: string; go?: (g: Game) => void; walk?: readonly [number, number]; note?: string; off?: boolean; main?: boolean }
/** What the side panel says where you stand. */
export interface Here { who?: Who; title: string; text: string; choices: Choice[]; chart?: boolean; brave?: boolean /* say it even while the guards are after you */ }
export interface PlaceRules {
  gate?(g: Game): string | null; // why you may not come in, or null
  enter?(g: Game): void; // the visit has begun and the original's people are standing where its map puts them
  wake?(g: Game): void; // a saved game has been opened here
  cell?(g: Game, x: number, y: number, t: number): number; // what a square shows now, given what the map says
  bar?(g: Game, x: number, y: number): boolean; // true refuses the step, having said why
  out?(g: Game, x: number, y: number): boolean; // a square that counts as leaving
  step?(g: Game): boolean; // you have arrived on a square; true ends a planned walk
  turn?(g: Game): boolean; // everyone else's turn; true if that is all of it
  known?(g: Game, x: number, y: number): boolean; // may a planned walk pass here
  ahead?(g: Game, x: number, y: number, t: number): Ahead | null;
  open?(g: Game, a: Ahead): void;
  here?(g: Game): Here | null;
  struck?(g: Game, p: Person): boolean; // you have struck at someone; true if the blow comes to nothing, having said why
  hush?(g: Game, spell: number): boolean; // true if a spell cannot work here, having said why
  pace?: (g: Game) => number; // travel points to a step; 1 if left out
  guards?: { hp: (r: R.Rand) => number; extra: number };
  alarm?: string;
}
const within = (g: Game, z: Zone) => g.s.x >= z[0] && g.s.x <= z[2] && g.s.y >= z[1] && g.s.y <= z[3];
const key = (x: number, y: number) => y * 256 + x;
const flags = (g: Game) => (g.s.town!.flags ??= {});
const scene = (g: Game, who: Who | 'moral' | null, title: string, text: string) => g.events.push({ e: 'scene', who, title, text });

// ---- the cathedrals -----------------------------------------------------------------------------------------
interface Church { gift: Zone; field: readonly [number, number]; holy: Zone; stand: readonly [number, number]; front: readonly [number, number]; relic: number | null; price: number; bonus: number; purse: number; crypt?: { at: Zone; to: number; key?: number } }
const CHURCH: Record<number, Church> = {
  13: { gift: [11, 8, 14, 13], field: [12, 21], holy: [8, 17, 11, 18], stand: [10, 18], front: [13, 10], relic: null, price: 100, bonus: 0, purse: 1200 },
  14: { gift: [9, 3, 15, 5], field: [8, 6], holy: [2, 4, 7, 5], stand: [5, 5], front: [12, 5], relic: Q.CHALICE, price: 90, bonus: 2, purse: 1400, crypt: { at: [18, 3, 19, 4], to: RIVER_TOMB } },
  15: { gift: [7, 4, 13, 7], field: [18, 8], holy: [15, 4, 20, 5], stand: [17, 5], front: [11, 5], relic: Q.HORN, price: 80, bonus: 4, purse: 1500 },
  25: { gift: [7, 8, 10, 13], field: [11, 20], holy: [12, 18, 17, 19], stand: [14, 19], front: [9, 10], relic: Q.GOBLET, price: 70, bonus: 8, purse: 2000, crypt: { at: [8, 20, 9, 21], to: TWILIGHT_TOMB, key: Q.ONYX } },
};
const guardDoor = (t: number) => t >= 50 && t <= 54;
/** How many loaves the Holy One will sell you now. */
export function loaves(g: Game): number { const c = CHURCH[g.s.town!.id], h = g.s.hero, w = g.s.quest.worthy.includes(g.s.town!.id); return Math.max(0, Math.min(99 - g.s.quest.bread, Math.trunc((R.hpCap(h.rank) - h.hp) / 100) + (w ? c.bonus : 0) - (flags(g).sold ?? 0))); }
function church(id: number): PlaceRules {
  const c = CHURCH[id], inn = (z: Zone, x: number, y: number) => x >= z[0] && x <= z[2] && y >= z[1] && y <= z[3];
  return {
    alarm: 'The doors of the guard rooms burst open!', guards: { hp: R.guardHp, extra: id === TWILIGHT ? 211 : 0 },
    enter(g) { const s = g.s; s.town!.people = s.town!.people.map((p) => (p.kind === 'guard' ? p : { ...p, cast: 'priest' as Who, safe: true, still: true })); if (s.town!.hostile) flags(g).robbed = 1; },
    cell(g, x, y, t) { if (guardDoor(t) && g.s.town!.flags?.robbed) return 90; if (t >= 74 && t <= 77 && g.s.town!.taken?.includes(key(x - (t & 1), y))) return 78 + (t & 1); return t; },
    bar(g, x, y) {
      if (x === c.field[0] && y === c.field[1] && !Q.holds(g.s.quest, Q.AMULET)) { g.say('A strange force repels you.', 'bad'); g.events.push({ e: 'fizzle' }); return true; }
      if (c.crypt?.key !== undefined && inn(c.crypt.at, x, y)) { if (!Q.holds(g.s.quest, c.crypt.key)) { g.say(WORDS.cathedral[0], 'dim'); return true; } if (!flags(g).unlocked) { flags(g).unlocked = 1; g.say(WORDS.cathedral[1], 'good'); g.events.push({ e: 'door' }); } }
      if (c.crypt && inn(c.crypt.at, x, y) && g.warned(c.crypt.to)) return true;
      return false;
    },
    out: (g, x, y) => tileAt(g.townDef!.map, x, y) === 92,
    step(g) {
      if (c.crypt && within(g, c.crypt.at)) { g.goBelow(c.crypt.to, g.s.x, c.crypt.at[1] > 10 ? c.crypt.at[1] - 1 : c.crypt.at[3] + 1); return true; }
      if (within(g, c.holy) && !g.s.town!.hostile && !flags(g).met) { flags(g).met = 1; bless(g, c); return true; }
      return false;
    },
    ahead(g, x, y, t) {
      if (t < 74 || t > 77) return null; const at = x - (t & 1);
      return t < 76 ? { kind: 'relic', x: at, y, label: 'Open the chest' } : { kind: 'offering', x: at, y, label: 'Rob the offering', ask: { text: 'This is what the poor were promised. Take it, and every guard in the cathedral will come for you.', yes: 'Take it' } };
    },
    open(g, a) {
      const s = g.s, t = s.town!, q = s.quest;
      if (a.kind === 'relic') { if (t.people.some((p) => p.cast === 'priest')) { g.say(`${WORDS.cathedral[10]}.`, 'dim'); return; } t.taken = [...(t.taken ?? []), key(a.x, a.y)]; g.say('Empty!', 'dim'); return; }
      const n = q.robbed < 5 ? c.purse / 2 ** q.robbed : 0, gold = Math.round(n - n / 4); q.robbed++; t.taken = [...(t.taken ?? []), key(a.x, a.y)]; g.events.push({ e: 'chest' });
      if (gold) { g.earn(gold); g.say(`You steal ${gold} gold.`, 'gold'); } else g.say('Empty! Word of you has gone round.', 'dim');
      flags(g).robbed = 1; g.alarm(); g.townTurn();
    },
    here(g) {
      const s = g.s, h = s.hero, q = s.quest, f = flags(g), amulet = Q.holds(q, Q.AMULET);
      if (within(g, c.holy)) {
        const n = loaves(g), can = Math.min(n, Math.trunc(h.gold / c.price)), worthy = q.worthy.includes(id) || c.relic === null;
        const buy = (k: number): Choice => ({ label: k === 1 ? 'One loaf' : `${k} loaves`, note: `${k * c.price} gold`, off: k > can, main: k === 1, go: (x) => sell(x, c, k) });
        return { who: 'holyone', title: 'The Holy One', text: `"The Bread of Life may ease your way." Each loaf restores 100 hit points, whenever you eat it. ${worthy ? '' : `"Until you prove yourself worthy, I can only sell ${n} ${n === 1 ? 'loaf' : 'loaves'}." Something holy is missing from this place. `}You carry ${q.bread}.`,
          choices: n ? [...new Set([1, Math.min(5, n), n])].filter((k) => k > 0).map(buy) : [{ label: 'No more bread today', off: true }] };
      }
      if (within(g, c.gift)) {
        const given = f.gift ?? 0, give = (n: number): Choice => ({ label: `${n} gold`, off: h.gold < n, main: n === 10 && given < 10, go: (x) => { if (!x.pay(n)) return; flags(x).gift = given + n; x.say(given + n >= 10 ? '"Visit the Holy One."' : '"Can you spare no more than that?"', 'gold'); } });
        return { who: 'priest', title: 'The priest', text: given >= 10 ? `"Bless you. Visit the Holy One."${amulet ? '' : ' He glances at your bare neck. "If the way will let you."'}` : given ? '"Can you spare no more than that?"' : '"Please give a donation. How much will you give?"', choices: [...(given >= 10 ? [{ label: 'To the Holy One', main: true, walk: amulet ? c.stand : c.field } as Choice] : []), give(1), give(10), give(100), { label: 'Nothing', go: (x) => x.say('"The choice is yours."', 'dim') }] };
      }
      return { title: g.townDef!.name, text: `A priest keeps the altar, and the Holy One waits in a chamber behind it.${amulet ? '' : ' Something unseen fills the chamber\'s doorway, and will not let you by.'}${c.crypt ? ' A trapdoor leads down to the tomb.' : ''}`, choices: [{ label: 'The priest', walk: c.front }, { label: 'The Holy One', walk: amulet ? c.stand : c.field }, ...(c.crypt ? [{ label: 'The tomb', walk: [c.crypt.at[0], c.crypt.at[1]] as const, main: true }] : [])] };
    },
  };
}
/** Your first words with the Holy One on a visit, and the return of a relic. */
function bless(g: Game, c: Church) {
  const q = g.s.quest, id = g.s.town!.id; if (c.relic === null || q.worthy.includes(id) || !Q.holds(q, c.relic)) return;
  Q.loses(q, c.relic); q.worthy.push(id); g.events.push({ e: 'prize' }); g.say(`You give back the ${Q.ITEMS[c.relic].name}.`, 'gold');
  scene(g, 'holyone', 'The Holy One', `${WORDS.cathedral[2]} ${Q.ITEMS[c.relic].name}.\n${WORDS.cathedral[3]}\nThe Bread of Life may ease your way. I will sell you ${c.bonus} loaves more than before, at ${c.price} gold each.`);
}
function sell(g: Game, c: Church, n: number) { n = Math.min(n, loaves(g)); if (n < 1 || !g.pay(n * c.price)) return; const f = flags(g); f.sold = (f.sold ?? 0) + n; g.s.quest.bread += n; Q.gives(g.s.quest, Q.BREAD); g.say(`You buy ${n} ${n === 1 ? 'loaf' : 'loaves'} of the Bread of Life.`, 'good'); g.events.push({ e: 'prize' }); }

// ---- the tombs -----------------------------------------------------------------------------------------------
const wall = (t: number) => t < 29; // rock; everything between this and the floor is furniture you can see over
const isDoor = (t: number) => t === DOOR_NS || t === DOOR_EW;
const FLOOR = (x: number, y: number) => 87 + ((x + y) & 1);
/** Rivercrest: the blind priest's back way, and the gate of the Inner Sanctum. */
const BEYOND = (x: number, y: number) => (y === 3 && x >= 91 && x <= 95) || (y === 4 && x >= 88 && x <= 95), GATE = [80, 129] as const;
/** Twilight: the hall where only the Eternal Flame burns. */
const DARK = (x: number, y: number) => y === 10 && x >= 94 && x <= 96;
const MORAL: Zone = [111, 21, 113, 23], BLIND: Zone = [89, 2, 91, 4], GHOST: Zone = [90, 98, 92, 100];
/** The treasures that are not what their chest looks like: square, item. */
const HOARD: Record<number, readonly (readonly [number, number, number | 'first' | 'never'])[]> = {
  [RIVER_TOMB]: [[12, 8, Q.AMULET], [90, 147, Q.WAND], [191, 59, 'first']], [TWILIGHT_TOMB]: [[13, 155, Q.BLACK], [158, 75, Q.CHALICE], [25, 133, 'never']],
};
const spent = (q: Q.Quest, item: number) => Q.holds(q, item) || (item === Q.CHALICE && q.worthy.includes(RIVERCREST)) || (item === Q.WAND && q.stage > 1) || (item === Q.BLACK && q.stage > 6);
const first = (q: Q.Quest) => [Q.AMULET, Q.WAND, Q.CHALICE].find((i) => !spent(q, i));
const beasts = (g: Game) => g.s.town!.people.filter((p) => p.beast !== undefined).length;
export const beastName = (p: Person) => TOMB_CREATURES[p.beast ?? 0][0];
function spawn(g: Game, x: number, y: number, still: boolean): boolean {
  const s = g.s, dusk = s.town!.id === TWILIGHT_TOMB; x += g.r() & 1; y += g.r() & 1; const m = g.townDef!.map; if (g.cell(x, y) < m.walk || isDoor(g.cell(x, y)) || g.personAt(x, y) || (x === s.x && y === s.y)) return false;
  const k = g.r() % 8, base = TOMB_CREATURES[k][2] + (dusk ? 50 : 0), hp = base + (g.r() % base), id = 100000 + (s.town!.flags!.born = (s.town!.flags!.born ?? 0) + 1);
  s.town!.people.push({ id, kind: 'beast', beast: k, tile: 48 + k, x, y, hp, max: hp, under: 0, still }); return true;
}
/** Steps to the hero for every square near enough to matter, going round corners but not through walls. */
export function scent(g: Game, far: number): Map<number, number> {
  const s = g.s, m = g.townDef!.map, d = new Map([[key(s.x, s.y), 0]]), queue: [number, number][] = [[s.x, s.y]];
  for (const [x, y] of queue) { const n = d.get(key(x, y))! + 1; if (n > far) break; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + i, b = y + j; if (d.has(key(a, b)) || g.cell(a, b) < m.walk) continue; d.set(key(a, b), n); queue.push([a, b]); } }
  return d;
}
const see = (g: Game) => look(g, (x, y) => wall(g.cell(x, y)), (x, y) => isDoor(g.cell(x, y)));
/** A weapon or suit no better than a chest here would hold. */
function gear(g: Game, kind: 'weapon' | 'armor') { const h = g.s.hero, own = kind === 'weapon' ? h.weapons : h.armors, best = own.reduce((b, n, i) => (n ? i : b), 0), i = g.r() % (Math.min(own.length - 1, best + 1) + 1); own[i]++; g.say(`${kind === 'weapon' ? WORDS.rivercrestTomb[20] : WORDS.rivercrestTomb[21]} ${(kind === 'weapon' ? R.WEAPONS : R.ARMORS)[i]}.`, 'good'); g.events.push({ e: 'prize' }); }
function tomb(id: number): PlaceRules {
  const dusk = id === TWILIGHT_TOMB, hoard = HOARD[id];
  return {
    wake: (g) => { see(g); },
    pace: (g) => terms(g.s).pace,
    enter(g) {
      const s = g.s, q = s.quest, t = s.town!, f = flags(g);
      t.people = t.people.filter((p) => !(p.tile === 82 && (q.stage > 6 || Q.holds(q, Q.BLACK)))).map((p) => ({ ...p, safe: true, still: true, cast: (p.tile === 82 ? 'morle' : p.tile === 83 ? 'blindpriest' : 'ghost') as Who }));
      for (const [x, y, what] of hoard) if (what === 'never' || (what === 'first' ? first(q) === undefined : spent(q, what))) (t.taken ??= []).push(-key(x, y)); // minus: not there at all
      if (!dusk && q.alms && terms(s).soft) { f.paid = f.blind = 1; const old = t.people.find((p) => p.cast === 'blindpriest'); if (old) old.y = 4; } // INVENTED, on the Gentler setting: he asks only once
      f.born = 0; const lairs = LAIRS[id]; let n = 0; for (const [x, y] of shuffle(g, lairs.still)) if (n < 11 && spawn(g, x, y, true)) n++; n = 0; for (const [x, y] of shuffle(g, lairs.hunt)) if (n < 21 && spawn(g, x, y, false)) n++;
      see(g);
    },
    cell(g, x, y, t) {
      const v = g.s.town!, f = v.flags;
      if (dusk ? DARK(x, y) && !f?.flame : BEYOND(x, y) && !f?.paid) return dusk && x === 96 ? 60 : 0;
      if (!dusk && x === GATE[0] && Math.abs(y - GATE[1]) < 2) return y === GATE[1] && f?.gate ? FLOOR(x, y) : t;
      if (t === 60) return FLOOR(x, y);
      if ((t >= 29 && t <= 32) || (t >= 74 && t <= 77)) { const left = t === 75 || t === 77 || t === 32 ? x - 1 : x; if (v.taken?.includes(-key(left, y))) return FLOOR(x, y); if (v.taken?.includes(key(left, y))) return t === 29 ? 36 : t === 30 ? 39 : t < 33 ? t + 6 : 78 + (t & 1); }
      return t;
    },
    bar(g, x, y) {
      const s = g.s, q = s.quest;
      if (dusk && DARK(x, y) && !flags(g).flame) {
        if (!Q.holds(q, Q.FLAME)) { scene(g, null, 'The dark hall', `${WORDS.twilightTomb[10].replace('\n\n you', '\nYou')}`); return true; }
        flags(g).flame = 1; g.say(WORDS.twilightTomb[11], 'gold'); g.events.push({ e: 'wonder', what: 'kindle', x: s.x, y: s.y }); see(g); return true;
      }
      if (!dusk && x === GATE[0] && y === GATE[1] && !flags(g).gate) {
        if (!Q.holds(q, Q.EMERALD)) { g.say('A gate of green stone. The lock is emerald, and you have nothing to fit it.', 'dim'); return true; }
        flags(g).gate = 1; g.say('The Emerald Key turns, and the green stone slides away.', 'good'); g.say(WORDS.rivercrestTomb[19], 'gold'); g.events.push({ e: 'door' }); see(g); return true;
      }
      return false;
    },
    out: (g, x, y) => { const t = tileAt(g.townDef!.map, x, y); return t === 92 || t === 93; },
    known: (g, x, y) => !!sightOf(g)?.seen[y * g.townDef!.map.w + x],
    step(g) {
      const q = g.s.quest, before = sightOf(g), was = before && beasts(g) ? near(g) : 0; see(g);
      if (!dusk && within(g, MORAL) && !flags(g).moral && g.s.town!.people.some((p) => p.cast === 'morle')) { flags(g).moral = 1; moral(g); return true; }
      if (!dusk && within(g, BLIND) && !flags(g).blind) { flags(g).blind = 1; if (!flags(g).paid) scene(g, 'blindpriest', 'The blind priest', WORDS.rivercrestTomb[10].replace('He turns', '\nHe turns').replace('\nThere', '\nThere')); return true; }
      if (!dusk && within(g, GHOST) && !flags(g).ghost && g.s.town!.people.some((p) => p.cast === 'ghost')) { flags(g).ghost = 1; scene(g, 'ghost', 'The gnarled old man', WORDS.rivercrestTomb[24]); return true; }
      return near(g) > was || (q.stage < 0); // something has come into view: stop and look
    },
    turn(g) {
      const s = g.s, t = s.town!, h = s.hero;
      if (t.frozen > 0) { t.frozen--; if (!t.frozen) g.say('The creatures stir again.', 'dim'); return true; }
      const trail = scent(g, 12);
      for (const p of [...t.people]) {
        if (p.beast === undefined) continue; const dx = s.x - p.x, dy = s.y - p.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) === 1 && trail.has(key(p.x, p.y)) && trail.get(key(p.x, p.y))! <= 3) {
          p.still = false; const d = R.beastAttack(g.r, h, TOMB_CREATURES[p.beast][1]) * terms(s).force;
          if (d) { g.hurt(d); g.say(`The ${beastName(p)} hits you for ${d}.`, 'bad'); if (g.checkDeath()) return true; } else g.events.push({ e: 'foeMiss' });
        } else if (!p.still && (g.r() & 7) !== 0) {
          const at = trail.get(key(p.x, p.y)); if (at === undefined) continue;
          const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([i, j]) => [p.x + i, p.y + j]).filter(([x, y]) => (trail.get(key(x, y)) ?? 99) < at && g.free(x, y)); if (ways.length) [p.x, p.y] = ways[g.r() % ways.length];
        }
      }
      if (beasts(g) < 32 && (g.r() & 7) === 0) { const [x, y] = LAIRS[id].hunt[g.r() % LAIRS[id].hunt.length]; if (Math.abs(x - s.x) + Math.abs(y - s.y) > 24) spawn(g, x, y, false); }
      return true;
    },
    ahead(g, x, y, t) {
      const left = t === 75 || t === 77 || t === 32 ? x - 1 : x;
      if (t >= 74 && t <= 77) return { kind: 'chest', x: left, y, label: 'Open the chest' };
      if (t === 29) return { kind: 'cabinet', x, y, label: 'Search the cabinet' }; if (t === 30) return { kind: 'urn', x, y, label: 'Lift the urn' }; if (t === 31 || t === 32) return { kind: 'coffin', x: left, y, label: 'Open the coffin' };
      return null;
    },
    open(g, a) {
      const s = g.s, h = s.hero, q = s.quest, t = s.town!, r = g.r, W = WORDS.rivercrestTomb, special = hoard.find(([x, y]) => x === a.x && y === a.y);
      if (special && special[2] !== 'never') {
        const item = special[2] === 'first' ? first(q)! : special[2]; const boss = item === Q.WAND ? WARDEN : item === Q.BLACK ? GLOOM : null;
        if (boss && !flags(g).boss) { g.challenge(...boss); return; } // `bossFell` sets the flag, so running away does not win the prize
        t.taken = [...(t.taken ?? []), key(a.x, a.y)]; g.events.push({ e: 'chest' }, { e: 'prize' }); Q.gives(q, item); g.say(`${W[20]} ${Q.ITEMS[item].name}!`, 'gold'); g.townTurn(); return;
      }
      t.taken = [...(t.taken ?? []), key(a.x, a.y)]; g.events.push({ e: 'chest' });
      if (a.kind === 'chest') { const n = 10 * ((r() & 31) + (dusk ? 9 : 5)), gold = n - (n >> 2) + (r() & 1) * 5; g.earn(gold); g.say(`You find ${gold} gold.`, 'gold'); }
      else if (a.kind === 'cabinet') { const k = r() & 7; if (k === 0) gear(g, 'weapon'); else if (k === 1) gear(g, 'armor'); else { const n = 2 * (5 + (r() & 63)); h.food = Math.min(65535, h.food + n); g.say(`You find ${n} food.`, 'good'); } }
      else if (a.kind === 'urn') {
        const k = r() & 15; if (k > 1) { const n = g.heal(dusk ? 15 * (k + 9) : 10 * (k + 7)); g.events.push({ e: 'mend', amount: n }); g.say(`${W[17]}${n}`, 'good'); }
        else { const n = dusk ? 20 * ((r() & 7) + 4) : 10 * ((r() & 7) + 2); g.hurt(n); g.say(`${W[18]}${n}`, 'bad'); if (g.checkDeath()) return; }
      } else {
        const k = r() & 7; if (k < 2) g.say('The coffin is empty.', 'dim'); else if (k < 4) { const n = 15 * (5 + (r() & 15)); h.food = Math.min(65535, h.food + n); g.say(`You find ${n} food, wrapped for a long journey.`, 'good'); } else if (k === 4) gear(g, 'weapon'); else if (k === 5) gear(g, 'armor');
        else if ((r() & 7) === 0) { const n = 10 * ((r() & 7) + 4); g.hurt(n); g.say(`${W[23]}${n}`, 'bad'); if (g.checkDeath()) return; } else { const n = g.heal(20 * ((r() & 15) + 1)); g.events.push({ e: 'mend', amount: n }); g.say(`${W[22]}${n}`, 'good'); }
      }
      g.townTurn();
    },
    here(g) {
      const s = g.s, q = s.quest, h = s.hero, f = flags(g), W = WORDS.rivercrestTomb, up: Choice = { label: 'Back to the stairs', walk: [g.townDef!.map.x, g.townDef!.map.y + 1] };
      if (!dusk && within(g, MORAL) && s.town!.people.some((p) => p.cast === 'morle')) {
        if (Q.holds(q, Q.ORB)) return { who: 'morle', title: 'Morle the Magician', text: `"${W[15]}" You will arrive on foot, and anything you ride stays in Landor.`, choices: [{ label: 'Send me there', main: true, go: (x) => x.transport() }, up] };
        return { who: 'morle', title: 'Morle the Magician', text: `"${W[16]}" It is kept in Redstone Castle, behind a brass lock and then a copper one.`, choices: [up] };
      }
      if (!dusk && within(g, BLIND)) return f.paid ? { who: 'blindpriest', title: 'The blind priest', text: `"${W[12]}"`, choices: [up] } : { who: 'blindpriest', title: 'The blind priest', text: '"There are many rewards for those who help the poor. Please give 200 gold."', choices: [{ label: 'Give 200 gold', main: true, off: h.gold < 200, go: (x) => { if (!x.pay(200)) return; flags(x).paid = 1; x.s.quest.alms = true; const old = x.s.town!.people.find((p) => p.cast === 'blindpriest'); if (old && old.x === 90 && old.y === 3) old.y = 4; /* the passage is one square wide, so he has to stand aside */ x.say(`"${W[12]}"`, 'gold'); x.events.push({ e: 'door' }); see(x); } }, { label: 'Refuse', go: (x) => x.say(`"${W[11]}"`, 'dim') }] };
      if (!dusk && within(g, GHOST) && s.town!.people.some((p) => p.cast === 'ghost')) return { who: 'ghost', title: 'The gnarled old man', text: '"Give me 500 gold and I will help you."', choices: [{ label: 'Give 500 gold', off: h.gold < 500, go: (x) => { if (!x.pay(500)) return; const old = x.s.town!.people.find((p) => p.cast === 'ghost')!; x.s.town!.people = x.s.town!.people.filter((p) => p !== old); x.say(W[25], 'bad'); x.events.push({ e: 'wonder', what: 'smoke', x: old.x, y: old.y }); } }, { label: 'Keep your gold', go: (x) => x.say('He looks through you, and says nothing.', 'dim') }] };
      const goal = journal(s), open = guideOf(s) === 'guide' || (guideOf(s) === 'journal' && knows(s, dusk ? 'black' : q.stage === 1 ? 'wand' : 'moral')); return { title: g.townDef!.name, text: goal.at && open && (dusk ? [4, 6].includes(q.stage) : [1, 2, 3].includes(q.stage)) ? `${goal.title}. ${hint(g, dusk)}` : 'Chests, urns and coffins are full again on every visit, and so are the shadows.', choices: [up], chart: true };
    },
  };
}
/** The original gives no directions at all inside; these are read from its map. */
function hint(g: Game, dusk: boolean) {
  const q = g.s.quest; if (dusk) return Q.holds(q, Q.BLACK) ? 'You have the Black Key. Climb out and take it home.' : 'The Black Key is in the far southwest, past the hall that puts out every light.';
  if (q.stage === 1) return Q.holds(q, Q.WAND) ? 'You have the Wand. Climb out and take it home.' : Q.holds(q, Q.EMERALD) ? 'The gate of the Inner Sanctum is in the middle of the south.' : 'The gate of the Inner Sanctum is in the middle of the south, but you have no key to it yet.';
  return flags(g).paid ? 'Morle the Magician has his home in the middle of the north, along the passage the blind priest opened.' : 'Morle the Magician has his home in the middle of the north. The only way there is past the blind priest, just to the west of it.';
}
function moral(g: Game) {
  const q = g.s.quest, W = WORDS.rivercrestTomb, [, ...rest] = W[13].split('\n').filter(Boolean), who = 'Morle the Magician'; // the original's card alone says Moral
  if (!Q.holds(q, Q.BRASS) && !Q.holds(q, Q.SILVER)) { Q.gives(q, Q.BRASS); g.say('Morle the Magician gives you the Brass Key.', 'gold'); g.events.push({ e: 'prize' }); scene(g, 'moral', who, `${rest.join('\n')}\n${W[14]}`); }
  else scene(g, 'moral', who, `${rest.join('\n')}\n${Q.holds(q, Q.ORB) ? W[15] : W[16]}`);
}
const near = (g: Game) => { const v = sightOf(g), m = g.townDef!.map; return v ? g.s.town!.people.filter((p) => p.beast !== undefined && v.lit[p.y * m.w + p.x]).length : 0; };
const shuffle = <T,>(g: Game, a: readonly T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = g.r() % (i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** INVENTED: what rises when you reach for the Wand of Power, and for the Black Key. */
const WARDEN: Parameters<Game['challenge']> = [{ key: 'warden', name: 'The Warden', title: 'Coiled about the Wand', says: 'The lid lifts by itself. Something has been asleep on the Wand of Power for a very long time.', set: 'tomb', glow: 'venom', size: 1.8 }, 14, 1, 130];
/** It strikes by the rule of the tombs (`might`), so that a scene the original does not have costs no more than one of the creatures about it. */
const GLOOM: Parameters<Game['challenge']> = [{ key: 'gloom', might: 300, name: 'The Gloom', title: 'What put out the torches', says: 'The dark of the hall gathers itself together over the Black Key, and opens its eyes.', set: 'tomb', glow: 'shadow', size: 1.9, figure: ['isle', 57, 58] }, 38, 1, 220];

export const RULES: Record<number, PlaceRules> = { 13: church(13), 14: church(14), 15: church(15), 25: church(25), [RIVER_TOMB]: tomb(RIVER_TOMB), [TWILIGHT_TOMB]: tomb(TWILIGHT_TOMB), 28: fortress, 31: conclave };
