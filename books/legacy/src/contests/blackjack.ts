// Blackjack, in six towns. The original's program 16D, "GMB 1": read it beside data/listings/16D-blackjack.bas.
//
// There is no pack of cards: each card is a fresh number from 1 to 13, and what is over 10 counts 10. The house leans on the cards in four places,
// twice for itself and twice for you; all of it is the original's, and Paul's word is that it stays so.
// test/contests.test.ts plays whole sittings here and in those lines, on the same throws.
import type { Game } from '../game.ts';
import { int } from '../rules.ts';
import type { Table } from '../state.ts';
import type { Turn } from '../turn.ts';
import { fair } from './chance.ts';

/** One side of the table: what the cards come to, how many of the aces in it still count 11, how many cards. [J, S7, S3 and I, S6, S2] */
interface Hand { sum: number; aces: number; cards: number }
const MOST_BET = 500, BANK = 2000, HIT = 5, STAY = 6;

/** Play until the hero leaves. True if the house has closed because the hero won too much: then the town's guards come. */
export function* blackjack(g: Game): Turn<boolean> {
  const h = g.s.hero, came = h.gold; g.tell({ e: 'game', game: 'blackjack', on: true }); g.s.table = { game: 'blackjack', bet: 0, hero: [], dealer: [] };
  if (yield* g.yes('contests.wantInstructions', undefined, false)) { g.say('contests.blackjackHow'); g.say('contests.blackjackRules'); } // 190, 840-865
  for (let bet = 0, again = false; ;) { // 690-750
    if (!again) {
      const most = Math.min(h.gold, MOST_BET), n = yield* g.amount('contests.enterBet', undefined, most);
      if (!n) { if (yield* g.yes('contests.wantToQuit')) break; continue; } if (n > most) { g.say('contests.smallerBet'); continue; } bet = n;
    }
    yield* hand(g, bet); if (h.gold - came > BANK) break; // 693
    again = bet <= h.gold && (yield* g.yes('contests.betAgain', { bet }));
  }
  // 2000-2100. At exactly 2000 you may play on, but the bank counts as broken if you leave then
  const broke = h.gold - came >= BANK; g.s.table = null;
  if (broke) g.say('contests.brokeTheBank'); else if (h.gold === 0 && came > 9) { g.say('contests.rottenLuck'); g.change('gold', 5); } else g.say(came >= h.gold ? 'contests.couldHaveWon' : 'contests.greatJob');
  g.tell({ e: 'game', game: 'blackjack', on: false }); return broke;
}

/** 900 */
const card = (g: Game) => Math.min(10, int(fair(g).rnd() * 13 + 1));
const worth = (c: number) => (c === 1 ? 11 : c);

/** The dealer takes a card, and has it changed: his fifth is a ten if he has under 17, and one that would leave him between 17 and 21 and ahead of you is
 *  thrown back three times in ten, unless it is an ace. 950-956 */
function dealerTakes(g: Game, d: Hand, hero: number): number {
  let c = card(g);
  for (;;) { d.cards++; if (d.cards === 5 && d.sum < 17) c = 10; const sum = d.sum + worth(c), kind = fair(g).rnd() < 0.3; if (!(sum < 22 && sum > 16 && sum > hero && kind && c !== 1)) break; d.cards--; c = card(g); }
  if (c === 1) d.aces++; d.sum += worth(c); while (d.sum > 21 && d.aces) { d.aces--; d.sum -= 10; } return c;
}
/** You take a card. If it puts you over and there is no ace to count as 1, it is changed 35 times in 100, before you see it. 980-987 */
function heroTakes(g: Game, m: Hand): number {
  m.cards++; for (let c = card(g); ; c = card(g)) {
    if (c === 1) m.aces++; m.sum += worth(c); let changed = false;
    while (m.sum > 21) { const kind = fair(g).rnd() < 0.35; if (!m.aces) { changed = kind; break; } m.aces--; m.sum -= 10; }
    if (!changed) return c; m.sum -= c;
  }
}

/** One hand, from the first card to the gold. 255-640, 810-814 */
function* hand(g: Game, bet: number): Turn {
  const d: Hand = { sum: 0, aces: 0, cards: 0 }, m: Hand = { sum: 0, aces: 0, cards: 0 }, table: Table = { game: 'blackjack', bet, hero: [], dealer: [] }; g.s.table = table;
  const deal = (to: 'hero' | 'dealer', c: number | null, place = table[to].length) => { table[to][place] = c!; g.tell({ e: 'card', to, place, card: c }); };
  const lose = () => { g.sound(29); g.change('gold', -bet); }, win = (times = 1) => g.change('gold', bet * times);
  let hidden = dealerTakes(g, d, 0), open: number; deal('dealer', null); // 310
  do { open = dealerTakes(g, d, 0); if (open === 1 && hidden === 1) d.sum = 11; } while (open === 1 && hidden === 1); // 315: never two aces. The one thrown back still counts as a card, so his fifth, the ten, may come early
  deal('dealer', open); const stands = fair(g).rnd() < 0.5;
  if (d.sum >= 21 && !stands) { d.cards = 1; d.sum -= hidden; if (hidden === 1) { d.aces = 0; d.sum -= 10; } hidden = dealerTakes(g, d, 0); } // 320-340: half of his naturals are undone. Nobody sees it
  deal('hero', heroTakes(g, m));
  for (;;) { // 355-368
    deal('hero', heroTakes(g, m)); const total = { total: m.sum };
    if (m.sum > 21) { g.told('contests.total', total); g.say('contests.over21'); return lose(); }
    if (m.sum === 21 && m.cards === 2) { g.told('contests.total', total); g.say('contests.natural'); g.sound(36); return win(2); } // before the dealer's own is looked at
    if (d.sum === 21) { g.told('contests.total', total); deal('dealer', hidden, 0); g.say('contests.dealerBlackjack'); lose(); return g.say('contests.youLoseHand'); }
    if (m.sum === 21) { g.told('contests.total', total); break; } // also with five cards, so the dealer still plays for it
    if (m.cards === 5) { g.told('contests.total', total); g.say('contests.fiveCards'); g.sound(28); return win(); }
    if ((yield* g.pick('contests.total', total, [{ id: HIT, label: g.text('contests.hit') }, { id: STAY, label: g.text('contests.stay') }], HIT)) === STAY) break;
  }
  deal('dealer', hidden, 0); while (d.sum < 17) deal('dealer', dealerTakes(g, d, m.sum)); // 500-520
  if (d.sum > 21) { g.sound(28); g.say('contests.dealerBusts', { sum: d.sum }); return win(); }
  if (d.sum === m.sum) { g.sound(21); return g.say('contests.tie'); }
  if (d.sum > m.sum) { lose(); return g.say('contests.dealerWins', { sum: d.sum }); }
  g.sound(28); g.say('contests.youWinWith', { sum: m.sum }); win();
}
