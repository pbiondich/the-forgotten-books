"""Resolve every BASIC file request to a cartridge directory ID and index files by requester.

Reads extraction/legacy-basic-analysis.json, extraction/blacksilver-basic-analysis.json,
extraction/inventory.json and extraction/map-recovery.json; needs no cartridge image.
Writes extraction/file-request-map.json and overlays evidence-based fields on inventory.json
(basic_requesters, plus classifications proven by the map exports). tools/recover_content.py
rewrites inventory.json from the cartridge; re-run this tool after it.

ID rules (zero absent IDs across all requests is the consistency check):
  Legacy       request n        -> "1" + two hex digits of n            (79 -> 14F)
  Blacksilver  request s*100+k  -> digit s + two hex digits of k        (319 -> 313)
               request n < 100 is side 1                                 (27 -> 11B)
C64 BASIC comparisons yield -1 when true; the dynamic-expression table below applies that.
"""
from __future__ import annotations

import collections
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXTRACTION = ROOT / "extraction"
LOADER = "49185"


def programs(game):
    if game == "legacy":
        data = json.loads((EXTRACTION / "legacy-basic-analysis.json").read_text())
        for p in data["programs"]:
            yield p["original_cartridge_id"], [(l["line"], l["source"]) for l in p["complete_basic_source"]]
    else:
        data = json.loads((EXTRACTION / "blacksilver-basic-analysis.json").read_text())
        for p in data["programs"]:
            yield p["original_file_id"], [(l["number"], re.sub(r"^\d+ ?", "", l["text"])) for l in p["source_lines"]]


def split_statements(src):
    out, cur, quoted = [], "", False
    for ch in src:
        if ch == '"':
            quoted = not quoted
        if ch == ":" and not quoted:
            out.append(cur)
            cur = ""
        else:
            cur += ch
    out.append(cur)
    return out


def requests(game):
    for program, lines in programs(game):
        loader_vars = {m.group(1) for _, src in lines for m in re.finditer(r"([A-Z][A-Z0-9]?)=" + LOADER, src)}
        for number, src in lines:
            for statement in split_statements(src):
                statement = statement.strip()
                if "THEN" in statement and not statement.startswith(("SYS", "LOAD")):
                    statement = re.sub(r"^.*?THEN", "", statement).strip()
                m = re.match(r"SYS\s*(49185|[A-Z][A-Z0-9]?)\s*,(.*)$", statement)
                if m and (m.group(1) == LOADER or m.group(1) in loader_vars):
                    args, address = m.group(2), None
                    with_address = re.match(r"(.*),\s*\$([0-9A-F]{4})\s*$", args)
                    if with_address:
                        args, address = with_address.group(1), with_address.group(2)
                    # A reused variable can hold 49245 (copy) instead; its arguments are three hex words.
                    if not re.fullmatch(r"[0-9A-F]{4},[0-9A-F]{4},[0-9A-F]{4}", args.strip()):
                        yield program, number, "SYS49185", args.strip(), address
                m = re.match(r"LOAD\s*(.+?),\s*8", statement)
                if m:
                    yield program, number, "LOAD", m.group(1).strip(), None


def file_id(game, n):
    if game == "legacy":
        return f"1{n:02X}"
    if n < 100:
        n += 100
    return f"{n // 100}{n % 100:02X}"


R = range
T = lambda b: 1 if b else 0  # magnitude of BASIC truth (-1); signs are applied by hand below
# (game, program, line, expression) -> (requested decimals, domain note); None = collect quoted string assignments
DYN={
 ('legacy','117',1093,'N'):([61+s+T(s>1) for s in R(0,16)],'N=61+S-(S>1); S 0..15 (demo subset not narrowed)'),
 ('legacy','117',3400,'N'):([86+2*v for v in R(12)],'N=86+2*VC; VC 0..11 (demo subset not narrowed)'),
 ('legacy','117',3420,'N'):([85+2*v for v in R(12)],'N=85+2*VC; VC 0..11 (demo subset not narrowed)'),
 ('legacy','117',3920,'N'):([36],'N=36 (line 3910)'),
 ('legacy','117',3940,'N'):([37],'N=37 (line 3930)'),
 ('legacy','117',3960,'N'):([44,45],'N=43+V% (line 3950); V% 1..2'),
 ('legacy','122',1630,'N'):([36,38],'N=34+2*V1; V1 1..2'),
 ('legacy','122',1635,'N'):([37,39],'N=35+2*V1; V1 1..2'),
 ('legacy','122',25140,'N'):([36,40],'N=32+4*V% (line 25130); V% 1..2'),
 ('legacy','122',25160,'N'):([37,41],'N=33+4*V% (line 25150); V% 1..2'),
 ('legacy','122',25170,'N'):([43],'IF V%=2 THEN N=43'),
 ('legacy','122',25190,'N'):([44,45],'N=43+V% (line 25180); V% 1..2'),
 ('legacy','154',5540,'A$'):([109,111],'A$=STR$(S0-105); S0=216 is Flip-Flop (line 5500), otherwise Blackjack (S0=214)'),
 ('legacy','154',25070,'85+2*VC'):([85+2*v for v in R(12)],'VC 0..11'),
 ('legacy','154',25300,'86+2*VC'):([86+2*v for v in R(12)],'VC 0..11'),
 ('legacy','14E',1221,'B$(0)'):([24,34,58,84],'B$(0) set at lines 3115, 6102..6105'),
 ('legacy','14E',29000,'79+S'):([79,81],'S=0 (line 28003) or S=2 (line 30470)'),
 ('legacy','116',4040,'N'):([79,80,81],'N=79+ST%(12); ST%(12) 0..2'),
 ('legacy','13A',4715,'N'):(sorted({61+v+T(v>1)+T(v==1 and w==2) for v in R(16) for w in R(3)}),'N=61+V2-(V2>1)-((V2=1)AND(V4=2)) (line 4710); V2 0..15'),
 ('legacy','13A',8004,'A$'):([24,49,78,84,119],'A$ set at lines 8010..8016'),
 ('legacy','118',3093,'N'):([32,33],'N=32, or 33 when V5>4 (line 3091)'),
 ('legacy','118',3210,'A$'):([58,78],'A$ set at lines 3300, 3400'),
 ('legacy','118',30004,'N'):([28,29,30],'N=27+V2; V2 1..3'),
 ('blacksilver','11B',1093,'30-(S=6)'):([30,31],'S=6 adds 1'),
 ('blacksilver','11B',3110,'26+VC'):([33,36],'VC=7 or 10 (lines 3030, 3040)'),
 ('blacksilver','11B',3120,'27+VC'):([34,37],'VC=7 or 10'),
 ('blacksilver','11B',3140,'28+VC'):([35,38],'VC=7 or 10'),
 ('blacksilver','313',5450,'A$'):([363,366,371],'A$=RIGHT$(STR$(363-3*(S0=215)-8*(S0=216)),3); BASIC true is -1'),
 ('blacksilver','313',25080,'321+2*VC'):([321+2*v for v in R(16)],'VC 0..15'),
 ('blacksilver','313',25300,'322+2*VC'):([322+2*v for v in R(16)],'VC 0..15'),
 ('blacksilver','313',25340,'353+S'):([354,355,356],'S=1-(ST%(3)>11)-(ST%(3)>22)'),
 ('blacksilver','313',25430,'S'):([357,358,359,360],'S chosen by VC at lines 25400..25420'),
 ('blacksilver','303',1375,'SA*100'):([100,200,400],'SA<>3; SA set to 2 or 4 in this program, 1 not excluded'),
 ('blacksilver','303',1380,'B$(0)'):(None,'string set from B$(0)'),
 ('blacksilver','303',31040,'310+SC'):([310,316],'SC=-6*(ST%(18)>0): 0 or 6'),
 ('blacksilver','303',31040,'311+SC'):([311,317],'SC 0 or 6'),
 ('blacksilver','303',31040,'312+SC'):([312,318],'SC 0 or 6'),
 ('blacksilver','218',1750,'S'):([229,232,235,238],'S=229-3*(VC=3)-6*(V1=2)'),
 ('blacksilver','218',1760,'S'):([227,230,233,236,239],'S=227-3*(VC=2)-6*(VC=3)-6*(V1=2)'),
 ('blacksilver','218',4095,'A$'):(None,'string'),
 ('blacksilver','218',25100,'223+3*VC'):([226,229,232],'VC 1..3'),
 ('blacksilver','218',25140,'224+3*VC'):([227,230,233],'VC 1..3'),
 ('blacksilver','218',26000,'S'):(sorted({219+3*v+6*w for v in R(1,4) for w in R(1,3)}|{225+3*v for v in R(1,4)}),'S=219+3*VC+6*V1 (line 1770) or 225+3*VC (line 25190); VC 1..3, V1 1..2'),
 ('blacksilver','401',25300,'404+VC'):([405,406,407],'VC 1..3'),
 ('blacksilver','20F',3310,'216+S%'):([216,217,218,219],'S% 0..3 from lines 3330..3350'),
 ('blacksilver','20F',4720,'A$'):(None,'string'),
 ('blacksilver','415',4720,'S4'):(list(R(427,447)),'S4=427+V2 (V2 0..18), or 446 when V2>18'),
 ('blacksilver','415',30020,'424+VC'):([424,425],'VC 0..1'),
 ('blacksilver','201',30000,'201+V2'):([202,203,204,205,206],'V2 1..5'),
 ('blacksilver','201',30110,'209-(S%=4)'):([209,210],'S%=4 adds 1'),
 ('blacksilver','201',30120,'211-(S%>1)-(S%>2)'):([211,212,213],'S% 1..4'),
}


def string_candidates(game, program, variable):
    found = set()
    for candidate, lines in programs(game):
        if candidate == program:
            for _, src in lines:
                found.update(int(m.group(1)) for m in re.finditer(re.escape(variable) + r'="(\d{1,3})"', src))
    return sorted(found)


NO_REQUESTER_NOTES = {
    ("legacy", "L.A"): "EasyFlash loader (Saxxon)",
    ("blacksilver", "L.B"): "EasyFlash loader (Saxxon)",
    ("legacy", "103"): 'boot stub: 30 POKE45,224:POKE46,105:CLR:LOAD"4",8',
    ("legacy", "134"): 'SINSTR BASIC program (request 52); no LOAD"52" or SYS49185,52 exists in the recovered Legacy BASIC',
    ("legacy", "100"): "resident at F50A..F8F6, the range holding the F706 load entry that A9EC calls",
    ("legacy", "EFF"): "fortune and exhibit paragraph store (see legacy-basic-analysis binary_dialogue_tables); not requested by file number",
    ("legacy", "101"): "resident kernel (SYS49185..49296 dispatch targets)",
    ("legacy", "102"): "resident kernel jump table at C000",
    ("blacksilver", "101"): "resident kernel",
    ("blacksilver", "102"): "resident kernel jump table at C000",
}
for _game in ("legacy", "blacksilver"):
    for _fid in ("FF0", "FF2", "FF3"):
        NO_REQUESTER_NOTES[(_game, _fid)] = "memory-initialization image"


def main():
    inventory = json.loads((EXTRACTION / "inventory.json").read_text())
    maps = json.loads((EXTRACTION / "map-recovery.json").read_text())
    map_sources = {(m["game"], m["file_id"]): m for m in maps["maps"]}
    report = {
        "schema_version": 1,
        "method": "Every LOAD and SYS49185 statement in the recovered BASIC of both games, resolved to cartridge directory IDs. Static requests are exact; dynamic expressions are enumerated over the stated domains.",
        "id_rules": {
            "legacy": "request n -> '1' + two hex digits of n (79 -> 14F); every Legacy file request uses this form regardless of SYS49272 disk side",
            "blacksilver": "request s*100+k -> digit s + two hex digits of k (319 -> 313); requests below 100 are side 1 (27 -> 11B)",
            "basic_truth": "comparisons evaluate to -1, so X-3*(S0=215) adds 3 when the comparison holds",
            "consistency_check": "no request in either game resolves to an ID missing from the directory",
        },
        "games": {},
    }
    for game in ("legacy", "blacksilver"):
        directory = {f["file_id"]: f for f in inventory["files"] if f["game"] == game}
        resolved, requesters = [], collections.defaultdict(list)
        for program, line, call, expression, address in requests(game):
            literal = expression.strip('"')
            if re.fullmatch(r"\d+", literal):
                decimals, domain = [int(literal)], None
            else:
                decimals, domain = DYN[(game, program, line, expression)]
                if decimals is None:
                    decimals = string_candidates(game, program, expression)
            ids = [file_id(game, n) for n in decimals]
            entry = {"program": program, "line": line, "call": call, "expression": expression,
                     "explicit_load_address": address, "requested_decimals": decimals, "resolved_ids": ids,
                     "absent_ids": [i for i in ids if i not in directory]}
            if domain:
                entry["domain"] = domain
            resolved.append(entry)
            for i in ids:
                tag = f"{program}:{line}" + (f"@{address}" if address else "")
                if tag not in requesters[i]:
                    requesters[i].append(tag)
        never = [i for i in directory if i not in requesters]
        report["games"][game] = {
            "summary": {
                "request_statements": len(resolved),
                "dynamic_request_statements": sum("domain" in r for r in resolved),
                "files_in_directory": len(directory),
                "files_with_basic_requester": len(directory) - len(never),
                "absent_ids": sorted({i for r in resolved for i in r["absent_ids"]}),
            },
            "files_without_basic_requester": [
                {"file_id": i, "load_address": directory[i]["load_address"], "size": directory[i]["size"],
                 "note": NO_REQUESTER_NOTES.get((game, i), "no BASIC requester; loader not identified")}
                for i in never
            ],
            "requests": resolved,
            "files": {i: {"load_address": f["load_address"], "size": f["size"], "basic_requesters": requesters.get(i, [])}
                      for i, f in directory.items()},
        }
        for f in inventory["files"]:
            if f["game"] != game:
                continue
            f["basic_requesters"] = requesters.get(f["file_id"], [])
            source = map_sources.get((game, f["file_id"]))
            if source:
                f["classification"] = "graphics-data" if source["category"] == "overworld-resource" else "map-data"
                f["map_export"] = source["matrix_file"]
        if game == "legacy":
            directory["10B"]["classification"] = "overworld-tile-expansion-table"
            # 10D is entered through SYS11264..11309 (2C00..2C2D) by OUTDRV, MUSDRV and the demo; it is the
            # outdoor map renderer/API. The Legacy dungeon engine is file 119 (SYS27794 etc.).
            directory["10D"]["classification"] = "overworld-api"
        else:
            # 2900..292D is entered by the overworld driver 303 (22 SYS calls), the town driver and the demo;
            # the dungeon drivers 201/20F/214/215 enter 6A00..6A2D instead. 302 is the side-3 copy of 10D.
            directory["10D"]["classification"] = "overworld-api"
            directory["302"]["classification"] = "overworld-api"
    inventory["classification_counts"] = dict(collections.Counter(f["classification"] for f in inventory["files"]))
    report["superseded_claims"] = [
        "blacksilver-basic-analysis.json load_target_resolution_note lists IDs 361..370, 417, 427..431 and 448..451 as absent. They are decimal requests: 361..370 -> 33D..346, 417 -> 411, 427..431 -> 41B..41F, 448..451 -> 430..433, all present",
        "Blacksilver town driver casino selector: RIGHT$(STR$(363-3*(S0=215)-8*(S0=216)),3) yields 363, 366 or 371 (true is -1), i.e. files 33F Blackjack, 342 Dragon Wheel and 347 Heigh-Loagh; no overlay is missing",
        "Blacksilver dungeon monster-name selector 216+S% yields 216..219 (files 210..213), not 214..216",
        "inventory.json and the handoff labelled 10D 'dungeon-api' in both games. Legacy 10D (2C00..2C2D) is called by OUTDRV 43 times and never by DUNDRV, whose engine is file 119 (6C80..); Blacksilver 10D/302 (2900..292D) is called by the overworld driver 303 and never by the dungeon drivers, which enter 6A00..6A2D",
    ]
    (EXTRACTION / "file-request-map.json").write_text(json.dumps(report, indent=2) + "\n")
    (EXTRACTION / "inventory.json").write_text(json.dumps(inventory, indent=2) + "\n")
    for game, data in report["games"].items():
        print(game, data["summary"])
    print(inventory["classification_counts"])


if __name__ == "__main__":
    main()
