// Listens to the game and decides what should be heard: which theme, what surrounds you, and the
// sound of each thing that happens. Nothing here changes the game.
import type { Event, Fight, Game } from '../game.ts';
import { FIELD, FOREST, MOUNTAIN, SWAMP, TOWN, WATER } from '../rules.ts';
import { ENTRANCES, inside, isleTerrain, tileAt } from '../world.ts';
import { look, type Deed } from '../dungeon.ts';
import { sound, type Air, type Cry, type Cue, type Fx, type Ground } from '../sound.ts';

/** Themes for the places you walk into, by the number the original gives them. Towns not named here get the town dance. */
export const PLACE_CUE: Record<number, Cue> = { 13: 'cathedral', 14: 'cathedral', 15: 'cathedral', 25: 'cathedral', 16: 'castle', 26: 'dungeon', 27: 'dungeon', 28: 'fortress', 29: 'tomb', 30: 'tomb', 31: 'vision' };
/** Towns that lie in ruins. */ export const RUINED = new Set<number>([110, 112]);
export interface Moment { covered: 'title' | 'dead' | 'notes' | string | null; talk: { who: string | null } | null; time: string; raining: boolean; snowing?: boolean; /** the second land */ realm?: boolean; ending?: boolean; /** a fight still being acted out, which the rules may already have settled */ fight?: Fight | null; /** the fight is being settled on the map, too small a matter for music of its own */ slight?: boolean }

let settled = false; const fightOf = (g: Game, m: Moment) => (settled || m.slight ? null : m.fight ?? g.s.fight);
function cueFor(g: Game, m: Moment): Cue | null {
  const s = g.s, f = fightOf(g, m); if (m.covered === 'title') return 'title'; if (m.covered === 'dead' || (s.over === 'dead' && !f)) return 'defeat'; if (m.ending) return 'ending';
  if (f && !f.stranger) return f.boss ? 'boss' : m.realm || (s.town && (s.hero.wins & 1)) ? 'battle2' : 'battle';
  if (s.delve) return m.talk?.who === 'mesron' ? 'vision' : 'dungeon'; if (m.talk) return m.talk.who === 'mesron' ? 'vision' : sound.playing ?? null;
  if (s.town) { if (s.town.id === 31) return s.town.flags?.awake ? 'boss' : 'vision'; if (s.town.hostile) return 'chase'; const kind = g.shop?.type; if (kind === 10 || kind === 11 || kind === 7) return 'tavern'; return PLACE_CUE[s.town.id] ?? (RUINED.has(s.town.id) ? 'ruin' : m.realm ? 'bazaar' : 'town'); }
  return s.riding === 1 || s.riding === 2 ? 'voyage' : m.realm ? 'realm' : 'landor';
}
let seenAt = '', land = { sea: 0, wood: 0, marsh: 0, rock: 0, shore: false };
/** How much of each kind of country lies close by. */
function survey(x: number, y: number) {
  const key = `${x},${y}`; if (key === seenAt) return land; seenAt = key; const n = [0, 0, 0, 0, 0, 0]; let all = 0, sea = 0;
  for (let j = -6; j <= 6; j++) for (let i = -8; i <= 8; i++) { const w = 1 / (1 + i * i + j * j), t = isleTerrain(x + i, y + j); n[t] += w; all += w; if (t === WATER) sea = Math.max(sea, 1 - (Math.hypot(i, j) - 1) / 7); }
  land = { sea: Math.max(0, sea) * Math.min(1, 0.35 + (n[WATER] / all) * 2), wood: Math.min(1, (n[FOREST] / all) * 1.6), marsh: Math.min(1, (n[SWAMP] / all) * 2), rock: Math.min(1, (n[MOUNTAIN] / all) * 1.6), shore: [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => isleTerrain(x + i, y + j) === WATER) }; return land;
}
function airFor(g: Game, m: Moment, cue: Cue | null): Air {
  const s = g.s, night = m.time === 'night', dim = night || m.time === 'dusk', rain = m.raining; if (m.covered === 'title') return { wind: 0.3, thunder: 0.25 }; if (m.covered === 'dead') return { wind: 0.5 };
  let a: Air;
  if (s.delve) a = { cave: 1, drips: 0.8, creaks: 0.7, fire: 0.25, wind: s.delve.level > 4 ? 0.3 : 0.1 };
  else if (s.town) {
    if (cue === 'tavern') a = { crowd: 1, fire: 0.55, rain: rain ? 0.25 : 0 };
    else if (s.town.id === 31) a = { magic: 0.9, wind: 0.6, thunder: s.town.flags?.awake ? 0.5 : 0 };
    else if (cue === 'vision' || m.talk?.who === 'mesron') a = { magic: 0.9, fire: 0.15 };
    else switch (PLACE_CUE[s.town.id]) {
      case 'castle': a = { fire: 0.4, creaks: 0.3, rain: rain ? 0.2 : 0, ...(g.room === 'visions' ? { magic: 0.6 } : {}) }; break;
      case 'cathedral': a = { fire: 0.2, bells: 0.5, rain: rain ? 0.2 : 0 }; break;
      case 'tomb': a = { cave: 0.9, drips: 0.8, creaks: 0.4, fire: 0.15 }; break;
      case 'dungeon': a = { cave: 1, drips: 0.6, creaks: 0.8, fire: 0.3 }; break;
      case 'fortress': a = { fire: 0.5, wind: 0.3, creaks: 0.4 }; break;
      default: a = RUINED.has(s.town.id) ? { wind: 0.8, crows: 0.7, creaks: 0.9, rain: rain ? 1 : 0, night: night ? 0.6 : 0 } : { crowd: s.town.hostile ? 0.9 : night ? 0.2 : 0.55, birds: dim || rain || m.snowing ? 0 : 0.5, anvil: g.shop?.type === 2 || g.shop?.type === 3 ? 1 : 0.3, bells: 0.25, fire: night ? 0.35 : 0, rain: rain ? 0.8 : 0, night: night && !rain ? 0.6 : 0 };
    }
  } else {
    const q = survey(s.x, s.y), high = s.riding === 1;
    a = { sea: q.sea * (high ? 0.4 : 1), wind: high ? 1 : Math.max(q.rock * 0.8, s.riding === 2 ? 0.4 : 0, rain ? 0.35 : 0.12), leaves: q.wood * (high ? 0.3 : 1), marsh: q.marsh * (rain ? 0.4 : 1), rain: rain ? 1 : 0, night: night && !rain ? 0.4 + 0.6 * (1 - q.sea) : 0, birds: dim || rain || m.snowing || m.realm ? 0 : 0.35 + 0.65 * q.wood, gulls: dim || rain ? 0 : q.sea * 0.8, owls: dim && !rain ? q.wood : 0, wolves: night ? Math.max(q.wood, q.rock) * 0.8 : 0, crows: m.realm && !night ? 0.4 : q.marsh * 0.8 };
    if (m.realm) a.magic = 0.2;
  }
  if (fightOf(g, m)) for (const k of Object.keys(a) as (keyof Air)[]) a[k] = a[k]! * (k === 'rain' || k === 'thunder' ? 0.6 : 0.35);
  return a;
}
let before = '';
/** Call whenever the picture changes. It does nothing if all is as it was. */
export function setScene(g: Game, m: Moment) {
  if (settled && !m.fight && !g.s.fight) settled = false; const s = g.s, f = fightOf(g, m), hard = f && !f.stranger ? f.foes.filter((q) => q.hp > 0).length >= 3 || s.hero.hp < 80 || (!!f.boss && f.foes.some((q) => q.hp > 0 && q.hp < q.max * 0.5)) : !!s.delve && s.delve.mobs.some((q) => q.level === s.delve!.level && Math.abs(q.x - s.delve!.x) + Math.abs(q.y - s.delve!.y) <= 3);
  const key = [s.delve?.id, s.delve?.level, settled, s.x, s.y, s.riding, s.town?.id, s.town?.hostile, s.town?.flags?.awake, g.shop?.type, !!f, f?.stranger, hard, m.covered, m.talk?.who, m.time, m.raining, m.snowing, m.realm, m.ending].join(); if (key === before) return; before = key;
  white = !!m.snowing; const cue = cueFor(g, m); sound.mood({ night: m.time === 'night' ? 1 : m.time === 'dusk' ? 0.5 : m.time === 'dawn' ? 0.4 : 0, heat: hard ? 1 : 0 });
  sound.room = s.delve ? 0.9 : !s.town ? 0.1 : ({ cathedral: 0.9, tomb: 1, dungeon: 0.9, castle: 0.6, fortress: 0.6, vision: 0.9 } as Partial<Record<Cue, number>>)[PLACE_CUE[s.town.id]] ?? 0.14; sound.music(cue); sound.air(airFor(g, m, cue));
  if (!s.town) { sound.prepare(m.realm ? 'battle2' : 'battle', 'victory'); for (const e of ENTRANCES) if (Math.abs(e.x - s.x) + Math.abs(e.y - s.y) < 6) sound.prepare(PLACE_CUE[e.id] ?? (m.realm ? 'bazaar' : 'town')); } else sound.prepare('chase', ...(PLACE_CUE[s.town.id] ? (['boss', 'battle', 'battle2', 'victory'] as const) : []));
}

const HEAVY = new Set([1, 6, 7, 9, 10, 12]), BLUNT = new Set([1, 3, 4]), THRUST = new Set([0, 5, 9, 10]), BOWS = new Set([11, 13]);
/** The sound of the weapon in hand moving, and of it landing. */
export const weaponSounds = (w: number): [Fx, Fx] => (BOWS.has(w) ? ['bow', 'hit.arrow'] : [THRUST.has(w) ? 'swing.thrust' : HEAVY.has(w) ? 'swing.heavy' : 'swing', BLUNT.has(w) ? 'hit.blunt' : 'hit.blade']);
/** Milliseconds from the event to the moment the blow lands on the screen. */
export const LAND = { blow: 80, bolt: 250, foe: 60, between: 130 };
/** A heavy blade lands lower than a light one. */ const heft = (w: number) => (HEAVY.has(w) ? 0.84 : w === 0 || w === 5 ? 1.12 : 1), clad = (g: Game) => g.s.hero.armor >= 2;
let purse = -1, pack = '';
/** Everything that just happened, in order, before it is animated. `was` is the fight that was going on. */
export function overhear(events: Event[], g: Game, was: Fight | null, acted = false) {
  const s = g.s, h = s.hero, arm = weaponSounds(h.weapon), f = s.fight ?? was; let blows = 0, magic = -1, swung = false; const goods = [h.food > 0, h.rope, h.bank, ...h.weapons, ...h.armors, ...h.spells].join();
  for (const e of events) switch (e.e) {
    case 'meet': settled = false; if (acted) break; sound.fx('meet'); if (f) sound.foe(f.monster, { delay: 260, gain: f.boss ? 1.5 : 1 }); break;
    case 'spellFoe': magic = e.spell; sound.fx(e.spell ? 'fire.cast' : 'missile.cast', { pan: -0.3 }); sound.fx(e.spell ? 'fire.hit' : 'missile.hit', { pan: 0.35, delay: LAND.bolt }); break;
    case 'bolt': if (e.spell < 0) sound.fx('bow'); else { magic = e.spell; sound.fx(e.spell ? 'fire.cast' : 'missile.cast'); sound.fx(e.spell ? 'fire.hit' : 'missile.hit', { delay: LAND.bolt }); } break;
    case 'aura': magic = e.spell; sound.fx(e.spell === 2 ? 'sonic' : 'time.stop'); break;
    case 'fizzle': sound.fx('fizzle', { delay: LAND.bolt }); break; case 'backfire': sound.fx('curse'); break;
    case 'hitFoe': case 'missFoe': {
      const pan = 0.3 + e.i * 0.12, foe = f?.foes[e.i], dead = !!foe && foe.hp <= 0; if (magic < 0) { sound.fx(arm[0], { pan: -0.15 }); swung = true; if (e.e === 'hitFoe') { sound.fx(arm[1], { pan, delay: LAND.blow, pitch: heft(h.weapon) }); if (foe && e.amount > foe.max * 0.45) sound.fx('crit', { pan, delay: LAND.blow, gain: 0.8 }); } else sound.fx('miss', { pan, delay: LAND.blow }); }
      if (dead && f) { const t = magic < 0 ? LAND.blow + 60 : magic === 2 ? 700 + e.i * 90 : LAND.bolt + 80; sound.foe(f.monster, { dying: true, pan, delay: t }); sound.fx('dust', { pan, delay: t + 110 }); } break;
    }
    case 'hitPerson': if (magic < 0 && !swung) sound.fx(arm[0]); if (e.amount && magic < 0) sound.fx(arm[1], { delay: LAND.blow }); else if (!e.amount) sound.fx('block', { delay: LAND.blow }); if (s.town && !s.town.people.some((p) => p.id === e.id)) { sound.foe(4, { pan: 0, dying: true, delay: 160 }); sound.fx('fall', { delay: 330 }); } break;
    case 'hurt': sound.fx('hurt', { pan: -0.3, delay: (s.delve ? 60 : f || s.town?.hostile ? 330 : 0) + blows++ * LAND.between, gain: Math.min(1.3, 0.75 + e.amount / 60) }); break;
    case 'foeMiss': sound.fx(blows & 1 && clad(g) ? 'block' : 'miss', { pan: -0.2, delay: 330 + blows++ * LAND.between, gain: 0.7 }); break;
    case 'enter': { const c = PLACE_CUE[s.town?.id ?? 0]; if (s.delve || c === 'tomb') sound.fx('slab'); else if (c === 'castle' || c === 'fortress') sound.fx('gate', { gain: 0.7 }); else if (c) sound.fx('door', { gain: 0.8 }); else if (!RUINED.has(s.town?.id ?? 0)) sound.fx('arrive'); break; } case 'leave': break; // you walk out into the open
    case 'rank': if (!e.to) sound.sting('promotion'); break; // a new rank has a scene of its own, with the fanfare in it
    case 'win': sound.sting('victory'); sound.fx('coins', { delay: 900, gain: 0.7 }); break; case 'mend': sound.fx('heal'); break;
    case 'door': sound.fx('door'); break; case 'chest': sound.fx('chest'); break; case 'prize': sound.fx('prize', { delay: 180 }); break;
    case 'wonder': if (e.what === 'smoke') sound.fx('fizzle'); else if (e.what === 'kindle') { sound.fx('fire.cast'); sound.fx('prize', { delay: 700 }); } else sound.fx('ward'); break;
    case 'delve': delved(e.what, e.id, g, arm); break;
    case 'scene': sound.fx(e.who === 'mesron' ? 'ward' : 'page'); break;
  }
  if (purse >= 0 && s.town && g.shop?.type !== 11 && !events.some((e) => e.e === 'win')) { if (h.gold > purse) sound.fx(h.gold - purse > 60 ? 'coins' : 'coin'); else if (h.gold < purse) { sound.fx('coin'); if (goods !== pack) sound.fx('equip', { delay: 140 }); else if (g.shop?.type === 10) sound.fx('drink', { delay: 160 }); } }
  const said = s.log[s.log.length - 1]; if (!events.length && said && /can't afford|locked|no way|You need /.test(said.t) && said !== heard) sound.fx(/locked/.test(said.t) ? 'locked' : 'deny'); heard = said; purse = h.gold; pack = goods;
}
let heard: unknown = null;
/** What moves in the dungeons, in the order of their names (see dungeon-data.ts): the sixteen creatures. */
const VOICE: Cry[] = ['moan', 'roar', 'moan', 'shout', 'shriek', 'roar', 'buzz', 'growl', 'shout', 'shriek', 'click', 'moan', 'hiss', 'moan', 'shriek', 'roar'], met = new Map<number, Cry>();
function delved(what: Deed, id: number | undefined, g: Game, arm: [Fx, Fx]) {
  const d = g.s.delve; d?.mobs.forEach((q) => met.set(q.id, VOICE[look(d, q)])); const cry = met.get(id ?? -1) ?? 'growl', say = (delay: number, gain = 1, dying = false) => sound.fx(`cry.${cry}`, { delay, gain, pitch: dying ? 0.74 : 0.9, echo: 0.6 });
  switch (what) {
    case 'step': sound.step('stone'); break; case 'bump': sound.fx('bump'); break; case 'climb': sound.fx('stairs'); break; case 'trap': sound.fx('trap'); break;
    case 'fall': sound.fx('swing.heavy', { gain: 1.2, pitch: 0.6 }); sound.fx('fall', { delay: 380, gain: 1.2 }); break; case 'open': sound.fx('chest'); break; case 'spawn': say(100, 0.8); break; case 'lunge': say(0, 0.7); break;
    case 'swing': case 'strike': sound.fx(arm[0]); break; case 'hit': sound.fx(arm[1], { delay: 80, pitch: heft(g.s.hero.weapon) }); break; case 'miss': sound.fx('miss', { delay: 80 }); break; case 'slay': sound.fx(arm[1], { delay: 80, pitch: heft(g.s.hero.weapon) }); say(130, 1, true); sound.fx('fall', { delay: 240 }); sound.fx('dust', { delay: 380 }); break;
    case 'whine': sound.fx('sonic'); break; case 'freeze': sound.fx('time.stop'); break; case 'turn': break;
  }
}
type Blow = 'meet' | 'boss' | 'swing' | 'shoot' | 'hit' | 'bighit' | 'miss' | 'foe' | 'hurt' | 'dodge' | 'fall' | 'bossfall' | 'win' | 'coins' | 'flee' | 'dead' | 'missile' | 'missilehit' | 'fireball' | 'explosion' | 'whine' | 'timesap' | 'thaw' | 'fizzle' | 'backfire' | 'mend' | 'roar' | 'zap' | 'throw' | 'splash';
/** The 3D fight calls this as each thing is seen to happen. `power` runs from 0 to 1. */
export function fought(what: Blow, power: number, g: Game, f: Fight | null) {
  const arm = weaponSounds(g.s.hero.weapon), beast = f?.monster ?? 3, big = 0.65 + power * 0.5, there = { pan: 0.35 };
  switch (what) {
    case 'meet': settled = false; sound.fx('meet'); sound.foe(beast, { delay: 260 }); break;
    case 'boss': settled = false; sound.fx('meet', { gain: 1.3 }); sound.fx('rumble', { delay: 150 }); sound.foe(beast, { delay: 700, gain: 1.4, dying: true }); break;
    case 'roar': sound.foe(beast, { gain: 1.7, dying: true }); sound.fx('rumble'); break;
    case 'swing': sound.fx(arm[0], { pan: -0.2, gain: big }); break; case 'shoot': sound.fx('bow', { pan: -0.3 }); break; case 'throw': sound.fx('swing', there); break;
    case 'hit': sound.fx(arm[1], { ...there, gain: big, pitch: heft(g.s.hero.weapon) }); break; case 'bighit': sound.fx(arm[1], { ...there, pitch: heft(g.s.hero.weapon) }); sound.fx('crit', there); break; case 'miss': sound.fx('miss', there); break;
    case 'foe': sound.fx(power > 0.7 ? 'swing.heavy' : 'swing', { ...there, gain: 0.6, delay: 120 }); if (Math.random() < 0.25) sound.foe(beast, { gain: 0.5 }); break;
    case 'hurt': sound.fx('hurt', { pan: -0.3, gain: big }); break; case 'dodge': sound.fx('miss', { pan: -0.3 }); break; case 'splash': sound.fx('cry.splash', { ...there, gain: big }); break; case 'zap': sound.fx('spark', { ...there, gain: big }); break;
    case 'fall': sound.foe(beast, { dying: true }); sound.fx('fall', { ...there, delay: 60, gain: big }); sound.fx('dust', { ...there, delay: 200 }); break;
    case 'bossfall': sound.foe(beast, { dying: true, gain: 2 }); sound.fx('rumble', { gain: 1.2 }); sound.fx('curse', { delay: 500, gain: 0.7 }); break;
    case 'win': settled = true; sound.sting('victory'); break; case 'coins': sound.fx('coins', { gain: 0.8 }); break; case 'flee': settled = true; for (let i = 0; i < 5; i++) setTimeout(() => sound.step(underfoot(g), 1.2 - i * 0.18), i * 150); break;
    case 'dead': settled = true; sound.fx('fall', { gain: 1.2 }); sound.fx('curse', { delay: 200, gain: 0.6 }); break;
    case 'missile': sound.fx('missile.cast', { pan: -0.2 }); break; case 'missilehit': sound.fx('missile.hit', { ...there, gain: big }); break; case 'fireball': sound.fx('fire.cast', { pan: -0.2 }); break; case 'explosion': sound.fx('fire.hit', { ...there, gain: power }); break;
    case 'whine': sound.fx('sonic'); break; case 'timesap': sound.fx('time.stop'); break; case 'thaw': sound.fx('time.go'); break; case 'fizzle': sound.fx('fizzle'); break; case 'backfire': sound.fx('curse'); break; case 'mend': sound.fx('heal'); break;
  }
}
/** What the hero is standing on. */
function underfoot(g: Game): Ground {
  const s = g.s; if (s.town) { const m = g.townDef!.map; return PLACE_CUE[s.town.id] ? 'stone' : g.shop ? 'wood' : inside(m, s.x, s.y) && tileAt(m, s.x, s.y) >= 120 ? 'grass' : 'stone'; } if (s.delve) return 'stone'; if (white) return isleTerrain(s.x, s.y) === SWAMP ? 'mud' : 'snow';
  const t = isleTerrain(s.x, s.y); return t === FOREST ? 'forest' : t === SWAMP ? 'mud' : t === MOUNTAIN ? 'rock' : (t === FIELD || t === TOWN) && survey(s.x, s.y).shore ? 'sand' : 'grass';
}
let white = false; let trod = -1e9, moved = -1e9, count = 0;
/** Call for every square walked, with the milliseconds a square takes. The hero crosses seven or more squares a second, far
 *  quicker than anyone's feet, so only some are heard: the same foot of the drawn stride each time, at a jogging pace. */
export function tread(g: Game, pace = 135) {
  const now = performance.now(), every = Math.max(2, 2 * Math.ceil(240 / (2 * pace))); if (now - moved > pace * 2.5) count = 0; moved = now; if (count++ % every || now - trod < 200) return; trod = now;
  const s = g.s; if (s.riding === 1) sound.step('wing'); else if (s.riding === 2) sound.step('water'); else if (s.riding) sound.step('hoof'); else sound.step(underfoot(g));
}
