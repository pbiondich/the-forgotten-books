// Stones of Wisdom: bidding on covered dice against a dealer, in the museum's display. The original's program 177, "STDRV": read it beside
// data/listings/177-stones.bas. Its help page, 134, serves only the page.
//
// Each has five dice and sees only his own. In turn they bid that there are at least so many of a value among all the dice, each bid higher than the last,
// until one of them doubts it. Who was wrong loses a die; who has none left loses the match, and with it some of his wits.
//
// The dealer thinks as the original has him think, oddities and all, and he does not look at your dice. His memory is one run of numbers, as it was there,
// because a few of his sums reach over the end of one list into the next, and what they find there is part of how he plays.
import type { Game } from '../game.ts';
import { ODDS } from '../pack/contests.ts';
import { int } from '../rules.ts';
import type { Table } from '../state.ts';
import type { Turn } from '../turn.ts';
import type { WordId } from '../words.ts';
import { fair } from './chance.ts';

const DEALER = 1, HERO = 2, BID = 5, CHALLENGE = 6;
/** Where each list begins [S1 to S7]: the odds; the dice, his and yours by turns; how many each has left; who first bid on a value this round (1 he, 2 you); how
 *  often you have bid on it; how many of it he holds; the values he has in mind. The first of a list is one further on. 910 */
const CHANCE = 0, DICE = 25, LEFT = 35, FIRST = 37, YOURS = 43, HIS = 49, MIND = 55;

/** One sitting: the numbers that the original keeps from one line to the next, whatever it left in them. */
class Sitting {
  g: Game; m: number[] = [...[0], ...ODDS, ...Array(40).fill(0)];
  count = 1; value = 0; lastCount = 0; lastValue = 0; // the bid that stands, and the one before [V5, V6, V7, V8]
  bids = 0; // this round [V2]
  yourCount = 0; yourValue = 0; // your last [VA, V9]
  free = 0; // one more that he credits you with [VB]
  bidder = 0; doubter = 0; // what is told by V3: 1 after a bid of his, so that you are the doubter; 2 when he doubts you
  second = false; // he had a bid ready and thought better of it [VC]
  bluffed = false; opening = 0; // [S9, SC]
  constructor(g: Game) { this.g = g; }
  get his() { return this.m[LEFT + DEALER]; } get yours() { return this.m[LEFT + HERO]; }
  dice(who: number) { return Array.from({ length: this.m[LEFT + who] }, (_, i) => this.m[DICE + i * 2 + who]); }
  /** How many dice show the value of the bid. 7210 */
  there(value: number, whose = [DEALER, HERO]) { return whose.reduce((n, w) => n + this.dice(w).filter((d) => d === value).length, 0); }
  /** 8090-8100 */
  matchBegins() { this.m[LEFT + DEALER] = this.m[LEFT + HERO] = 5; this.roundBegins(); }
  roundBegins() { this.count = 1; this.value = 0; for (let i = 1; i < 7; i++) this.m[YOURS + i] = 0; this.yourCount = this.yourValue = this.lastCount = this.lastValue = 0; }
  /** Ten dice, also those that are lost and lie under nobody's hand. 1110-1120 */
  throwDice() { for (const who of [DEALER, HERO]) for (let i = 0; i < 5; i++) this.m[DICE + i * 2 + who] = int(fair(this.g).rnd() * 6 + 1); this.free = 1; this.bluffed = false; this.opening = this.bids = 0; this.lastCount = this.lastValue = 0; for (let i = 1; i < 7; i++) this.m[FIRST + i] = 0; }

  // ---- the dealer ----
  /** The chance in 100 that `more` dice of a value are among `among` that he cannot see. 8610-8630 */
  odds(more: number, among: number) { return more <= 0 ? 100 : more > among ? 0 : this.m[CHANCE + (among - 1) * 5 + more]; }
  /** Whether he credits you with one of a value because you were the first to bid on it. Of sixes only early on. 7550, 7630 */
  credits(value: number) { return +(this.m[FIRST + value] === HERO && (value !== 6 || (this.bids <= 2 && this.yours >= 3))); }
  /** Makes his bid, and says whether it is one; false is a challenge. 7501-7916 */
  dealerBids(): boolean {
    const { m, g } = this, d = fair(g); this.lastCount = this.count; this.lastValue = this.value; this.bids++; this.second = false; const q = this.his, n = this.yours, nerve = () => g.s.dealings.stonesNerve;
    if (this.bids === 1 && q === 1) { this.count = 1; this.value = int(d.rnd() * 6 + 1); return this.settled(); } // 8310
    for (;;) { // 7710
      for (let i = 1; i < 7; i++) m[HIS + i] = 0; let die = 0; for (const v of this.dice(DEALER)) { die = v; m[HIS + v]++; }
      let k = 0; for (let i = 1; i < 7; i++) if (m[HIS + i] > this.count || (m[HIS + i] === this.count && i > this.value)) m[MIND + ++k] = i; // 7725: what he can bid on his own dice alone
      if (!k) { // 7525: he cannot. Does he believe you?
        const more = this.count - m[HIS + this.value]; if (more > 0) { if (more > n) return this.doubts(); this.free = this.credits(this.value); if (this.odds(more - this.free, n - this.free) < nerve()) return this.doubts(); }
        const bluff = d.rnd() < 0.15; if (bluff && !this.bluffed && this.bids < 4) { // 7810
          this.bluffed = true; let count: number, value = 7; // 7 is what the count of the loop before was left at: it is put down to 6
          const higher = d.rnd() < 0.5 || this.value === 6; if (higher) count = this.count + int(((d.rnd() * n) / 3) * q / (2 + this.bids / 2)) + 0.5; else { value = this.value + int(d.rnd() * (6 - this.value)) + 1; count = die; } // and here it is the value of his last die
          if (count > q + n) count = this.lastCount + 1; if (count > q + n) continue; this.value = value; this.count = count; return this.settled();
        }
        for (let i = 1; i < 7; i++) if (m[HIS + i] + m[YOURS + i] > this.count) m[MIND + ++k] = i; // 7751: with the dice you seem to have
        if (m[YOURS + this.value] !== 0 && this.value !== this.opening) this.free = 1; if (!k) { this.likeliest(); return this.settled(); }
      }
      const a = d.rnd(), b = d.rnd(), j = int((1 - a * b) * (k - 1) + 1), v = m[MIND + j]; // 7740: rather a high one than a low, but never the highest unless there is no other
      if (v > this.value && m[HIS + v] >= this.count) { this.value = v; this.count += int((((m[HIS + v] - this.count) * d.rnd() * q) / 3.7) * q / (this.bids + 1.7)); } // 7747
      else { this.value = v; const s = d.rnd() * (m[HIS + v] - this.count - 1) + 1; this.count = s + this.count + (((d.rnd() * n) / 3.5) * q) / (this.bids + 1.5); } // 7745
      return this.settled();
    }
  }
  private doubts() { this.doubter = DEALER; return false; }
  /** Of the six bids just above the one that stands, the one that seems likeliest. 7610-7680. There always is one: he has just let your bid pass, and one more of the same value
   *  asks no more of your covered dice than that did, because each bid of yours on a value counts as one die of it. So what the original would do without one, with a number left over from elsewhere, never comes up. */
  private likeliest() {
    const { m } = this, from = this.count * 6 + this.value; let most = 0, best = from;
    for (let j = from; j < from + 6; j++) { const count = int(j / 6), value = j - count * 6 + 1; this.free = this.credits(value); const among = this.yours - this.free; let p = this.odds(count - m[HIS + value] - m[YOURS + value] - this.free, among); if (m[YOURS + among] !== 0) p *= 0.9; /* by the number of dice and not by the value: the same variable was used for both */ if (p > most) { most = p; best = j; } }
    this.count = int(best / 6); this.value = best - this.count * 6 + 1;
  }
  /** Whole numbers, and higher than the bid before. 7910-7916 */
  private settled(): boolean {
    const { m } = this; this.value = int(this.value); this.count = int(this.count); if (this.opening === 0) { this.opening = this.value; if (m[YOURS + this.value] !== 0) this.opening = -1; }
    if (this.value > 6) this.value = 6; if (m[FIRST + this.value] === 0) m[FIRST + this.value] = DEALER; if (this.count < this.lastCount) this.count = this.lastCount; if (this.value <= this.lastValue && this.count <= this.lastCount) this.count++;
    const own = this.there(this.value, [DEALER]); // 8210-8230: second thoughts. If his own bid seems a poor one he takes back yours and doubts it, but not in the first turn
    if ((own >= this.lastCount && this.value === this.lastValue) || this.odds(this.count - own - this.free, this.yours - this.free) > this.g.s.dealings.stonesNerve * 0.5 || this.bids === 1) return true;
    this.second = true; this.count = this.lastCount; this.value = this.lastValue; return this.doubts();
  }
  /** He has lost a die, and thinks about it. 8410-8520: a bid of yours that was no true one makes him bolder with you, a challenge in vain more careful. */
  learnFrom() {
    const y = this.g.s.dealings; if (this.doubter === DEALER) { if (!this.second) y.stonesNerve = int(y.stonesNerve * 0.95); } else if (this.there(this.yourValue) < this.yourCount) y.stonesNerve = int(y.stonesNerve * 1.2);
  }
}

// ---- the table ------------------------------------------------------------------------------------------
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const;
/** The original has no word for ten, and says nothing there. */
const number = (g: Game, n: number) => (NUMBERS[n] ? g.text(`contests.${NUMBERS[n]}` as WordId) : ''), first = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "three fives" */
const bidding = (g: Game, count: number, value: number) => (count === 1 ? g.text('contests.bidOne', { value: number(g, value) }) : value === 6 ? g.text('contests.bidSixes', { count: number(g, count) }) : g.text('contests.bidMany', { count: number(g, count), value: number(g, value) }));

/** Play until the hero leaves. It is won and lost in intelligence. */
export function* stones(g: Game): Turn {
  const s = g.s, t = new Sitting(g), table: Table & { game: 'stones' } = { game: 'stones', hero: [], dealer: [], bid: null }; s.table = table; let begins = HERO;
  g.tell({ e: 'game', game: 'stones', on: true }); s.dealings.stonesNerve = 50; g.sound(39); g.say('contests.lookInBooklet'); t.matchBegins(); // 108, 910-993, 9000-9080
  for (;;) { // a round. 110
    t.throwDice(); table.hero = t.dice(HERO); table.dealer = t.dice(DEALER).map(() => null); table.bid = null; g.tell({ e: 'dice', hero: [...table.hero], dealer: null });
    for (let turn = begins; ; turn = 3 - turn) {
      if (turn === DEALER) { // 300-350
        const bid = t.dealerBids(); t.free = 0; if (!bid) { g.say('contests.challengeCry'); break; }
        t.doubter = HERO; g.say('contests.dealerBids', { bid: bidding(g, t.count, t.value) }); table.bid = { by: 'dealer', count: t.count, value: t.value }; g.tell({ e: 'bid', ...table.bid });
      } else if (!(yield* heroBids(g, t, table))) break;
    }
    const loser = showdown(g, t, table); begins = loser; if (t.m[LEFT + loser] > 0) { t.roundBegins(); continue; } // 8040
    wits(g, loser === DEALER); // 8050
    if (s.hero.gold < 50) { g.say('contests.noGoldAgain'); break; } if (!(yield* g.yes('contests.again50', { gold: int(s.hero.gold) }))) break; g.change('gold', -50); t.matchBegins(); // 2005-2065
  }
  s.table = null; g.tell({ e: 'game', game: 'stones', on: false }); // 29000
}
/** Your bid; false if you doubt his. 210-250, 7010 */
function* heroBids(g: Game, t: Sitting, table: Table & { game: 'stones' }): Turn<boolean> {
  const least = Math.max(1, t.value === 6 ? t.count + 1 : t.count), all = t.his + t.yours; let ways = all - least + 1; if (ways + least > 10) ways = 10 - least; // nine is the most that can be bid
  if (t.bids) { // nothing higher can be bid: the original offers a bid all the same, asks for one of no numbers and is lost for good. Here only the challenge is left
    const choices = [...(ways > 0 ? [{ id: BID, label: g.text('contests.bid') }] : []), { id: CHALLENGE, label: g.text('contests.challenge') }]; if ((yield* g.pick('contests.yourMove', undefined, choices, choices[0].id)) === CHALLENGE) return false;
  }
  t.lastCount = t.count; t.lastValue = t.value; const list = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: from + i, label: String(from + i) }));
  t.count = yield* g.pick('contests.howManyDice', undefined, list(least, ways), least); const from = t.count === t.lastCount ? t.value + 1 : 1; t.value = yield* g.pick('contests.ofWhatValue', { count: first(number(g, t.count)) }, list(from, 7 - from), from);
  t.bids++; t.yourValue = t.value; t.yourCount = t.count; t.m[YOURS + t.value]++; if (!t.m[FIRST + t.value]) t.m[FIRST + t.value] = HERO; table.bid = { by: 'hero', count: t.count, value: t.value }; g.tell({ e: 'bid', ...table.bid }); return true;
}
/** All dice are shown, and somebody loses one. Gives back who. 7210-7260, 8000-8040 */
function showdown(g: Game, t: Sitting, table: Table & { game: 'stones' }): number {
  const there = t.there(t.value), true_ = there >= t.count, loser = true_ ? t.doubter : 3 - t.doubter, y = g.s.dealings; table.dealer = t.dice(DEALER); g.tell({ e: 'dice', hero: [...table.hero], dealer: t.dice(DEALER) });
  if (loser === DEALER) t.learnFrom(); if (loser === HERO && t.doubter === DEALER && y.stonesNerve > 67) y.stonesNerve = 67; if (y.stonesNerve < 40) y.stonesNerve = 40;
  g.tell({ e: 'challenge', by: t.doubter === DEALER ? 'dealer' : 'hero', count: t.count, value: t.value, there, won: loser === DEALER }); g.say(t.doubter === DEALER ? 'contests.dealerChallenges' : 'contests.youChallenge');
  const found = first(bidding(g, there, t.value)); if (loser === HERO) { g.say('contests.foundLost', { found }); g.sound(29); } else { g.say('contests.foundWon', { found }); g.sound(28); } t.m[LEFT + loser]--; return loser;
}
/** What the match was worth. 8050-8052 */
function wits(g: Game, won: boolean) {
  const h = g.s.hero, m = h.intelligence, by = won ? +(m < 60) + +(m < 30) + +(m < 15) : -(+(m > 9) + +(m > 39) + +(m > 49)); g.change('intelligence', by); g.say(won ? 'contests.smarter' : 'contests.duller', { by: Math.abs(by), now: h.intelligence }); g.sound(by > 0 ? 36 : 35);
}
