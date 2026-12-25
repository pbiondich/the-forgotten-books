// What the hero has been told, and what the journal makes of it. Every rumour anyone tells goes through `tell`, is kept in
// `state.heard`, and is read back here: by the journal and the map for places, and by the fights for what a creature dreads.
// The original's 24 rumours are in DATA.hints, word for word. The rest are INVENTED, because the original never says where
// most things are; each states only what its own maps and tables show.
import { DATA } from './data.ts';
import * as R from './rules.ts';
import * as Q from './story.ts';
import { CASTLE, RIVERCREST, SEACREST, TWILIGHT, RIVER_TOMB, TWILIGHT_TOMB } from './world.ts';
import type { State } from './game.ts';

/** How much the journal says: only Mesron's words, what you have been told, or everything. */
export type Guide = 'mesron' | 'journal' | 'guide';
/** A game saved before there was a choice keeps the full guidance it had. */
export const guideOf = (s: State): Guide => s.guide ?? 'guide';

export interface Rumour { text: string; /** the original's own words */ old?: true; /** rumours told in the same breath */ also?: string[]; /** a place it puts on the map */ place?: number; /** the creature whose dread it gives away */ dread?: number }
export interface Heard { id: string; day: number; from: string }
/** What the story needs someone to tell you. */
export type Topic = 'wand' | 'emerald' | 'moral' | 'copper' | 'realm' | 'agate' | 'twilight' | 'onyx' | 'flame' | 'black' | 'despair';
const TOLD: Record<Topic, Rumour> = {
  wand: { text: 'The Wand of Power lies in the tomb under Rivercrest Cathedral, in the northwest of Landor. Look in the south of the tomb.', place: RIVERCREST },
  emerald: { text: 'An emerald key opens the gate before the Wand. It is in one of the five finest chests in Redstone Castle.', place: CASTLE, also: ['old6', 'old20'] },
  moral: { text: 'Morle the Magician knows what Mesron needs next. He lives in the tomb under Rivercrest Cathedral. Carry 200 gold for the blind priest on the way.', place: RIVERCREST },
  copper: { text: 'A copper key opens the room of the Orb. It is in one of the five finest chests in Redstone Castle.', place: CASTLE, also: ['old6', 'old20'] },
  realm: { text: 'Show the Orb to Morle, under Rivercrest Cathedral, and he can send you to the Realm. A boat or an eagle will also carry you over the edge of the map.', place: RIVERCREST },
  agate: { text: 'There is a dungeon in the east of the Realm. The Agate Key is on its sixth level, and it opens the way to King Kelfar.', place: 26 },
  twilight: { text: 'Mantor\'s secret is in the tomb under Twilight Cathedral, in the northwest of the Realm. Only the Onyx Key opens the way down.', place: TWILIGHT },
  onyx: { text: 'The Onyx Key is on the eighth and lowest level of the dungeon in the east of the Realm.', place: 26 },
  flame: { text: 'A hall in Twilight Tomb puts out every light but the Eternal Flame. It burns in the Great Fortress, in the southwest of the Realm, behind a door that needs the Ruby Key.', place: 28 },
  black: { text: 'The Black Key lies in the southwest of Twilight Tomb, past the dark hall.', place: TWILIGHT },
  despair: { text: 'The sorcerers are under the Dungeon of Despair, in the middle of the Realm. The Black Key opens it, but only to a Knight. Take the Bread of Life, all you can carry.', place: 27 },
};
/** The five creatures that each dread one weapon, from the original's table. */
export const DREADS: readonly { monster: number; weapon: number }[] = DATA.monsters.weak.map((weapon, monster) => ({ weapon, monster })).filter((d) => d.weapon !== 50);
const an = (n: string) => `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`;
export const RUMOURS: Record<string, Rumour> = {
  ...Object.fromEntries(DATA.hints.map((text, i): [string, Rumour] => [`old${i}`, { text, old: true, ...([1, 4, 9, 11, 22].includes(i) ? { place: CASTLE } : i === 21 ? { place: 28 } : {}) }])), ...TOLD,
  casino: { text: 'The tables have made poorer folk than you rich.' }, // only a tavern says it: a new hero loses gold on most fights, and nothing else says where to find any
  ...Object.fromEntries(DREADS.map((d): [string, Rumour] => [`dread${d.monster}`, { text: `Meet ${an(R.monsterName(d.monster))} with ${an(R.WEAPONS[d.weapon])} in your hand. There is nothing it dreads more.`, dread: d.monster }])),
};
export const heard = (s: State, id: string) => !!s.heard?.some((h) => h.id === id);
/** Whether someone has told the hero which weapon this creature dreads. */
export const dreadKnown = (s: State, monster: number) => heard(s, `dread${monster}`);
/** The places people have told the hero of. */
export const toldOf = (s: State) => new Set((s.heard ?? []).map((h) => RUMOURS[h.id]?.place).filter((p): p is number => p !== undefined));

/** Whether the hero knows this: told, or found out alone. */
export function knows(s: State, t: Topic): boolean {
  if (heard(s, t)) return true; const q = s.quest, has = (i: number) => Q.holds(q, i), been = (i: number) => q.been.includes(i);
  switch (t) {
    case 'wand': return has(Q.WAND); case 'emerald': return has(Q.EMERALD); case 'moral': return !!q.alms || has(Q.BRASS); case 'copper': return has(Q.COPPER);
    case 'realm': return s.land === 1 || s.far.includes('1'); case 'agate': return has(Q.AGATE) || has(Q.OPAL); case 'onyx': return has(Q.ONYX);
    case 'twilight': return been(TWILIGHT) || been(TWILIGHT_TOMB); case 'flame': return heard(s, 'old21') || has(Q.FLAME); case 'black': return has(Q.BLACK); case 'despair': return been(27) || been(31);
  }
}
/** What the present step of the story still needs someone to tell, the most useful first. */
export function wanting(s: State): Topic[] {
  const q = s.quest, has = (i: number) => Q.holds(q, i); if (q.won) return [];
  const all: Topic[] = q.stage === 1 && !has(Q.WAND) ? ['wand', 'emerald'] : q.stage === 2 && !has(Q.ORB) ? (has(Q.BRASS) ? ['copper'] : ['moral'])
    : q.stage === 3 && !has(Q.OPAL) && !has(Q.AGATE) ? ['realm', 'agate'] : q.stage === 4 && !q.been.includes(TWILIGHT_TOMB) ? ['twilight', 'onyx', 'flame'] : q.stage === 6 && !has(Q.BLACK) ? ['black', 'twilight', 'onyx', 'flame'] : q.stage >= 7 ? ['despair'] : [];
  return all.filter((t) => !knows(s, t));
}
/** The original's rumours that would help the hero now, and that nobody has told yet. INVENTED: these are told before the rest. The original draws any of its
 *  24 at random, so its best advice, "Learn what to fight and what to flee." or "Put money in the bank, in case of death.", may come when it is too late. */
export function timely(s: State): string[] {
  const q = s.quest, h = s.hero, has = (i: number) => Q.holds(q, i), out: number[] = []; if (!s.heard?.length) return ['old5'];
  if (h.gold > 400) out.push(6); if (q.stage >= 2 && !h.rope) out.push(8); // the bank; more than one way over the mountains
  if ((q.stage === 1 && !has(Q.WAND) && !has(Q.EMERALD)) || (q.stage === 2 && has(Q.BRASS) && !has(Q.COPPER) && !has(Q.ORB))) out.push(15, 20); // keys in the castle's chests; Time Sap the guards
  if ((q.stage === 1 && has(Q.EMERALD)) || (q.stage === 2 && !has(Q.BRASS) && !has(Q.ORB)) || (q.stage === 6 && !has(Q.BLACK))) out.push(14, 17); // tombs, and their coffins
  if (q.stage >= 7) out.push(18); // the Bread of Life
  return out.map((i) => `old${i}`).filter((id) => !heard(s, id));
}
/** Someone tells the hero something. It is one of the things the story needs at least every other time, so nobody can be left without. Barkeepers know their monsters. */
export function tell(s: State, r: R.Rand, from: string): Rumour & { fresh: boolean } {
  const want = wanting(s)[0], fresh = Object.keys(RUMOURS).filter((id) => !(id in TOLD) && !heard(s, id) && (id !== 'casino' || from.startsWith('The tavern'))); let id: string;
  if (want && (s.idle || r() & 1 || !fresh.length)) { id = want; s.idle = 0; } else { if (want) s.idle = 1; const now = s.heard?.length && !s.hero.rank && fresh.includes('casino') ? ['casino'] : timely(s), dreads = now[0] !== 'casino' && from.startsWith('The tavern') && r() & 1 ? fresh.filter((f) => f.startsWith('dread')) : [], from_ = dreads.length ? dreads : now.length ? now : fresh.length ? fresh : DATA.hints.map((_, i) => `old${i}`); id = from_[r() % from_.length]; }
  const isNew = !heard(s, id), more = (RUMOURS[id].also ?? []).filter((a) => !heard(s, a)); for (const a of isNew ? [id, ...more] : more) (s.heard ??= []).push({ id: a, day: s.hero.day, from });
  return { ...RUMOURS[id], text: [RUMOURS[id].text, ...more.map((a) => RUMOURS[a].text)].join(' '), fresh: isNew };
}

// ---- the journal ---------------------------------------------------------------------------------------------
/** What Mesron said last, without the greeting. */
export function mesronSaid(s: State): string {
  const k = s.quest.stage; if (!k) return 'You must prevent the book from ever being created! Gather your strength. Marshal your allies. Learn where the Sorcerers are and how to attack them. Remember your people and good luck.'; // the original's opening
  if (k === 6 && s.quest.clock === Q.LOST) return 'Have faith and continue adventuring. You must learn more.'; const t = Q.lastWords(k); return t.replace(/\n?(Agility|Strength|Stamina|Intelligence) \+\d+[^\n]*$/m, '').replace(/^\n|\n$/g, '');
}
const ASK = 'Innkeepers, barkeepers, barbers, mystics and strangers on the road all hear things. Buy a word from one of them.';
/** What to do next, as far as the hero can know it. */
export function journal(s: State, toll?: number): Q.Goal {
  const q = s.quest, land = s.land ?? 0, full = Q.goal(q, land, toll), mode = guideOf(s); if (mode === 'guide' || q.won) return full;
  if (mode === 'mesron') return { title: 'Mesron\'s words', text: `“${mesronSaid(s)}”${q.stage ? '' : ' Here he can reach you only in the Hall of Visions, at Redstone Castle.'}`, at: null, land };
  const k = (t: Topic) => knows(s, t), has = (i: number) => Q.holds(q, i), ask = (title: string, text: string): Q.Goal => ({ title, text: `${text} ${ASK}`, at: null, land }), go = (id: number, title: string, text: string): Q.Goal => ({ title, text, ...Q.spot(id) });
  if (q.stage === 1 && !has(Q.WAND)) {
    if (k('wand')) return k('emerald') ? full : go(RIVERCREST, 'Find the Wand of Power', q.been.includes(RIVER_TOMB) ? 'It lies in the tomb under Rivercrest Cathedral, behind a gate of green stone. Someone must know what became of the key.' : 'It lies in the tomb under Rivercrest Cathedral, in the northwest of Landor.');
    if (k('emerald') && !has(Q.EMERALD)) return go(CASTLE, 'Find the Emerald Key', 'It opens the gate before the Wand of Power, and it is in one of the five finest chests in Redstone Castle. Opening any chest there brings the guards: bank your gold first, and take Fireballs.');
    return ask('Find the Wand of Power', `Mesron needs it soon, or the Hall of Visions will fall silent. ${has(Q.EMERALD) ? 'You have an Emerald Key, but nobody' : 'Nobody'} has told you where the Wand is.`);
  }
  if (q.stage === 2 && !has(Q.ORB)) {
    if (!has(Q.BRASS)) return k('moral') ? go(RIVERCREST, 'Visit Morle the Magician', `He lives in the tomb under Rivercrest Cathedral, and he may know what comes next.${q.alms ? '' : ' Carry 200 gold: a blind priest on the way down asks for it.'}`) : ask('Learn what comes next', 'Mesron has the Wand, and has made you a Scout. He did not say what the land needs now.');
    return k('copper') ? full : go(CASTLE, 'Find the Orb of Enchantment', 'Morle says it is in Redstone Castle, behind a brass lock and then a copper one. You have the Brass Key. Nobody has told you where the copper one is.');
  }
  if (q.stage === 3 && !has(Q.OPAL) && !has(Q.AGATE)) {
    if (!land) return k('realm') ? full : ask('Reach the Realm of Sorcerers', 'Mesron says it is your only chance, but not how to get there.');
    return k('agate') ? full : ask('Search the Realm of Sorcerers', 'Mesron sent you here, but not even he knows where to begin.');
  }
  if (q.stage === 4 && !q.been.includes(TWILIGHT_TOMB)) {
    if (!k('twilight')) return ask('Learn what Mantor is after', 'He has taken Cramford, and Mesron does not know what he wants. In the Realm of Sorcerers they may.');
    if (!has(Q.ONYX)) return k('onyx') ? full : go(TWILIGHT, 'Enter Twilight Tomb', 'The way down is in Twilight Cathedral, in the northwest of the Realm. It is locked, and nobody has told you where the Onyx Key is.');
    return has(Q.FLAME) || !k('flame') ? go(TWILIGHT, 'Enter Twilight Tomb', 'The way down is in Twilight Cathedral, in the northwest of the Realm, and you have the Onyx Key.') : full;
  }
  if (q.stage === 6 && !has(Q.BLACK)) {
    if (!k('black')) return ask('Learn what comes next', 'Seacrest is behind you, but Mantor is not finished. Mesron asks you to have faith, and to keep looking.');
    if (!has(Q.ONYX)) return k('onyx') ? go(26, 'Find the Onyx Key', 'It opens Twilight Tomb, where the Black Key is. It is on the lowest level of the dungeon in the east of the Realm.') : go(TWILIGHT, 'Find the Black Key', 'It lies in Twilight Tomb. The way down is locked, and nobody has told you where the Onyx Key is.');
    return has(Q.FLAME) ? full : k('flame') ? full : go(TWILIGHT, 'Find the Black Key', 'It lies in Twilight Tomb, past a hall that puts out every light.');
  }
  if (q.stage >= 7 && !k('despair')) return ask('Find the sorcerers', 'Morle has been kidnapped, and time is very short. Wherever they are hiding, the Black Key must open it. A Knight has no limit to hit points, so gather all you can.');
  return full; // Mesron, or someone, has said all of it
}
