// The museum's program, 13A, beside src/museum.ts. See beside.ts, and road.ts for the model.
//
// Its machine code draws the view and the cases, and keeps one thing that a rule asks for: whether a case is open [2768]. That was run on the
// original's own code: test/museum.test.ts, "looking away closes the case". The long texts come from data/text/messages.json, a character at a time.
import * as L from '../../src/land.ts'; import { MAP } from '../../src/pack/museum.ts'; import type { State } from '../../src/state.ts'; import type { Event } from '../../src/events.ts';
import type { Args, Basic } from './basic.ts'; import { Beside, Tape, type Field, type Input } from './beside.ts';
import messages from '../../data/text/messages.json' with { type: 'json' };

export const COMMAND_NAMES = ['ARMOR', 'CLIMB', 'DISEMBARK', 'END', 'FIGHT', 'GAMESPEED', 'HOLD', 'INVENTORY', 'LEAVE', 'MAGIC', 'OPEN', 'PASS', 'ROB', 'SPEAK', 'TAKE', 'USE', '*', 'WEAPON', 'XAMINE'];
const INDOORS: Field[] = [['X', (s) => s.museum.x], ['Y', (s) => s.museum.y], ['VD', (s) => s.museum.facing], ['TC', (s) => s.museum.here], ['V7', (s) => s.museum.call], ['V3', (s) => +s.museum.stale]];
/** The number of the picture a `case` event stands for. 4710 */
export const picture = (e: Event) => (e.e === 'case' && e.open ? [61 + e.display + +(e.display > 1) + +(e.display === 1 && e.second), ...(e.display === 0 && e.second ? [117] : [])] : []);

export class MuseumBeside extends Beside {
  readonly program = '13A'; constructor(seed: number) { super(seed, true); } protected override readonly ignore = { there: new RegExp(`^(?:${COMMAND_NAMES.slice(0, 16).join('|')}|WEAPON|XAMINE)|SELECTABOVE|PRESSTOCONT`, 'g'), here: /CHOOSEABOVE|SELECTABOVE|THATPLACEISNOTBUILTYET/g };
  /** What the machine code keeps for itself: the map, whether a case is open, the light; the pictures it was asked for; the text being read. */
  map = MAP.slice(); private close = false; private light = 8; pictures: number[] = []; private text: number[] = []; private last = 0; records: number[] = [];
  private next: Input | null = null;
  /** The next call in the same running program, with everything its variables were left at, and new dice and answers. */
  goOn(input: Input, seed: number) { const t = new Tape(seed ^ 0x2f6b1d3); Object.assign(this.tape, { seed, list: [], at: 0 }); this.answers = Array.from({ length: 200 }, () => t.rnd()); this.asked = 0; this.sounds = []; this.pictures = []; this.records = []; this.b.out = ''; this.next = input; return this.b.gosub(400); }
  protected begin(b: Basic, s: State) {
    const m = s.museum; for (const [k, get] of INDOORS) b.set(k, get(s)); b.set('V2', m.display); b.set('V4', s.story.exhibits[m.display]); b.put('ST%', 2, 31058); b.put('ST%', 34, 3); b.set('DL', 1);
    COMMAND_NAMES.forEach((n, i) => b.put('CM$', i, n)); const vl = new Map<string, number>(); [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((v, i) => v.forEach((n, j) => vl.set(`${i},${j}`, n))); b.arrays.set('VL', vl);
    this.map = MAP.slice(); for (const [k, v] of Object.entries(m.changed)) this.map[+k] = v; this.close = m.close; this.light = m.dim ? 11 : 8; this.pictures = []; this.records = [];
  }
  peek(b: Basic, a: number) {
    if (a >= 33024 && a < 33024 + MAP.length) return this.map[a - 33024]; if (a === 2768) return this.close ? 0 : 127; if (a === 255) return this.last; if (a === 53283) return this.light | 0xf0; if ([209, 210, 211, 646, 33023].includes(a)) return 0; throw new Error(`PEEK ${a} at ${b.steps}`);
  }
  poke(_b: Basic, a: number, v: number) { if (a >= 33024 && a < 33024 + MAP.length) this.map[a - 33024] = v; if (a === 53283) this.light = v & 15; }
  override sys(b: Basic, address: number, a: Args) {
    const r = this.s.road, put = (k: string, v: number) => b.set(k, v);
    switch (address) {
      case 49194: { const i = this.next; if (!i) return super.sys(b, address, a); this.next = null; put('MC', 'way' in i ? i.way + 1 : 0); if ('command' in i) put('CM', i.command); return; }
      case 11309: { const p = r.rafts[a.n(0)]; put('S0', p?.x ?? 255); put('S1', p?.y ?? 255); return; } case 11276: r.rafts[a.n(0)] = null; return; case 11270: return L.leaveRaft(r.rafts, a.n(0), a.n(1));
      case 30048: this.close = false; return;
      case 49248: if (a.text(0).startsWith('0AD')) this.close = true; return; // cleared, before the picture is loaded over it
      case 49185: { const f = a.n(0); if (f === 59) this.map = MAP.slice(); else if (f === 60) this.close = false; else if (f === 117 || (f >= 61 && f <= 77 && a.count === 1)) this.pictures.push(f); return; }
      case 49188: { const n = a.n(0); if (n !== 255) { this.records.push(n); this.text = characters(n); return; } this.last = this.text.shift() ?? 0; if (!this.last) throw new Error('past the end of the text'); return; }
      case 50944: this.sounds.push(`${a.n(1)}@${Math.floor(a.n(0))}`); return; // the machine takes whole numbers
      default: return super.sys(b, address, a);
    }
  }
  protected own(b: Basic, s: State, same: (what: string, there: number, here: number) => void, differ: (what: string) => void) {
    const m = s.museum; for (const [k, get] of INDOORS) same(k, b.num(k), get(s)); same('the case is open', +this.close, +m.close); same('the light', this.light, m.dim ? 11 : 8);
    for (let i = 0; i < MAP.length; i++) if (this.map[i] !== (m.changed[i] ?? MAP[i])) differ(`square ${i % 24}, ${Math.floor(i / 24)}: ${this.map[i]} there, ${m.changed[i] ?? MAP[i]} here`);
  }
  /** Differences, with what is this program's alone: where you stand is written down only on leaving, and the pictures are shown in the same order. */
  override compare(s: State, events: Event[], moved: boolean): string[] {
    let out = super.compare(s, events, moved); if (!moved) out = out.filter((d) => !d.startsWith('ST%(1):')); else if (this.b.item('ST%', 9) !== +s.road.aboard) out.push(`aboard: ${this.b.item('ST%', 9)} there`);
    const seen = events.flatMap(picture); if (seen.join() !== this.pictures.join()) out.push(`pictures: ${this.pictures.join()} there, ${seen.join()} here`); return out;
  }
}
/** A record as the original's reader hands it over: letters, 214 a new line, 216 the end of a page, 218 the end after which it waits, 206 the end without. */
function characters(record: number): number[] {
  const m = messages.messages.find((m) => m.record === record); if (!m?.pages) throw new Error(`no text ${record}`); const out: number[] = [], last = m.pages.length - 1;
  m.pages.forEach((p, i) => { for (const c of p) out.push(c === '\n' ? 214 : c.charCodeAt(0)); out.push(i < last ? 216 : m.ends === 'wait' ? 218 : 206); }); return out;
}
