// Puts a turn of the port beside the same turn of the original.
//
// `Beside` writes a State into the original's variables, plays one turn in the original's own BASIC lines and one in the port, on the same
// dice and with the same answers, and says every difference: the state, the words, the sounds, the number of throws. The table FIELDS
// is also the plainest statement of which variable became which field; docs/port-map.md has it in words.
//
// Each program has a class of its own on top of this one, in a file of its own: road.ts for the open country is the model. It names the program, sets
// the program's own variables (`begin`), answers its own machine calls (`sys`, by the port's version of each routine, once that has been checked
// against the machine code itself, see cpu.ts) and compares what is its own (`own`). Everything all programs share is here.
import type { Game } from '../../src/game.ts';
import { PACK } from '../../src/pack.ts';
import { tidy } from '../../src/rules.ts';
import type { Dir, State, Worn } from '../../src/state.ts';
import { commodore, CommodoreDice, type Dice } from '../../src/dice.ts'; import type { Cpu } from './cpu.ts';
import type { Answer, Question } from '../../src/turn.ts';
import type { Event } from '../../src/events.ts';
import { Basic, Stopped, type Args, type Machine } from './basic.ts';

/** The same throws for both sides, each reading them from their beginning (`at = 0`). `real` ones are the Commodore's own two generators, as in the game; the others
 *  are even, for making up states and for the gaming houses. `at` counts every draw, RND and machine code together. */
export class Tape implements Dice {
  seed: number; list: number[] = []; readonly real: boolean; private n = 0; private made = -1; private its = new CommodoreDice({ commodore: commodore(0) });
  constructor(seed: number, real = false) { this.seed = seed; this.real = real; }
  get at() { return this.n; } set at(v: number) { this.n = v; if (!v) this.made = -1; }
  /** The Commodore's generators, begun anew after every rewinding. */
  private get c() { if (this.made !== this.seed) { this.its = new CommodoreDice({ commodore: commodore(this.seed) }); this.made = this.seed; } return this.its; }
  rnd() { if (this.real) { this.n++; return this.c.rnd(); } while (this.list.length <= this.at) { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; this.list.push(((this.seed ^ (this.seed >>> 15)) >>> 0) / 4294967296); } return this.list[this.at++]; }
  rndZero() { if (!this.real) return this.rnd(); this.n++; return this.c.rndZero(); }
  byte(carry?: number) { if (!this.real) return Math.floor(this.rnd() * 256); this.n++; return this.c.byte(carry); }
  restart() { if (this.real) this.c.restart(); }
  /** Where both generators stand and how much was drawn, to be compared when both sides are done. */
  get stand() { return `${this.n} draws` + (this.real ? `, ${JSON.stringify(this.c.s.commodore)}` : ''); }
  /** Let the original's machine code draw from here: its generator [$03A6] and what begins it again [$0396] are answered by the port's, with the carry the code really has. test/commodore.test.ts
   *  holds the port's to the code itself. */
  drives(m: Cpu) { drive(m, () => this); }
  /** The carry the last number of the machine code's left, or null for even dice. */
  get carry() { return this.real ? this.c.s.commodore.small[3] : null; }
}
/** The same for a machine whose tape may be changed for another. */
export function drive(m: Cpu, tape: () => Tape) { m.hooks.set(0x396, () => tape().restart()); m.hooks.set(0x3a6, (c) => { const t = tape(), b = t.byte(c.p & 1); if (t.carry !== null) c.p = (c.p & 0xfe) | t.carry; c.m[0x393] = b; c.gives(b); }); }

const slot = (w: Worn) => w.slot ?? 99, away = 32767, pack = (p: { x: number; y: number } | null) => (p ? p.x * 256 + p.y - 32767 : away), bits = (a: boolean[]) => a.reduce((n, v, i) => n + (v ? 2 ** i : 0), 0);
export type Field = [name: string, get: (s: State) => number];
/** What every program shares: the original's variable, and what it is made from in the state. */
export const FIELDS: Field[] = [
  ['HP', (s) => s.hero.hp], ['FO', (s) => s.hero.food], ['GD', (s) => s.hero.gold], ['BU', (s) => s.hero.bank], ['LV', (s) => s.hero.level], ['ZT', (s) => s.hero.strength], ['AG', (s) => s.hero.agility], ['EN', (s) => s.hero.endurance],
  ['KA', (s) => s.hero.charm], ['SM', (s) => s.hero.intelligence], ['TM', (s) => s.days], ['TQ', (s) => s.turns], ['WN', (s) => slot(s.weapon)], ['WT', (s) => s.weapon.kind], ['AN', (s) => slot(s.armor)], ['AT', (s) => s.armor.kind], ['IT', (s) => s.held], ['MT', (s) => s.magic],
  ['XP', (s) => s.road.x], ['YP', (s) => s.road.y],
];
/** The story numbers, ST%. 9, 25 to 30 and 34 are what the original writes down for a save; 2 never changes and 32 is never read. */
export const STORY: [index: number, get: (s: State) => number][] = [
  [0, (s) => s.dealings.mint], [1, (s) => s.museum.x + 32 * s.museum.y + 1024 * s.museum.facing], [3, (s) => (s.story.accepted ? 1 : 0) + (s.story.toldOfCrown ? 2 : 0) + (s.story.toldOfSceptor ? 4 : 0)], [4, (s) => s.story.caretakerTales],
  [5, (s) => s.dealings.loan], [6, (s) => s.dealings.loanDue], [7, (s) => s.dealings.mailTo ?? -1], [8, (s) => s.dealings.fortune], [10, (s) => s.story.coinStage], [11, (s) => bits(s.story.learned.slice(1, 15))], [12, (s) => s.road.land], [13, (s) => s.road.raftsBought],
  [14, (s) => s.dealings.flipFlop.won], [15, (s) => s.dealings.flipFlop.lost], [16, (s) => s.dealings.flipFlop.level], [17, (s) => s.story.gasRoom], [18, (s) => s.story.guardians], [19, (s) => s.hero.maxHp], [20, (s) => s.dealings.enduranceTraining], [21, (s) => s.dealings.agilityTraining],
  [22, (s) => s.story.caretakerLast], [23, (s) => +s.story.potion], [24, (s) => +s.story.casandra], [26, (s) => pack(s.road.raftsAtHome[0])], [27, (s) => pack(s.road.raftsAtHome[1])], [28, (s) => pack(s.road.raftsAtHome[2])], [29, (s) => pack(s.road.raftsAtHome[3])],
  [33, (s) => s.dealings.stonesNerve], [35, (s) => bits(s.story.healerGone)], [36, (s) => s.dealings.bankDay], [37, (s) => +s.story.beenBelow],
];
/** Letters and digits only, in capitals, so that layout, colour, case and punctuation do not count. */
export const squeeze = (t: string) => { t = t.replace(/\\x(?!9D)[0-9A-F]{2}/g, ''); while (/[^\\]\\x9D/.test(t)) t = t.replace(/[^\\]\\x9D/, ''); return t.replace(/\\x9D/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }; // the original takes a letter back with "cursor left", \x9D
export const caps = (a: string[]) => a.map((t) => t.toUpperCase());

/** What the player calls for: a way to go, or one of the original's command numbers. */
export type Input = { way: Dir } | { command: number };
export interface Result { why: string; differ: string[] }

export abstract class Beside implements Machine {
  tape: Tape; answers: number[]; sounds: string[] = []; asked = 0; b!: Basic;
  /** A copy of the state that the original's side works on: rafts, coins and whatever else its machine code keeps outside BASIC's variables. */
  protected s!: State; private input: Input | null = null;
  /** `real`: on the Commodore's own generators, as the game is played. */
  constructor(seed: number, real = false) { this.tape = new Tape(seed, real); const t = new Tape(seed ^ 0x5bd1e995); this.answers = Array.from({ length: 200 }, () => t.rnd()); }
  rnd() { return this.tape.rnd(); }
  rndZero() { return this.tape.rndZero(); }
  /** Where the dice stood when the original was done. */
  protected stood = '';
  /** The k-th answer, for either side: a share of the ways a question can be answered. */
  protected reply(ways: number, k = this.asked++) { return Math.floor(this.answers[k] * ways); }

  // ---- what a program's own class says ----
  /** The number of its file. */
  abstract readonly program: string;
  /** Set the program's own variables from the state. The shared ones are set already. */
  protected abstract begin(b: Basic, s: State): void;
  /** What is its own and came out differently. `same` notes a difference in a number, `differ` anything else. Not called when the hero has gone elsewhere. */
  protected abstract own(b: Basic, s: State, same: (what: string, there: number, here: number) => void, differ: (what: string) => void): void;
  /** Words that only one side says, to be left out: patterns over the squeezed text. */
  protected readonly ignore = { there: /SELECTABOVE/g, here: /CHOOSEABOVE|SELECTABOVE|THATPLACEISNOTBUILTYET/g };

  // ---- the original's side ----
  /** Make the original ready for one call, or for its beginning if `input` is null. Then `gosub` its main loop, or its first line. */
  original(state: State, input: Input | null): Basic {
    const s = (this.s = structuredClone(state)), b = (this.b = new Basic(this.program, this)); this.input = input;
    for (const [k, get] of FIELDS) b.set(k, get(s)); for (const [i, get] of STORY) b.put('ST%', i, get(s)); b.put('ST%', 9, +s.road.aboard); b.put('ST%', 25, away); b.put('ST%', 34, 0); b.set('Q1', 50950); b.set('Q2', 50944); b.set('Q3', 50992); b.set('CM', 11);
    s.arms.forEach((a, i) => { b.put('PW%', i, a.kind); b.put('PQ%', i, a.quality); }); s.items.forEach((v, i) => b.put('PI%', i, v)); s.chests.forEach((v, i) => b.put('CC%', i, v)); s.story.exhibits.forEach((v, i) => b.put('EX%', i, v));
    for (const [k, list] of [['IT$', PACK.items], ['OP$', PACK.uses], ['WA$', PACK.arms], ['QU$', PACK.qualities], ['TW$', PACK.towns], ['D$', ['North', 'East', 'South', 'West']]] as [string, string[]][]) caps(list).forEach((v, i) => b.put(k, i, v));
    this.begin(b, s); this.tape.at = 0; this.asked = 0; this.sounds = []; return b;
  }
  /** The calls every program makes. A program's own class answers its own first and hands on the rest. */
  sys(b: Basic, address: number, a: Args) {
    const s = this.s, put = (k: string, v: number) => b.set(k, v);
    switch (address) {
      case 49194: { if (!this.input) throw new Stopped('again'); const i = this.input; this.input = null; put('MC', 'way' in i ? i.way + 1 : 0); if ('command' in i) put('CM', i.command); return; }
      case 5952: { const c = s.story.coins; c[2] = c[1]; c[1] = c[0]; c[0] = a.n(0); return; } case 5955: { const c = s.story.coins; put('SF', c[0]); c[0] = c[1]; c[1] = c[2]; c[2] = 0; return; }
      case 49200: case 49293: put('CH', a.n(0) ? this.menu(b, a) : this.reply(2) ? 0 : 1); return; case 49239: put('MC', this.reply(4) + 1); return;
      case 49257: put('S0', this.reply((a.n(0) ? Math.floor(a.n(0)) : 32767) + 1)); return; // with 0 the original offers its largest number: ask for `most` 32767 there
      case 49203: return this.choose(b, a.n(0));
      case 49260: { const arms = s.arms.map((_, i) => ({ kind: b.item('PW%', i), quality: b.item('PQ%', i) })), w: Worn = { slot: b.num('WN') === 99 ? null : b.num('WN'), kind: 0 }, o: Worn = { slot: b.num('AN') === 99 ? null : b.num('AN'), kind: 0 }; tidy(arms, w, o); arms.forEach((v, i) => { b.put('PW%', i, v.kind); b.put('PQ%', i, v.quality); }); put('WN', w.slot ?? 99); put('AN', o.slot ?? 99); return; }
      case 50950: if (a.n(0) !== 255) this.sounds.push(String(a.n(0))); return; case 50944: this.sounds.push(`${a.n(1)}@${a.n(0)}`); return;
    }
  }
  /** SYS 49200 with a list other than yes and no: the first of so many entries of CH$(), or from 100 so many numbers from that less 100. What comes back in CH is the entry's own number. */
  protected menu(_b: Basic, a: Args): number { const first = a.n(0); return (first >= 100 ? first - 100 : first) + this.reply(a.n(1)); }
  /** SYS 49203: 1 weapons, 2 armour, 3 what is held, 4 magic. */
  private choose(b: Basic, what: number) {
    const [from, to] = [[0, 4], [5, 7], [1, 16], [24, 29]][what - 1], arms = what < 3, have: number[] = []; for (let i = from; i <= to; i++) if (b.item(arms ? 'PW%' : 'PI%', i) > 0) have.push(i); if (!have.length) return;
    const k = this.reply(have.length + 1), i = k ? have[k - 1] : null, [n, t] = what === 1 ? ['WN', 'WT'] : ['AN', 'AT'];
    if (arms) { b.set(n, i ?? 99); b.set(t, i === null ? 0 : b.item('PW%', i)); } else b.set(what === 3 ? 'IT' : 'MT', i ?? 0);
  }

  // ---- the port's side ----
  /** The same in the port. The game must have been made with this tape as its dice. */
  port(g: Game, play: (g: Game) => boolean): { events: Event[]; asked: number } {
    this.stood = this.tape.stand; this.tape.at = 0; g.events = []; let asked = 0; if (!play(g)) throw new Error('the port would not take the call');
    while (g.question) { const q = g.question; g.events.push({ e: 'say', id: q.id, text: q.text }); if (!g.answer(this.answerTo(q, asked++))) throw new Error(`the port would not take the answer to ${q.id}`); } return { events: g.take(), asked };
  }
  /** `pick` goes by the place in the list, so give the choices in the original's order. */
  protected answerTo(q: Question, k: number): Answer { return q.ask === 'yes' ? !!this.reply(2, k) : q.ask === 'way' ? this.reply(4, k) : q.ask === 'pick' ? q.choices[this.reply(q.choices.length, k)].id : q.ask === 'amount' ? this.reply(q.most + 1, k) : {}; } // a contest needs an answer of its own

  /** Every way in which the two came out different. `moved` is whether the hero went to another place, where this program's own variables no longer count. */
  compare(s: State, events: Event[], moved: boolean): string[] {
    const b = this.b, out: string[] = [], near = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x)), same = (k: string, was: number, now: number) => { if (!near(was, now)) out.push(`${k}: ${was} there, ${now} here`); };
    for (const [k, get] of FIELDS) same(k, b.num(k), get(s)); for (const [i, get] of STORY) same(`ST%(${i})`, b.item('ST%', i), get(s));
    s.arms.forEach((a, i) => { same(`PW%(${i})`, b.item('PW%', i), a.kind); if (a.kind) same(`PQ%(${i})`, b.item('PQ%', i), a.quality); }); s.items.forEach((v, i) => same(`PI%(${i})`, b.item('PI%', i), v)); s.chests.forEach((v, i) => same(`CC%(${i})`, b.item('CC%', i), v)); s.story.exhibits.forEach((v, i) => same(`EX%(${i})`, b.item('EX%', i), v));
    this.s.story.coins.forEach((c, i) => same(`coin ${i}`, c, s.story.coins[i])); if (JSON.stringify(this.s.road.rafts) !== JSON.stringify(s.road.rafts)) out.push(`rafts: ${JSON.stringify(this.s.road.rafts)} there, ${JSON.stringify(s.road.rafts)} here`);
    if (this.tape.real && this.stood && this.stood !== this.tape.stand) out.push(`dice: ${this.stood} there, ${this.tape.stand} here`);
    if (!moved) this.own(b, s, same, (what) => out.push(what));
    const theirs = squeeze(b.out).replace(this.ignore.there, ''), ours = squeeze(events.filter((e) => e.e === 'say').map((e) => e.text).join(' ')).replace(this.ignore.here, ''); if (theirs !== ours) out.push(`words:\n    there ${theirs}\n    here  ${ours}`);
    const noise = events.flatMap((e) => (e.e === 'sound' ? [e.level === undefined ? String(e.id) : `${e.id}@${e.level}`] : [])); if (noise.join() !== this.sounds.join()) out.push(`sounds: ${this.sounds.join()} there, ${noise.join()} here`);
    return out;
  }
}
