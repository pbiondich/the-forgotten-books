"""What the page needs to draw the museum and the dungeons as the original did, taken out of the original's own files.
Writes page/pack/views.json, page/art/torches.png, page/art/moving.png and page/art/games.png. Run:  python3 tools/page/views.py

The original puts a view together from pieces: runs of characters laid over one another from near to far (file 119 for the dungeons,
13B for the museum). page/corridor.ts does the same with these pieces, and test/page-views.test.ts holds it against the original's
machine code, dot for dot. Creatures and torches are sprites there; their pictures are taken by running that code (as make_pictures.py does).
"""
import base64
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[1]))
import make_pictures as pics  # noqa: E402
from lib import darkroom as d  # noqa: E402
from lib.research import load_address, original  # noqa: E402

PAGE = HERE.parents[2] / "page"
WIDE, TALL = 23, 17
b64 = lambda b: base64.b64encode(bytes(b)).decode()


def pointers(m, at, n):
    return [m[at + 2 * i] | m[at + 2 * i + 1] << 8 for i in range(n)]


def piece(m, at, stride):
    """rows, width, where it goes, and its characters. Where it goes counts in rows of 23 for walls and of 40 for things."""
    rows, wide, where = m[at], m[at + 1], m[at + 2] | m[at + 3] << 8
    if not rows or not wide:
        return None
    if stride == 40:
        where = where // 40 * WIDE + where % 40
    return {"at": where, "w": wide, "codes": b64(m[at + 4:at + 4 + rows * wide])}


def pieces(m, table, n=15, stride=WIDE):
    """By side (left, ahead, right) and how far off."""
    return [piece(m, p, stride) for p in pointers(m, table, n)]


def tiles(file_id):
    data = bytes(load_address(file_id) - 0x0A00) + original(file_id)
    return {"shapes": b64(data[:0x600]), "colours": [c & 15 for c in data[0x600:0x6C0]]}


def base(m, widths, codes):
    """The far end of the corridor: a run of characters in each row, about the middle."""
    out, at = [], codes
    for r in range(TALL):
        w = m[widths + r]
        out.append({"at": 11 + 23 * r - w // 2, "w": w, "codes": b64(m[at:at + w])})
        at += w
    return out


def dungeon():
    m = pics.dungeon_machine(1).m
    things = []
    for t in range(7):
        for far in range(5):
            i = 10 * t + 2 * far
            first, count = m[0x714E + i], m[0x714F + i]
            p = piece(m, m[0x7194 + i] | m[0x7195 + i] << 8, 40)
            shapes = b"".join(bytes(m[0x6762 + 8 * (first + k):0x6762 + 8 * (first + k) + 8]) for k in range(count))
            things.append(p and p | {"shapes": b64(shapes), "colours": [m[0x6BF2 + first + k] & 15 for k in range(count)]})
    return {**tiles("11F"), "end": base(m, 0x6660, 0x6671), "wall": pieces(m, 0x70D6), "shut": pieces(m, 0x70F4), "turning": pieces(m, 0x7112), "open": pieces(m, 0x7130), "things": things, "beasts": beasts()}


def beasts():
    """Where the picture of each creature stands in the view, one to five squares off; the pictures are data/pictures/sheets/dungeon-creatures.png."""
    out = []
    for kind in range(12):
        spots = []
        for far in (1, 2, 3, 4, 5):
            machine = pics.dungeon_machine(1, "120" if kind < 6 else "121")
            machine.call(0x6C8C, 2 + far, 1, kind % 6)
            machine.call(0x6C80, 1, 2, 1, 1)
            shot = machine.screen(show=("sprites",))
            x, y, w, h = d.bounds(shot)
            spots.append([x - pics.VIEW[0], y - pics.VIEW[1], w, h])
        out.append(spots)
    return out


def museum():
    machine = pics.museum_machine()
    m = machine.m
    cases = []
    for i, p in enumerate(pointers(m, 0x7E09, 15)):
        art = piece(m, p, 40)
        if not art:
            cases.append(None)
            continue
        ids = m[0x7DEB + 2 * i] | m[0x7DEC + 2 * i] << 8
        flecks = [m[ids + k] for k in range(15)]
        rest, k = [], ids + 10
        while m[k] != 255:
            rest.append(m[k])
            k += 1
        shape = lambda n: bytes(m[0x6812 + 8 * n:0x6812 + 8 * n + 8])
        cases.append(art | {"shapes": b64(b"".join(map(shape, rest))), "colours": [m[0x6CDA + n] & 15 for n in rest], "flecks": [b64(b"".join(map(shape, flecks[5 * j:5 * j + 5]))) for j in range(3)]})
    titles, at = [], 0x7F59
    for _ in range(16):
        row, col, tint = m[at:at + 3]
        end = m.index(0, at)
        titles.append({"row": row - 1, "col": col - 16, "colour": d.Machine.COLOURS[tint], "text": m[at + 3:end].decode("ascii")})
        at = end + 1
    return {**tiles("13C"), "end": base(m, 0x6710, 0x6721), "door": pieces(m, 0x7D55), "wall": pieces(m, 0x7D73), "shut": pieces(m, 0x7D91), "turning": pieces(m, 0x7DAF), "open": pieces(m, 0x7DCD), "cases": cases,
            "titles": titles, "frame": frame(), "torches": torches()}


def torches():
    """Every torch there can be, by side and distance, with each of its flames. They go on one sheet; the original's own order of flames goes with them."""
    order = list(pics.museum_machine().m[0x6D8C:0x6D8C + 64])
    kinds = sorted(set(order))
    cells, spots = [], {}
    for side in range(3):
        for far in range(5):
            shots = {}
            machine = lit(side, far)
            for _ in range(8):  # until the first flame of the 64 is up; before that it is the second
                machine.call(0x7563)
            for _ in range(8 * 64):
                shot = machine.screen(show=("sprites",))
                if d.colours_of(shot):
                    phase = (machine.m[0x6D80] - 1) & 63
                    shots.setdefault(order[phase], shot)
                if len(shots) == len(kinds):
                    break
                machine.call(0x7563)
            for n, kind in enumerate(kinds):
                if kind in shots:
                    x, y, w, h = d.bounds(shots[kind])
                    spots[f"{side},{far},{n}"] = [x - pics.VIEW[0], y - pics.VIEW[1], w, h, len(cells)]
                    cells.append(d.crop(shots[kind], x, y, w, h))
    wide, tall = max(len(c[0]) for c in cells), max(len(c) for c in cells)
    sheet = d.blank(16 * wide, -(-len(cells) // 16) * tall)
    for i, c in enumerate(cells):
        d.paste(sheet, c, i % 16 * wide, i // 16 * tall)
    d.write_png(PAGE / "art/torches.png", sheet)
    return {"cell": [wide, tall], "order": [kinds.index(k) for k in order], "at": spots}


def lit(side, far):
    """The museum's own code before a corridor made for this: walls all round, and one torch."""
    machine = pics.museum_machine()
    m = machine.m
    for a in range(24 * 32):
        m[0x8100 + a] = 0x80
    for i in range(7):
        m[0x8100 + 24 * (20 - i) + 10] = 0
    x, y = (9 if side == 0 else 11, 20 - far) if side != 1 else (10, 20 - far - 1)
    m[0x8100 + 24 * y + x] = 0x82
    machine.call(0x7560, 10, 20, 0)
    return machine


def frame():
    """What stands before you once a plaque has been read [SYS 30054]: the bare wall from close by, three bricks laid at random, and a window of 15 by 8 in the case's own colour."""
    m = pics.museum_machine().m
    return {"bricks": [18, 19, 20], "tint": 10, "glass": [c & 15 for c in m[0x7D45:0x7D55]]}


def moving():
    """Pictures behind the glass that move, and the tiles of the castle and the fortress that do: every frame on one sheet, with how fast."""
    cells, shows, floors = [], {}, {}
    for number, files in [("0b", ["13D", "175"])] + [(str(n), [f"{0x13E + n:X}"]) for n in range(2, 16)]:
        m = pics.exhibit_memory(*files)
        if not m[0x0AD7]:
            continue
        phase, order = 0, []
        for _ in range(6):  # the frame swap of 13B $75CD, as in make_pictures.py
            phase ^= 0x60
            m[0x0B98:0x0BF8], m[0x0AD8 + phase:0x0B38 + phase] = bytes(m[0x0AD8 + phase:0x0B38 + phase]), bytes(m[0x0B98:0x0BF8])
            picture = pics.exhibit_picture(m)
            if picture not in cells:
                cells.append(picture)
            order.append(cells.index(picture))
        shows[number] = {"every": m[0x0AD7], "frames": order}
    down = 64 * -(-len(cells) // 6)
    sheet = d.blank(120 * 6, down + 8 * 22)
    for i, c in enumerate(cells):
        d.paste(sheet, c, i % 6 * 120, i // 6 * 64)
    row = 0
    for name, file_id, entry, tiles in (("castle", "12C", 0xBA00, [8, 10, 11, 12, 116, 117, 118, 119, 120, 23, 24, 25]), ("fortress", "12D", 0xBA03, [26, 116, 117, 118, 119, 120, 23, 24, 25])):
        machine, out = d.Machine(file_id, ("123", 0xBA00)), {}
        for n in tiles:
            out[n] = {"shapes": [], "changes": []}
        for tick in range(600):
            for n in tiles:
                shape = bytes(machine.m[0x0A00 + 8 * n:0x0A08 + 8 * n])
                if not out[n]["shapes"] or out[n]["shapes"][-1] != shape:
                    out[n]["shapes"].append(shape)
                    out[n]["changes"].append(tick)
            machine.call(entry)
        tiles, floors[name] = pics.SETS[name], {}
        for n, o in out.items():
            for i, shape in enumerate(o["shapes"][1:17]):
                d.paste(sheet, d.glyph(shape, tiles.colours[n], 0, tiles.first, tiles.second), 8 * i, down + 8 * row)
            floors[name][n] = {"every": round(599 / (len(o["shapes"]) - 1), 2), "row": row}
            row += 1
    d.write_png(PAGE / "art/moving.png", sheet)
    return {"down": down, "shows": shows, "floors": floors}


def games():
    """The two games played by hand: Flip-Flop's board with its bumpers, ball and windows (files 170 and 171), and the stadium with what moves in it (173 and 176). One sheet; where each lies is GAMES in page/boards.ts."""
    machine = d.Machine()
    m = machine.m
    machine.load("170", 0x6000)
    machine.load("171")
    machine.copy(0x6000, 0x62E8, 0x0A00)
    machine.copy(0x62E8, 0x6344, 0x1000)
    m[0xD021:0xD024] = bytes([0, 1, 11])
    for i in range(1000):
        m[0x0400 + i], m[0xD800 + i] = 32, 1
    machine.call(0x5000)
    shot = lambda: machine.screen(show=("characters",))
    sheet = d.blank(320, 512)
    d.paste(sheet, d.crop(shot(), 0, 0, 320, 160), 0, 0)
    at = m[0x5112] | m[0x5113] << 8
    x, y = (at - 0x0400) % 40 * 8, (at - 0x0400) // 40 * 8
    m[0x0314:0x0316] = bytes([0x31, 0xEA])  # the interrupt goes on to the system's own
    machine.call(0x5003, 0)
    faces = {}
    while len(faces) < 4:  # right and left at rest, then as they have just turned: white for one sixtieth
        machine.call(0x5152)
        turned = m[at + 0xD400] & 15 == 9
        faces.setdefault((1 if m[at] & 1 else 0) + (2 if turned else 0), d.crop(shot(), x, y, 16, 8))
    for n, f in faces.items():
        d.paste(sheet, f, n * 16, 360)
    machine.call(0x5012)
    d.paste(sheet, d.sprite(m[0x3400:0x343F], 7), 64, 360)
    for n in range(6):  # the number of the bucket, 230
        c = 60 + (n + 1) * 4
        machine.print([159, 18, c, c + 1, 17, 157, 157, c + 2, c + 3, 5, 146], at=(3, 12))
        d.paste(sheet, d.crop(shot(), 24, 96, 16, 16), 96 + 16 * n, 360)
    machine.print([28, 18, 88, 89, 90, 91, 92, 5, 146], at=(2, 17))  # its colour, 221
    d.paste(sheet, d.crop(shot(), 16, 136, 40, 8), 200, 360)

    # the stadium: make_pictures.py says how it is started
    class Ready(Exception):
        pass

    def ready(cpu):
        raise Ready

    for mode in (0, 1):
        machine = d.Machine("173", "176")
        m = machine.m
        machine.copy(0x6500, 0x6830, 0x0D60)
        machine.call(0x7050)
        machine.cpu.hooks |= {0x79A5: machine.cpu.hooks[0xC0AF], 0x71BD: ready}
        machine.arguments = [20, 4, 2, 0, mode]
        try:
            machine.cpu.call(0x7053, 20_000_000)
        except Ready:
            pass
        machine.cpu.sp = 0xF0
        for face in range(4):
            m[0x7E37] = face
            machine.call(0x7831)
            d.paste(sheet, d.crop(shot(), 152, 88, 16, 24), (mode * 4 + face) * 16, 384)
        for k in (0x5CB, 0x5CC, 0x5F3, 0x5F4, 0x61B, 0x61C):
            m[k] = 32
        for k in (19, 20, 21, 30):  # the two counts
            m[0x0428 + k] = 32
        d.paste(sheet, shot(), 0, 160)
    for n in range(22):  # always white, orange and yellow: the byte behind each shape, which says blue for half of them, is never read
        d.paste(sheet, d.sprite(m[0x6500 + 64 * n:0x653F + 64 * n], 1, (8, 7)), n % 13 * 24, 416 + n // 13 * 24)
    d.write_png(PAGE / "art/games.png", sheet)


if __name__ == "__main__":
    games()
    (PAGE / "pack").mkdir(exist_ok=True)
    pack = {"what": "Pieces of the original's corridors, for page/corridor.ts. Written by tools/page/views.py; never edit it.", "dungeon": dungeon(), "museum": museum(), "moving": moving(), "letters": b64(original("108")[:512])}
    (PAGE / "pack/views.json").write_text(json.dumps(pack, separators=(",", ":")) + "\n")
    print("views.json", (PAGE / "pack/views.json").stat().st_size, "bytes")
