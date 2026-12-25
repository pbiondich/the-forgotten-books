// The quest: what you carry, what Mesron says, and what to do next. Pure data and lookups.
// The words, the order of events, the keys and the gains are the original's (docs/original-rules.md, docs/original-endgame.md).
import { DATA } from './data.ts';
import { RANKS, count, type Hero } from './rules.ts';
import { CASTLE, RIVERCREST, SEACREST, TWILIGHT, whereIs } from './world.ts';

/** Items as the original numbers them. */
export const GOLD = 0, OPAL = 1, IRON = 2, BRASS = 3, COPPER = 4, SILVER = 5, EMERALD = 6, ONYX = 7, RUBY = 8, AGATE = 9, SAPPHIRE = 10, BLACK = 11, DIAMOND = 12,
  HORN = 13, WAND = 14, FLAME = 15, BOOK = 16, GOBLET = 17, CHALICE = 18, AMULET = 19, ORB = 20, SCROLL = 21, ROPE = 22, BREAD = 23;
export const ITEMS: Record<number, { name: string; note: string }> = {
  [GOLD]: { name: 'Gold Key', note: 'Opens the Hall of Visions' }, [OPAL]: { name: 'Opal Key', note: 'Opens every door in the Great Fortress' },
  [IRON]: { name: 'Iron Key', note: 'Opens a door in the southwest of Redstone Castle' },
  [BRASS]: { name: 'Brass Key', note: 'Opens the northwest wing of Redstone Castle' }, [COPPER]: { name: 'Copper Key', note: 'Opens the room of the Orb' },
  [SILVER]: { name: 'Silver Key', note: 'Opens every door in Redstone Castle' }, [EMERALD]: { name: 'Emerald Key', note: 'Opens the gate of the Inner Sanctum, in Rivercrest Tomb' },
  [ONYX]: { name: 'Onyx Key', note: 'Opens the way down from Twilight Cathedral' }, [RUBY]: { name: 'Ruby Key', note: 'Opens the flame\'s vault in the Great Fortress' },
  [AGATE]: { name: 'Agate Key', note: 'Opens the inner doors of the Great Fortress' }, [SAPPHIRE]: { name: 'Sapphire Key', note: 'Opens the east cells of the Great Fortress' },
  [BLACK]: { name: 'Black Key', note: 'Opens the Dungeon of Despair, to a Knight' }, [DIAMOND]: { name: 'Diamond', note: 'It catches every light there is' },
  [HORN]: { name: 'Unicorn Horn', note: 'A holy thing. Someone will want it back' }, [WAND]: { name: 'Wand of Power', note: 'Restores 200 hit points' },
  [FLAME]: { name: 'Eternal Flame', note: 'Burns where no torch will' }, [BOOK]: { name: 'Book of Magic', note: 'Five spells, each paid for in blood' },
  [GOBLET]: { name: 'Crystal Goblet', note: 'A holy thing. Someone will want it back' }, [CHALICE]: { name: 'Chalice of Arvyl', note: 'A holy thing. Someone will want it back' },
  [AMULET]: { name: 'Moonstone Amulet', note: 'Lets you pass the strange force in the cathedrals, and fills an empty larder' },
  [ORB]: { name: 'Orb of Enchantment', note: 'Light turns slowly inside it' }, [SCROLL]: { name: 'Scroll of Scalna', note: 'Draws the map of a dungeon as you walk it' },
  [ROPE]: { name: 'Rope & Hooks', note: 'For mountains, and holes in ceilings' }, [BREAD]: { name: 'Bread of Life', note: 'Each loaf restores 100 hit points' },
};
/** What the player does with a thing held in the hand. */
export const USES: Record<number, string> = { [WAND]: 'Wave', [AMULET]: 'Rub', [HORN]: 'Blow', [ORB]: 'Gaze', [BREAD]: 'Eat' };
export interface Quest {
  stage: number; has: number[]; wand: number; chests: number[]; lessons: number; maps: boolean; guardians: number;
  bread: number; amulet: number; // loaves carried, and rubs left in the Moonstone
  worthy: number[]; robbed: number; // cathedrals whose relic you brought back; offering chests robbed anywhere
  clock: number; // the attack on Seacrest: 0 not yet, 1 to 39 running, LOST or SAVED
  been: number[]; // places entered at least once
  coffins?: number; // opened in the dungeons
  fort?: number[]; clever?: boolean; alms?: boolean; /* the blind priest has been paid, and remembers */ // chests opened in the Great Fortress, and Simon's lesson paid for
  won?: boolean; // the Evil Book is destroyed
}
export const LOST = 40, SAVED = 255;
export const newQuest = (): Quest => ({ stage: 0, has: [GOLD, BOOK], wand: 0, chests: [], lessons: 0, maps: false, guardians: 0, bread: 0, amulet: 0, worthy: [], robbed: 0, clock: 0, been: [] });
export const holds = (q: Quest, item: number) => q.has.includes(item);
export const gives = (q: Quest, ...items: number[]) => { for (const i of items) if (!holds(q, i)) q.has.push(i); if (items.includes(WAND)) q.wand = 3; if (items.includes(AMULET)) q.amulet = 4; };
export const loses = (q: Quest, ...items: number[]) => { q.has = q.has.filter((i) => !items.includes(i)); };
/** Whether a door's lock gives way: the Silver Key stands for all of Redstone Castle's, the Opal for all of the fortress's. */
export const fits = (q: Quest, key: number) => holds(q, key) || holds(q, [RUBY, AGATE, SAPPHIRE].includes(key) ? OPAL : SILVER);
/** Special chests give the first of these you do not have yet; the Copper Key's chest also holds Strength +5. */
export const CACHE: readonly { item: number; strength?: number }[] = [{ item: EMERALD }, { item: COPPER, strength: 5 }, { item: IRON }, { item: HORN }];

type Gains = Partial<Record<'strength' | 'agility' | 'stamina' | 'intelligence' | 'charisma', number>>;
export const gain = (h: Hero, g: Gains) => { for (const [k, v] of Object.entries(g)) { const s = k as keyof Gains; h[s] = Math.min(80, h[s] + v!); } };
/** What Mesron waits for at each stage, and what he gives when it is done. `says` is a line of DATA.castle.mesron. */
interface Deed { done: (q: Quest) => boolean; says: number | null; rank?: number; gains?: Gains; then?: (q: Quest) => void }
const DEEDS: Deed[] = [
  { done: () => true, says: 1, rank: 1, gains: { agility: 5, strength: 5 } },
  { done: (q) => holds(q, WAND), says: 2, rank: 2, gains: { stamina: 10 } },
  { done: (q) => holds(q, ORB), says: 3, rank: 3, gains: { strength: 10 }, then: (q) => { loses(q, GOLD, IRON, BRASS, COPPER); gives(q, SILVER); } },
  { done: (q) => holds(q, OPAL) || holds(q, AGATE), says: 4 }, // from here on Cramford lies in ruins
  { done: (q) => q.been.includes(30), says: 5, then: (q) => { q.clock = 1; } },
  { done: (q) => q.clock === SAVED, says: 6, gains: { intelligence: 5 } },
  { done: (q) => holds(q, BLACK), says: 7, rank: 4, gains: { agility: 5, strength: 5, intelligence: 5 } },
];
export interface Vision { text: string; rose: boolean; kept: boolean; gains: string; rank: number | null }
export const RISES = DEEDS.length;
/** What Mesron said on the way into this stage. */
export const lastWords = (stage: number) => DATA.castle.mesron[DEEDS[Math.min(stage, DEEDS.length) - 1]?.says ?? 1];
/** Whether Mesron has something to say to you now. */
export const ready = (q: Quest) => !!DEEDS[q.stage]?.done(q) || (q.stage === 5 && q.clock === LOST);
const spell = (g: Gains) => Object.entries(g).map(([k, v]) => `${k[0].toUpperCase()}${k.slice(1)} +${v}`).join(', ');
/** Stand before Mesron. Changes the hero and the quest when a stage is complete. */
export function vision(h: Hero, q: Quest): Vision {
  if (q.stage === 5 && q.clock === LOST) q.stage = 6; // the original passes over a lost Seacrest without a word
  const d = DEEDS[q.stage]; if (!d || !d.done(q)) return { text: DATA.castle.mesron[q.stage === 1 ? 9 : 8], rose: false, kept: false, gains: '', rank: null };
  const kept = d.rank !== undefined && h.rank >= d.rank; // an older save may have won this rank already, with its gains
  if (!kept) { gain(h, d.gains ?? {}); if (d.rank !== undefined) h.rank = d.rank; }
  q.stage++; d.then?.(q); return { text: DATA.castle.mesron[d.says!], rose: true, kept, gains: kept ? '' : spell(d.gains ?? {}), rank: d.rank ?? null };
}

/** Elfron's lessons in charm. */
export const LESSONS = [{ cost: 1500, charisma: 10, says: 2 }, { cost: 3000, charisma: 5, says: 3 }] as const;

export interface Goal { title: string; text: string; at: { x: number; y: number } | null; land: number }
export const spot = (id: number, dx = 1, dy = 1) => { const w = whereIs(id)!; return { at: { x: w.x + dx, y: w.y + dy }, land: w.land }; };
export const CASTLE_AT = spot(CASTLE).at, RIVERCREST_AT = spot(RIVERCREST).at;
const HOME = spot(CASTLE), RIVER = spot(RIVERCREST), DUSK = spot(TWILIGHT), FORT = spot(28, 1, 0), PIT = spot(26, 1, 0), DESPAIR = spot(27, 1, 0), SEA = spot(SEACREST, 1, 0);
const TELL = 'Return to the Hall of Visions at Redstone Castle.', BACK = ' From the Realm, a boat or an eagle will carry you home over the edge of the map.';
/** What to do next, and where. `land` is the land you stand in. */
export function goal(q: Quest, land = 0, toll = 14000): Goal {
  const to = (title: string, text: string, w: { at: { x: number; y: number } | null; land: number }): Goal => ({ title, text, ...w });
  const tell = (title: string) => to(title, TELL + (land ? BACK : ''), HOME);
  if (q.won) return { title: 'Count of Questron, Baron of Landor', text: 'Mantor is gone, and both books with him. The land is at peace, and yours to wander for as long as you like.', at: null, land };
  if (q.stage === 0) return to('Speak with Mesron', 'From Questron the wizard can reach you only in the Hall of Visions at Redstone Castle, in the far southwest of Landor. You carry the Gold Key to its door.', HOME);
  if (q.stage === 1) {
    if (holds(q, WAND)) return tell('Take the Wand to Mesron');
    if (holds(q, EMERALD)) return to('Find the Wand of Power', 'It lies in the Inner Sanctum of the tomb under Rivercrest Cathedral, in the northwest. The Emerald Key opens the sanctum\'s gate. What lives there hits hard, so take magic with you.', RIVER);
    return to('Find the Emerald Key', 'The Wand of Power lies in the tomb under Rivercrest Cathedral, behind a gate that only the Emerald Key opens. The key is in one of the five finest chests in Redstone Castle, and opening any chest there brings the guards. Bank your gold first, and take Fireballs.', HOME);
  }
  if (q.stage === 2) {
    if (holds(q, ORB)) return tell('Show Mesron the Orb');
    if (!holds(q, BRASS)) return to('Visit Morle the Magician', 'The Orb of Enchantment is kept in Redstone Castle, behind a brass lock and then a copper one. Morle lives in the tomb under Rivercrest Cathedral, and has the Brass Key.' + (q.alms ? '' : ' Carry 200 gold: a blind priest on the way down asks for it.'), RIVER);
    return to('Take the Orb of Enchantment', `It is kept in Redstone Castle, behind a brass lock and then a copper one. ${holds(q, COPPER) ? 'You have both keys.' : 'You have the Brass Key. The Copper Key is in one of the five finest chests in the castle, and opening any chest brings the guards.'}`, HOME);
  }
  if (q.stage === 3) {
    if (holds(q, OPAL) || holds(q, AGATE)) return tell('Bring Mesron word from the Realm');
    if (!land) return to('Cross to the Realm of Sorcerers', 'Show the Orb to Morle the Magician, in the tomb under Rivercrest Cathedral, and he can send you there. A boat or a trained eagle can also carry you over the edge of the map.', RIVER);
    return to('Find the Agate Key', 'It is on the sixth level of a dungeon in the east of the Realm. It opens the way to King Kelfar in the Great Fortress. Take Rope & Hooks, or you will not climb out again.', PIT);
  }
  if (q.stage === 4) {
    if (q.been.includes(30)) return tell('Tell Mesron of Twilight Tomb');
    if (!holds(q, ONYX)) return to('Find the Onyx Key', 'It opens the tomb under Twilight Cathedral, in the Realm. It is on the eighth and lowest level of the dungeon in the east. Take Rope & Hooks, or you will not climb out again.', PIT);
    if (!holds(q, FLAME)) return to('Take the Eternal Flame', 'A hall in Twilight Tomb puts out every other light. The Flame burns in the Great Fortress, in the southwest of the Realm, behind a door that needs the Ruby Key.', FORT);
    return to('Enter Twilight Tomb', 'The way down is in Twilight Cathedral, in the northwest of the Realm. The Onyx Key opens it, and the Eternal Flame will light the dark hall. It is a very long way down there, so take plenty of food.', DUSK);
  }
  if (q.stage === 5) {
    if (q.clock === SAVED) return tell('Seacrest is saved');
    if (q.clock === LOST) return to('Seacrest is lost', TELL + (land ? BACK : ''), HOME);
    return to('Save Seacrest', `Mantor himself is in the town, in the west of Landor. Reach him and strike once. ${count(LOST - q.clock, 'more meal')} on the road and it will be too late.`, SEA);
  }
  if (q.stage === 6) {
    if (holds(q, BLACK)) return tell('Take the Black Key to Mesron');
    if (!holds(q, FLAME)) return to('Take the Eternal Flame', 'The Black Key lies in Twilight Tomb, past a hall that puts out every other light. The Flame burns in the Great Fortress, behind a door that needs the Ruby Key.', FORT);
    return to('Find the Black Key', 'It lies at the far end of Twilight Tomb, past the hall where only the Eternal Flame will burn. It is a very long way, so take plenty of food.', DUSK);
  }
  return to('Enter the Dungeon of Despair', `Morle has been kidnapped, and the sorcerers are about to finish a new Evil Book. You are a ${RANKS[4]}, and the Black Key opens the door. The lowest level has a pit that leads to them. Read the Destruct spell from your Book of Magic inside their circle. Mantor will burn you all along that last road, so go with ${toll.toLocaleString('en')} hit points or more: a Knight has no limit, and any healer sells them.`, DESPAIR);
}
