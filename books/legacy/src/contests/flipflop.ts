// Flip-Flop: a ball, thirty-two bumpers that turn by themselves, six buckets. The original's program 16F, "GMB 2": read it beside
// data/listings/16F-flip-flop.bas. Its machine code is file 171.
//
// WHAT IT ASKS OF THE PLAYER: to read the board. Every bumper shows which way it will send the ball, so whoever follows the line from the top knows where
// a ball dropped now would land. But one of them turns over every so often (four times while the ball falls when the house is easy, nine when it is
// hard), and there are only seven seconds to choose at the easiest level and four at the hardest. An outer bucket pays five times; the board has to offer it first.
//
// The board is a small machine of its own, `Board`, that runs in ticks of a sixtieth of a second and knows no clock. The page runs one to show it; the rules
// run their own from the same start for as many ticks as the page says have gone by, and so decide for themselves where the ball falls.
import { StateDice, newSeed } from '../dice.ts';
import type { Game } from '../game.ts';
import { HOUSE, PAYS } from '../pack/contests.ts';
import { int } from '../rules.ts';
import type { Question, Turn } from '../turn.ts';

export const BUMPERS = 32;
/** The first bumper of each row of the board: rows of 1, 2, 3, 4, 5, 6, 5 and 6. The seventh stands between two walls. */
const ROWS = [0, 1, 3, 6, 10, 15, 20, 26];
/** When the ball is at each row, in ticks from its release, and when it is down. Each bumper is read at that moment. [SYS 20495] */
export const AT_ROW = [16, 50, 84, 118, 152, 187, 221, 255], FALL = 286;
/** The bucket under each of the twelve slots; every other one is red. */
const BUCKETS = [6, 5, 4, 3, 2, 1, 1, 2, 3, 4, 5, 6];

/** The board. A bumper is true when it sends the ball to the right (purple) and false to the left (green). */
export class Board {
  bumpers: boolean[]; interval: number; since: number; private s: { dice: number }; private d: StateDice;
  /** `interval` + 1 ticks go by between two turns; 0 is a board at rest. `standing` has a bit for each bumper: all to the right to begin with. `since` is how long the last turn is ago. */
  constructor(seed: number, interval: number, standing = 0xffffffff, since = 0) { this.s = { dice: seed }; this.d = new StateDice(this.s); this.interval = interval; this.since = since; this.bumpers = Array.from({ length: BUMPERS }, (_, i) => !!((standing >>> i) & 1)); }
  /** A sixtieth of a second. Gives back the bumper that turned over, if one did. [$5152] */
  tick(): number | null { if (!this.interval || ++this.since <= this.interval) return null; this.since = 0; const i = Math.floor(this.d.rnd() * BUMPERS); this.bumpers[i] = !this.bumpers[i]; return i; }
  run(ticks: number, interval = this.interval) { const was = this.interval; this.interval = interval; for (let i = 0; i < ticks; i++) this.tick(); this.interval = was; }
  /** How it stands, for the state and for a question: another board can go on from there. */
  get now() { return { seed: this.s.dice, bumpers: this.bumpers.reduce((n, b, i) => n + (b ? 2 ** i : 0), 0), since: this.since, interval: this.interval }; }
}
/** A board that goes on from how one stood: from `table` in the state, or from `terms` and `seed` of the question. */
export const boardAt = (t: { seed: number; bumpers: number; since: number; interval: number }) => new Board(t.seed, t.interval, t.bumpers, t.since);

/** Lets a ball fall, while the bumpers go on turning. `way` is where each row sent it: 1 right, 0 left. [SYS 20495, run in all 256 cases by the research and again in test/contests.test.ts] */
export function drop(b: Board): { way: number[]; bucket: number; red: boolean } {
  const way: number[] = []; let at = 0, t = 0;
  AT_ROW.forEach((when, row) => {
    b.run(when - t); t = when; let y = +(b.bumpers[ROWS[row] + at] ?? false);
    if (row === 6) { if (at === 0) y = 1; if (at === 6) y = 0; at += y - 1; } else if (row < 6) at += y; else at = 2 * at + y; way.push(y); // the walls
  });
  b.run(FALL - t); return { way, bucket: BUCKETS[at], red: way[7] === 1 };
}

// ---- time -----------------------------------------------------------------------------------------------
// The original waits in BASIC loops, so its times are not written anywhere. These are reckoned from the usual speed of Commodore BASIC (an empty loop of a
// thousand takes 1.2 seconds, a look at the keys here about 30 thousandths) and may be a tenth out. Everything the machine code times is exact.
/** Before each ball one bumper after another flies round, at an interval of 2. 2180 */
export const SCRAMBLE = 108;
const EASY = 2, LOOP = 14.5, LOOK = 1.8, INTRO = 72, AFTER_LOSS = 90, AFTER_WIN = 130, HASTE = 8;
/** The longest that a page may say it let the board run while the hero thought about his bet: ten minutes. */
export const LONGEST = 36000;
/** Ticks until the house drops the ball itself. `passes` rounds of waiting, each with `loop` looks at the keys. 2220-2260 */
export const patience = (level: number, practice: boolean) => { const h = HOUSE[practice ? 0 : level - 1], loop = HOUSE[level - 1].loop, passes = 8 + (practice ? 99 : 0) - h.firstPass; return { passes, loop, ticks: Math.round(passes * (LOOP + loop * LOOK)) }; };

/** Play until the hero leaves. True if the house has closed because the hero won too much: then the town's guards come. */
export function* flipflop(g: Game): Turn<boolean> {
  const s = g.s, h = s.hero, house = s.dealings.flipFlop, came = h.gold, board = new Board(newSeed(g.dice), 0);
  let bet = 0, red = true, bucket = 1, ahead = 0, practice = false; // [S3, S4, S5, S9, SB]
  const show = () => { s.table = { game: 'flipflop', bet, red, bucket, ...board.now }; };
  g.tell({ e: 'game', game: 'flipflop', on: true }); meetHouse(house); g.say('contests.parlour'); board.run(INTRO, EASY); show(); // 1000-1040
  if (yield* g.yes('contests.forInstructions')) yield* instructions(g, board);
  practice = yield* g.yes('contests.wantPractice', undefined, false); // 1060
  for (;;) { // 2000
    if (ahead > 400) { ahead = 1; meetHouse(house); }
    board.interval = HOUSE[practice ? 0 : house.level - 1].interval; show();
    if (!practice && !(bet && bet <= h.gold && (yield* g.yes('contests.betOnAgain', { bet, color: color(g, red) })))) { // 2100-2170
      const n = yield* place(g); if (n === null) return done(g, false); bet = n; show();
      red = (yield* g.pick('contests.whatColor', undefined, [{ id: 1, label: g.text('contests.red') }, { id: 0, label: g.text('contests.white') }], red ? 1 : 0)) === 1; show();
    }
    bucket = yield* release(g, board, practice, bucket, house.level); show(); if (!practice) g.say('contests.willPay', { times: PAYS[bucket - 1] }); // 2300
    const ball = drop(board), won = ball.bucket === bucket; g.tell({ e: 'ball', ...ball, wanted: bucket }); // 2310
    if (won) { // 3000-3060
      const pay = bet * PAYS[bucket - 1], bonus = ball.red === red ? int(pay * 0.5) : 0; if (practice) g.say('contests.practiceWin'); else { g.say('contests.winGold', { gold: pay }); if (bonus) g.say('contests.colorBonus', { gold: bonus }); }
      g.sound(bucket > 4 ? 39 : 28); g.change('gold', pay + bonus); ahead += pay + bonus; house.won = int(house.won + (pay + bonus) / 9); if (house.won > 28000) { house.won = int(99 + pay / 9); house.lost = 99; }
    } else { // 2350-2420
      g.sound(29); if (practice) g.say('contests.oops'); else { g.say('contests.youLose'); g.change('gold', -bet); ahead -= bet; } house.lost = int(house.lost + bet / 9); if (house.lost > 30000) { house.won = 99; house.lost = int(99 + bet / 9); }
    }
    board.run(won ? AFTER_WIN : AFTER_LOSS, HASTE); show(); // 2310: they fly for as long as the house gloats or pays
    if (practice) { g.sound(1); practice = yield* g.yes('contests.morePractice', undefined, false); if (!practice) { ahead = 1; meetHouse(house); continue; } } // 3205
    if (h.gold - came >= Math.min(2500, 800 + int(s.days / 500) * 500)) { g.say('contests.houseClosed'); return done(g, true); } // 3210-3220
  }
}
function done(g: Game, closed: boolean) { g.s.table = null; g.tell({ e: 'game', game: 'flipflop', on: false }); return closed; }
const color = (g: Game, red: boolean) => g.text(red ? 'contests.red' : 'contests.white').toLowerCase();

/** The house grows harder when you have won 1.4 times what you lost, and easier when it is under .94, and then begins to count anew. 120-140 */
export function meetHouse(house: { won: number; lost: number; level: number }) {
  if (house.won / house.lost > 1.4) { house.won = house.lost = 99; house.level = Math.min(8, house.level + 1); } if (house.won / house.lost < 0.94) { house.won = house.lost = 99; house.level = Math.max(1, house.level - 1); }
}
/** 2130-2150. Null to leave. */
function* place(g: Game): Turn<number | null> {
  for (;;) {
    const n = yield* g.amount('contests.enterBetOrQuit', undefined, g.s.hero.gold);
    if (n > g.s.hero.gold) g.say('contests.notEnough'); else if (n > 500) g.say('contests.betLimit'); else if (n) return n; else if (yield* g.yes('contests.readyToQuit')) return null;
  }
}

/** The page plays this one by hand. It gets the board as it stands (`seed` and `terms`, for `boardAt`), and shows it: `scramble` ticks at an interval of 2, then on
 *  at `interval` until the ball is let go, `limit` ticks at most, which are `passes` equal parts: the original ticks once at the start of each, a little
 *  higher in the last three and highest in the last, when the border turns red as well (not in practice, which has a hundred of them). The answer: `ticks` from the end of the scramble to the release, `bucket` 1 to 6, and `before`, how many
 *  ticks the page had let the board run at `interval` while the hero was still betting (0 if it did not). At the limit the ball falls by itself, and the bucket is the sixth. 2180-2260 */
function* release(g: Game, board: Board, practice: boolean, usual: number, level: number): Turn<number> {
  const { ticks: limit, passes } = patience(level, practice); if (practice) g.told('contests.practiceTry'); const now = board.now;
  const a = (yield { ask: 'contest', id: 'contests.toRelease', text: g.text('contests.toRelease'), contest: 'flipflop', seed: now.seed, terms: { bumpers: now.bumpers, since: now.since, interval: now.interval, scramble: SCRAMBLE, limit, passes, bucket: usual, practice: +practice } }) as Record<string, number>;
  const whole = (v: number | undefined, most: number) => Math.max(0, Math.min(most, Math.floor(v || 0))), ticks = whole(a.ticks, limit), late = ticks >= limit;
  board.run(whole(a.before, LONGEST)); board.run(SCRAMBLE, EASY); board.run(ticks); return late ? 6 : [1, 2, 3, 4, 5, 6].includes(a.bucket) ? a.bucket : usual;
}
/** The board that the hero sees when a question of this kind is put, ready to be run on. For a page, a bot and the tests. */
export const boardOf = (q: Question & { ask: 'contest' }) => boardAt({ seed: q.seed, ...(q.terms as { bumpers: number; since: number; interval: number }) });

/** Ten pages, a ball to show how it falls, and once more if you like. 10000-10800 */
function* instructions(g: Game, board: Board): Turn {
  do {
    for (const id of ['flipHow1', 'flipHow2', 'flipHow3', 'flipHow4'] as const) g.say(`contests.${id}`); g.tell({ e: 'ball', ...drop(board), wanted: null });
    for (const id of ['flipHow5', 'flipHow6', 'flipHow7', 'flipHow8', 'flipHow9', 'flipHow10', 'flipHow11'] as const) g.say(`contests.${id}`);
  } while (yield* g.yes('contests.repeatInstructions', undefined, false));
  g.say('contests.remember'); g.say('contests.hint');
}
