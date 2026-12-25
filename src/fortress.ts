// King Kelfar's Great Fortress. Read from the original (docs/original-endgame.md) unless a line says it is invented.
import * as Q from './story.ts';
import { terms } from './ease.ts';
import { WORDS } from './words.ts';
import { tileAt } from './world.ts';
import type { Game } from './game.ts';
import type { Here, PlaceRules } from './places.ts';

const W = WORDS.fortress, KING = [14, 9, 19, 11] as const, JESTER = [38, 28, 43, 35] as const, HEARTH = [37, 12] as const;
const within = (g: Game, z: readonly [number, number, number, number]) => g.s.x >= z[0] && g.s.x <= z[2] && g.s.y >= z[1] && g.s.y <= z[3];
const flags = (g: Game) => (g.s.town!.flags ??= {});
const tidy = (t: string) => t.trim();
const at = (x: number, y: number) => y * 100 + x;

/** What King Kelfar gives for a yes. INVENTED, on the Gentler setting: he also calls off his guards, whom you have probably roused by now. */
function swear(g: Game) {
  const s = g.s, q = s.quest, h = s.hero; if (Q.holds(q, Q.OPAL)) return;
  Q.loses(q, Q.SAPPHIRE, Q.RUBY, Q.AGATE); Q.gives(q, Q.OPAL); g.earn(5000); Q.gain(h, { stamina: 5 }); g.events.push({ e: 'prize' }, { e: 'scene', who: 'kelfar', title: 'King Kelfar', text: tidy(W[7]) });
  g.say('King Kelfar gives you the Opal Key and 5000 gold. Stamina +5.', 'gold'); if (s.town!.hostile && terms(s).soft) { s.town!.hostile = false; g.say('The king lifts a hand, and his guards put up their swords.', 'good'); }
}
export const fortress: PlaceRules = {
  guards: { hp: (r) => 60 + (r() & 15), extra: 211 }, alarm: 'A horn sounds from the walls. The guards of the fortress come for you!',
  enter(g) { for (const p of g.s.town!.people) { if (p.kind === 'guard') p.cast = 'fortguard'; else if (p.kind === 'keeper') Object.assign(p, { cast: 'simon', safe: true, still: true }); } },
  cell(g, x, y, t) {
    if (t === 60) return Q.holds(g.s.quest, Q.FLAME) ? 135 : t; if (t >= 74 && t <= 77 && g.s.quest.fort?.includes(at(x - (t & 1), y))) return 78 + (t & 1); return t;
  },
  ahead(g, x, y, t) {
    if (t === 60) return { kind: 'flame', x, y, label: 'Take the Eternal Flame' };
    return t >= 74 && t <= 77 ? { kind: 'chest', x: x - (t & 1), y, label: 'Open the chest', ask: { text: 'Open the chest? What is inside is yours, but every guard in the fortress will come for you.', yes: 'Open it' } } : null;
  },
  open(g, a) {
    const q = g.s.quest; if (a.kind === 'flame') { Q.gives(q, Q.FLAME); g.events.push({ e: 'prize' }); g.say('You take the Eternal Flame. It does not burn you.', 'gold'); g.townTurn(); return; }
    const rich = tileAt(g.townDef!.map, a.x, a.y) === 74; q.fort = [...(q.fort ?? []), at(a.x, a.y)]; g.events.push({ e: 'chest' });
    if (rich) { // whichever of the two you open first holds the Sapphire Key, and the other the Ruby
      const key = Q.holds(q, Q.OPAL) ? null : !Q.holds(q, Q.SAPPHIRE) ? Q.SAPPHIRE : !Q.holds(q, Q.RUBY) ? Q.RUBY : null;
      if (key === null) g.say('Empty!', 'dim'); else { Q.gives(q, key); g.events.push({ e: 'prize' }); g.say(`You find the ${Q.ITEMS[key].name}!`, 'gold'); }
    } else { const n = (g.r() & 63) + 15 + (g.r() & 1) * 5, gold = n - (n >> 2); g.earn(gold); g.say(`You find ${gold} gold.`, 'gold'); }
    g.alarm(); g.townTurn();
  },
  step(g) {
    const f = flags(g), q = g.s.quest;
    if (within(g, KING) && !f.king) { f.king = 1; g.events.push({ e: 'scene', who: 'kelfar', title: 'King Kelfar', text: Q.holds(q, Q.OPAL) ? tidy(W[8]) : tidy(W[6]).replace('\n\n', '\n') }); return true; }
    if (within(g, JESTER) && !f.simon) { f.simon = 1; g.events.push({ e: 'scene', who: 'simon', title: 'Simon the Stooge', text: q.clever ? tidy(W[4]) : tidy(W[1]) }); return true; }
    return false;
  },
  here(g): Here {
    const q = g.s.quest, f = flags(g), h = g.s.hero;
    if (within(g, KING)) {
      if (Q.holds(q, Q.OPAL)) return { who: 'kelfar', title: 'King Kelfar', text: `"${tidy(W[8])}"`, choices: [...(Q.holds(q, Q.FLAME) ? [] : [{ label: 'The Eternal Flame', walk: [HEARTH[0] + 1, HEARTH[1]] as const, main: true }]), ...(q.clever ? [] : [{ label: 'The other hall', walk: [42, 35] as const }])], brave: true };
      if (f.king === 2) return { who: 'kelfar', title: 'King Kelfar', text: `"${tidy(W[9])}" He will not look at you again today.`, choices: [], brave: true };
      return { who: 'kelfar', title: 'King Kelfar', text: '"An evil force is invading my realm. I need a hero. Is it you?"', brave: true, choices: [{ label: 'Yes, it is I', main: true, go: swear }, { label: 'No', go: (x) => { flags(x).king = 2; x.say(`"${tidy(W[9])}"`, 'bad'); } }] };
    }
    if (within(g, JESTER)) return q.clever ? { who: 'simon', title: 'Simon the Stooge', text: `"${tidy(W[4])}"`, choices: [], brave: true }
      : { who: 'simon', title: 'Simon the Stooge', text: '"It doesn\'t work on me but, uh, it can make you real smart. It\'s 2000 Gold. Ok?"', brave: true, choices: [{ label: 'Pay 2000 gold', main: true, off: h.gold < 2000, go: (x) => { if (!x.pay(2000)) return; x.s.quest.clever = true; Q.gain(x.s.hero, { intelligence: 10 }); x.events.push({ e: 'prize' }, { e: 'scene', who: 'simon', title: 'Simon the Stooge', text: `${tidy(W[2])}\n${tidy(W[3])}` }); x.say('Intelligence +10.', 'good'); } }, { label: 'Keep your gold', go: (x) => x.say('"Uh, ok."', 'dim') }] };
    const opal = Q.holds(q, Q.OPAL), saph = Q.holds(q, Q.SAPPHIRE), ruby = Q.holds(q, Q.RUBY), agate = Q.holds(q, Q.AGATE), fire = Q.holds(q, Q.FLAME);
    const text = opal ? `The Opal Key opens every door here. ${fire ? 'You have the Eternal Flame.' : 'The Eternal Flame burns in its vault, in the middle of the north.'}`
      : !saph ? 'Three locks bar the way: sapphire, ruby and agate. One of the finest chests stands open to anyone, by the west wall.' : !ruby ? 'You have the Sapphire Key. It opens the three cells east of the middle. The other fine chest is in the southernmost.'
        : `You have the Ruby Key. It opens the vault of the Eternal Flame${fire ? ', which you have emptied' : ', in the middle of the north'}, and the outer door to the king. ${agate ? 'The Agate Key opens his inner door.' : 'His inner door wants an Agate Key, and that is not here.'}`;
    return { title: 'A Great Fortress', text, brave: true, choices: [...(opal || ruby ? (fire ? [] : [{ label: 'The Eternal Flame', walk: [HEARTH[0] + 1, HEARTH[1]] as const, main: true }]) : [{ label: saph ? 'The southern cell' : 'The west wall', walk: (saph ? [39, 39] : [7, 22]) as readonly [number, number], main: true }]), ...(opal || (ruby && agate) ? [{ label: 'The king', walk: [16, 11] as const, main: fire && !opal }] : []), ...(opal || agate ? [{ label: 'The other hall', walk: [42, 35] as const }] : [])] };
  },
};
