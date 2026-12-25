// The quest: what you carry, what Mesron says, and what to do next. Pure data and lookups.
// The words, the order of events, the keys and the gains are the original's (docs/original-rules.md).
import { DATA } from './data.ts';
import { RANKS, type Hero } from './rules.ts';

/** Items as the original numbers them. */
export const GOLD = 0, IRON = 2, BRASS = 3, COPPER = 4, SILVER = 5, EMERALD = 6, HORN = 13, WAND = 14, ORB = 20;
export const ITEMS: Record<number, { name: string; note: string }> = {
  [GOLD]: { name: 'Gold Key', note: 'Opens the Hall of Visions' }, [IRON]: { name: 'Iron Key', note: 'Opens a door in the southwest of Redstone Castle' },
  [BRASS]: { name: 'Brass Key', note: 'Opens the northwest wing of Redstone Castle' }, [COPPER]: { name: 'Copper Key', note: 'Opens the room of the Orb' },
  [SILVER]: { name: 'Silver Key', note: 'Opens every door in Redstone Castle' }, [EMERALD]: { name: 'Emerald Key', note: 'Fits no door in the castle' },
  [HORN]: { name: 'Unicorn Horn', note: 'A holy thing. Someone will want it back' }, [WAND]: { name: 'Wand of Power', note: 'Restores 200 hit points' },
  [ORB]: { name: 'Orb of Enchantment', note: 'Light turns slowly inside it' },
};
export interface Quest { stage: number; has: number[]; wand: number; chests: number[]; lessons: number; maps: boolean; guardians: number; coffins?: number /* opened in the dungeons */ }
export const newQuest = (): Quest => ({ stage: 0, has: [GOLD], wand: 0, chests: [], lessons: 0, maps: false, guardians: 0 });
export const holds = (q: Quest, item: number) => q.has.includes(item);
export const fits = (q: Quest, key: number) => holds(q, key) || holds(q, SILVER);
/** Special chests give the first of these you do not have yet; the Copper Key's chest also holds Strength +5. */
export const CACHE: readonly { item: number; strength?: number }[] = [{ item: EMERALD }, { item: COPPER, strength: 5 }, { item: IRON }, { item: HORN }];

type Gains = Partial<Record<'strength' | 'agility' | 'stamina' | 'intelligence' | 'charisma', number>>;
export const gain = (h: Hero, g: Gains) => { for (const [k, v] of Object.entries(g)) { const s = k as keyof Gains; h[s] = Math.min(80, h[s] + v!); } };
/** What Mesron waits for at each stage, and what he gives when it is done. */
const DEEDS: { need: number | null; says: number; rank: number; gains: Gains }[] = [
  { need: null, says: 1, rank: 1, gains: { agility: 5, strength: 5 } },
  { need: WAND, says: 2, rank: 2, gains: { stamina: 10 } },
  { need: ORB, says: 3, rank: 3, gains: { strength: 10 } },
];
export interface Vision { text: string; rose: boolean; kept: boolean }
export const RISES = DEEDS.length;
/** Stand before Mesron. Changes the hero and the quest when a stage is complete. */
export function vision(h: Hero, q: Quest): Vision {
  const d = DEEDS[q.stage]; if (!d || (d.need !== null && !holds(q, d.need))) return { text: DATA.castle.mesron[q.stage === 1 ? 9 : 8], rose: false, kept: false };
  const kept = h.rank >= d.rank; // an older save may have won this rank already, with its gains
  if (!kept) { gain(h, d.gains); h.rank = d.rank; }
  q.stage++; if (q.stage === 3) q.has = q.has.filter((i) => ![GOLD, IRON, BRASS, COPPER].includes(i)).concat(SILVER);
  return { text: DATA.castle.mesron[d.says], rose: true, kept };
}

/** Elfron's lessons in charm. */
export const LESSONS = [{ cost: 1500, charisma: 10, says: 2 }, { cost: 3000, charisma: 5, says: 3 }] as const;

export interface Goal { title: string; text: string; at: { x: number; y: number } | null }
export const CASTLE_AT = { x: 18, y: 74 }, RIVERCREST_AT = { x: 12, y: 13 };
export function goal(q: Quest): Goal {
  if (q.stage === 0) return { title: 'Speak with Mesron', text: 'The wizard waits in the Hall of Visions at Redstone Castle, in the far southwest of Landor. You carry the Gold Key to its door.', at: CASTLE_AT };
  if (q.stage === 1) return holds(q, WAND) ? { title: 'Take the Wand to Mesron', text: 'Return to the Hall of Visions at Redstone Castle.', at: CASTLE_AT }
    : { title: 'Find the Wand of Power', text: `It lies in the tomb under Rivercrest Cathedral, in the northwest. ${q.guardians ? `${3 - q.guardians} of its three guardians remain.` : 'Three guardians keep it.'}`, at: RIVERCREST_AT };
  if (q.stage === 2) {
    if (holds(q, ORB)) return { title: 'Show Mesron the Orb', text: 'Return to the Hall of Visions at Redstone Castle.', at: CASTLE_AT };
    return { title: 'Take the Orb of Enchantment', text: `It is kept in Redstone Castle, behind a brass lock and then a copper one. ${holds(q, COPPER) ? 'You have both keys.' : 'You have the Brass Key. The Copper Key is in one of the five finest chests in the castle, and opening any chest brings the guards.'}`, at: CASTLE_AT };
  }
  return { title: 'Reach the Realm of Sorcerers', text: `You are Mesron's ${RANKS[3]}, and Mantor is coming. The way to the Realm is not built yet, so the story rests here for now.`, at: null };
}
