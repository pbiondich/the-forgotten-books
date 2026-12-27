// The cast: everyone with a name or a face of their own. Which pictures exist is written by tools/cast.py into castart.ts;
// anyone whose picture has not been made yet is shown with older art, so any key here is always safe to use.
import { FIGURES, PAINTED } from './castart.ts';

/** `tile` is the figure on the town sheet that stands in, `face` the shopkeeper's portrait that does. */
interface Member { name: string; about: string; tile: number; face?: number }
export const CAST = {
  mesron: { name: 'Mesron', about: 'the wizard', tile: 82 },
  morle: { name: 'Morle the Magician', about: 'an old man in flowing blue robes', tile: 82 },
  elfron: { name: 'Elfron the Beguiler', about: 'a stout man with gold-capped teeth', tile: 255 },
  maps: { name: 'The Hall of Maps', about: 'the keeper of the maps', tile: 82 },
  kelfar: { name: 'King Kelfar', about: 'king of the second land', tile: 255 },
  simon: { name: 'Simon the Stooge', about: 'the king’s jester', tile: 83 },
  mantor: { name: 'Mantor', about: 'the evil sorcerer', tile: 82 },
  guard: { name: 'Guard', about: 'a guard of Redstone Castle', tile: 80 },
  fortguard: { name: 'Guard', about: 'a guard of the Great Fortress', tile: 80 },
  holyone: { name: 'The Holy One', about: 'the Holy One of the cathedral', tile: 82 },
  priest: { name: 'Priest', about: 'a priest', tile: 82 },
  blindpriest: { name: 'The blind priest', about: 'a blind priest in robes', tile: 82 },
  ghost: { name: 'The gnarled old man', about: 'an old man, almost translucent', tile: 82 },
  mystic: { name: 'Mystic', about: 'a mystic', tile: 82, face: 4 },
  sorcerer: { name: 'Sorcerer', about: 'a sorcerer of the Conclave', tile: 82 },
  demon: { name: 'Demon', about: 'a guard of the Conclave', tile: 80 },

  child: { name: 'The child', about: 'a child in a blanket for a cape, hundreds of years later', tile: 83 },
  // Behind the counters. `face` is the older portrait that stands in.
  magic: { name: 'Shopkeeper', about: 'a dealer in magic', tile: 81, face: 4 },
  weapons: { name: 'Shopkeeper', about: 'a weapon seller with a scar', tile: 81, face: 1 },
  armour: { name: 'Shopkeeper', about: 'a huge armourer in ring mail', tile: 81, face: 1 },
  travel: { name: 'Shopkeeper', about: 'a freckled man in a red cap, who sells mounts', tile: 81, face: 0 },
  bank: { name: 'Shopkeeper', about: 'a thin banker with a chain of gold coins', tile: 81, face: 5 },
  dealer: { name: 'Shopkeeper', about: 'a card dealer with a thin moustache', tile: 81, face: 2 },
  food: { name: 'Shopkeeper', about: 'a round, smiling grocer', tile: 81, face: 3 },
  inn: { name: 'Shopkeeper', about: 'a motherly innkeeper', tile: 81, face: 3 },
  barber: { name: 'Shopkeeper', about: 'a barber with a waxed moustache', tile: 81, face: 2 },
  tavern: { name: 'Shopkeeper', about: 'a laughing tavern keeper', tile: 81, face: 0 },
  healer: { name: 'Shopkeeper', about: 'a healer in a white hood', tile: 81, face: 3 },
  smith: { name: 'Shopkeeper', about: 'a smith with soot on one cheek', tile: 81, face: 1 },
} satisfies Record<string, Member>;
export type Who = keyof typeof CAST;
/** Who stands behind the counter of a shop, by its kind (see TRADE in counter.ts). Shops named after a woman have the smith. */
const TRADERS: Record<number, Who> = { 1: 'magic', 2: 'weapons', 3: 'armour', 4: 'travel', 5: 'bank', 6: 'food', 7: 'inn', 8: 'barber', 9: 'mystic', 10: 'tavern', 11: 'dealer', 18: 'healer' };
export const keeperOf = (q: { type: number; name: string }): Who => ((q.type === 2 || q.type === 3) && /^(Belinda|Enid|Sissy)/.test(q.name) ? 'smith' : TRADERS[q.type] ?? 'travel');
/** Tomb and dungeon creatures that get a figure here, each with a 'strike' pose. */
export type Beast = 'dustfiend' | 'ratlord' | 'asp' | 'vermin' | 'toad' | 'vine' | 'weird' | 'pluck' | 'shifter' | 'hulk' | 'seeker' | 'warlock' | 'winsel' | 'thunder' | 'drone' | 'zabor' | 'rotan' | 'mindzap' | 'disembowler' | 'wraith' | 'serpent' | 'vision' | 'squealer' | 'ogre'
  | (typeof FAR_KEYS)[number];
/** The creatures met only in the second land: monsters 32 to 42 in data.ts. Until a sheet of theirs is taken in, the original's tiles stand in. */
export const FAR_KEYS = ['mantray', 'ghoul', 'pincer', 'jovine', 'slake', 'cannibal', 'grabber', 'slither', 'flicker', 'gilgore', 'mindscream'] as const;
/** The creatures of the tombs, in the order of TOMB_CREATURES in words.ts. */
export const TOMB_KEYS: readonly Beast[] = ['dustfiend', 'ratlord', 'asp', 'vermin', 'toad', 'vine', 'weird', 'pluck'];
/** The creatures of the two dungeons, in the order of DUNGEON.names in dungeon-data.ts. */
export const DUNGEON_KEYS: readonly Beast[] = ['shifter', 'hulk', 'seeker', 'warlock', 'winsel', 'thunder', 'drone', 'zabor', 'rotan', 'mindzap', 'disembowler', 'wraith', 'serpent', 'vision', 'squealer', 'ogre'];
export const member = (who: Who): Member => CAST[who];
/** The address of someone's painted portrait, or null while there is none. */
export const portraitOf = (who: Who): string | null => (PAINTED.includes(who) ? `art/cast/${who}.webp` : null);
/** Which square of the cast sheet shows someone, in a pose such as 'arms' if that was drawn, and how big to draw it. Null while there is none. */
export function figure(who: Who | Beast, pose = ''): { t: number; size: number } | null {
  const at = (k: string) => FIGURES.findIndex(([n]) => n === k), t = pose && at(`${who}.${pose}`) >= 0 ? at(`${who}.${pose}`) : at(who); return t < 0 ? null : { t, size: FIGURES[t][1] };
}
