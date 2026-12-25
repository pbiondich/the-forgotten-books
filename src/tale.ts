// The hero's own story for the journal: ranks, treasures, places first seen, and deaths, each with its day. INVENTED; the original
// kept no journal. Only a key and a day are saved, in `state.tale`, and the words are made here when the page is opened.
import type { State, Tone } from './game.ts';
import { RANKS } from './rules.ts';
import * as Q from './story.ts';
import { TOWNS } from './world.ts';

/** Something worth remembering. No day means it happened before the game began to write such things down. */
export interface Mark { k: string; day?: number }
const PLAIN = [Q.GOLD, Q.BOOK, Q.ROPE, Q.BREAD]; // carried from the start, or bought
const DUNGEON: Record<number, string> = { 26: 'the eastern dungeon', 27: 'the Dungeon of Despair' };
const called = (id: number) => DUNGEON[id] ?? TOWNS[id]?.name.replace(/^(The|A) /, 'the ') ?? 'a strange place';

/** Everything that is true of the hero now, in the order it is likely to have happened. */
function facts(s: State): string[] {
  const q = s.quest, h = s.hero, out = ['shore']; if (h.wins) out.push('win');
  for (const id of q.been) out.push(`at${id}`); if (s.delve) out.push(`at${s.delve.id}`); if (s.land) out.push('realm');
  for (const i of q.has) if (!PLAIN.includes(i)) out.push(`has${i}`); for (let r = 1; r <= h.rank; r++) out.push(`rank${r}`);
  if (q.stage >= 4) out.push('cramford'); if (q.clock === Q.SAVED) out.push('saved'); if (q.clock === Q.LOST) out.push('lost'); if (q.won) out.push('won');
  if (s.over === 'dead') out.push(`dead${s.town?.id ?? s.delve?.id ?? 0}:${h.day}`);
  return out;
}
/** Write down whatever is new. Called after every action; a visit to a place is nobody's story. */
export function remember(s: State) {
  if (s.tour) return; const old = !s.tale && (s.hero.day > 1 || s.quest.been.length > 1), tale = (s.tale ??= []), had = new Set(tale.map((m) => m.k));
  for (const k of facts(s)) if (!had.has(k)) tale.push(k === 'shore' ? { k, day: 1 } : old ? { k } : { k, day: s.hero.day });
}
function words(k: string): [string, Tone] {
  const n = parseInt(k.replace(/^\D+/, ''), 10);
  if (k.startsWith('dead')) return [n ? `You died in ${called(n)}, and Mesron pulled you back.` : 'You died on the road, and Mesron pulled you back.', 'bad'];
  if (k.startsWith('at')) return n > 100 ? [`You found ${called(n)}.`, 'bad'] : [`You first set foot in ${called(n)}.`, 'plain'];
  if (k.startsWith('has')) return [`You gained the ${Q.ITEMS[n]?.name ?? 'treasure'}.`, 'gold'];
  if (k.startsWith('rank')) return [`Mesron named you ${RANKS[n]}.`, 'good'];
  return ({ shore: ['You set out from the shore near Folman.', 'plain'], win: ['You won your first fight.', 'good'], realm: ['You reached the Realm of Sorcerers.', 'gold'], cramford: ['Cramford fell to Mantor.', 'bad'],
    saved: ['You drove Mantor out of Seacrest.', 'good'], lost: ['Seacrest fell to Mantor.', 'bad'], won: ['You destroyed the Evil Book, and Mantor with it.', 'gold'] } as Record<string, [string, Tone]>)[k] ?? [k, 'plain'];
}
/** The story so far, the latest first. */
export const story = (s: State) => [...(s.tale ?? [])].reverse().map((m) => { const [text, tone] = words(m.k); return { text, tone, day: m.day }; });
