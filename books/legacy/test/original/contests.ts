// The gaming houses, the Stones, the schools and the people of the story, 16D, 16F, 177, 172, 174 and 12E, beside src/contests/ and src/story.ts. See beside.ts, and road.ts for the model.
//
// None of them is a place, so a whole visit is compared, from the first line of the program to its last. Flip-Flop and the stadium are played by machine code: the port
// is played first, and the original's BASIC is then told what came of each ball and each wave. That those are the machine code's is proved separately, by running it (`BallMachine`
// and `StadiumMachine` below).
import type { Event } from '../../src/events.ts'; import { Game, type PlaceModule } from '../../src/game.ts'; import { PLACES } from '../../src/places.ts'; import type { Dice } from '../../src/dice.ts';
import type { State } from '../../src/state.ts'; import type { Answer, Question, Turn } from '../../src/turn.ts'; import { still } from './still.ts';
import type { Args, Basic } from './basic.ts'; import { Beside, squeeze } from './beside.ts'; import { file, Machine64, OPS, type Cpu } from './cpu.ts';

export type Contest = Question & { ask: 'contest' };
/** How a contest is played in a test: the answer, and for a ball at which look at the keys the original is to see the button go down (null for never). */
export type Hand = (q: Contest, r: () => number) => { answer: Record<string, number | undefined>; look?: number | null };
const NAME = 'QQQ', BIDS = '(?:NO|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE)?(?:ONE|TWO|THREE|FOUR|FIVE|SIXE|SIX)S?';
/** What the original writes into windows of its own, after ZQZ, which the class below puts there whenever the cursor is set to one of them. The port has it in `table`. */
const WINDOWS: Record<string, RegExp> = {
  '16D': new RegExp(`ZQZDEALERZQZ${NAME}|ZQZGOLDZQZ\\d+|HITKEYORBUTTONTOCONTINUE|PRESSKEYORBUTTONTOBEGIN|ZQZ`, 'g'),
  '16F': /ZQZ(?:\d+|WHITE|XYZ|BC|FG|JK|NO|RS|VW)|PRESSTOCONT|123456|ZQZ/g,
  '177': new RegExp(`ABCDEFGHIJKLMNOPQRSTUVWMNVPVPRTDEALER${NAME}|PRESSTOCONTINUE|ZQZ${BIDS}|ZQZ`, 'g'), '172': /ZQZ\d+|ZQZ|YOUVECOMPLETEDLEVEL\dWAVE\dTOTALHITS\d(?=YOUVECOMPLETED)/g /* shown twice, in two colours */, '174': /ZQZ/g, '12E': /ZQZ/g,
};
const AT: Record<string, [number, number][]> = { '16D': [[3, 2], [3, 10], [13, 18], [19, 18]], '16F': [[0, 4], [0, 8], [2, 17], [3, 12]], '172': [[29, 1]] };

export class ContestBeside extends Beside {
  readonly program: string; private line: number; protected override readonly ignore; private hand: Hand | null; private more: () => number;
  /** If it is set, it answers in the port, and the original is given the same answers. */
  player: ((q: Question, g: Game, r: () => number) => Answer) | null = null; private given: number[] | null = null;
  balls: { bucket: number; red: boolean; look: number | null }[] = []; hits: { hits: number; terms: Record<string, number> }[] = []; looks: number[] = []; notes: string[] = []; dead = 0;
  private ball = 0; private wave = 0; private seen = 0; private from = -1; private s0: Partial<Record<string, number>>; answer: unknown;
  constructor(program: string, seed: number, hand: Hand | null = null, line = 100, s0: Partial<Record<string, number>> = {}) {
    super(seed); this.program = program; this.line = line; this.hand = hand; this.s0 = s0; this.ignore = { there: WINDOWS[program], here: /CHOOSEABOVE|PRACTICETRYTHERE/g }; let n = seed; this.more = () => { n = (Math.imul(n, 1103515245) + 12345) >>> 0; return (n >>> 8) / 16777216; }; this.answers = Array.from({ length: 6000 }, () => this.more());
  }
  /** The first of a long list is chosen more often than the last, as a careful player would. */
  protected override reply(ways: number, k = this.asked++) { if (this.given) return this.given[k]; const r = this.answers[k]; return Math.floor((ways > 2 ? r * r : r) * ways); }
  /** An amount: now and then nothing, or too much. */
  private amount(most: number, k = this.asked++) { if (this.given) return this.given[k]; const r = this.answers[k]; return r < 0.12 ? 0 : r < 0.2 ? Math.floor(most) + 1 + Math.floor(r * 1000) : r < 0.3 ? Math.floor(Math.min(most, 700)) : Math.floor(((r - 0.3) / 0.7) * Math.min(most, 520)); }
  protected begin(b: Basic) { b.set('NA$', NAME); for (const [i, v] of ['YES', 'NO', '', '', '', 'HIT', 'STAY', 'RED', 'WHITE'].entries()) b.put('CH$', i, v); b.set('SA', 2); for (const [k, v] of Object.entries(this.s0)) b.set(k, v!); }
  protected own() {}
  protected override answerTo(q: Question, k: number): Answer { return q.ask === 'amount' ? this.amount(q.most, k) : super.answerTo(q, k); }

  /** The same visit in both. Says what is different, and what came of it. */
  both(state: State, play: (g: Game) => Turn<unknown>): { differ: string[]; g: Game; events: Event[]; there: Basic; result: unknown } {
    const start = structuredClone(state); start.name = NAME; start.place = 'town'; const back = still('museum'); let result: unknown; PLACES.town = { commands: ['speak'], lowAt: () => 0, *arrive() {}, *turn(g) { result = yield* play(g); } } satisfies PlaceModule;
    const given: number[] = [], g = new Game(structuredClone(start), this.tape), events: Event[] = []; let asked = 0; this.tape.at = 0;
    try {
      g.do('speak'); while (g.question) { const q = g.question; events.push(...g.take()); if (q.ask === 'contest') { const h = this.hand!(q, this.more); if (q.contest === 'stadium') this.hits.push({ hits: 0, terms: q.terms }); events.push({ e: 'say', id: q.id, text: q.id === 'contests.practice' ? '' : q.text }); if (!g.answer(h.answer as Answer)) throw new Error('the port would not take a contest'); if (q.contest === 'stadium') this.hits.at(-1)!.hits = h.answer.hits!; else this.balls.push({ bucket: 0, red: false, look: h.look ?? null }); }
        else { events.push({ e: 'say', id: q.id, text: q.text }); const a = this.player ? this.player(q, g, this.more) : this.answerTo(q, asked); if (this.player) given.push(q.ask === 'pick' ? q.choices.findIndex((c) => c.id === a) : Number(a)); asked++; if (!g.answer(a)) throw new Error(`the port would not take the answer to ${q.id}`); } }
      events.push(...g.take());
    } finally { back(); }
    const thrown = this.tape.at; let i = 0; this.given = this.player ? given : null; const looks = this.balls.map((b) => b.look); this.balls = events.flatMap((e) => (e.e === 'ball' ? [{ bucket: e.bucket, red: e.red, look: e.wanted === null ? null : looks[i++], wanted: e.wanted }] : []));
    const there = this.original(start, null), why = there.gosub(this.line); there.out = there.out.replace(/ZZD(?:\\x[0-9A-F]{2}|\s)*/g, ''); /* dice are drawn with signs that take one another back */ const differ = this.compare(g.s, events, false); if (!why.startsWith('load') && why !== 'end') differ.push(`ended with ${why}`);
    if (this.tape.at !== thrown - this.seeds) differ.push(`throws: ${this.tape.at} there, ${thrown} here, of them ${this.seeds} for seeds`); if (this.asked !== asked) differ.push(`questions: ${this.asked} there, ${asked} here`); if (this.ball !== this.balls.length || this.wave !== this.hits.length) differ.push(`contests: ${this.ball}, ${this.wave} there, ${this.balls.length}, ${this.hits.length} here`);
    return { differ: [...differ, ...this.notes], g, events, there, result };
  }
  /** The port's throws for seeds, which the original has not: one for a visit to Flip-Flop, one for every wave of the stadium. */
  private get seeds() { return this.program === '16F' ? 1 : this.hits.length; }

  peek(b: Basic, a: number) {
    if (a === 56320) { this.seen++; const ball = this.balls[this.ball] as (typeof this.balls)[0] & { wanted: number }; if (ball.look !== null && this.seen > ball.look * 2) { b.set('S5', ball.wanted); return 15; } return 31; } // looked at twice in a row, 520 and 530
    if (a === 32322) return this.hits[this.wave - 1].hits; if (a === 646) { this.from = b.out.length; return 0; } return 0;
  }
  poke(b: Basic, a: number) { if (a === 646 && this.from >= 0) { b.out = b.out.slice(0, this.from); this.from = -1; } } // a card is drawn between these two
  override sys(b: Basic, address: number, a: Args) {
    switch (address) {
      case 49257: b.set('S0', this.amount(a.n(0))); return;
      case 49200: if (this.program === '12E' && b.arrays.get('CH$')!.get('0') === 'GOLD') { b.set('CH', this.reply(2)); return; }
        if (this.program === '177' && a.n(0) === 5) { const v = b.num('V5') + (b.num('V6') === 6 ? 1 : 0), all = b.item('AH%', 36) + b.item('AH%', 37); if (Math.min(all - v + 1, 10 - v) < 1) { this.dead++; this.asked++; b.set('CH', 6); return; } } // here the original would come to grief: docs/OPEN.md
        return super.sys(b, address, a);
      case 49263: { const [x, y] = [a.n(0), a.n(1)]; if (this.program === '177' ? (y === 5 && x === 13) || (y === 12 && x > 5) : AT[this.program]?.some((p) => p[0] === x && p[1] === y)) b.out += 'ZQZ'; if (this.program === '177' && (y === 7 || y === 14)) b.out += 'ZZD'; return; }
      case 20498: this.seen = 0; return;
      case 20495: { const ball = this.balls[this.ball++]; if (!ball) throw new Error('a ball too many'); b.set('S1', ball.bucket); b.set('S0', +ball.red); if ((ball as { wanted?: number | null }).wanted !== null) this.looks.push(ball.look === null ? this.seen / 2 : -1); return; }
      case 28755: { const w = this.hits[this.wave++]; if (!w) throw new Error('a wave too many'); const t = w.terms, now = [0, 1, 2, 3, 4].map((i) => a.n(i)).join(); if (now !== [t.attackers, t.limit, t.speed, t.hits, t.weapon].join()) this.notes.push(`wave ${this.wave}: ${now} there, ${JSON.stringify(t)} here`); return; }
      default: return super.sys(b, address, a);
    }
  }
}
export { squeeze };

// ---- the machine code -----------------------------------------------------------------------------------
const LONGER = new Set(['ASL', 'LSR', 'ROL', 'ROR', 'INC', 'DEC']), STORES = new Set(['STA', 'STX', 'STY']), BRANCHES: Record<string, [flag: number, set: number]> = { BPL: [128, 0], BMI: [128, 128], BVC: [64, 0], BVS: [64, 64], BCC: [1, 0], BCS: [1, 1], BNE: [2, 0], BEQ: [2, 2] }, ONE: Record<string, number> = { PHA: 3, PHP: 3, PLA: 4, PLP: 4, RTS: 6, RTI: 6, BRK: 7 };
/** How many cycles the instruction that comes next will take, by the 6502's own table; written apart from the research's processor, with which the tools count. */
export function cyclesOf(c: Cpu): number {
  const m = c.m, [name, mode] = OPS[m[c.pc]]!, lo = m[c.pc + 1], more = LONGER.has(name) ? 2 : 0, stores = STORES.has(name);
  switch (mode) {
    case 'imp': return ONE[name] ?? 2; case 'acc': case 'imm': return 2; case 'zp': return 3 + more; case 'zpx': case 'zpy': return 4 + more; case 'abs': return name === 'JMP' ? 3 : name === 'JSR' ? 6 : 4 + more; case 'ind': return 5; case 'izx': return 6;
    case 'abx': case 'aby': return more ? 7 : stores ? 5 : 4 + +(lo + (mode === 'abx' ? c.x : c.y) > 255); case 'izy': return stores ? 6 : 5 + +(m[lo] + c.y > 255);
    default: { const [flag, set] = BRANCHES[name], next = c.pc + 2; return (c.p & flag) !== set ? 2 : 3 + +(((next + (lo > 127 ? lo - 256 : lo)) ^ next) > 255); }
  }
}
/** File 171: the board of Flip-Flop, its bumpers in the cells of the screen, bit 0 for the way they point. */
export class BallMachine extends Machine64 {
  dice: Dice | null = null; private at: number[];
  constructor() {
    super([['171', 0x5000]]); this.at = Array.from({ length: 32 }, (_, i) => this.m[0x5112 + 2 * i] | (this.m[0x5113 + 2 * i] << 8)); this.hooks.set(0x559d, () => {}); /* only waits */ this.hooks.set(0x0396, () => {}); this.hooks.set(0x3a6, (c) => c.gives(Math.floor(this.dice!.rnd() * 32))); this.m[0x501a] = 0x00; this.m[0x501b] = 0xc7; // where the interrupt goes on to
    for (const c of this.at) this.m[c] = this.m[c + 1] = 0x59; this.sys(20492, 0); // without its clicks, whose pitch is thrown too
  }
  get bumpers() { return this.at.map((c) => !!(this.m[c] & 1)); } set bumpers(b: boolean[]) { b.forEach((v, i) => { this.m[this.at[i]] = this.m[this.at[i] + 1] = 0x58 + +v; }); }
  interval(n: number) { this.sys(20489, n); } tick() { this.call(0x5152); }
  /** Lets a ball fall with every wait in it, and no interrupts, and counts: the cycles to each of the eight rows and to the bottom, and for how many no interrupt would be let through at a row. */
  timed(): { rows: number[]; down: number; held: number[]; bucket: number; red: boolean } {
    const waits = this.hooks.get(0x559d); this.hooks.delete(0x559d); let cycles = 0; const rows: number[] = [], held: number[] = [], self = this as unknown as { step(): void }, step = self.step; let from = 0, down = 0;
    self.step = () => { const at = this.pc; if (this.hooks.has(at)) { if (at === 0xc066) down = cycles; cycles += 6; /* its own return */ } else { if (at === 0x54ed) rows.push(cycles); if (at === 0x5550) { if (rows.length === held.length) rows.push(cycles - 47); /* at a wall no bumper is read */ from = cycles; } if (at === 0x558b) held.push(cycles - from); cycles += cyclesOf(this); } step.call(this); };
    try { return { ...this.drop(), rows: rows.slice(0, 8), down, held }; } finally { self.step = step; this.hooks.set(0x559d, waits!); }
  }
  drop() { const s = this.sys(20495); return { bucket: s[1], red: s[0] === 1 }; }
}

/** File 173, with the pictures of 176: the stadium. One call of `beat` is one of its interrupts. The video chip is played by `latch`: which figures shared a dot in the lines drawn since the interrupt before. */
export class StadiumMachine extends Machine64 {
  private args2: number[] = []; private line = 0; private drawn: [number, number] = [0, 0];
  constructor(dice: Dice) {
    super([['173', 0x7000]]); this.m.set(file('176'), 0x6033); this.hooks.set(0x7886, (c) => c.gives(Math.floor(dice.rnd() * 256))); this.hooks.set(0x79a5, (c) => { c.x = this.args2.shift()!; }); this.hooks.set(0x79ac, () => {}); this.hooks.set(0x71b7, () => {}); this.m[0xdc01] = 0xff; /* no key */ this.call(0x7050);
  }
  start(attackers: number, limit: number, speed: number, hits: number, weapon: number) { this.args2 = [attackers, limit, speed, hits, weapon]; this.m[0xdc00] = 0x1f; /* nothing is pressed as it begins */ this.call(0x7053); this.m[0x7d6a] = 0; this.line = 0; this.drawn = [0, 0]; }
  get over() { return this.m[0x7d6a] === 1; } get hits() { return this.m[0x7e42]; } get last() { return this.m[0x7e31]; }
  beat(turn: number | null, fire: boolean) {
    this.m[0xdc00] = 0x1f & ~(turn === null ? 0 : [1, 8, 2, 4][turn]) & ~(fire ? 16 : 0); this.m[0xd01e] = this.latch(); const now = this.line; this.call(0x721f); this.line = this.m[0xd012] + (this.m[0xd011] & 128 ? 256 : 0); this.drawn = [now, this.line];
  }
  private latch() {
    if (!(this.m[0xd015] & 0xc0)) return 0; /* only arrows ask */ const m = this.m, dots = (k: number) => { const out = new Set<number>(); if (!(m[0xd015] & (1 << k))) return out; const x = m[0xd000 + 2 * k] + (m[0xd010] & (1 << k) ? 256 : 0), y = m[0xd001 + 2 * k], at = m[0x7f8 + k] * 64; for (let r = 0; r < 21; r++) for (let p = 0; p < 12; p++) if ((m[at + r * 3 + (p >> 2)] >> (6 - 2 * (p & 3))) & 3) for (const d of [0, 1]) { const line = (y + 1 + r) % 262; out.add(line * 1024 + x + 2 * p + d); } return out; };
    const [from, to] = this.drawn, seen = (line: number) => (from < to ? line >= from && line < to : line >= from || line < to), all = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [...dots(k)].filter((d) => seen(d >> 10))), count = new Map<number, number>(); let out = 0;
    all.forEach((a) => a.forEach((d) => count.set(d, (count.get(d) ?? 0) + 1))); all.forEach((a, k) => { if (a.some((d) => count.get(d)! > 1)) out |= 1 << k; }); return out;
  }
  bolts() { const m = this.m; return [0, 1, 2, 3, 4, 5].map((i) => (m[0x7dcc + i] ? { from: m[0x7e22 + i], steps: m[0x7e6b + i], burst: m[0x7e4b + i], shape: m[0x7d5a + i], x: m[0x7e02 + i] + 256 * m[0x7e0a + i], y: m[0x7e1a + i] } : null)); }
  arrows() { const m = this.m; return [[0x7e67, 0x7e63, 0x7e61, 7], [0x7e68, 0x7e64, 0x7e62, 6]].map(([on, to, n, k]) => (m[on] ? { to: m[to], beats: m[n], x: m[0x7e02 + k] + 256 * m[0x7e0a + k], y: m[0x7e1a + k] } : null)); }
}
