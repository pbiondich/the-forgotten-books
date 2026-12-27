// The castle's and the fortress's program, 122, beside src/castle.ts. See beside.ts, and dungeon.ts for another that runs the original's machine code.
//
// Steps, guards, blows, doors and chests are the original's own code (file 10F, called at $1700 and on), run here on its own maps in its own memory; BASIC reads
// and writes the same map. So nothing of guards.ts, nor of the port's keys and chests, stands in for the original.
import { FLOORS, SPELL_NAMES } from '../../src/pack/castle.ts'; import { ITEM, type State } from '../../src/state.ts'; import type { Event } from '../../src/events.ts';
import { Basic, type Args } from './basic.ts'; import { Beside, drive, Tape, type Field, type Input } from './beside.ts'; import { file, Machine64 } from './cpu.ts'; import { COMMAND_NAMES } from './museum.ts'; import { Edged, Loaded } from './dungeon.ts';

const v = (s: State) => s.castle!, yes = (b: boolean) => +b, fort = (s: State) => s.place === 'fortress';
const INSIDE: Field[] = [
  ['V1', (s) => v(s).floor], ['X', (s) => v(s).x], ['Y', (s) => v(s).y], ['AF', (s) => yes(v(s).alarm)], ['V8', (s) => v(s).guardsLeft], ['VF', (s) => v(s).close], ['V3', (s) => ({ none: 1, invisible: 11, uniform: 7 })[v(s).guise]], ['V4', (s) => yes(v(s).seedsLeft)], ['V2', (s) => v(s).gas],
  ['I', (s) => yes(v(s).suspicion)], ['V9', (s) => v(s).box], ['VA', (s) => yes(v(s).frozen)], ['VC', (s) => v(s).held], ['VD', (s) => v(s).attack], ['V0%', (s) => v(s).herbsAtRisk], ['V1%', (s) => v(s).warlord], ['V0', (s) => yes(v(s).grabbed)], ['S0%', (s) => v(s).siren],
];
/** The colour of the border, which is the fortress's alarm. */
const BORDER = [11, 7, 2];
/** Where the machine code keeps things: the map, everybody's x and y, how many take part. */
export const AT = { map: 0x7000, x: 0x178a, y: 0x17ca, people: 0x174a, acting: 0x1b79, stash: 0xb900 };
/** The original's files by the number SYS 49185 has for them. */
const FILES: Record<number, string> = { 36: '124', 37: '125', 38: '126', 39: '127', 40: '128', 41: '129', 42: '12A', 43: '12B' };
let made: Machine64 | null = null;
function guardsMachine() { if (!made) { made = new Machine64([['109', 0x33c], ['10F', 0x1700]]); made.hooks.set(0x1bf0, () => {}); /* it waits there for the screen to be drawn, and there is none */ } return made; }
/** The visit's floor and people, as the machine has them. */
export function lay(m: Machine64, s: State) {
  const f = FLOORS[fort(s) ? 'fortress' : 'castle'][v(s).floor - 1]; m.m.fill(0, AT.map, AT.map + 0x2000); m.m.set(f.tiles, AT.map); for (const [k, t] of Object.entries(v(s).changed)) m.m[AT.map + +k] = t;
  v(s).guards.forEach((p, i) => { m.m[AT.x + i] = p.x; m.m[AT.y + i] = p.y; }); m.sys(6154, fort(s) ? 2 : 1); m.m[AT.acting] = v(s).acting;
}

/** The loudspeakers' note, which the original sounds for each letter, counts once for each run of letters. */
const once = (tones: string[]) => tones.filter((t, i) => !(t.startsWith('243,') && tones[i - 1] === t));

export class CastleBeside extends Beside {
  constructor(seed: number, dice: 'even' | 'loaded' | 'edged' = 'even') { super(seed, dice === 'even'); if (dice !== 'even') this.tape = dice === 'loaded' ? new Loaded(seed) : new Edged(seed); drive(this.machine, () => this.tape); }
  readonly program = '122'; protected override readonly ignore = { there: new RegExp(`^(?:${COMMAND_NAMES.slice(0, 16).join('|')}|WEAPON|XAMINE)|CHOOSEABOVE`, 'g'), here: /CHOOSEABOVE|SELECTABOVE/g };
  machine = guardsMachine(); private border = 11; private beyond = 0; private next: Input | null = null; tones: string[] = [];
  /** The next call in the same running program, with everything its variables were left at, and new dice and answers; `answers` are the first of them, if somebody knows what he wants. */
  goOn(input: Input, seed: number, answers: number[] = []) { const t = new Tape(seed ^ 0x2f6b1d3); Object.assign(this.tape, { seed, list: [], at: 0 }); this.answers = [...answers, ...Array.from({ length: 200 }, () => t.rnd())]; this.asked = 0; this.sounds = []; this.tones = []; this.b.out = ''; this.next = input; return this.b.gosub(400); }
  /** Whether a held hero without a herb is out of everybody's reach for good, found out by the original's own guards: they are let loose on him, on dice of their own, and put back. */
  private forgotten(): boolean {
    const b = this.b, m = this.machine, n = (k: string) => b.num(k), x = n('X'), y = n('Y'), bow = [6, 8].includes(n('WT')), was = m.m.slice(AT.x, AT.y + 64), tape = this.tape; if (b.item('PI%', 3) > 0 || (n('AF') && n('VF') > 0)) return false;
    const ranges = [bow ? 0 : 1, b.item('PI%', 24) + b.item('PI%', 25) > 0 ? (bow ? 19 : 10) : 0].filter(Boolean), roused = (n('AF') && n('V3') === 1) || ranges.some((r) => [0, 1, 2, 3].some((way) => m.sys(6166, x, y, way, r)[0] < 64)); if (!roused) return true;
    let comes = false; for (let k = 0; k < 14 && !comes; k++) { this.tape = new Tape(Math.imul(k + 1, 0x9e3779b1) >>> 0); /* even ones, from starts far apart, for neighbouring ones begin alike: whether he can come at all is asked, and now and then it is one chance in two at the first step */ m.m.set(was, AT.x); for (let i = 0; i < 70 && !comes; i++) { m.sys(6157, x, y, 1, 1); comes = m.v[15] > 0; } } m.m.set(was, AT.x); this.tape = tape; return !comes;
  }
  /** The side rooms, program 12E, which 122 loads and which loads it again: with BASIC's variables as they stand, and on into the castle's turn. */
  room(): string {
    const castle = this.b, room = new Basic('12E', this); room.vars = castle.vars; room.arrays = castle.arrays; room.out = castle.out; this.b = room; const why = room.gosub(100); castle.out = room.out; this.b = castle; if (why !== 'load 34') throw new Error(`the room ended with ${why}`); return castle.gosub(100);
  }
  protected begin(b: Basic, s: State) {
    COMMAND_NAMES.forEach((n, i) => b.put('CM$', i, n)); b.set('DL', 1); this.tones = []; SPELL_NAMES.forEach((n, i) => b.put('CH$', 9 + i, n.toUpperCase())); b.put('CH$', 11, 'NOTHING'); b.set('V%', fort(s) ? 2 : 1); this.border = 11; this.beyond = 0; if (!s.castle) return;
    b.put('ST%', 34, 2); for (const [k, get] of INSIDE) b.set(k, get(s)); b.set('MT', yes(s.magic === ITEM.firebolt)); b.set('VE', fort(s) ? 112 : 90); b.set('V5', fort(s) ? s.hero.agility / 26 : 1); b.set('V6', fort(s) ? 3.5 : 1); b.put('B$', 1, 'COMPENDIUM');
    v(s).guards.forEach((p, i) => b.put('AH%', i, p.hp)); this.border = BORDER[v(s).alarmLevel]; this.beyond = v(s).beyond!; lay(this.machine, s); if (fort(s)) this.machine.m.set(file('12B'), AT.stash);
  }
  peek(b: Basic, a: number) { if (a === 53280) return this.border | 0xf0; if (a === 4288 || a === 4289) return 0; throw new Error(`PEEK ${a} at ${b.steps}`); }
  poke(_b: Basic, a: number, n: number) { if ((a >= AT.map && a < AT.map + 0x2000) || (a >= AT.x && a < AT.y + 64)) this.machine.m[a] = n; if (a === 53280) this.border = n & 15; }
  override sys(b: Basic, address: number, a: Args) {
    const m = this.machine, put = (...names: string[]) => { for (const n of names) { const k = +n[1], r = n[0] === 'S' ? m.s : m.v; if (r[k] !== undefined) b.set(n, r[k]); } };
    switch (address) {
      case 49194: { const i = this.next; if (!i) return super.sys(b, address, a); this.next = null; b.set('MC', 'way' in i ? i.way + 1 : 0); if ('command' in i) b.set('CM', i.command); return; }
      case 6157: { m.sys(address, a.n(0), a.n(1), Math.abs(a.n(2)), Math.abs(a.n(3))); if (m.v[15] !== undefined) b.set('VF', m.v[15]); return; }
      case 6199: { m.sys(address, a.n(0), a.n(1), a.n(2)); put('S0'); if (m.named.X !== undefined) b.set('X', m.named.X); if (m.named.Y !== undefined) b.set('Y', m.named.Y); return; }
      case 6154: case 6166: case 6169: case 6202: case 6205: case 6208: case 6211: case 6214: m.sys(address, ...Array.from({ length: a.count }, (_, i) => a.n(i))); put('S0', 'S1', 'S2'); return;
      case 49200: if (b.arrays.get('CH$')?.get('0') === 'GOLD') { b.set('CH', this.reply(2)); return; } return super.sys(b, address, a); // Casandra's two gifts
      case 1: b.set('S9', this.forgotten() ? -1 : 0); return; // ours, for the line that Paul had mended
      case 6190: this.beyond = a.n(1); return;
      case 49185: { const f = FILES[a.n(0)]; if (f && a.count > 1) m.m.set(file(f), parseInt(a.text(1).replace('$', '').padEnd(4, '0') /* it takes B900 for a name, and names have two letters */, 16)); return; }
      case 49278: if (a.text(0) !== '174A') throw new Error('copies something else'); m.m.copyWithin(AT.people, AT.stash, AT.stash + 0xc0); return;
      case 50944: this.sounds.push(`${a.n(1)}@${Math.floor(a.n(0))}`); return;
      case 50992: this.tones.push([0, 1, 2, 3].map((i) => a.n(i)).join()); return;
      default: return super.sys(b, address, a);
    }
  }
  protected own(b: Basic, s: State, same: (what: string, there: number, here: number) => void, differ: (what: string) => void) {
    for (const [k, get] of INSIDE) same(k, b.num(k), get(s)); same('the spell', b.num('MT'), yes(s.magic === ITEM.firebolt)); same('the border', this.border, BORDER[v(s).alarmLevel]); same('beyond the edge', this.beyond, v(s).beyond!); same('acting', this.machine.m[AT.acting], v(s).acting);
    const f = FLOORS[fort(s) ? 'fortress' : 'castle'][v(s).floor - 1], m = this.machine.m; let wrong = 0; for (let c = 0; c < f.width * f.height; c++) { const t = v(s).changed[c] ?? f.tiles[c]; if (m[AT.map + c] !== t && wrong++ < 4) differ(`square ${c % f.width}, ${Math.floor(c / f.width)}: ${m[AT.map + c]} there, ${t} here`); }
    v(s).guards.forEach((p, i) => { if (m[AT.x + i] !== p.x || m[AT.y + i] !== p.y) differ(`guard ${i}: ${m[AT.x + i]},${m[AT.y + i]} there, ${p.x},${p.y} here`); same(`AH%(${i})`, b.item('AH%', i), p.hp); });
  }
  override compare(s: State, events: Event[], moved: boolean): string[] {
    const out = super.compare(s, events, moved).filter((d) => !d.startsWith('MT: ')); // here MT is a place in a menu: `the spell`, in `own`
    const tones = once(events.flatMap((e) => (e.e === 'tone' ? [e.tone.join()] : []))).join(' '), theirs = once(this.tones).join(' '); if (tones !== theirs) out.push(`tones: ${theirs} there, ${tones} here`); return out;
  }
}
