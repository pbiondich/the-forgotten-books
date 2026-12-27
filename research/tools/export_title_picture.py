"""Export the Legend of Blacksilver title picture (file 118) as PNG.

Binding (boot program 103): line 21 loads request 24 (file 118, 10,016 bytes) at $6000. Lines 31..33 show it:
VIC bank 1 ($DD00 bits = 2), $D018 = 24 (screen $4400, bitmap $6000), $D016 = 216 (multicolour),
$D021 = 6, border 0, SYS49245,7F40,8328,4400 copies the screen matrix out of the file, SYS20492 (file 117,
$500C) copies the colour matrix to $D800, then $D011 = 59 (bitmap mode).
File layout: bitmap $6000..$7F3F (8000), screen matrix $7F40..$8327 (1000), 16 bytes $8328..$8337
(reported, not interpreted), colour matrix $8338..$871F (1000). The colour source address is read from
the copy routine in file 117 (LDA #$38 / STA $F7 / LDA #$83 / STA $F8 ... destination $D800).
Writes extraction/media/blacksilver/118_title_picture.png (320x200, double-wide multicolour pixels) and .json.
"""
import json

from build_file_request_map import EXTRACTION
from export_overworld_sprites import PALETTE, write_png


def game_file(file_id):
    entry = next(f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"] if f["game"] == "blacksilver" and f["file_id"] == file_id)
    return (EXTRACTION / "files" / entry["extracted_file"]).read_bytes(), entry


def main():
    data, entry = game_file("118")
    stub, _ = game_file("117")
    assert len(data) == 10016 and int(entry["load_address"], 16) == 0x6000
    target = stub[0x0C + 1] | stub[0x0C + 2] << 8          # $500C: JMP to the colour copy
    code = stub[target - 0x5000:target - 0x5000 + 48]
    assert code[0] == 0xA9 and code[2:4] == b"\x85\xF7" and code[4] == 0xA9 and code[6:8] == b"\x85\xF8"      # LDA #lo/STA $F7/LDA #hi/STA $F8
    assert code[8:16] == bytes([0xA9, 0x00, 0x85, 0xF9, 0xA9, 0xD8, 0x85, 0xFA])                              # destination $D800
    colour_at = (code[1] | code[5] << 8) - 0x6000
    assert colour_at + 1000 == len(data)
    bitmap, screen, between, colour = data[:8000], data[8000:9000], data[9000:colour_at], data[colour_at:]
    background = 6
    rows = [[None] * 320 for _ in range(200)]
    for cell in range(1000):
        cx, cy = cell % 40, cell // 40
        table = [background, screen[cell] >> 4, screen[cell] & 15, colour[cell] & 15]
        for line in range(8):
            byte = bitmap[cell * 8 + line]
            for pair in range(4):
                rgb = PALETTE[table[(byte >> (6 - 2 * pair)) & 3]]
                rows[cy * 8 + line][cx * 8 + pair * 2] = rows[cy * 8 + line][cx * 8 + pair * 2 + 1] = rgb
    out = EXTRACTION / "media" / "blacksilver" / "118_title_picture.png"
    write_png(out, 320, 200, [value for row in rows for rgb in row for value in rgb])
    (out.with_suffix(".json")).write_text(json.dumps({
        "source_file": entry["extracted_file"], "loaded_by": "103:21 at $6000", "shown_by": "103:31..33",
        "mode": "multicolour bitmap, VIC bank 1, bitmap $6000, screen $4400, background colour 6, border 0",
        "layout": {"bitmap": "$6000..$7F3F", "screen_matrix": "$7F40..$8327", "bytes_between": f"$8328..${0x6000 + colour_at - 1:04X} = {between.hex()} (not interpreted)",
                   "colour_matrix": f"${0x6000 + colour_at:04X}..$871F"},
        "colour_copy_routine": f"file 117 $500C -> ${target:04X}: copies from ${0x6000 + colour_at:04X} to $D800",
        "png": out.name}, indent=1) + "\n")
    print(out.name, "colour copy at $%04X" % target, "from $%04X" % (0x6000 + colour_at), "| between:", between.hex())


if __name__ == "__main__":
    main()
