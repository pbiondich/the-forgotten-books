"""Decode the IFFL game archive of the 2007 "#200" disk release of Legacy of the Ancients and compare it
with the files extracted from the EasyFlash cartridge.

Run:  python3 tools/decode_legacy_iffl.py      (from anywhere; about 15 seconds)
Writes extraction/original-disk/legacy/*.bin and extraction/original-disk-comparison.json.

The disk release is itself a crack (trainer, loader replacement, bugfix), not a pristine original.
A difference therefore does not say which side is the 1987 code.

Format, as read from the unpacked boot program (addresses are in the image at its jump to $4000)
 - GAME disk: one PRG chain, '---LOTA--IFFL---', 124 members numbered 0..123 = the decimal file number the
   game requests; cartridge ID = "1" + two hex digits.
 - 24-bit member offsets: low $C282+n, middle $C2FE+n, high $C37A+n. (The 1541 loader's variant at
   $8D82/$8C82/$8D02 counts 256 bytes per sector instead of 254 and points at the same members.)
 - Member: 2 bytes = minus the number of bytes that follow (little-endian two's complement).
     packed flag ($8E65+n) = 0: 2-byte load address, then raw bytes.
     packed flag = 1: Exomizer-style stream (identified by code shape; decruncher at $8A47 and $FA71), read forwards, written backwards.
       Its first two bytes, high then low, are the end address relative to a load address of 0.
 - Load address of packed members comes from the caller: secondary address 0 = address given by the caller
   (BASIC start), otherwise the table at $9400+2n (the loader reads its copy at $2B00; $F85E-$F87A).
 - Members 52/53/54 are the message text: codes below $41 index the character table at $F7E4, the others the
   word list at $FB58 (last character of a word has bit 7 set); see $F788-$F7E3.

The original decruncher at $8A47 is executed in mos6502.py with its get-byte routine ($8B27) hooked.
Checks enforced on every run: each packed member consumes exactly its stated length, all members are
contiguous, and the last one ends at the last byte of the chain.
"""
from __future__ import annotations

import difflib
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from mos6502 import CPU  # noqa: E402

DISKS = ROOT / ".reference" / "original-legacy"
OUT = ROOT / "extraction" / "original-disk" / "legacy"
REPORT = ROOT / "extraction" / "original-disk-comparison.json"
COUNT = 124
TEXT_MEMBERS = (52, 53, 54)

# Observations made by disassembling/listing both sides; the byte evidence is in the ranges and line lists.
NOTES = {
    "100": "Same number, unrelated content: disk member is a raw 256-byte block for $2A00 shaped like a directory sector; cartridge file is 1,005 bytes at $F50A. Origin undetermined.",
    "101": "Same number, different role: disk member is a 221-byte start-up stub at $1FF6. The code of cartridge file 101 is already resident in the disk release's boot program; see related_comparisons.",
    "102": "$C20B-$C212: disk JSR $C64B / LDX #$08 / JMP $A437, cartridge eight NOPs. $C4C3-$C4C6: disk LDA #$01 / STA $D020, cartridge LDA #$0F / JSR $DF03; $DF03 is the EasyFlash call used by the cartridge loader L.A, so that change is cartridge-specific.",
    "103": "Disk member is the 219-byte BASIC title/loading screen; the cartridge file is 31 bytes, 30 of which equal the disk member's last 30.",
    "104": "Main menu. Most changed lines only lack the closing quote on the cartridge. The rest is character-disk handling (list, start, erase, disk-error prompts) and wording: disk line 4005 has 'MUSEYM', cartridge 'MUSEUM'; disk line 5070 has '0RANGE' with a zero, cartridge 'ORANGE'. Origin undetermined.",
    "10F": "$1B54-$1B55: disk STA ($F7),Y, cartridge two NOPs. Origin undetermined.",
    "113": "Two operands of LDA # before STA $DD00: $7A23 disk $02, cartridge $36; $7BF9 disk $03, cartridge $37. Origin undetermined.",
    "116": "Line 1040 orders GOSUB4500 differently; REM lines 100 and 1060 are only on the disk. Origin undetermined.",
    "118": "Line 3510 loads file 83 on the disk, file 126 on the cartridge (17E, which has no disk member); REM line 100 is only on the disk.",
    "134": "Same number, unrelated content: disk member 52 is dictionary-packed message text loaded at $D098; the cartridge file is a BASIC program. The text corresponds to cartridge file EFF; see related_comparisons.",
    "13A": "Line 4162 has an extra condition on the disk: AND(V2<>1ORV4<>1). Origin undetermined.",
    "14E": "Overworld driver: lines 1202, 1205, 3010, 3110, 3111 differ; 1303, 27000, 27010 and REM 100 are only on the disk. Disk line 27000 calls $7000 and checksums $7014-$7148 for 10977, which disk member 82 (152, absent on the cartridge) satisfies.",
    "153": "Save program: the disk version looks the character up on a character disk and saves to it; the cartridge version is shorter. Origin undetermined.",
    "154": "Lines 1700 and 5008 differ and the disk has an extra line 5007 capping N at 5000 (ON...GOTO in 4120 enters there). Origin undetermined.",
    "173": "$7871: disk $80, cartridge $81 (value stored to $D412). $7886: disk JMP $7F33 to a 7-byte tail (JSR $7868 / LDA $D41B / RTS), cartridge LDA $D41B directly. Origin undetermined.",
}


class D64:
    def __init__(self, path):
        self.b = Path(path).read_bytes()
        assert len(self.b) == 174848, path

    def sector(self, t, s):
        n = lambda x: 21 if x < 18 else 19 if x < 25 else 18 if x < 31 else 17
        o = (sum(n(x) for x in range(1, t)) + s) * 256
        return self.b[o:o + 256]

    def chain(self, t, s):
        out, seen = b"", set()
        while t:
            assert (t, s) not in seen
            seen.add((t, s))
            d = self.sector(t, s)
            out += d[2:] if d[0] else d[2:d[1] + 1]
            t, s = d[0], d[1]
        return out

    def file(self, prefix):
        t, s = 18, 1
        while t:
            d = self.sector(t, s)
            for i in range(0, 256, 32):
                if d[i + 2] & 7 and d[i + 5:i + 21].startswith(prefix):
                    return self.chain(d[i + 3], d[i + 4])
            t, s = d[0], d[1]
        raise SystemExit(f"{prefix!r} not found")


def unpack_boot(prg):
    m = bytearray(65536)
    m[0x801:0x801 + len(prg) - 2] = prg[2:]
    m[1] = 0x37
    cpu = CPU(m)
    cpu.pc, cpu.sp = 0x80B, 0xF6
    for steps in range(10_000_000):
        if cpu.pc == 0x4000:
            return bytes(m), steps
        cpu.step()
    raise SystemExit("boot program did not reach $4000")


def decode(boot, data):
    offs = [boot[0xC282 + i] | boot[0xC2FE + i] << 8 | boot[0xC37A + i] << 16 for i in range(COUNT)]
    members = []
    for i, o in enumerate(offs):
        n = 0x10000 - (data[o] | data[o + 1] << 8)
        end = o + 2 + n
        assert end == (offs[i + 1] if i + 1 < COUNT else len(data)), f"member {i} not contiguous"
        table = boot[0x9400 + 2 * i] | boot[0x9401 + 2 * i] << 8
        packed = bool(boot[0x8E65 + i])
        if packed:
            m, pos = bytearray(boot), [o + 2]

            def get(cpu):
                cpu.a = data[pos[0]]
                pos[0] += 1

            cpu = CPU(m, hooks={0x8B27: get})
            cpu.call(0x8A47, 50_000_000)
            assert pos[0] == end, f"member {i}: consumed {pos[0] - o - 2} of {n}"
            start = m[0xFE] | m[0xFF] << 8
            body = bytes(m[start:0x8000])
            assert (m[0x5A] | m[0x5B] << 8) == len(body), f"member {i}: end address"
            load = table
        else:
            load, body = data[o + 2] | data[o + 3] << 8, data[o + 4:end]
        members.append({"index": i, "offset": o, "stored": n + 2, "packed": packed, "load": load, "body": body})
    return members


def ranges(a, b, base, gap=2):
    """Differing address ranges over the common length; runs separated by <= gap equal bytes are joined."""
    runs = []
    for j in range(min(len(a), len(b))):
        if a[j] != b[j]:
            if runs and j - runs[-1][1] <= gap + 1:
                runs[-1][1] = j
            else:
                runs.append([j, j])
    return [{"from": f"{base + s:04X}", "to": f"{base + e:04X}", "bytes": sum(a[j] != b[j] for j in range(s, e + 1)),
             "disk": a[s:e + 1][:16].hex(), "cartridge": b[s:e + 1][:16].hex()} for s, e in runs]


def basic(b):
    """(lines {number: body}, link base) of a tokenised program, or None if the link chain is not consistent."""
    o, out, base = 0, {}, None
    while o + 4 <= len(b) and b[o + 1]:
        e = b.find(0, o + 4)
        if e < 0:
            return None
        delta = (b[o] | b[o + 1] << 8) - (e + 1)
        if base is None:
            base = delta
        if delta != base or (out and (b[o + 2] | b[o + 3] << 8) <= max(out)):
            return None
        out[b[o + 2] | b[o + 3] << 8] = b[o + 4:e]
        o = e + 1
    return (out, base, b[o:]) if out else None


def compare(disk, cart, load):
    if disk == cart:
        return {"status": "identical"}
    a, b = basic(disk), basic(cart)
    if a and b:
        la, lb = a[0], b[0]
        changed = [n for n in la if n in lb and la[n] != lb[n]]
        quote = [n for n in changed if la[n] == lb[n] + b'"']
        same = not changed and list(la) == list(lb) and a[2] == b[2]
        return {"status": "identical-except-basic-links" if same else "differs", "compared_as": "basic lines",
                "link_base_disk": f"{a[1]:04X}", "link_base_cartridge": f"{b[1]:04X}",
                "lines_disk": len(la), "lines_cartridge": len(lb),
                "changed_lines": [n for n in changed if n not in quote],
                "changed_only_by_missing_closing_quote_on_cartridge": quote,
                "lines_only_on_disk": [n for n in la if n not in lb],
                "lines_only_on_cartridge": [n for n in lb if n not in la]}
    r = ranges(disk, cart, load)
    out = {"status": "differs", "compared_as": "bytes at equal offset, cartridge addresses",
           "differing_bytes_in_common_length": sum(x["bytes"] for x in r),
           "size_difference_disk_minus_cartridge": len(disk) - len(cart)}
    out["differing_ranges"] = r if len(r) <= 40 else r[:5]
    if len(r) > 40:
        out["differing_range_count"] = len(r)
    return out


def message_text(boot, packed):
    chars, words, w, p = boot[0xF7E4:0xF825], [], b"", 0xFB58
    while p < 0xFFFA:
        w += bytes([boot[p] & 0x7F])
        if boot[p] & 0x80:
            words.append(w)
            w = b""
        p += 1
    return b"".join(words[c - 0x41] if c >= 0x41 else chars[c:c + 1] for c in packed)


def main():
    boot, steps = unpack_boot(D64(DISKS / "LegacyOfTheAncients_1987_EOA_BOOT.D64").file(b"LEGACY OTA"))
    data = D64(DISKS / "LegacyOfTheAncients_1987_EOA_GAME.D64").file(b"---LOTA--IFFL---")
    members = decode(boot, data)
    OUT.mkdir(parents=True, exist_ok=True)
    disk = {}
    for x in members:
        fid = f"1{x['index']:02X}"
        name = f"{x['index']:03d}_{fid}_{x['load']:04X}.bin"
        (OUT / name).write_bytes(x["body"])
        disk[fid] = {"member_index": x["index"], "iffl_offset": x["offset"], "stored_size": x["stored"], "packed": x["packed"],
                     "disk_load_address": f"{x['load']:04X}", "load_address_source": "loader table $9400" if x["packed"] else "member header",
                     "disk_size": len(x["body"]), "disk_sha256": hashlib.sha256(x["body"]).hexdigest(),
                     "disk_file": f"extraction/original-disk/legacy/{name}"}
    body = {f"1{x['index']:02X}": x["body"] for x in members}

    inv = [e for e in json.loads((ROOT / "extraction/inventory.json").read_text())["files"] if e["game"] == "legacy"]
    cart, rows = {}, []
    for e in inv:
        fid, load = e["file_id"], int(e["load_address"], 16)
        cart[fid] = (load, (ROOT / "extraction/files" / e["extracted_file"]).read_bytes())
        assert hashlib.sha256(cart[fid][1]).hexdigest() == e["sha256"], fid
        row = {"file_id": fid, "classification": e["classification"], "cartridge_load_address": e["load_address"],
               "cartridge_size": e["size"]}
        if fid in disk:
            row |= disk[fid] | compare(body[fid], cart[fid][1], load)
            row["load_address_equal"] = row["disk_load_address"] == e["load_address"]
            if fid in NOTES:
                row["note"] = NOTES[fid]
        else:
            row["status"] = "cartridge-only"
        rows.append(row)
    only_disk = []
    for fid, d in disk.items():
        if fid not in cart:
            b = body[fid]
            only_disk.append({"file_id": fid, **d, "content": "all zero" if not any(b) else
                              "dictionary-packed message text" if d["member_index"] in TEXT_MEMBERS else "not identified by this script"})

    la, c101 = cart["101"]
    r101 = ranges(boot[la:la + len(c101)], c101, la)
    text = b"".join(message_text(boot, body[f"1{i:02X}"]) for i in TEXT_MEMBERS)
    (OUT / "messages_134-136_decoded.bin").write_bytes(text)
    eff = cart["EFF"][1]
    ops = [o for o in difflib.SequenceMatcher(None, text, eff, False).get_opcodes()]
    related = {
        "101_vs_boot_image": {"what": "cartridge 101 against the same addresses in the unpacked boot program", "size": len(c101),
                              "differing_bytes": sum(x["bytes"] for x in r101), "differing_ranges": r101,
                              "note": "$A8D8-$A8E1: disk code, cartridge ten NOPs. From $B74C the character-disk prompt routine differs."},
        "EFF_vs_decoded_messages": {"what": "cartridge EFF against decoded disk members 134+135+136 (messages_134-136_decoded.bin)",
                                    "disk_text_size": len(text), "cartridge_size": len(eff),
                                    "equal_bytes": sum(o[2] - o[1] for o in ops if o[0] == "equal"),
                                    "edits": [{"op": o[0], "disk_offset": [o[1], o[2]], "cartridge_offset": [o[3], o[4]],
                                               "disk": text[o[1]:o[2]].decode("latin-1"), "cartridge": eff[o[3]:o[4]].decode("latin-1")}
                                              for o in ops if o[0] != "equal"]},
    }
    count = lambda s: [r["file_id"] for r in rows if r["status"] == s]
    summary = {"cartridge_files": len(rows), "disk_members": len(members), "boot_instructions_to_4000": steps,
               **{s: len(count(s)) for s in ("identical", "identical-except-basic-links", "differs", "cartridge-only")},
               "disk-only": len(only_disk), "identical_except_links_files": count("identical-except-basic-links"),
               "differs_files": count("differs"), "cartridge_only_files": count("cartridge-only"),
               "disk_only_files": [x["file_id"] for x in only_disk]}
    REPORT.write_text(json.dumps({
        "source": "2007 '#200' crack re-release disk images; not a pristine original, so differences do not identify the 1987 version",
        "summary": summary, "files": rows, "disk_members_without_cartridge_file": only_disk, "related_comparisons": related}, indent=1) + "\n")
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
