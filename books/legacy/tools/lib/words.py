"""From the machine's character codes to words a person can read.

  marked: every colour change, cursor step and screen clear as a <mark>; nothing lost
  plain:  the words alone, as the player ends up reading them, with {expressions} where the game puts a value
"""
from __future__ import annotations

MARKS = {0x05: "white", 0x1C: "red", 0x1E: "green", 0x1F: "blue", 0x90: "black", 0x9C: "purple", 0x9E: "yellow", 0x9F: "cyan",
         0x81: "orange", 0x95: "brown", 0x96: "light red", 0x97: "dark grey", 0x98: "grey", 0x99: "light green", 0x9A: "light blue", 0x9B: "light grey",
         0x11: "down", 0x91: "up", 0x1D: "right", 0x9D: "left", 0x13: "home", 0x93: "clear screen", 0xC3: "clear", 0xC8: "top",
         0x12: "reverse", 0x92: "reverse off", 0x0D: "return"}
BREAKS = {0x11, 0x13, 0x93, 0xC3, 0xC8, 0x0D}


class Line:
    """One run of printing. put() takes codes, value() an expression, gap() a SPC or TAB."""

    def __init__(self):
        self.rows, self.x, self.marked = [[]], 0, ""

    def _write(self, cell):
        row = self.rows[-1]
        while len(row) < self.x:
            row.append(" ")
        row[self.x:self.x + 1] = [cell]
        self.x += 1

    def _break(self):
        self.rows.append([])
        self.x = 0

    def put(self, codes):
        for c in codes:
            if c in MARKS:
                self.marked += f"<{MARKS[c]}>"
                if c in BREAKS:
                    self._break()
                elif c == 0x9D:
                    self.x = max(0, self.x - 1)
                elif c == 0x1D:
                    self.x += 1
            elif 32 <= c < 96:
                self.marked += chr(c)
                self._write(chr(c))
            else:
                self.marked += f"<{c:02X}>"                          # a character of a special font: a drawing, not a letter
                self._write(" ")

    def value(self, expression: str, number: bool):
        """BASIC prints a number with a space (or a minus) before it and a step right after it."""
        cells = [" ", "{" + expression + "}", " "] if number else ["{" + expression + "}"]
        for cell in cells:
            self._write(cell)
        self.marked += "{" + expression + "}"

    def gap(self, name: str, amount: str):
        self.marked += f"<{name} {amount}>"
        for _ in range(2 if self.rows[-1] else 0):
            self._write(" ")

    def newline(self):
        self.marked += "\n"
        self._break()

    def plain(self) -> str:
        return "\n".join(t for t in ("".join(r).rstrip() for r in self.rows) if t.strip()).strip("\n")
