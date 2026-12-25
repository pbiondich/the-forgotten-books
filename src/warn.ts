// INVENTED: what somebody ought to say on the spot before the two great risks of Landor, the castle's chests and Rivercrest Tomb. The original leaves it
// to its townsfolk: "Put money in the bank, in case of death." and "Time Sap the guards." They are right, and magic is its answer to both places. On
// its numbers, with 400 hit points and no spells, the first chest killed 96 automatic heroes of 96 and the tomb 24 of 48; with ten Fireballs, 6 of 32 and none.
// Reading the Book of Magic does not save anyone at the chest, but in the tomb it brings 24 down to 7, and to none with three Fireballs to begin with.
import * as R from './rules.ts';
import * as Q from './story.ts';
import { terms } from './ease.ts';
import { TOMB_CREATURES } from './words.ts';
import type { State } from './game.ts';

const num = (n: number) => n.toLocaleString('en');
/** The holding power of the magic you carry, counted in Fireballs. */
export const magic = (h: R.Hero) => h.spells[1] + h.spells[3] + (h.spells[0] >> 1);
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
/** What death would take from you now: everything the setting takes, less what you have not got. */
export function stake(s: State): string {
  const h = s.hero, safe = ' Gold in the bank stays safe.'; if (terms(s).soft) return h.gold > 200 ? `If you fall, you’ll lose ${num(h.gold - Math.max(200, h.gold >> 1))} of your ${num(h.gold)} gold.${safe}` : '';
  const lost = [h.weapons.some((n, i) => i > 0 && n > 0) ? 'your weapons' : '', h.spells.some((n) => n > 0) ? 'your magic' : '', h.gold > 200 ? `all but 200 of your ${num(h.gold)} gold` : ''].filter(Boolean);
  return lost.length ? `If you die, you lose ${list(lost)}.${h.gold > 200 ? safe : ''}` : '';
}
/** Asked before you open a chest whose lid raises the alarm. */
export function chestAsk(s: State, where: string): { text: string; yes: string } {
  const h = s.hero, n = h.spells[1], help = magic(h) >= 10 ? '' : Q.holds(s.quest, Q.WAND) && s.quest.wand > 0 ? 'Keep the Wand ready.' : terms(s).soft ? 'Fireballs stop them.' : `Fireballs stop them cold: ten give you a fighting chance, and you have ${n || 'none'}.`;
  return { text: [`Whatever’s inside is yours, though every guard in the ${where} will chase you until you get out.`, help, stake(s)].filter(Boolean).join(' '), yes: 'Open it' };
}
/** Said at the stairs of Rivercrest Tomb until the Wand is yours, or null when you are ready for it. */
export function tombRisk(s: State): string | null {
  const h = s.hero, most = Math.min(900, R.hpCap(h.rank)), low = h.hp < most * 0.75, bare = magic(h) < 5; if (Q.holds(s.quest, Q.WAND) || (!low && !bare)) return null;
  const blow = R.beastMost(h, Math.max(...TOMB_CREATURES.map((c) => c[1])));
  return `A single hit down there can cost ${blow} hit points. You have ${h.hp}${low ? ` of ${most}` : ''}${bare ? `${low ? ',' : ''} and ${magic(h) ? 'few' : 'no'} spells` : ''}. ${bare ? 'Pack five Fireballs, and fall back on the Book of Magic when they run out.' : 'A healer can patch you up for one gold per hit point.'}`;
}
