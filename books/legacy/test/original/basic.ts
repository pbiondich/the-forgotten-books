// Runs the original's own BASIC, as it was recovered from the 1987 game, so that a ported rule can be put beside
// the rule it was ported from: the same state, the same dice, the same answers, and then the two are compared.
//
// Only the part of Commodore BASIC 2 that the game uses. What is NOT here is the machine code behind SYS, PEEK and
// POKE: each test says what those do, usually by calling the port's own version of that routine, which is checked by
// itself against the original machine code (see cpu.ts).
//
// Numbers are JavaScript's (53 bits) where the Commodore had 32. A sum that lands within a hair of a whole number can
// therefore round differently from a real machine; the port and this interpreter always agree with each other.
import { readFileSync } from 'node:fs';

const RESEARCH = new URL('../../../../research/extraction/', import.meta.url);
type Value = number | string;
type Token = { k: 'word' | 'num' | 'str' | 'name' | 'sym'; v: string; n?: number };
interface Line { no: number; statements: Token[][]; data: Value[] }

/** The order matters: it is the order of the Commodore's own table, and the first match wins. */
const WORDS = ['END', 'FOR', 'NEXT', 'DATA', 'INPUT#', 'INPUT', 'DIM', 'READ', 'LET', 'GOTO', 'RUN', 'IF', 'RESTORE', 'GOSUB', 'RETURN', 'REM', 'STOP', 'ON', 'WAIT', 'LOAD', 'SAVE', 'VERIFY', 'DEF', 'POKE',
  'PRINT', 'CONT', 'LIST', 'CLR', 'CMD', 'SYS', 'OPEN', 'CLOSE', 'GET', 'NEW', 'TAB(', 'TO', 'FN', 'SPC(', 'THEN', 'NOT', 'STEP', 'AND', 'OR', 'SGN', 'INT', 'ABS', 'USR', 'FRE', 'POS', 'SQR', 'RND', 'LOG', 'EXP',
  'COS', 'SIN', 'TAN', 'ATN', 'PEEK', 'LEN', 'STR$', 'VAL', 'ASC', 'CHR$', 'LEFT$', 'RIGHT$', 'MID$', 'GO'];

function tokens(source: string): { statements: Token[][]; data: Value[] } {
  const statements: Token[][] = [[]], data: Value[] = []; let i = 0;
  const push = (t: Token) => statements[statements.length - 1].push(t);
  while (i < source.length) {
    const c = source[i];
    if (c === ' ') { i++; continue; }
    if (c === '"') { const j = source.indexOf('"', i + 1), end = j < 0 ? source.length : j; push({ k: 'str', v: source.slice(i + 1, end) }); i = end + 1; continue; }
    if (c === ':') { statements.push([]); i++; continue; }
    if (/[0-9.]/.test(c)) { const m = /^(\d*\.?\d*)(E[+-]?\d+)?/.exec(source.slice(i))!; push({ k: 'num', v: m[0], n: m[0] === '.' ? 0 : Number(m[0]) }); i += m[0].length; continue; }
    const w = WORDS.find((w) => source.startsWith(w, i));
    if (w === 'REM') break;
    if (w === 'DATA') { // the rest of the statement as it stands
      let j = i + 4, quote = false; const from = j; while (j < source.length && (quote || source[j] !== ':')) { if (source[j] === '"') quote = !quote; j++; }
      for (const d of source.slice(from, j).match(/"[^"]*"?|[^,]+|(?<=,)(?=,|$)/g) ?? []) data.push(d.startsWith('"') ? d.replace(/"/g, '') : /^-?[\d.]+$/.test(d) ? Number(d) : d);
      i = j; continue;
    }
    if (w) { push({ k: 'word', v: w }); i += w.length; continue; }
    if (/[A-Z]/.test(c)) { // a name ends where a keyword begins
      let j = i + 1; while (j < source.length && /[A-Z0-9]/.test(source[j]) && !WORDS.some((x) => source.startsWith(x, j))) j++;
      let v = source.slice(i, j); v = v.slice(0, 2); if (source[j] === '%' || source[j] === '$') v += source[j++]; push({ k: 'name', v }); i = j; continue;
    }
    push({ k: 'sym', v: c }); i++;
  }
  return { statements, data };
}

const programs = new Map<string, { list: Line[]; at: Map<number, number> }>();
let analysis: { programs: { original_cartridge_id: string; complete_basic_source: { line: number; source: string }[] }[] } | null = null;
/** The BASIC of a program, by the number of its file ("14E" is the open country). */
export function listing(id: string): Map<number, string> {
  analysis ??= JSON.parse(readFileSync(new URL('legacy-basic-analysis.json', RESEARCH), 'utf8'));
  const p = analysis!.programs.find((p) => p.original_cartridge_id === id); if (!p) throw new Error(`no BASIC program ${id}`);
  return new Map(p.complete_basic_source.map((l) => [l.line, l.source]));
}
/** `instead` puts other lines in place of the cartridge's: the disk release's where Paul chose the disk, and the slips he had mended. */
function program(id: string, instead: Record<number, string>) {
  const key = id + JSON.stringify(instead); let p = programs.get(key); if (p) return p;
  const text = listing(id); for (const [n, s] of Object.entries(instead)) text.set(+n, s);
  const list = [...text].sort((a, b) => a[0] - b[0]).map(([no, s]) => ({ no, ...tokens(s) }));
  programs.set(key, p = { list, at: new Map(list.map((l, i) => [l.no, i])) }); return p;
}

/** The lines of the disk release that Paul chose over the cartridge's (research/extraction/legacy-rule-decisions.json). */
export const CHOSEN: Record<string, Record<number, string>> = {
  '14E': { 3010: 'NEXT:SYSQ1,2:XP=S3:SYS11270,175,76:GOSUB3450:GOTO3299' },
  '154': {
    1700: 'PRINTCM$(CM);:SYS6202,X,Y:IFS0<>215ANDAF=0ANDV8=0THEN1730', 4120: 'ONS0-199GOTO4500,4600,,4300,7000,4900,5300,5007,8000',
    5007: 'N=BU:IFN>5000THENN=5000', 5008: 'BU=INT(BU+N*(INT(TM)-ST%(36))/999)',
  },
  '13A': { 4162: 'IFV4>0AND(V2<>1ORV4<>1)THENPRINT:GOTO4164' },
};

/** Slips of the original that Paul had mended or closed (docs/OPEN.md, "Settled by Paul"): the line as he wants it, in place of the original's, for every comparison. */
export const MENDED: Record<string, Record<number, string>> = {
  '14E': {
    1304: 'IFPI%(15)>0ANDTQ>500AND(RND(1)<.06ORLV>2)ANDLV<7ANDST%(18)<4THEN12000', // the original robs you of the Compendium after the fortress is gone, too
    4100: 'IFRND(1)>(.45-.2*(FO<50))THEN4200', // the original: .45+.2*(FO<50), so less food for the hungry
  },
  '122': {
    410: 'IFV%=2ANDVC=1THENSYS1:VC=1-S9:IFS9=0THENPRINT:PRINT"LEGS PARALYZED.";:GOTO720', // the original has no SYS 1: it holds whoever has no herb for ever. S9 is yes (-1) if nobody would ever come to end it (test/original/castle.ts)
    1970: 'X=25:Y=45:AF=0:FORN=0TO3500:NEXT:GOSUB1020:POKE53265,27:ST%(17)=S0:RETURN', // the original leaves the alarm up when you wake in jail, and then the jailer may never come
  },
  '154': {
    5008: 'BU=INT(BU+N*(INT(TM)-ST%(36))/999):ST%(36)=TM', // the disk's line, which Paul chose, and the day noted at once: the original notes it only at 5070, with the balance, and pays again until then
    5201: 'REM', 5221: 'IFVC=2ANDST%(13)>3THENSYS11276,4:ST%(13)=3', // the original has this at 5201, before it asks whether you want a raft; 5221 is after you have paid
    8570: 'ST%(8)=ST%(8)+1:IFST%(8)>37THENST%(8)=1', // the original turns back after 36, and nobody hears the last fortune
  },
};

export interface Machine {
  rnd(): number;
  /** RND(0), if it is to be told from RND(1). */
  rndZero?(): number;
  sys(b: Basic, address: number, args: Args): void;
  peek?(b: Basic, address: number): number;
  poke?(b: Basic, address: number, value: number): void;
}
/** The arguments of a SYS call. Some of them are written in hexadecimal, so they are only worked out when asked for. */
export interface Args { count: number; n(i: number): number; text(i: number): string }
export class Stopped extends Error { why: string; constructor(why: string) { super(why); this.why = why; } }

const whole = (n: number) => { const v = Math.floor(n); if (v < -32768 || v > 32767) throw new Error(`?ILLEGAL QUANTITY ${n}`); return v; };
type Frame = { kind: 'for'; name: string; to: number; step: number; line: number; st: number } | { kind: 'gosub'; line: number; st: number };

export class Basic {
  vars = new Map<string, Value>(); arrays = new Map<string, Map<string, Value>>(); out = ''; calls: { address: number; args: number[] }[] = [];
  /** Lines at which to stop, before running them. */
  stops = new Set<number>(); steps = 0;
  private p; private m: Machine; private stack: Frame[] = []; private line = 0; private st = 0; private toks: Token[] = []; private t = 0; private dataAt = 0; private jumped = false;
  constructor(id: string, machine: Machine, instead: Record<number, string> = { ...CHOSEN[id], ...MENDED[id] }) { this.p = program(id, instead); this.m = machine; }

  num(name: string): number { return (this.vars.get(name) as number) ?? 0; }
  set(name: string, v: Value) { this.vars.set(name, name.endsWith('%') ? whole(v as number) : v); }
  item(array: string, ...i: number[]): number { return (this.arrays.get(array)?.get(i.join()) as number) ?? 0; }
  put(array: string, i: number, v: Value) { let a = this.arrays.get(array); if (!a) this.arrays.set(array, a = new Map()); a.set(String(i), v); }

  /** Run from a line, as GOSUB would, until it returns, reaches a line in `stops` or loads another program. Says which. */
  gosub(no: number): string {
    this.stack = [{ kind: 'gosub', line: -1, st: 0 }]; this.go(no); this.steps = 0;
    try { for (;;) this.step(); } catch (e) { if (e instanceof Stopped) return e.why; const l = this.p.list[this.line]; throw new Error(`line ${l?.no}, statement ${this.st}: ${(e as Error).message}`); }
  }
  private go(no: number) { const i = this.p.at.get(no); if (i === undefined) throw new Error(`?UNDEF'D STATEMENT ${no}`); if (this.stops.has(no)) throw new Stopped(`line ${no}`); this.line = i; this.st = 0; this.jumped = true; }
  private step() {
    if (++this.steps > 2_000_000) throw new Error('never ends');
    let l = this.p.list[this.line]; if (!l) throw new Stopped('end');
    while (this.st >= l.statements.length) { this.line++; this.st = 0; l = this.p.list[this.line]; if (!l) throw new Stopped('end'); if (this.stops.has(l.no)) throw new Stopped(`line ${l.no}`); }
    this.toks = l.statements[this.st]; this.t = 0; this.jumped = false; if (this.toks.length) this.statement(); if (!this.jumped) this.st++;
  }

  // ---- statements ----
  private get next() { return this.toks[this.t]; }
  private is(v: string) { const n = this.next; return !!n && n.k !== 'str' && n.v === v; }
  private take(v: string) { if (!this.is(v)) return false; this.t++; return true; }
  private need(v: string) { if (!this.take(v)) throw new Error(`?SYNTAX, wanted ${v} at ${this.t} of ${this.toks.map((t) => t.v).join(' ')}`); }
  private statement() {
    const n = this.next; if (n.k === 'name') return this.assign(); this.t++;
    switch (n.v) {
      case 'LET': return this.assign();
      case 'IF': return this.when();
      case 'GOTO': return this.go(this.lineNo());
      case 'GOSUB': { const to = this.lineNo(); this.stack.push({ kind: 'gosub', line: this.line, st: this.st + 1 }); return this.go(to); }
      case 'RETURN': return this.back();
      case 'ON': return this.on();
      case 'FOR': return this.loop();
      case 'NEXT': return this.again();
      case 'PRINT': return this.print();
      case 'SYS': return this.sys();
      case 'POKE': { const a = this.expr() as number; this.need(','); this.m.poke?.(this, a, this.expr() as number); return; }
      case 'READ': { do { const name = this.next.v; this.t++; const i = this.index(); this.store(name, i, this.datum()); } while (this.take(',')); return; }
      case 'RESTORE': this.dataAt = 0; return;
      case 'LOAD': throw new Stopped(`load ${this.expr()}`);
      case 'DIM': case 'CLR': this.t = this.toks.length; return;
      case 'GET': { this.vars.set(this.next.v, ''); this.t = this.toks.length; return; }
      case 'END': case 'STOP': throw new Stopped('end');
      default: throw new Error(`?SYNTAX ${n.v}`);
    }
  }
  private lineNo() { const n = this.next; if (n?.k === 'num') { this.t++; return n.n!; } return 0; }
  private assign() { const name = this.next.v; this.t++; const i = this.index(); this.need('='); this.store(name, i, this.expr()); }
  private index(): string | null { if (!this.take('(')) return null; const i: number[] = []; do i.push(Math.floor(this.expr() as number)); while (this.take(',')); this.need(')'); return i.join(); }
  private store(name: string, i: string | null, v: Value) {
    if (name.endsWith('%')) v = whole(v as number);
    if (i === null) this.vars.set(name, v); else { let a = this.arrays.get(name); if (!a) this.arrays.set(name, a = new Map()); a.set(i, v); }
  }
  private when() {
    const yes = this.expr(); if (!yes) { this.line++; this.st = 0; this.jumped = true; const l = this.p.list[this.line]; if (l && this.stops.has(l.no)) throw new Stopped(`line ${l.no}`); return; }
    if (this.take('GOTO')) return this.go(this.lineNo()); this.need('THEN'); if (this.next?.k === 'num') return this.go(this.lineNo());
    if (this.next) this.statement();
  }
  private on() {
    const n = Math.floor(this.expr() as number), sub = this.is('GOSUB'); this.t++; const to: number[] = []; do to.push(this.lineNo()); while (this.take(','));
    if (n < 1 || n > to.length) return; if (sub) this.stack.push({ kind: 'gosub', line: this.line, st: this.st + 1 }); this.go(to[n - 1]);
  }
  private back() {
    while (this.stack.length && this.stack[this.stack.length - 1].kind === 'for') this.stack.pop(); const f = this.stack.pop(); if (!f) throw new Error('?RETURN WITHOUT GOSUB');
    if (f.line < 0) throw new Stopped('return'); this.line = f.line; this.st = f.st; this.jumped = true;
  }
  /** SYS 980: forget the innermost GOSUB, and every loop begun inside it, without returning. */
  pop() { while (this.stack.length && this.stack[this.stack.length - 1].kind === 'for') this.stack.pop(); this.stack.pop(); }
  private loop() {
    const name = this.next.v; this.t++; this.need('='); this.store(name, null, this.expr()); this.need('TO'); const to = this.expr() as number, step = this.take('STEP') ? (this.expr() as number) : 1;
    for (let i = this.stack.length - 1; i >= 0 && this.stack[i].kind === 'for'; i--) if ((this.stack[i] as { name: string }).name === name) { this.stack.length = i; break; }
    this.stack.push({ kind: 'for', name, to, step, line: this.line, st: this.st + 1 });
  }
  private again() {
    const name = this.next?.k === 'name' ? this.next.v : null; let f = this.stack[this.stack.length - 1]; while (f?.kind === 'for' && name && f.name !== name) { this.stack.pop(); f = this.stack[this.stack.length - 1]; }
    if (f?.kind !== 'for') throw new Error('?NEXT WITHOUT FOR'); const v = this.num(f.name) + f.step; this.vars.set(f.name, v);
    if (f.step < 0 ? v < f.to : v > f.to) { this.stack.pop(); return; } this.line = f.line; this.st = f.st; this.jumped = true;
  }
  private print() {
    while (this.next) {
      if (this.take(';') || this.take(',')) continue;
      if (this.take('SPC(') || this.take('TAB(')) { this.expr(); this.need(')'); this.out += ' '; continue; }
      const v = this.expr(); this.out += typeof v === 'number' ? `${v < 0 ? '' : ' '}${v} ` : v;
    }
    const last = this.toks[this.toks.length - 1]; if (last.v !== ';' || last.k === 'str') this.out += '\n';
  }
  private sys() {
    const address = this.expr() as number, args: Token[][] = []; let depth = 0;
    while (this.next) { if (!depth && this.take(',')) { args.push([]); continue; } const n = this.next; if (n.v === '(' || n.v === 'TAB(' || n.v === 'SPC(') depth++; if (n.v === ')') depth--; args[args.length - 1]?.push(n); this.t++; }
    const text = (i: number) => args[i].map((t) => t.v).join('');
    const n = (i: number) => { const [toks, t] = [this.toks, this.t]; this.toks = args[i]; this.t = 0; const v = this.expr() as number; this.toks = toks; this.t = t; return v; };
    if (address === 980) return this.pop();
    this.m.sys(this, address, { count: args.length, n, text });
  }
  private datum(): Value { let i = this.dataAt++; for (const l of this.p.list) { if (i < l.data.length) return l.data[i]; i -= l.data.length; } throw new Error('?OUT OF DATA'); }

  // ---- expressions: OR, AND, NOT, comparisons, + -, * /, minus sign, ^ ----
  private expr(): Value { let a = this.and(); while (this.take('OR')) a = whole(a as number) | whole(this.and() as number); return a; }
  private and(): Value { let a = this.not(); while (this.take('AND')) a = whole(a as number) & whole(this.not() as number); return a; }
  private not(): Value { return this.take('NOT') ? ~whole(this.not() as number) : this.compare(); }
  private compare(): Value {
    let a = this.sum(); while (this.is('<') || this.is('>') || this.is('=')) {
      let op = ''; while (this.is('<') || this.is('>') || this.is('=')) { op += this.next.v; this.t++; } const b = this.sum();
      a = (op.includes('<') && a < b) || (op.includes('>') && a > b) || (op.includes('=') && a === b) ? -1 : 0;
    } return a;
  }
  private sum(): Value { let a = this.product(); for (;;) { if (this.take('+')) { const b = this.product(); a = (a as number) + (b as number); } else if (this.take('-')) a = (a as number) - (this.product() as number); else return a; } }
  private product(): Value { let a = this.sign(); for (;;) { if (this.take('*')) a = (a as number) * (this.sign() as number); else if (this.take('/')) { const b = this.sign() as number; if (!b) throw new Error('?DIVISION BY ZERO'); a = (a as number) / b; } else return a; } }
  private sign(): Value { if (this.take('-')) return -(this.sign() as number); if (this.take('+')) return this.sign(); return this.power(); }
  private power(): Value { let a = this.atom(); while (this.take('^')) { const b = this.take('-') ? -(this.atom() as number) : (this.atom() as number); if ((a as number) < 0 && !Number.isInteger(b)) throw new Error('?ILLEGAL QUANTITY'); a = (a as number) ** b; } return a; }
  private atom(): Value {
    const n = this.next; if (!n) throw new Error('?SYNTAX, nothing left'); this.t++;
    if (n.k === 'num') return n.n!; if (n.k === 'str') return n.v;
    if (n.v === '(') { const v = this.expr(); this.need(')'); return v; }
    if (n.k === 'name') { const i = this.index(), v = i === null ? this.vars.get(n.v) : this.arrays.get(n.v)?.get(i); return v ?? (n.v.endsWith('$') ? '' : 0); }
    if (n.k === 'word') {
      this.need('('); const a = this.expr(), rest: number[] = []; while (this.take(',')) rest.push(this.expr() as number); this.need(')'); const x = a as number, s = a as string;
      switch (n.v) {
        case 'RND': return x === 0 && this.m.rndZero ? this.m.rndZero() : this.m.rnd(); case 'INT': return Math.floor(x); case 'ABS': return Math.abs(x); case 'SGN': return Math.sign(x); case 'SQR': return Math.sqrt(x); case 'PEEK': return this.m.peek?.(this, x) ?? 0; case 'FRE': return 0;
        case 'LEN': return s.length; case 'STR$': return `${x < 0 ? '' : ' '}${x}`; case 'VAL': return parseFloat(s) || 0; case 'ASC': return s.charCodeAt(0); case 'CHR$': return String.fromCharCode(x);
        case 'LEFT$': return s.slice(0, rest[0]); case 'RIGHT$': return rest[0] ? s.slice(-rest[0]) : ''; case 'MID$': return s.slice(rest[0] - 1, rest[1] === undefined ? undefined : rest[0] - 1 + rest[1]);
      }
    }
    throw new Error(`?SYNTAX ${n.v}`);
  }
}
