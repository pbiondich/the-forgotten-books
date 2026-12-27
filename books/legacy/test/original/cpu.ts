// Runs the original's own machine code, so that a ported routine can be put beside the routine it was ported from.
// A small 6502, after research/tools/mos6502.py: the official instructions, no clock, no Commodore round it. `Machine64`
// loads the files a routine needs and stands in for the few services of the resident code that the routines call:
// fetching the numbers after a SYS, and writing results into the BASIC variables S0..S9 and V0..V9.
import { readFileSync, readdirSync } from 'node:fs';

const FILES = new URL('../../../../research/extraction/files/legacy/', import.meta.url);
const TABLE = `00 BRK imp,01 ORA izx,05 ORA zp,06 ASL zp,08 PHP imp,09 ORA imm,0A ASL acc,0D ORA abs,0E ASL abs,10 BPL rel,11 ORA izy,15 ORA zpx,16 ASL zpx,18 CLC imp,19 ORA aby,1D ORA abx,1E ASL abx,20 JSR abs,21 AND izx,24 BIT zp,25 AND zp,26 ROL zp,28 PLP imp,29 AND imm,2A ROL acc,2C BIT abs,2D AND abs,2E ROL abs,30 BMI rel,31 AND izy,35 AND zpx,36 ROL zpx,38 SEC imp,39 AND aby,3D AND abx,3E ROL abx,40 RTI imp,41 EOR izx,45 EOR zp,46 LSR zp,48 PHA imp,49 EOR imm,4A LSR acc,4C JMP abs,4D EOR abs,4E LSR abs,50 BVC rel,51 EOR izy,55 EOR zpx,56 LSR zpx,58 CLI imp,59 EOR aby,5D EOR abx,5E LSR abx,60 RTS imp,61 ADC izx,65 ADC zp,66 ROR zp,68 PLA imp,69 ADC imm,6A ROR acc,6C JMP ind,6D ADC abs,6E ROR abs,70 BVS rel,71 ADC izy,75 ADC zpx,76 ROR zpx,78 SEI imp,79 ADC aby,7D ADC abx,7E ROR abx,81 STA izx,84 STY zp,85 STA zp,86 STX zp,88 DEY imp,8A TXA imp,8C STY abs,8D STA abs,8E STX abs,90 BCC rel,91 STA izy,94 STY zpx,95 STA zpx,96 STX zpy,98 TYA imp,99 STA aby,9A TXS imp,9D STA abx,A0 LDY imm,A1 LDA izx,A2 LDX imm,A4 LDY zp,A5 LDA zp,A6 LDX zp,A8 TAY imp,A9 LDA imm,AA TAX imp,AC LDY abs,AD LDA abs,AE LDX abs,B0 BCS rel,B1 LDA izy,B4 LDY zpx,B5 LDA zpx,B6 LDX zpy,B8 CLV imp,B9 LDA aby,BA TSX imp,BC LDY abx,BD LDA abx,BE LDX aby,C0 CPY imm,C1 CMP izx,C4 CPY zp,C5 CMP zp,C6 DEC zp,C8 INY imp,C9 CMP imm,CA DEX imp,CC CPY abs,CD CMP abs,CE DEC abs,D0 BNE rel,D1 CMP izy,D5 CMP zpx,D6 DEC zpx,D8 CLD imp,D9 CMP aby,DD CMP abx,DE DEC abx,E0 CPX imm,E1 SBC izx,E4 CPX zp,E5 SBC zp,E6 INC zp,E8 INX imp,E9 SBC imm,EA NOP imp,EC CPX abs,ED SBC abs,EE INC abs,F0 BEQ rel,F1 SBC izy,F5 SBC zpx,F6 INC zpx,F8 SED imp,F9 SBC aby,FD SBC abx,FE INC abx`;
export const OPS: ([string, string] | undefined)[] = []; for (const e of TABLE.split(',')) { const [o, m, d] = e.trim().split(' '); OPS[parseInt(o, 16)] = [m, d]; }
const SIZE: Record<string, number> = { imp: 1, acc: 1, imm: 2, zp: 2, zpx: 2, zpy: 2, izx: 2, izy: 2, rel: 2, abs: 3, abx: 3, aby: 3, ind: 3 };
const BRANCH: Record<string, [number, boolean]> = { BPL: [0x80, false], BMI: [0x80, true], BVC: [0x40, false], BVS: [0x40, true], BCC: [1, false], BCS: [1, true], BNE: [2, false], BEQ: [2, true] };

export class Cpu {
  m = new Uint8Array(65536); a = 0; x = 0; y = 0; sp = 0xfd; p = 0x24; pc = 0;
  /** Routines answered in TypeScript, by address. Each one returns to its caller by itself. */
  hooks = new Map<number, (c: Cpu) => void>();
  /** For a hook that gives back a byte in A, with the flags a load would set. */
  gives(v: number) { this.a = this.nz(v & 255); }
  /** For a hook whose arguments stand behind the call: go on after them. */
  skip(bytes: number) { const at = 0x100 + ((this.sp + 1) & 255), to = (this.m[at] | (this.m[at + 1] << 8)) + bytes; this.m[at] = to & 255; this.m[at + 1] = to >> 8; }
  private push(v: number) { this.m[0x100 + this.sp] = v; this.sp = (this.sp - 1) & 255; }
  private pull() { this.sp = (this.sp + 1) & 255; return this.m[0x100 + this.sp]; }
  private nz(v: number) { this.p = (this.p & 0x7d) | (v & 0x80) | (v ? 0 : 2); return v; }
  private rts() { const lo = this.pull(); this.pc = (((this.pull() << 8) | lo) + 1) & 0xffff; }
  /** Run a routine until it returns. */
  call(address: number, limit = 5_000_000) {
    const base = this.sp; this.push(0xff); this.push(0xff); this.pc = address; let n = 0;
    while (this.pc !== 0 || this.sp !== base) { if (++n > limit) throw new Error(`still running at ${this.pc.toString(16)}`); this.step(); }
  }
  private step() {
    const hook = this.hooks.get(this.pc); if (hook) { hook(this); this.rts(); return; }
    const m = this.m, op = OPS[m[this.pc]]; if (!op) throw new Error(`no instruction ${m[this.pc].toString(16)} at ${this.pc.toString(16)}`);
    const [name, mode] = op, lo = m[(this.pc + 1) & 0xffff], hi = m[(this.pc + 2) & 0xffff], abs = (hi << 8) | lo; this.pc = (this.pc + SIZE[mode]) & 0xffff; let at = 0;
    switch (mode) {
      case 'zp': at = lo; break; case 'zpx': at = (lo + this.x) & 255; break; case 'zpy': at = (lo + this.y) & 255; break;
      case 'abs': at = abs; break; case 'abx': at = (abs + this.x) & 0xffff; break; case 'aby': at = (abs + this.y) & 0xffff; break;
      case 'izx': { const z = (lo + this.x) & 255; at = m[z] | (m[(z + 1) & 255] << 8); break; }
      case 'izy': at = ((m[lo] | (m[(lo + 1) & 255] << 8)) + this.y) & 0xffff; break;
      case 'ind': at = m[abs] | (m[(abs & 0xff00) | ((abs + 1) & 255)] << 8); break;
    }
    const val = () => (mode === 'imm' ? lo : m[at]), c = this.p & 1, br = BRANCH[name];
    if (br) { if (!!(this.p & br[0]) === br[1]) this.pc = (this.pc + (lo > 127 ? lo - 256 : lo)) & 0xffff; return; }
    switch (name) {
      case 'LDA': this.a = this.nz(val()); break; case 'LDX': this.x = this.nz(val()); break; case 'LDY': this.y = this.nz(val()); break;
      case 'STA': m[at] = this.a; break; case 'STX': m[at] = this.x; break; case 'STY': m[at] = this.y; break;
      case 'ADC': case 'SBC': { const v = name === 'SBC' ? val() ^ 255 : val(), t = this.a + v + c; this.p = (this.p & 0xbe) | (t > 255 ? 1 : 0) | (~(this.a ^ v) & (this.a ^ t) & 0x80 ? 0x40 : 0); this.a = this.nz(t & 255); break; }
      case 'AND': this.a = this.nz(this.a & val()); break; case 'ORA': this.a = this.nz(this.a | val()); break; case 'EOR': this.a = this.nz(this.a ^ val()); break;
      case 'CMP': case 'CPX': case 'CPY': { const r = name === 'CMP' ? this.a : name === 'CPX' ? this.x : this.y, v = val(); this.p = (this.p & 0xfe) | (r >= v ? 1 : 0); this.nz((r - v) & 255); break; }
      case 'ASL': case 'LSR': case 'ROL': case 'ROR': {
        let v = mode === 'acc' ? this.a : m[at], out: number;
        if (name === 'ASL') { out = v >> 7; v = (v << 1) & 255; } else if (name === 'LSR') { out = v & 1; v >>= 1; } else if (name === 'ROL') { out = v >> 7; v = ((v << 1) | c) & 255; } else { out = v & 1; v = (v >> 1) | (c << 7); }
        this.p = (this.p & 0xfe) | out; this.nz(v); if (mode === 'acc') this.a = v; else m[at] = v; break;
      }
      case 'INC': m[at] = this.nz((m[at] + 1) & 255); break; case 'DEC': m[at] = this.nz((m[at] - 1) & 255); break;
      case 'INX': this.x = this.nz((this.x + 1) & 255); break; case 'INY': this.y = this.nz((this.y + 1) & 255); break; case 'DEX': this.x = this.nz((this.x - 1) & 255); break; case 'DEY': this.y = this.nz((this.y - 1) & 255); break;
      case 'TAX': this.x = this.nz(this.a); break; case 'TAY': this.y = this.nz(this.a); break; case 'TXA': this.a = this.nz(this.x); break; case 'TYA': this.a = this.nz(this.y); break; case 'TSX': this.x = this.nz(this.sp); break; case 'TXS': this.sp = this.x; break;
      case 'PHA': this.push(this.a); break; case 'PLA': this.a = this.nz(this.pull()); break; case 'PHP': this.push(this.p | 0x30); break; case 'PLP': this.p = (this.pull() & 0xef) | 0x20; break;
      case 'BIT': { const v = val(); this.p = (this.p & 0x3d) | (v & 0xc0) | (v & this.a ? 0 : 2); break; }
      case 'JMP': this.pc = at; break; case 'JSR': { const r = (this.pc - 1) & 0xffff; this.push(r >> 8); this.push(r & 255); this.pc = at; break; } case 'RTS': this.rts(); break;
      case 'CLC': this.p &= 0xfe; break; case 'SEC': this.p |= 1; break; case 'CLI': this.p &= 0xfb; break; case 'SEI': this.p |= 4; break; case 'CLV': this.p &= 0xbf; break; case 'CLD': this.p &= 0xf7; break; case 'SED': this.p |= 8; break; case 'NOP': break;
      default: throw new Error(`${name} at ${this.pc.toString(16)}`);
    }
  }
}

/** The bytes of one of the original's files, by its number. */
export function file(id: string): Uint8Array { const n = readdirSync(FILES).find((f) => f.split('_')[1] === id); if (!n) throw new Error(`no file ${id}`); return readFileSync(new URL(n, FILES)); }

export class Machine64 extends Cpu {
  /** What the last call wrote into BASIC's variables. */
  s: Record<number, number> = {}; v: Record<number, number> = {}; named: Record<string, number> = {}; private args: number[] = []; private name = '';
  constructor(load: [id: string, at: number][]) {
    super(); for (const [id, at] of load) this.m.set(file(id), at);
    for (let a = 0xc000; a < 0xc800; a++) if (!load.some(([id, at]) => a >= at && a < at + file(id).length)) this.hooks.set(a, () => {}); // the resident code is not there: sound, banks and the like do nothing
    const fetch = (c: Cpu) => { const n = this.args.shift() ?? 0; c.x = n & 255; c.a = c.x; c.y = (n >> 8) & 255; };
    this.hooks.set(0xc0af, fetch); this.hooks.set(0xc066, (c) => { this.s[c.x] = c.y; }); this.hooks.set(0xc063, (c) => { this.v[c.x] = c.y; });
    this.hooks.set(0xc00c, (c) => { const at = 0x100 + ((c.sp + 1) & 255), p = c.m[at] | (c.m[at + 1] << 8); this.name = String.fromCharCode(...[c.m[p + 2], c.m[p + 3]].filter(Boolean)); c.skip(3); }); this.hooks.set(0xc015, (c) => { this.named[this.name] = (c.a << 8) | c.m[0x123]; });
  }
  sys(address: number, ...args: number[]) { this.s = {}; this.v = {}; this.named = {}; this.args = args; this.call(address); return this.s; }
}
