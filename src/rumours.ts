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
  wand: { text: 'Word is the Wand of Power lies in the tomb beneath Rivercrest Cathedral, in the northwest of Landor. Search the south side.', place: RIVERCREST },
  emerald: { text: 'The Emerald Key unlocks the gate before the Wand. It’s stashed in one of the five finest chests in Redstone Castle.', place: CASTLE, also: ['old6', 'old20'] },
  moral: { text: 'Morle the Magician knows what Mesron needs next. He lives in the tomb beneath Rivercrest Cathedral. Bring 200 gold for the blind priest along the way.', place: RIVERCREST },
  copper: { text: 'The Copper Key opens the room of the Orb. You’ll find it in one of the five finest chests in Redstone Castle.', place: CASTLE, also: ['old6', 'old20'] },
  realm: { text: 'Show the Orb to Morle beneath Rivercrest Cathedral and he can send you straight to the Realm. Failing that, a boat or a trained eagle will carry you past the edge of the map.', place: RIVERCREST },
  agate: { text: 'There’s a dungeon in the east of the Realm. The Agate Key waits on its sixth level, and it opens the way to King Kelfar.', place: 26 },
  twilight: { text: 'Mantor’s secret is buried under Twilight Cathedral, in the northwest of the Realm. Only the Onyx Key unlocks the way down.', place: TWILIGHT },
  onyx: { text: 'The Onyx Key sits on the eighth and lowest level of the dungeon in the east of the Realm.', place: 26 },
  flame: { text: 'A hall in Twilight Tomb snuffs out every light except the Eternal Flame. You’ll find the Flame in the Great Fortress, in the southwest of the Realm, behind a Ruby Key door.', place: 28 },
  black: { text: 'The Black Key lies in the southwest of Twilight Tomb, past the pitch-black hall.', place: TWILIGHT },
  despair: { text: 'The sorcerers hide beneath the Dungeon of Despair, in the middle of the Realm. The Black Key opens the door, but only for a Knight. Bring all the Bread of Life you can carry.', place: 27 },
};
/** The five creatures that each dread one weapon, from the original's table. */
export const DREADS: readonly { monster: number; weapon: number }[] = DATA.monsters.weak.map((weapon, monster) => ({ weapon, monster })).filter((d) => d.weapon !== 50);
const an = (n: string) => `${/^[AEIOU]/.test(n) ? 'an' : 'a'} ${n}`;
export const RUMOURS: Record<string, Rumour> = {
  ...Object.fromEntries(DATA.hints.map((text, i): [string, Rumour] => [`old${i}`, { text, old: true, ...([1, 4, 9, 11, 22].includes(i) ? { place: CASTLE } : i === 21 ? { place: 28 } : {}) }])), ...TOLD,
  casino: { text: 'The tables have made poorer folk than you rich.' }, // only a tavern says it, and before anything else until the hero is a Scout: a new hero loses gold on most fights, and nothing else says where to find any
  ...Object.fromEntries(DREADS.map((d): [string, Rumour] => [`dread${d.monster}`, { text: `Face ${an(R.monsterName(d.monster))} with ${an(R.WEAPONS[d.weapon])} in hand. There’s nothing it dreads more.`, dread: d.monster }])),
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
  if (s.hero.rank < 2 && fresh.includes('casino') && !(want && s.idle)) { id = 'casino'; if (want) s.idle = 1; }
  else if (want && (s.idle || r() & 1 || !fresh.length)) { id = want; s.idle = 0; } else { if (want) s.idle = 1; const now = timely(s), dreads = from.startsWith('The tavern') && r() & 1 ? fresh.filter((f) => f.startsWith('dread')) : [], from_ = dreads.length ? dreads : now.length ? now : fresh.length ? fresh : DATA.hints.map((_, i) => `old${i}`); id = from_[r() % from_.length]; }
  const isNew = !heard(s, id), more = (RUMOURS[id].also ?? []).filter((a) => !heard(s, a)); for (const a of isNew ? [id, ...more] : more) (s.heard ??= []).push({ id: a, day: s.hero.day, from });
  return { ...RUMOURS[id], text: [RUMOURS[id].text, ...more.map((a) => RUMOURS[a].text)].join(' '), fresh: isNew };
}

// ---- Folman ----
/** What the six townsfolk of Folman tell a newcomer, by the number each has on the map. INVENTED, and Paul's choice: in the original they only wish you a good day. */
const FOLMAN: Record<number, string> = {
  1109: 'Looking for a weapon? Nobody sells them here. Try Bay View, to the west. They have more than daggers.',
  1909: 'Taverns have the best gossip. The nearest one is in Bay View, to the west. We have trees.',
  714: 'Ontaga has a magic shop. One good spell beats an hour of poking at something with a dagger.',
  206: 'Walk around the swamps if you can. Nothing nice lives in one.',
  1324: 'We don’t have a healer. The nearest one is in Santor, a long walk southwest, so try not to need it.',
  2404: 'Redstone Castle? It’s clear across Landor, to the southwest. Pack food.',
};
/** A word of direction from one of them, until the hero is a Scout. */
export const pointer = (s: State, id: number): string | null => (s.town?.id === 4 && s.hero.rank < 2 ? FOLMAN[id] ?? null : null);

/** What they have told this hero, for the journal. Not rumours: they mark nothing on the map. */
export const directions = (s: State): string[] => (s.folk ?? []).map((id) => FOLMAN[id]).filter(Boolean);

// ---- the journal ---------------------------------------------------------------------------------------------
/** What Mesron said last, without the greeting. */
export function mesronSaid(s: State): string {
  const k = s.quest.stage; if (!k) return 'You must stop the Evil Book from ever being created! Gather your strength, win over your allies, and discover where the sorcerers hide and how to strike them. Remember your people, and good luck.'; // the original's opening
  if (k === 6 && s.quest.clock === Q.LOST) return 'Keep faith and press on. There is still more you must uncover.'; const t = Q.lastWords(k); return t.replace(/\n?(?:In honour of your new rank: )?(Agility|Strength|Stamina|Intelligence) \+\d+[^\n]*$/m, '').replace(/^\n|\n$/g, '');
}
const ASK = 'Innkeepers, bartenders, barbers, mystics and strangers on the road all love to talk, for the right price. Pay one for the latest rumours.';
/** What to do next, as far as the hero can know it. */
export function journal(s: State, toll?: number): Q.Goal {
  if (s.tour) return { title: 'Just visiting', text: 'Look around as long as you like. Nothing you do here counts, and your own game is waiting for you.', at: null, land: s.land ?? 0 };
  const q = s.quest, land = s.land ?? 0, full = Q.goal(q, land, toll), mode = guideOf(s); if (mode === 'guide' || q.won) return full;
  if (mode === 'mesron') return { title: 'Mesron’s words', text: `“${mesronSaid(s)}”${q.stage ? '' : ' On Landor, he can reach you only in the Hall of Visions at Redstone Castle.'}`, at: null, land };
  const k = (t: Topic) => knows(s, t), has = (i: number) => Q.holds(q, i), ask = (title: string, text: string): Q.Goal => ({ title, text: `${text} ${ASK}`, at: null, land }), go = (id: number, title: string, text: string): Q.Goal => ({ title, text, ...Q.spot(id) });
  if (q.stage === 1 && !has(Q.WAND)) {
    if (k('wand')) return k('emerald') ? full : go(RIVERCREST, 'Find the Wand of Power', q.been.includes(RIVER_TOMB) ? 'It lies in the tomb beneath Rivercrest Cathedral, behind a gate of green stone. Someone out there knows where the key went.' : 'It lies in the tomb beneath Rivercrest Cathedral, in the northwest of Landor.');
    if (k('emerald') && !has(Q.EMERALD)) return go(CASTLE, 'Find the Emerald Key', 'It unlocks the gate before the Wand of Power, and sits in one of the five finest chests in Redstone Castle. Opening any chest there brings the guards running, so bank your gold first and pack Fireballs.');
    return ask('Find the Wand of Power', `Mesron says the Hall of Visions is fading with age, and he’ll need the Wand to keep speaking to you. ${has(Q.EMERALD) ? 'You have the Emerald Key, but nobody' : 'Nobody'} has told you where the Wand is yet.`);
  }
  if (q.stage === 2 && !has(Q.ORB)) {
    if (!has(Q.BRASS)) return k('moral') ? go(RIVERCREST, 'Visit Morle the Magician', `He lives in the tomb beneath Rivercrest Cathedral and may know what comes next.${q.alms ? '' : ' Bring 200 gold: a blind priest on the way asks for a donation.'}`) : ask('Learn what comes next', 'Mesron has the Wand and has named you Scout, though he didn’t mention what Landor needs next. Time to ask around.');
    return k('copper') ? full : go(CASTLE, 'Find the Orb of Enchantment', 'Morle says it’s locked in Redstone Castle behind a brass door and then a copper one. You have the Brass Key, but nobody has told you where the Copper Key is yet.');
  }
  if (q.stage === 3 && !has(Q.OPAL) && !has(Q.AGATE)) {
    if (!land) return k('realm') ? full : ask('Reach the Realm of Sorcerers', 'Mesron says it’s your only chance, just not how to actually get there. Someone must know a way.');
    return k('agate') ? full : ask('Search the Realm of Sorcerers', 'Mesron sent you here, though even he doesn’t know where to start. Ask around and explore.');
  }
  if (q.stage === 4 && !q.been.includes(TWILIGHT_TOMB)) {
    if (!k('twilight')) return ask('Learn what Mantor is after', 'He has taken Cramford, and Mesron doesn’t know what he’s after. Someone in the Realm of Sorcerers might.');
    if (!has(Q.ONYX)) return k('onyx') ? full : go(TWILIGHT, 'Enter Twilight Tomb', 'The entrance is inside Twilight Cathedral, in the northwest of the Realm. It’s locked, and nobody has told you where the Onyx Key is yet.');
    return has(Q.FLAME) || !k('flame') ? go(TWILIGHT, 'Enter Twilight Tomb', 'The entrance is inside Twilight Cathedral, in the northwest of the Realm, and you have the Onyx Key ready.') : full;
  }
  if (q.stage === 6 && !has(Q.BLACK)) {
    if (!k('black')) return ask('Learn what comes next', 'Seacrest is behind you, yet Mantor isn’t done. Mesron asks you to keep faith and keep digging.');
    if (!has(Q.ONYX)) return k('onyx') ? go(26, 'Find the Onyx Key', 'It unlocks Twilight Tomb, where the Black Key is hidden. You’ll find the Onyx Key on the lowest level of the dungeon in the east of the Realm.') : go(TWILIGHT, 'Find the Black Key', 'It lies in Twilight Tomb, but the entrance is locked, and nobody has told you where the Onyx Key is yet.');
    return has(Q.FLAME) ? full : k('flame') ? full : go(TWILIGHT, 'Find the Black Key', 'It lies in Twilight Tomb, past a pitch-black hall that snuffs out every ordinary light.');
  }
  if (q.stage >= 7 && !k('despair')) return ask('Find the sorcerers', 'Morle has been kidnapped and time is running out. Wherever the sorcerers are hiding, the Black Key must open the way. Knights have no health cap, so stock up on all the hit points you can buy.');
  return full; // Mesron, or someone, has said all of it
}
