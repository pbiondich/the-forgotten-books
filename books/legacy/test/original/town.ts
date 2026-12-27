// A town's program, 154, beside src/town.ts and src/town/. The walking, guards, blows, houses and shelves are not answered by the port's own versions here, as in
// road.ts, but by the original's machine code itself, which keeps the town in its own memory. So the map, the store of the houses and the guards are
// compared byte for byte after every turn, and a slip in the port's version of a routine shows as well as one in the rules.
import * as L from '../../src/land.ts'; import { SHOPS, TOWNS, WIDTH } from '../../src/pack/town.ts'; import type { State, TownVisit } from '../../src/state.ts';
import { stored, tileOf } from '../../src/town/ground.ts'; import { TOWN } from '../../src/words/town.ts'; import type { Event } from '../../src/events.ts'; import type { Game } from '../../src/game.ts'; import type { Answer, Question } from '../../src/turn.ts';
import { Stopped, type Args, type Basic } from './basic.ts'; import { Beside, caps, squeeze, Tape, type Field, type Input } from './beside.ts'; import { file, Machine64 } from './cpu.ts';

const MAP = 0x8200, STORE = 0xb900, X = 0x178a, Y = 0x17ca, SIZE = 3200, files = (town: number) => [0x156 + 2 * town, 0x155 + 2 * town].map((n) => n.toString(16).toUpperCase());
const kept = new Map<string, Uint8Array>(), read = (id: string) => { let f = kept.get(id); if (!f) kept.set(id, f = file(id)); return f; };
/** The original's machine code with a town loaded, as SYS 49185 leaves it. There is one machine for each town, made new at every call, because reading the files takes long: play one visit at a time. */
export function townMachine(town: number): Machine64 {
  const [map, store] = files(town); let it = machines.get(town); if (!it) { const m = new Machine64([['109', 0x33c], ['10F', 0x1700], [map, MAP], [store, STORE]]); m.hooks.set(0x21c8, () => {}); m.hooks.set(0x1bf0, () => {}); /* drawing, and waiting for the picture to be drawn */ machines.set(town, it = { m, was: m.m.slice() }); } it.m.m.set(it.was); return it.m;
}
const machines = new Map<number, { m: Machine64; was: Uint8Array }>();
/** Where each house's record begins in the store, in the order of the pack, and from there the address of each of its squares. */
export function storeCells(town: number): number[] { let c = cells.get(town); if (!c) cells.set(town, c = walkStore(town)); return c; }
const cells = new Map<number, number[]>();
function walkStore(town: number): number[] {
  const raw = read(files(town)[1]), t = TOWNS[town], heads = [...new Set(t.doors.map((_, i) => raw[4 * i + 2] + 256 * raw[4 * i + 3]))].sort((a, b) => a - b), out: number[] = [];
  for (const head of heads) { let p = head; for (;;) { const w = raw[p + 2]; p += 3; while (raw[p] < 0xfe) for (let k = 0; k < w; k++) out.push(STORE + p++); if (raw[p] === 0xff) break; p++; } } return out;
}
const headOf = (town: number, house: number) => { const raw = read(files(town)[1]), i = TOWNS[town].doors.findIndex((d) => d.house === house); return STORE + raw[4 * i + 2] + 256 * raw[4 * i + 3]; };
/** Put a visit into the machine's memory. */
export function putVisit(m: Machine64, v: TownVisit) {
  m.sys(6175); m.sys(6154, 0); for (let c = 0; c < SIZE; c++) m.m[MAP + c] = tileOf(v, c % WIDTH, Math.floor(c / WIDTH)); const at = storeCells(v.id), t = TOWNS[v.id];
  t.houses.forEach((h, i) => h.squares.forEach((_, k) => { m.m[at[h.first + k]] = stored(v, i, k); })); for (const h of v.opened) m.m[headOf(v.id, h) + 3] = 255; if (v.house !== null) { const p = headOf(v.id, v.house); m.m[0x218f] = p & 255; m.m[0x2190] = p >> 8; }
  v.guards.forEach((g, i) => { m.m[X + i] = g.x; m.m[Y + i] = g.y; }); v.stock.forEach((b, i) => { if (i) m.m[0x8ec2 + i] = b; }); m.m[0x1b79] = v.acting; m.m[0x2188] = v.x; m.m[0x2189] = v.y;
}
/** What of the machine's memory is not as the visit has it. */
export function unlike(m: Machine64, v: TownVisit): string[] {
  const out: string[] = [], bad: string[] = [], at = storeCells(v.id), t = TOWNS[v.id]; for (let c = 0; c < SIZE; c++) { const here = tileOf(v, c % WIDTH, Math.floor(c / WIDTH)); if (m.m[MAP + c] !== here) bad.push(`(${c % WIDTH}, ${Math.floor(c / WIDTH)}): ${m.m[MAP + c]} there, ${here} here`); } if (bad.length) out.push(`map, ${bad.length} squares: ${bad.slice(0, 3).join('; ')}`);
  t.houses.forEach((h, i) => { const n = h.squares.filter((_, k) => (k || !v.opened.includes(i)) && m.m[at[h.first + k]] !== stored(v, i, k)).length; if (n) out.push(`store of house ${i}: ${n} squares`); if ((m.m[headOf(v.id, i) + 3] === 255) !== v.opened.includes(i)) out.push(`house ${i} for good`); });
  v.guards.forEach((g, i) => { if (m.m[X + i] !== g.x || m.m[Y + i] !== g.y) out.push(`guard ${i}: ${m.m[X + i]}, ${m.m[Y + i]} there, ${g.x}, ${g.y} here`); }); v.stock.forEach((b, i) => { if (i && m.m[0x8ec2 + i] !== b) out.push(`stock ${i}`); }); return out;
}

const of = (s: State) => s.town!;
const VISIT: Field[] = [
  ['VC', (s) => of(s).id], ['X', (s) => of(s).x], ['Y', (s) => of(s).y], ['AF', (s) => +of(s).alarm], ['V%', (s) => of(s).guardsLeft], ['VF', (s) => of(s).close], ['V1', (s) => +of(s).taken.mint], ['V6', (s) => of(s).taken.food], ['V7', (s) => of(s).taken.bank], ['V9', (s) => of(s).taken.weapons], ['VA', (s) => of(s).taken.armor], ['V1%', (s) => of(s).taken.other],
  ['V2', (s) => +of(s).indoors], ['V3', (s) => of(s).mailOnArrival ?? -1], ['V4', (s) => of(s).fortunes], ['V8', (s) => of(s).theft], ['V0%', (s) => +of(s).lenderWaits],
];
const MENU = ['YES', 'NO', 'BUY', 'SELL', 'NEITHER', 'HIT', 'STAY', 'RED', 'WHITE', 'FLAME', 'BOLT', 'NOTHING'];
const jailAt = (town: number) => { const j = TOWNS[town].jail; return j ? j.x + j.y * WIDTH : -1; };

export class TownBeside extends Beside {
  readonly program = '154'; protected override readonly ignore = { there: /CHOOSEABOVE/g, here: /CHOOSEABOVE|THATPLACEISNOTBUILTYET/g }; m!: Machine64; private town = 0; private record = ''; private magic = 0;
  /** Whether each contest that is played ends with the house closing. Both sides leave the contests out. */
  closed = false; guests = 0;
  /** For haggling: something like what the thing is worth, and then what is asked comes down from above it. */
  worth = 0;
  /** Buy one, two or three of whatever there is. */
  modest = false;
  /** Haggle down each time to about where the shop will meet you. The original comes first, so what is asked there is kept for the port. */
  close = false; private asks = new Map<number, number>();
  /** Which town the original comes to, when it begins at its first line. */
  constructor(seed: number, arriveAt = 0) { super(seed, true); this.town = arriveAt; }
  protected begin(b: Basic, s: State) {
    const v = s.town, id = v?.id ?? this.town; this.town = id; this.m = townMachine(id); this.tape.drives(this.m); MENU.forEach((w, i) => b.put('CH$', i, w)); this.magic = s.magic; b.set('MT', s.magic === 25 ? 1 : 0); b.set('VC', id); b.put('ST%', 34, 0); b.put('ST%', 31, s.dealings.wantedIn ?? -1);
    let read = 0; (b as unknown as { datum(): string }).datum = () => TOWNS[id].names[SHOPS[read++]].toUpperCase(); // READ gets the names over the doors out of the town's file
    if (!v) return; const t = TOWNS[id]; for (const [k, get] of VISIT) b.set(k, get(s)); b.set('V5', v.cell ? jailAt(id) : t.jail ? 0 : -1); b.set('VE', t.guardHp); b.set('VD', t.guard); b.set('VB', t.might); b.set('V0', t.rate); b.put('ST%', 34, 1); v.guards.forEach((g, i) => b.put('AH%', i, g.hp)); SHOPS.forEach((k, i) => b.put('B$', i, t.names[k].toUpperCase())); putVisit(this.m, v);
  }
  /** Go on with the next call in the same town, on fresh dice, with everything the original keeps still where it was. */
  next(input: Input, seed: number) { this.tape = new Tape(seed, true); this.tape.drives(this.m); const t = new Tape(seed ^ 0x5bd1e995); this.answers = Array.from({ length: 200 }, () => t.rnd()); this.asked = 0; this.sounds = []; this.b.out = ''; this['input'] = input; }
  /** Run the original from a line, through whatever other programs it loads and comes back from. */
  run(line: number): string {
    let why = this.b.gosub(line); while (/^load (109|111|114|116)$/.test(why)) { this.guests++; if (why === 'load 109' || why === 'load 111') { if (this.closed) this.b.set('AF', 1); } if (why === 'load 116') this.b.put('ST%', 34, 10); why = this.b.gosub(100); } return why;
  }
  override sys(b: Basic, address: number, a: Args) {
    const m = this.m, r = this.s.road, put = (k: string, v: number) => b.set(k, v), call = (n: number) => { const s = m.sys(address, ...Array.from({ length: n }, (_, i) => Math.floor(a.n(i)))); for (const k of [0, 1, 2]) if (s[k] !== undefined) put(`S${k}`, s[k]); if (m.v[15] !== undefined) put('VF', m.v[15]); if (m.named.X !== undefined) put('X', m.named.X); if (m.named.Y !== undefined) put('Y', m.named.Y); }, hex = (i: number) => parseInt(a.text(i).replace('$', '').padEnd(4, '0'), 16); // the interpreter takes B900 for a name, and names have two letters
    switch (address) {
      case 6154: case 6169: case 6187: return call(1); case 6202: case 6205: return call(2); case 6199: case 6217: return call(3); case 6157: case 6166: return call(4); case 6175: case 6193: case 6220: case 6223: if (address === 6223) m.p &= 0xfe; /* loading the town just before leaves the carry clear */ return call(0);
      case 6184: m.m[0x2188] = a.n(0); m.m[0x2189] = a.n(1); return; case 6160: case 6172: case 6190: return;
      case 11276: r.rafts[a.n(0)] = null; return; case 11270: return L.leaveRaft(r.rafts, a.n(0), a.n(1)); case 11309: { const p = r.rafts[a.n(0)]; put('S0', p?.x ?? 255); put('S1', p?.y ?? 255); return; }
      case 49269: { const from = hex(0), at = m.m.subarray(from, hex(1)).indexOf(a.n(2)); put('S0', at); return; }
      case 49275: { for (let i = hex(0); i < hex(1); i++) if (m.m[i] === a.n(2)) m.m[i] = a.n(3); return; }
      case 49188: { const n = a.n(0); if (n === 255) { this.letter = this.record.charCodeAt(0); this.record = this.record.slice(1); } else this.record = TOWN[`fortune${n}` as 'fortune0'][1].toUpperCase() + '*\r'; return; } // its words are held to the original's store in town.test.ts
      case 49330: if (a.n(0) === 1) b.out += '«'; return; // a shop's page begins with your gold, which the port does not say
      case 49257: if (this.close) { const low = b.num('S5'), a = this.answers[this.asked], first = !this.asks.size; this.asks.set(this.asked, first ? Math.floor(low * 1.7) + 1 : Math.max(1, b.num('S6') - Math.max(1, Math.floor((b.num('S6') - low) * (0.38 + ((a * 90) % 1) * 0.14))))); }
        put('S0', this.much(a.n(0) >= 32768 ? 32767 : Math.floor(a.n(0)) || 32767, this.asked++)); return;
      case 50944: this.sounds.push(`${a.n(1)}@${Math.floor(a.n(0))}`); return;
      case 50992: this.sounds.push(`tone ${[0, 1, 2, 3].map((i) => a.n(i)).join()}`); return;
      default: return super.sys(b, address, a);
    }
  }
  private letter = 0;
  peek(_b: Basic, address: number): number { return address === 255 ? this.letter : address === 784 ? 8 /* the original looks whether it was tampered with (154:4020), and this is what it wants to see */ : this.m.m[address]; }
  poke(_b: Basic, address: number, value: number) { if (address >= STORE && address < 0xbf00) this.m.m[address] = value; }
  /** How much, for either side: often nothing, all, a little more than all, or something between. */
  private much(most: number, k: number) { const a = this.answers[k]; if (this.asks.has(k)) return this.asks.get(k)!; if (this.modest) return 1 + Math.floor(a * 3); if (this.worth && a > 0.03) return Math.max(1, Math.floor(this.worth * (1.9 - 0.12 * k + 0.6 * a))); return a < 0.1 ? 0 : a < 0.2 ? most : a < 0.27 ? most + 1 + Math.floor(a * 100) : a < 0.5 ? 1 + Math.floor((a - 0.27) * 30) : a < 0.8 ? 10 + Math.floor((a - 0.5) * 3000) : Math.floor(((a - 0.8) / 0.2) * most); }
  protected override answerTo(q: Question, k: number): Answer { return q.ask === 'amount' ? this.much(q.most, k) : super.answerTo(q, k); }

  // ---- the port's side: a question's choices are words too ----
  override port(g: Game, play: (g: Game) => boolean): { events: Event[]; asked: number } {
    this.stood = this.tape.stand; this.tape.at = 0; g.dice = this.tape; g.events = []; let asked = 0; if (!play(g)) throw new Error('the port would not take the call');
    while (g.question) { const q = g.question, text = listOf(q); const last = g.events.at(-1), after = last?.e === 'say' && (last.id === 'town.robbery' || last.id === 'town.readyForHerbs') ? g.events.pop() : null; if (text) g.events.push({ e: 'say', id: q.id, text }); if (after) g.events.push(after); g.events.push({ e: 'say', id: q.id, text: q.text }); if (!g.answer(this.answerTo(q, asked++))) throw new Error(`the port would not take the answer to ${q.id}`); } return { events: g.take(), asked };
  }
  override compare(s: State, events: Event[], moved: boolean): string[] {
    const b = this.b, mt = b.num('MT'); b.set('MT', s.magic === (mt ? 25 : 24) || (s.magic === this.magic && mt === 0) ? s.magic : -mt - 1); this.magic = s.magic; b.out = b.out.replace(/«\n?\s*GOLD:\s*-?[\d.e+]+\s*/g, '').replace(/ITEMS\s*PRICES|PRESS KEY TO CONTINUE|-{14}/g, '').replace(/PRICES/g, '');
    const out = super.compare(s, events.flatMap((e) => (e.e === 'tone' ? [] : [e])), moved), tones = events.flatMap((e) => (e.e === 'tone' ? [`tone ${e.tone.join()}`] : e.e === 'sound' ? [e.level === undefined ? String(e.id) : `${e.id}@${e.level}`] : [])); b.set('MT', mt);
    const known = b.item('ST%', 31), ours = s.dealings.wantedIn ?? -1; if (known !== ours) out.push(`ST%(31): ${known} there, ${ours} here`);
    return [...out.filter((d) => !d.startsWith('sounds')), ...(tones.join() === this.sounds.join() ? [] : [`sounds: ${this.sounds.join()} there, ${tones.join()} here`])];
  }
  protected own(b: Basic, s: State, same: (what: string, there: number, here: number) => void, differ: (what: string) => void) {
    const v = of(s); for (const [k, get] of VISIT) same(k, b.num(k), get(s)); same('V5', Math.max(0, b.num('V5')) ? 1 : 0, +v.cell); for (let i = 0; i < v.acting; i++) same(`AH%(${i})`, b.item('AH%', i), v.guards[i].hp); same('$1B79', this.m.m[0x1b79], v.acting); for (const d of unlike(this.m, v)) differ(d);
  }
}
/** The lists of the original's shops, as it prints them: number, name, price. The port gives them as the choices of a question. */
function listOf(q: Question): string {
  if (q.ask !== 'pick' || (q.id !== 'town.makeChoice' && q.id !== 'town.select')) return ''; const list = q.choices.slice(1), healer = squeeze(list[0]?.label ?? '').startsWith('WOUNDCARE');
  return list.map((c, i) => (healer ? `${i + 1} ${c.label.replace(/ \(.*/, '')} ${c.price} ${i ? 'apiece' : 'gold'} ${/\((.*)\)/.exec(c.label)?.[1] ?? ''}` : / \(/.test(c.label) ? `${{ 1: 'general purpose', 3: 'dungeon use only', 6: 'outside use only' }[c.id] ?? ''} ${c.id} ${c.label.replace(/ \(.*/, '')} ${c.price}` : `${c.id} ${c.label} ${c.price ?? ''}`)).join(' ');
}
