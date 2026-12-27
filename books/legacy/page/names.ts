// What a thing is called before the hero. One function for the satchel, the lists of Hold and Use and the note beside a command, so that none of them says too much: the
// scroll the peasant carries is a leather scroll to him until the voice in the museum has told him what it is.
import { PACK } from '../src/pack.ts';
import { EXHIBIT, ITEM, type State } from '../src/state.ts';
import { W } from './words.ts';
export function itemName(s: State, i: number): string { return i === ITEM.compendium && s.story.exhibits[EXHIBIT.welcome] < 2 ? W.bag.scroll : i === ITEM.mail && s.dealings.mailTo !== null ? W.bag.mailFor(PACK.towns[s.dealings.mailTo]) : PACK.items[i]; }
/** A choice of a list as the hero would say it. */
export const choiceName = (s: State, label: string) => (label === PACK.items[ITEM.compendium] ? itemName(s, ITEM.compendium) : label);
/** The coins he carries, by the first word of their names. */
export function coins(s: State): { name: string; count: number }[] { return PACK.items.flatMap((n, i) => (i >= ITEM.jadeCoin && i < ITEM.jadeCoin + 7 && s.items[i] > 0 ? [{ name: n.replace(/ Coin$/, ''), count: s.items[i] }] : [])); }
