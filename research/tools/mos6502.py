"""Minimal cycle-counting 6502 core for tracing original routines (official opcodes, binary arithmetic).

Not a C64: no ROMs, VIC, SID or IRQs. Callers supply memory, optional read/write callbacks for I/O
addresses and Python hooks for entry points (ROM calls, argument fetchers).
"""
from __future__ import annotations

MODES = {"imp": 1, "acc": 1, "imm": 2, "zp": 2, "zpx": 2, "zpy": 2, "izx": 2, "izy": 2, "rel": 2, "abs": 3, "abx": 3, "aby": 3, "ind": 3}
_TABLE = """00 BRK imp 7,01 ORA izx 6,05 ORA zp 3,06 ASL zp 5,08 PHP imp 3,09 ORA imm 2,0A ASL acc 2,0D ORA abs 4,0E ASL abs 6,10 BPL rel 2,11 ORA izy 5,15 ORA zpx 4,16 ASL zpx 6,18 CLC imp 2,19 ORA aby 4,1D ORA abx 4,1E ASL abx 7,20 JSR abs 6,21 AND izx 6,24 BIT zp 3,25 AND zp 3,26 ROL zp 5,28 PLP imp 4,29 AND imm 2,2A ROL acc 2,2C BIT abs 4,2D AND abs 4,2E ROL abs 6,30 BMI rel 2,31 AND izy 5,35 AND zpx 4,36 ROL zpx 6,38 SEC imp 2,39 AND aby 4,3D AND abx 4,3E ROL abx 7,40 RTI imp 6,41 EOR izx 6,45 EOR zp 3,46 LSR zp 5,48 PHA imp 3,49 EOR imm 2,4A LSR acc 2,4C JMP abs 3,4D EOR abs 4,4E LSR abs 6,50 BVC rel 2,51 EOR izy 5,55 EOR zpx 4,56 LSR zpx 6,58 CLI imp 2,59 EOR aby 4,5D EOR abx 4,5E LSR abx 7,60 RTS imp 6,61 ADC izx 6,65 ADC zp 3,66 ROR zp 5,68 PLA imp 4,69 ADC imm 2,6A ROR acc 2,6C JMP ind 5,6D ADC abs 4,6E ROR abs 6,70 BVS rel 2,71 ADC izy 5,75 ADC zpx 4,76 ROR zpx 6,78 SEI imp 2,79 ADC aby 4,7D ADC abx 4,7E ROR abx 7,81 STA izx 6,84 STY zp 3,85 STA zp 3,86 STX zp 3,88 DEY imp 2,8A TXA imp 2,8C STY abs 4,8D STA abs 4,8E STX abs 4,90 BCC rel 2,91 STA izy 6,94 STY zpx 4,95 STA zpx 4,96 STX zpy 4,98 TYA imp 2,99 STA aby 5,9A TXS imp 2,9D STA abx 5,A0 LDY imm 2,A1 LDA izx 6,A2 LDX imm 2,A4 LDY zp 3,A5 LDA zp 3,A6 LDX zp 3,A8 TAY imp 2,A9 LDA imm 2,AA TAX imp 2,AC LDY abs 4,AD LDA abs 4,AE LDX abs 4,B0 BCS rel 2,B1 LDA izy 5,B4 LDY zpx 4,B5 LDA zpx 4,B6 LDX zpy 4,B8 CLV imp 2,B9 LDA aby 4,BA TSX imp 2,BC LDY abx 4,BD LDA abx 4,BE LDX aby 4,C0 CPY imm 2,C1 CMP izx 6,C4 CPY zp 3,C5 CMP zp 3,C6 DEC zp 5,C8 INY imp 2,C9 CMP imm 2,CA DEX imp 2,CC CPY abs 4,CD CMP abs 4,CE DEC abs 6,D0 BNE rel 2,D1 CMP izy 5,D5 CMP zpx 4,D6 DEC zpx 6,D8 CLD imp 2,D9 CMP aby 4,DD CMP abx 4,DE DEC abx 7,E0 CPX imm 2,E1 SBC izx 6,E4 CPX zp 3,E5 SBC zp 3,E6 INC zp 5,E8 INX imp 2,E9 SBC imm 2,EA NOP imp 2,EC CPX abs 4,ED SBC abs 4,EE INC abs 6,F0 BEQ rel 2,F1 SBC izy 5,F5 SBC zpx 4,F6 INC zpx 6,F8 SED imp 2,F9 SBC aby 4,FD SBC abx 4,FE INC abx 7"""
OPS = {int(o, 16): (m, d, int(c)) for o, m, d, c in (e.split() for e in _TABLE.split(","))}
PAGE_PENALTY = {"LDA", "LDX", "LDY", "ADC", "SBC", "AND", "ORA", "EOR", "CMP"}
BRANCH = {"BPL": (0x80, 0), "BMI": (0x80, 1), "BVC": (0x40, 0), "BVS": (0x40, 1), "BCC": (1, 0), "BCS": (1, 1), "BNE": (2, 0), "BEQ": (2, 1)}


class Halt(Exception):
    pass


class CPU:
    def __init__(self, memory, on_read=None, on_write=None, hooks=None):
        self.m, self.on_read, self.on_write, self.hooks = memory, on_read, on_write, hooks or {}
        self.a = self.x = self.y = 0
        self.sp, self.p, self.pc, self.cycles, self.decimal_seen = 0xFD, 0x24, 0, 0, False

    def rd(self, addr):
        if self.on_read:
            value = self.on_read(self, addr)
            if value is not None:
                return value
        return self.m[addr]

    def wr(self, addr, value):
        if self.on_write and self.on_write(self, addr, value):
            return
        self.m[addr] = value

    def push(self, value):
        self.m[0x100 + self.sp] = value
        self.sp = (self.sp - 1) & 255

    def pull(self):
        self.sp = (self.sp + 1) & 255
        return self.m[0x100 + self.sp]

    def nz(self, value):
        self.p = (self.p & 0x7D) | (value & 0x80) | (0 if value else 2)
        return value

    def rts(self):
        lo = self.pull()
        self.pc = ((self.pull() << 8 | lo) + 1) & 0xFFFF

    def call(self, addr, limit):
        """Run a subroutine until its RTS; returns cycles used. Raises Halt on the cycle limit or a bad opcode."""
        start, self.pc, base_sp = self.cycles, addr, self.sp
        self.push(0xFF); self.push(0xFF)                     # sentinel: RTS lands on $0000
        while self.pc != 0x0000 or self.sp != base_sp:
            if self.cycles - start > limit:
                raise Halt("cycle limit")
            self.step()
        return self.cycles - start

    def step(self):
        hook = self.hooks.get(self.pc)
        if hook:
            hook(self)
            self.rts()
            self.cycles += 6
            return
        op = self.m[self.pc]
        if op not in OPS:
            raise Halt(f"opcode {op:02X} at {self.pc:04X}")
        name, mode, cycles = OPS[op]
        lo, hi = self.m[(self.pc + 1) & 0xFFFF], self.m[(self.pc + 2) & 0xFFFF]
        self.pc = (self.pc + MODES[mode]) & 0xFFFF
        addr, crossed = None, False
        if mode in ("zp",): addr = lo
        elif mode == "zpx": addr = (lo + self.x) & 255
        elif mode == "zpy": addr = (lo + self.y) & 255
        elif mode == "abs": addr = hi << 8 | lo
        elif mode == "abx": addr = ((hi << 8 | lo) + self.x) & 0xFFFF; crossed = (lo + self.x) > 255
        elif mode == "aby": addr = ((hi << 8 | lo) + self.y) & 0xFFFF; crossed = (lo + self.y) > 255
        elif mode == "izx": z = (lo + self.x) & 255; addr = self.m[z] | self.m[(z + 1) & 255] << 8
        elif mode == "izy": base = self.m[lo] | self.m[(lo + 1) & 255] << 8; addr = (base + self.y) & 0xFFFF; crossed = (base & 255) + self.y > 255
        elif mode == "ind": ptr = hi << 8 | lo; addr = self.m[ptr] | self.m[(ptr & 0xFF00) | ((ptr + 1) & 255)] << 8
        if crossed and name in PAGE_PENALTY: cycles += 1
        val = lambda: lo if mode == "imm" else self.rd(addr)
        c = self.p & 1
        if name in BRANCH:
            mask, want = BRANCH[name]
            if bool(self.p & mask) == bool(want):
                target = (self.pc + (lo - 256 if lo > 127 else lo)) & 0xFFFF
                cycles += 1 + ((target ^ self.pc) > 255)
                self.pc = target
        elif name == "LDA": self.a = self.nz(val())
        elif name == "LDX": self.x = self.nz(val())
        elif name == "LDY": self.y = self.nz(val())
        elif name == "STA": self.wr(addr, self.a)
        elif name == "STX": self.wr(addr, self.x)
        elif name == "STY": self.wr(addr, self.y)
        elif name in ("ADC", "SBC"):
            v = val() ^ (255 if name == "SBC" else 0)
            if self.p & 8: self.decimal_seen = True
            t = self.a + v + c
            self.p = (self.p & 0xBE) | (t > 255) | (0x40 if (~(self.a ^ v) & (self.a ^ t) & 0x80) else 0)
            self.a = self.nz(t & 255)
        elif name in ("AND", "ORA", "EOR"):
            v = val(); self.a = self.nz(self.a & v if name == "AND" else self.a | v if name == "ORA" else self.a ^ v)
        elif name in ("CMP", "CPX", "CPY"):
            r = {"CMP": self.a, "CPX": self.x, "CPY": self.y}[name]; v = val()
            self.p = (self.p & 0xFE) | (r >= v); self.nz((r - v) & 255)
        elif name in ("ASL", "LSR", "ROL", "ROR"):
            v = self.a if mode == "acc" else self.rd(addr)
            if name == "ASL": out, v = v >> 7, (v << 1) & 255
            elif name == "LSR": out, v = v & 1, v >> 1
            elif name == "ROL": out, v = v >> 7, ((v << 1) | c) & 255
            else: out, v = v & 1, (v >> 1) | (c << 7)
            self.p = (self.p & 0xFE) | out; self.nz(v)
            if mode == "acc": self.a = v
            else: self.wr(addr, v)
        elif name in ("INC", "DEC"): self.wr(addr, self.nz((self.rd(addr) + (1 if name == "INC" else -1)) & 255))
        elif name == "INX": self.x = self.nz((self.x + 1) & 255)
        elif name == "INY": self.y = self.nz((self.y + 1) & 255)
        elif name == "DEX": self.x = self.nz((self.x - 1) & 255)
        elif name == "DEY": self.y = self.nz((self.y - 1) & 255)
        elif name == "TAX": self.x = self.nz(self.a)
        elif name == "TAY": self.y = self.nz(self.a)
        elif name == "TXA": self.a = self.nz(self.x)
        elif name == "TYA": self.a = self.nz(self.y)
        elif name == "TSX": self.x = self.nz(self.sp)
        elif name == "TXS": self.sp = self.x
        elif name == "PHA": self.push(self.a)
        elif name == "PLA": self.a = self.nz(self.pull())
        elif name == "PHP": self.push(self.p | 0x30)
        elif name == "PLP": self.p = (self.pull() & 0xEF) | 0x20
        elif name == "BIT": v = val(); self.p = (self.p & 0x3D) | (v & 0xC0) | (0 if v & self.a else 2)
        elif name == "JMP": self.pc = addr
        elif name == "JSR":
            ret = (self.pc - 1) & 0xFFFF; self.push(ret >> 8); self.push(ret & 255); self.pc = addr
        elif name == "RTS": self.rts()
        elif name == "CLC": self.p &= 0xFE
        elif name == "SEC": self.p |= 1
        elif name == "CLI": self.p &= 0xFB
        elif name == "SEI": self.p |= 4
        elif name == "CLV": self.p &= 0xBF
        elif name == "CLD": self.p &= 0xF7
        elif name == "SED": self.p |= 8
        elif name == "NOP": pass
        else: raise Halt(f"{name} at {self.pc:04X}")
        self.cycles += cycles
