// The dungeons' program, 118, beside src/dungeon.ts. See beside.ts, and museum.ts for the other place in the first person.
//
// The beasts are moved by the original's own machine code (file 119, called at $6C86 and on), run here on its own map in its own memory, so nothing of the
// port's stands in for it. BASIC reads and writes the same map.
import { MAPS } from '../../src/pack/dungeon.ts'; import { EXHIBIT, ITEM, type State } from '../../src/state.ts'; import type { Event } from '../../src/events.ts'; import type { Question } from '../../src/turn.ts';
import type { Args, Basic } from './basic.ts'; import { Beside, Tape, type Field, type Input } from './beside.ts'; import { Machine64 } from './cpu.ts'; import { COMMAND_NAMES } from './museum.ts';

const v = (s: State) => s.dungeon!;
const BELOW: Field[] = [['V2', (s) => v(s).id], ['V5', (s) => v(s).level], ['X', (s) => v(s).x], ['Y', (s) => v(s).y], ['V6', (s) => v(s).facing], ['TC', (s) => v(s).here], ['V1', (s) => v(s).confused], ['V1%', (s) => v(s).befuddled], ['V3', (s) => v(s).beasts.filter(Boolean).length], ['VE', (s) => v(s).strong], ['VF', (s) => v(s).richAt]];
/** Where the machine code keeps things: the map; each beast's x, y, side and kind. */
export const AT = { map: 0x2200, x: 0x6cb4, y: 0x6cbc, side: 0x6cc4, kind: 0x6ccc }, SET = 29934;
/** The original's files 119 and 109 (it multiplies there). One for all, since making it is slow: what it keeps, `lay` and `newMap` put in. */
let made: Machine64 | null = null; const beastsMachine = () => (made ??= new Machine64([['109', 0x33c], ['119', 0x6c80]]));
const newMap = (m: Machine64, id: number) => { m.m.fill(255, 0x2600, 0x2a00); m.m.set(MAPS[id - 1], AT.map); };
/** The visit's map and beasts, as the machine has them: the beast's number in the upper four bits of its square on all eight levels, but not in a wall. */
export function lay(m: Machine64, s: State) {
  const d = v(s); newMap(m, d.id); for (const [k, t] of Object.entries(d.changed)) m.m[AT.map + +k] = t;
  d.beasts.forEach((b, i) => { m.m[AT.x + i] = m.m[AT.y + i] = 15; m.m[AT.side + i] = b?.side ?? 0; if (!b) return; m.m[AT.x + i] = b.x; m.m[AT.y + i] = b.y; m.m[AT.kind + i] = b.kind; for (let l = 0; l < 8; l++) { const at = AT.map + l * 256 + b.y * 16 + b.x; if (m.m[at] !== 255) m.m[at] |= (i + 1) << 4; } });
}
/** What is different between the machine and the visit: the whole map, beasts and all, and each beast. */
export function laid(m: Machine64, s: State): string[] {
  const d = v(s), out: string[] = [];
  for (let c = 0; c < 2048; c++) { const t = d.changed[c] ?? MAPS[d.id - 1][c], i = t === 255 ? -1 : d.beasts.findIndex((b) => b && b.x + b.y * 16 === (c & 255)), here = i < 0 ? t : t | ((i + 1) << 4); if (m.m[AT.map + c] !== here) out.push(`level ${(c >> 8) + 1}, ${c & 15},${(c >> 4) & 15}: ${m.m[AT.map + c]} there, ${here} here`); }
  d.beasts.forEach((b, i) => { const there = m.m[AT.x + i] === 15 ? null : [m.m[AT.x + i], m.m[AT.y + i], m.m[AT.kind + i], m.m[AT.side + i]], here = b && [b.x, b.y, b.kind, b.side]; if (JSON.stringify(there) !== JSON.stringify(here)) out.push(`beast ${i}: ${JSON.stringify(there)} there, ${JSON.stringify(here)} here`); }); return out;
}

/** Dice that fall on the edges more often than they should, so that what happens three times in a hundred is seen as well. Both sides read the same ones. */
export class Loaded extends Tape { override rnd() { const r = super.rnd(); return r < 0.5 ? 8 * r ** 4 : Math.min(0.9999999, 1 - 8 * (1 - r) ** 4); } }

/** Dice that fall on either side of the program's own limits, or on them, half the time. */
export class Edged extends Tape { override rnd() { const r = super.rnd(), e = LIMITS[Math.floor(r * 2 * LIMITS.length)]; return e === undefined ? 2 * r - 1 : e + [-1e-6, 0, 1e-6][Math.floor(r * 1e6) % 3]; } }
const LIMITS = [0.05, 0.055, 0.3, 0.6, 0.84, 0.93, 0.94, 0.97];

export class DungeonBeside extends Beside {
  constructor(seed: number, dice: 'even' | 'loaded' | 'edged' = 'even') { super(seed, dice === 'even'); if (dice !== 'even') this.tape = dice === 'loaded' ? new Loaded(seed) : new Edged(seed); }
  readonly program = '118'; protected override readonly ignore = { there: new RegExp(`^(?:${COMMAND_NAMES.slice(0, 16).join('|')}|WEAPON|XAMINE)|SELECTABOVE`, 'g'), here: /CHOOSEABOVE|SELECTABOVE|THATPLACEISNOTBUILTYET/g };
  machine = beastsMachine(); private set_ = 0; private next: Input | null = null; tones: string[] = []; files: number[] = [];
  private labels = ['', '']; /* what the last of the three choices of magic is called, there and here */
  protected override menu(b: Basic, a: Args) { this.labels[0] = String(b.arrays.get('CH$')?.get('11')); return super.menu(b, a); }
  protected override answerTo(q: Question, k: number) { if (q.id === 'dungeon.whichMagic' && q.ask === 'pick') this.labels[1] = q.choices[2].label.toUpperCase(); return super.answerTo(q, k); }
  /** The next call in the same running program, with everything its variables were left at, and new dice and answers. */
  goOn(input: Input, seed: number) { const t = new Tape(seed ^ 0x2f6b1d3); Object.assign(this.tape, { seed, list: [], at: 0 }); this.answers = Array.from({ length: 200 }, () => t.rnd()); this.asked = 0; this.sounds = []; this.tones = []; this.b.out = ''; this.next = input; return this.b.gosub(400); }
  /** What differs on purpose: while the first dungeon is not won, its crown is there for somebody with the Caretaker's ice too (src/dungeon.ts, `treasure`). So the
   *  ice is kept from the original's sight then, but where it is asked what to hold. Nothing else in the program looks at it. `false` leaves the original as it was. */
  static mended = true; private ice = 0; private hidden = false;
  private hide(yes: boolean) { if (this.hidden) this.b.put('PI%', ITEM.magicIce, yes ? 0 : this.ice); }
  protected begin(b: Basic, s: State) {
    this.ice = s.items[ITEM.magicIce]; this.hidden = DungeonBeside.mended && !s.story.learned[EXHIBIT.pirates]; this.b = b; this.hide(true);
    COMMAND_NAMES.forEach((n, i) => b.put('CM$', i, n)); const vl = new Map<string, number>(); [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach((p, i) => p.forEach((n, j) => vl.set(`${i},${j}`, n))); b.arrays.set('VL', vl); b.put('ST%', 34, 4); b.set('DL', 1); this.tones = []; this.files = [];
    b.put('CH$', 9, 'MAGIC FLAME'); b.put('CH$', 10, 'FIREBOLT'); b.set('V0', 0); if (!s.dungeon) return;
    for (const [k, get] of BELOW) b.set(k, get(s)); b.set('V0', v(s).close); lay(this.machine, s); this.set_ = v(s).level > 4 ? 5 : 9; v(s).beasts.forEach((o, i) => b.put('AH%', i, o?.hp ?? 77)); // of nobody, whatever was left there
    b.arrays.set('B$', new Map(BEAST_NAMES.map((n, i) => [String(i), n]))); b.gosub(2050); // armour, weapon and might, in the original's own lines
  }
  peek(b: Basic, a: number) { if (a >= AT.map && a < AT.map + 2048) return this.machine.m[a]; if (a === SET) return this.set_; if (a >= 53248 && a < 53295) return 0; throw new Error(`PEEK ${a} at ${b.steps}`); }
  poke(_b: Basic, a: number, n: number) { if (a >= AT.map && a < AT.map + 2048) this.machine.m[a] = n; else if (a === SET) this.set_ = n; }
  override sys(b: Basic, address: number, a: Args) {
    const m = this.machine;
    switch (address) {
      case 49194: { const i = this.next; if (!i) return super.sys(b, address, a); this.next = null; b.set('MC', 'way' in i ? i.way + 1 : 0); if ('command' in i) b.set('CM', i.command); return; }
      case 49203: this.hide(false); super.sys(b, address, a); return this.hide(true);
      case 27782: m.sys(address, a.n(0), a.n(1), a.n(2)); b.set('V0', m.v[0]); return;
      case 27785: { const s = m.sys(address, a.n(0)); b.set('S0', s[0]); b.set('S1', s[1]); return; }
      case 27788: { const s = m.sys(address, a.n(0), a.n(1), Math.floor(a.n(2))); if (s[0] !== undefined) b.set('S0', s[0]); return; }
      case 27791: m.sys(address, a.n(0)); return; case 27794: m.sys(address); return;
      case 49185: { const f = a.n(0); this.files.push(f); if (f >= 28 && f <= 30 && a.count === 1) newMap(m, f - 27); if (f === 32) this.set_ = 9; if (f === 33) this.set_ = 5; return; }
      case 49248: return; // memory filled before a map is loaded: newMap has done it
      case 50944: this.sounds.push(`${a.n(1)}@${Math.floor(a.n(0))}`); return; case 50992: this.tones.push([0, 1, 2, 3].map((i) => a.n(i)).join()); return;
      default: return super.sys(b, address, a);
    }
  }
  protected own(b: Basic, s: State, same: (what: string, there: number, here: number) => void, differ: (what: string) => void) {
    for (const [k, get] of BELOW) same(k, b.num(k), get(s)); same('V0', b.num('V0'), v(s).close); laid(this.machine, s).forEach(differ); v(s).beasts.forEach((o, i) => o && same(`AH%(${i})`, b.item('AH%', i), o.hp));
  }
  override compare(s: State, events: Event[], moved: boolean): string[] { this.hide(false); const out = super.compare(s, events, moved); this.hide(true); const tones = events.flatMap((e) => (e.e === 'tone' ? [e.tone.join()] : [])); if (this.labels[0] !== this.labels[1]) out.push(`magic: ${this.labels.join(' there, ')} here`); if (tones.join(' ') !== this.tones.join(' ')) out.push(`tones: ${this.tones.join(' ')} there, ${tones.join(' ')} here`); return out; }
}
const BEAST_NAMES = 'NERVE STREAKER,GNASHER TURTLE,TENDRO SNAPPER,NIGHT STALKER,GRAPPLER,KNUCKLES,DANGLER,MR POTATO,RAKER BRUTE,BLUE LION,GIANT SLUG,SLIME WART'.split(','); // 118:32000
