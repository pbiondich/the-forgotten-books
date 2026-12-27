// How a program plays the contests: the answers a sensible person would give, who knows only what is on the table and what the page shows. The bot (bot.ts) uses it, and so do the tests.
import { boardOf, drop, SCRAMBLE } from '../src/contests/flipflop.ts'; import { arenaOf } from '../src/contests/stadium.ts'; import { Game, type PlaceModule } from '../src/game.ts'; import { PLACES } from '../src/places.ts';
import type { State, Table } from '../src/state.ts'; import type { Answer, Question, Turn } from '../src/turn.ts';

/** Sits somebody down at a game by itself, in a town that has nothing else. For tests. */
export function seated(s: State, play: (g: Game) => Turn<unknown>): Game { const back = seated.put(play); try { s.place = 'town'; const g = new Game(s); g.do('speak'); return g; } finally { back(); } }
/** Puts that town in the place of the real one until the function it gives back is called: for a game that is loaded there. */
seated.put = (play: (g: Game) => Turn<unknown>) => { const was = PLACES.town; PLACES.town = { commands: ['speak'], lowAt: () => 0, *arrive() {}, *turn(g) { yield* play(g); } } satisfies PlaceModule; return () => { PLACES.town = was; }; };

/** What somebody has set out to do at the tables: how much he brings himself to bet, the gold he came with, and how many games he has patience for. `goal` is what he means to win: he gets up when he has it,
 *  before the house takes it ill, and until then bets more as he has more. `limit` is where the house would close: he never bets what could take him past it.
 *  `heard` is what he remembers of a round of Stones. */
export interface Purse { bet: number; came: number; games: number; goal?: number; limit?: number; heard?: { round: string; values: Set<number> } }
/** The answer to a question of any of the four games. Null if it is not one of theirs. `r` is the player's own chance, not the game's. */
export function atTheTable(q: Question, table: Table | null, gold: number, p: Purse, r: () => number): Answer | null {
  if (!table) return null; if (q.ask === 'contest') return q.contest === 'flipflop' ? watchBall(q, r) : train(q, r); const enough = p.games <= 0 || gold < p.came / 2 || (p.goal !== undefined && gold - p.came >= p.goal); if (p.goal !== undefined && gold / 6 > p.bet * 1.5) p.bet = Math.floor(Math.min(gold / 6, 250)); if (p.limit !== undefined && table.game === 'flipflop') p.bet = Math.max(1, Math.min(p.bet, Math.floor((p.limit - 1 - (gold - p.came)) / 7.5)));
  switch (q.id) {
    case 'contests.enterBet': case 'contests.enterBetOrQuit': p.games--; return enough ? 0 : Math.max(0, Math.min(500, p.bet, Math.floor(gold)));
    case 'contests.betAgain': case 'contests.betOnAgain': p.games--; { const bet = Number(/\d+/.exec(q.text)![0]); return !enough && bet >= Math.min(p.bet, 500) && (p.limit === undefined || bet <= p.bet); }
    case 'contests.total': { const t = table as Table & { game: 'blackjack' }, his = t.dealer[1] ?? 10, sum = Number(/\d+/.exec(q.text)![0]); return sum < (his > 6 || his === 1 ? 17 : 13) || (t.hero.includes(1) && sum < 18) ? 5 : 6; }
    case 'contests.yourMove': case 'contests.howManyDice': case 'contests.ofWhatValue': return stonesMove(q as Question & { ask: 'pick' }, table as Table & { game: 'stones' }, p);
    case 'contests.again50': case 'contests.trainMore': p.games--; return p.games > 0 && gold >= 50; case 'contests.wantToQuit': case 'contests.readyToQuit': return true;
    default: return q.ask === 'yes' ? false : q.ask === 'pick' ? q.usual : 0;
  }
}

const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
/** The chance that among so many covered dice there are at least so many of one value. */
const atLeast = (among: number, k: number) => { let p = 0; for (let i = Math.max(0, k); i <= among; i++) p += choose(among, i) * (1 / 6) ** i * (5 / 6) ** (among - i); return k <= 0 ? 1 : p; };
/** Stones: credits the dealer with one die of each value he has named in this round, bids what is likeliest, and doubts a bid if it is likelier to be false than his own best one is to be true. The dealer mostly bids what he holds, so
 *  whoever forgets that wins one match in four, and whoever remembers it about half (research/audits/flip-flop-and-stones). */
function stonesMove(q: Question & { ask: 'pick' }, t: Table & { game: 'stones' }, p: Purse): number {
  const round = `${t.hero.length},${t.dealer.length}`; if (p.heard?.round !== round) p.heard = { round, values: new Set() }; /* somebody loses a die in every round */ if (t.bid?.by === 'dealer' && p.heard.values.size < t.dealer.length) p.heard.values.add(t.bid.value); const { values } = p.heard;
  const covered = t.dealer.length, mine = (v: number) => t.hero.filter((d) => d === v).length, hint = (v: number) => (values.has(v) ? 1 : 0), good = (count: number, value: number) => atLeast(covered - values.size, count - mine(value) - hint(value));
  const higher = (c: number, v: number) => !t.bid || c > t.bid.count || (c === t.bid.count && v > t.bid.value), bids = []; for (let c = 1; c < 10 && c <= covered + t.hero.length; c++) for (let v = 1; v < 7; v++) if (higher(c, v)) bids.push({ c, v, p: good(c, v) }); bids.sort((a, b) => b.p - a.p || a.c - b.c || a.v - b.v); const best = bids[0];
  if (q.id === 'contests.yourMove') return !best || !q.choices.some((c) => c.id === 5) || 1 - good(t.bid!.count, t.bid!.value) > best.p ? 6 : 5;
  if (q.id === 'contests.howManyDice') return q.choices.some((c) => c.id === best.c) ? best.c : q.choices[0].id;
  const count = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].findIndex((w) => q.text.toLowerCase().startsWith(w)) + 1; return q.choices.map((c) => ({ id: c.id, p: good(count, c.id) })).sort((a, b) => b.p - a.p || a.id - b.id)[0].id;
}
/** Flip-Flop: looks where the ball would fall as the board stands, waits a while for a line to an outer bucket, and lets go. The bumpers that turn meanwhile he cannot foresee. */
function watchBall(q: Question & { ask: 'contest' }, r: () => number): Record<string, number> {
  const b = boardOf(q), foresee = () => { const still = boardOf(q); still.interval = 0; still.bumpers = [...b.bumpers]; return drop(still).bucket; }; b.run(SCRAMBLE, 2); let ticks = 0; const wait = q.terms.limit - 30, slow = 20 + Math.floor(r() * 25);
  for (let bucket = foresee(); ; bucket = foresee()) { if (bucket > 4 || ticks > wait) { b.run(slow); return { ticks: Math.min(ticks + slow, q.terms.limit - 1), bucket }; } b.run(1); ticks++; }
}
/** The stadium: turns to the bolt that is nearest, but only after the time a hand takes, and now and then the wrong way. With a bow the button stays down. */
export function train(q: Question & { ask: 'contest' }, r: () => number, reaction = 0.28): Record<string, number> {
  const a = arenaOf(q), slow = Math.round(reaction * a.beats); let facing = a.facing, want = facing, since = 0, clumsy = facing;
  while (!a.over) {
    const near = a.bolts.reduce((b, v) => (v && !v.burst && (!b || v.steps > b.steps) ? v : b), null), to = near ? near.from : want; if (to !== want) { want = to; since = 0; clumsy = r() < 0.06 ? (((to + 1) & 3) as typeof to) : to; } else since++; if (since >= slow) facing = since > slow * 3 ? want : clumsy; a.step(facing, true);
  }
  return { hits: a.hits, last: a.last };
}
