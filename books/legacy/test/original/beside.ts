// Puts a turn of the port beside the same turn of the original.
//
// `Beside` writes a State into the original's variables, plays one turn in the original's own BASIC lines and one in the port, on the same
// dice and with the same answers, and says every difference: the state, the words, the sounds, the number of throws. The table FIELDS
// is also the plainest statement of which variable became which field; docs/port-map.md has it in words.
//
// To use it for another module: add the module's own variables to a list like ROAD, and a `sys` that answers the machine calls of its
// program, by the port's version of each routine once that routine has been checked against the machine code itself (cpu.ts).
import type { Game } from '../../src/game.ts';
import * as L from '../../src/land.ts';
import { PACK } from '../../src/pack.ts';
import { tidy } from '../../src/rules.ts';
import type { Dir, State, Worn } from '../../src/state.ts';
import type { Dice } from '../../src/dice.ts';
import type { Answer, Question } from '../../src/turn.ts';
import type { Event } from '../../src/events.ts';
import { Basic, Stopped, type Args, type Machine } from './basic.ts';

/** One list of throws, read by both sides from its beginning. */
export class Tape implements Dice { at = 0; seed: number; list: number[] = []; constructor(seed: number) { this.seed = seed; } rnd() { while (this.list.length <= this.at) { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; this.list.push(((this.seed ^ (this.seed >>> 15)) >>> 0) / 4294967296); } return this.list[this.at++]; } }

const slot = (w: Worn) => w.slot ?? 99, away = 32767, pack = (p: { x: number; y: number } | null) => (p ? p.x * 256 + p.y - 32767 : away), bits = (a: boolean[]) => a.reduce((n, v, i) => n + (v ? 2 ** i : 0), 0);
type Field = [name: string, get: (s: State) => number];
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
  [33, (s) => s.dealings.stonesNerve], [35, (s) => bits(s.story.passes)], [36, (s) => s.dealings.bankDay], [37, (s) => +s.story.beenBelow],
];
const met = (s: State) => s.road.meeting;
/** The open country's own. */
export const ROAD: Field[] = [
  ['TC', (s) => s.road.terrain], ['V0', (s) => +s.road.aboard], ['V6', (s) => s.road.armorValue], ['V7', (s) => s.road.weaponValue], ['V5', (s) => s.road.faintAt], ['VB', (s) => s.road.stormSteps], ['VA', (s) => s.road.mealSteps], ['VD', (s) => s.road.mealRisk],
  ['AF', (s) => { const m = met(s); return !m ? 0 : m.stage === 'coming' ? m.from! + 1 : m.stage === 'hostile' ? 11 : 12; }],
];
const MEETING: Field[] = [['V0%', (s) => met(s)!.count]], MADE_OUT: Field[] = [['V%', (s) => met(s)!.kind], ['V1', (s) => met(s)!.met], ['V8', (s) => met(s)!.strength], ['V9', (s) => met(s)!.agility], ['V4', (s) => met(s)!.weakness], ['V2', (s) => met(s)!.blocked]];

/** Letters and digits only, in capitals, so that layout, colour, case and punctuation do not count. */
export const squeeze = (t: string) => { t = t.replace(/\\x(?!9D)[0-9A-F]{2}/g, ''); while (/[^\\]\\x9D/.test(t)) t = t.replace(/[^\\]\\x9D/, ''); return t.replace(/\\x9D/g, '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }; // the original takes a letter back with "cursor left", \x9D
const caps = (a: string[]) => a.map((t) => t.toUpperCase());

/** What the player calls for: a way to go, or one of the original's command numbers. */
export type Input = { way: Dir } | { command: number };
export interface Result { why: string; differ: string[] }

export class Beside implements Machine {
  tape: Tape; answers: number[]; said = 0; sounds: string[] = []; asked = 0;
  b!: Basic; private input: Input | null = null; private s!: State; private mode = 0; private terrain = 0; private map = 0;
  constructor(seed: number) { this.tape = new Tape(seed); const t = new Tape(seed ^ 0x5bd1e995); this.answers = Array.from({ length: 200 }, () => t.rnd()); }
  rnd() { return this.tape.rnd(); }
  /** The k-th answer, for either side: a share of the ways a question can be answered. */
  private reply(k: number, ways: number) { return Math.floor(this.answers[k] * ways); }

  // ---- the original's side ----
  /** One turn of program 14E from its main loop, or its beginning if `input` is null. `s` is a copy whose rafts and packs the calls below work on. */
  original(state: State, input: Input | null): Basic {
    const s = (this.s = structuredClone(state)), b = (this.b = new Basic('14E', this)); this.input = input; this.mode = +s.road.aboard; this.terrain = s.road.terrain; this.map = Math.min(s.road.land, 2);
    for (const [k, get] of [...FIELDS, ...ROAD]) b.set(k, get(s)); for (const [i, get] of STORY) b.put('ST%', i, get(s)); b.put('ST%', 9, +s.road.aboard); b.put('ST%', 25, away); b.put('ST%', 34, 0);
    if (met(s)) for (const [k, get] of [...MEETING, ...MADE_OUT]) b.set(k, get(s)); met(s)?.hp.forEach((v, i) => b.put('AH%', i + 1, v));
    b.set('S2', s.road.stepped ? -9 : 0); b.set('S3', s.road.oddsOther); b.set('S4', s.road.oddsFriendly); b.set('S1', s.road.lastStep); b.set('S', 0.1); b.set('S7', (met(s)?.from ?? 0) + 1); b.set('Q1', 50950); b.set('Q2', 50944); b.set('Q3', 50992); b.set('CM', 11);
    s.arms.forEach((a, i) => { b.put('PW%', i, a.kind); b.put('PQ%', i, a.quality); }); s.items.forEach((v, i) => b.put('PI%', i, v)); s.chests.forEach((v, i) => b.put('CC%', i, v)); s.story.exhibits.forEach((v, i) => b.put('EX%', i, v));
    PACK.foes.forEach((f, i) => { b.put('MN$', i, f.name.toUpperCase()); b.put('MAS%', i, 0); b.put('MA%', i, f.strength + 256 * Math.floor(f.agility)); b.put('MW%', i, f.hp + 256 * f.weakness); b.put('MF%', i, f.gold + 256 * Math.floor(f.food)); });
    for (const [k, list] of [['IT$', PACK.items], ['OP$', PACK.uses], ['WA$', PACK.arms], ['QU$', PACK.qualities], ['TW$', PACK.towns], ['D$', ['North', 'East', 'South', 'West']]] as [string, string[]][]) caps(list).forEach((v, i) => b.put(k, i, v));
    this.tape.at = 0; this.asked = 0; this.sounds = []; return b;
  }
  sys(b: Basic, address: number, a: Args) {
    const s = this.s, r = s.road, put = (k: string, v: number) => b.set(k, v);
    switch (address) {
      case 49194: { if (!this.input) throw new Stopped('again'); const i = this.input; this.input = null; put('MC', 'way' in i ? i.way + 1 : 0); if ('command' in i) put('CM', i.command); return; }
      case 11264: { const [x, y, mode, it, area] = [0, 1, 2, 3, 4].map((i) => a.n(i)), t = L.tryStep({ land: this.map as 0, aboard: !!mode, rafts: r.rafts, lastStep: r.lastStep }, x, y, it === 255 ? 'any' : it === 2 ? 'climb' : 'walk', area); this.mode = mode; this.terrain = t.terrain; r.lastStep = t.step; put('S0', t.terrain); put('S1', t.step); return; }
      case 11273: put('S0', L.costOf(this.map as 0, !!this.mode, this.terrain, b.num('XP'), b.num('YP'))); return;
      case 11270: return L.leaveRaft(r.rafts, a.n(0), a.n(1)); case 11276: r.rafts[a.n(0)] = null; return; case 11279: return L.takeRaft(r.rafts, a.n(0), a.n(1));
      case 11291: this.mode = a.n(0); return; case 11294: put('S0', L.townAt(a.n(0), a.n(1)) ?? 99); return; case 11303: put('S0', L.tileAt(this.map, a.n(0), a.n(1))); return;
      case 49185: { const f = a.n(0); if (f >= 79 && f <= 81) this.map = f - 79; return; }
      case 5952: { const c = s.story.coins; c[2] = c[1]; c[1] = c[0]; c[0] = a.n(0); return; } case 5955: { const c = s.story.coins; put('SF', c[0]); c[0] = c[1]; c[1] = c[2]; c[2] = 0; return; }
      case 49200: put('CH', this.reply(this.asked++, 2) ? 0 : 1); return; case 49239: put('MC', this.reply(this.asked++, 4) + 1); return;
      case 49203: return this.choose(b, a.n(0));
      case 49260: { const arms = s.arms.map((_, i) => ({ kind: b.item('PW%', i), quality: b.item('PQ%', i) })), w: Worn = { slot: b.num('WN') === 99 ? null : b.num('WN'), kind: 0 }, o: Worn = { slot: b.num('AN') === 99 ? null : b.num('AN'), kind: 0 }; tidy(arms, w, o); arms.forEach((v, i) => { b.put('PW%', i, v.kind); b.put('PQ%', i, v.quality); }); put('WN', w.slot ?? 99); put('AN', o.slot ?? 99); return; }
      case 50950: if (a.n(0) !== 255) this.sounds.push(String(a.n(0))); return; case 50944: this.sounds.push(`${a.n(1)}@${a.n(0)}`); return;
    }
  }
  /** SYS 49203: 1 weapons, 2 armour, 3 what is held, 4 magic. */
  private choose(b: Basic, what: number) {
    const [from, to] = [[0, 4], [5, 7], [1, 16], [24, 29]][what - 1], arms = what < 3, have: number[] = []; for (let i = from; i <= to; i++) if (b.item(arms ? 'PW%' : 'PI%', i) > 0) have.push(i); if (!have.length) return;
    const k = this.reply(this.asked++, have.length + 1), i = k ? have[k - 1] : null, [n, t] = what === 1 ? ['WN', 'WT'] : ['AN', 'AT'];
    if (arms) { b.set(n, i ?? 99); b.set(t, i === null ? 0 : b.item('PW%', i)); } else b.set(what === 3 ? 'IT' : 'MT', i ?? 0);
  }

  // ---- the port's side ----
  /** The same turn in the port. The game must have been made with this tape as its dice. */
  port(g: Game, play: (g: Game) => boolean): { events: Event[]; questions: string[]; asked: number } {
    this.tape.at = 0; g.events = []; let asked = 0; const questions: string[] = []; if (!play(g)) throw new Error('the port would not take the call');
    while (g.question) { const q = g.question; g.events.push({ e: 'say', id: q.id, text: q.text }); g.answer(this.answerTo(q, asked++)); } return { events: g.take(), questions, asked };
  }
  private answerTo(q: Question, k: number): Answer { return q.ask === 'yes' ? !!this.reply(k, 2) : q.ask === 'way' ? this.reply(k, 4) : q.ask === 'pick' ? q.choices[this.reply(k, q.choices.length)].id : 0; }

  /** Every way in which the two came out different. `moved` is whether the hero went to another place, where the open country's own variables no longer count. */
  compare(s: State, events: Event[], moved: boolean): string[] {
    const b = this.b, out: string[] = [], near = (x: number, y: number) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x)), same = (k: string, was: number, now: number) => { if (!near(was, now)) out.push(`${k}: ${was} there, ${now} here`); };
    for (const [k, get] of FIELDS) same(k, b.num(k), get(s)); for (const [i, get] of STORY) same(`ST%(${i})`, b.item('ST%', i), get(s));
    s.arms.forEach((a, i) => { same(`PW%(${i})`, b.item('PW%', i), a.kind); if (a.kind) same(`PQ%(${i})`, b.item('PQ%', i), a.quality); }); s.items.forEach((v, i) => same(`PI%(${i})`, b.item('PI%', i), v)); s.chests.forEach((v, i) => same(`CC%(${i})`, b.item('CC%', i), v));
    this.s.story.coins.forEach((c, i) => same(`coin ${i}`, c, s.story.coins[i])); if (JSON.stringify(this.s.road.rafts) !== JSON.stringify(s.road.rafts)) out.push(`rafts: ${JSON.stringify(this.s.road.rafts)} there, ${JSON.stringify(s.road.rafts)} here`);
    if (!moved) {
      for (const [k, get] of ROAD) if (k !== 'VD' || s.road.mealSteps) same(k, b.num(k), get(s)); same('last step', this.s.road.lastStep, s.road.lastStep); same('S2', b.num('S2') === -9 ? 1 : 0, +s.road.stepped); const m = met(s);
      if (m && b.num('AF')) { for (const [k, get] of MEETING) same(k, b.num(k), get(s)); if (m.stage !== 'coming') { for (const [k, get] of MADE_OUT) same(k, b.num(k), get(s)); m.hp.forEach((v, i) => same(`AH%(${i + 1})`, b.item('AH%', i + 1), v)); } }
    }
    const theirs = squeeze(b.out).replace(/SELECTABOVE/g, '').replace(/^RAFT/, ''), ours = squeeze(events.filter((e) => e.e === 'say').map((e) => e.text).join(' ')).replace(/CHOOSEABOVE|SELECTABOVE|THATPLACEISNOTBUILTYET/g, ''); if (theirs !== ours) out.push(`words:\n    there ${theirs}\n    here  ${ours}`);
    const noise = events.flatMap((e) => (e.e === 'sound' ? [e.level === undefined ? String(e.id) : `${e.id}@${e.level}`] : [])); if (noise.join() !== this.sounds.join()) out.push(`sounds: ${this.sounds.join()} there, ${noise.join()} here`);
    return out;
  }
}
