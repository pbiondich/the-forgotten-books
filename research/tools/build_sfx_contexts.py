"""Trace every sound-effect request in the memory state its program really has.

BASIC is the only thing that loads the effect-table overlays (Legacy 107/114/11B at $CE32, Blacksilver
106/107/200/304/305/400 at $CDF1; 106=304, 107=305 and 200=400 are byte-identical pairs). The overlays
differ in length, so a shorter one leaves the tail of the longer one before it in memory. The state at a
request is therefore a stack of loads, written oldest-newest ("304-200"), derived from BASIC program flow:
  * a program's overlay load is an "exit" load when a line that LOADs another program follows within
    three lines: it is meant for the program being chained to. Other loads are "resident".
  * a program starts with every stack a parent can hand it: the parent's final stack, plus the parent's
    exit overlay. Blacksilver exit overlays go only to programs of the overlay's own disk side (first
    digit of the file ID), because 303 line 1375/1376 picks the overlay by side; a program reached
    without one (110 line 193 -> 201 when a saved game resumes) keeps the parent's stack unchanged.
  * the program that loads the engine file ($C700) is the boot program and starts with an empty stack
  * resident loads are applied in line order; the program can issue requests in each state after a load
  * a layer is dropped when a later layer is at least as long (it is completely overwritten)
Every SYS $C706 request with a literal id, or an id chosen by a single comparison ("38+8*(TN>15)" is 38
or 30), is traced under each stack its program can have. Other variable ids are listed by
tools/trace_call_coverage.py.
"fallback": the id's table entry is one that four or more ids of that table share and that points into
the resident engine, i.e. the table has no data for it and the engine plays its stock blip.
"music": Legacy ids 11 and 12 under table 107 are the theme (see tools/trace_legacy_music.py).
Writes extraction/media/audio-traces/<game>_sfx_contexts.json (traces) and sfx_request_contexts.json (index).
"""
from __future__ import annotations

import collections
import json
import re
import sys

import trace_sfx as T
from build_file_request_map import EXTRACTION, programs

TRACES = EXTRACTION / "media" / "audio-traces"
LIMIT = 300_000
MUSIC = {"legacy": {"107": {11: "legacy_music.json song 11", 12: "legacy_music.json song 12"}}}


def inventory_of(game):
    return {f["file_id"]: f for f in json.loads((EXTRACTION / "inventory.json").read_text())["files"] if f["game"] == game}


def program_stacks(game):
    inventory = inventory_of(game)
    request_map = json.loads((EXTRACTION / "file-request-map.json").read_text())["games"][game]
    size = {i: f["size"] for i, f in inventory.items() if int(f["load_address"], 16) == T.SETUP[game]["overlay_at"]}
    basic = {i for i, f in inventory.items() if f["classification"] == "basic-program"}
    source = dict(programs(game))
    chain_lines = {p: {n for n, src in lines if re.search(r"(?<![A-Z])LOAD", src)} for p, lines in source.items()}
    resident, exits, chains = collections.defaultdict(list), collections.defaultdict(set), collections.defaultdict(set)
    for request in sorted(request_map["requests"], key=lambda r: r["line"]):
        program, numbers = request["program"], [n for n, _ in source[request["program"]]]
        position = numbers.index(request["line"]) if request["line"] in numbers else len(numbers)
        nearby = set(numbers[position:position + 4])
        for fid in request["resolved_ids"]:
            if request["call"] == "LOAD" and fid in basic:
                chains[program].add(fid)
            elif fid in size:
                if nearby & chain_lines[program]:
                    exits[program].add(fid)
                elif fid not in resident[program]:
                    resident[program].append(fid)
    takes = (lambda program, fid: program[0] == fid[0]) if game == "blacksilver" else (lambda program, fid: True)

    def canon(stack):
        return tuple(f for i, f in enumerate(stack) if all(size[g] < size[f] for g in stack[i + 1:]))

    engine = next(i for i, a in T.SETUP[game]["resident"].items() if a == 0xC700)
    boot = {r["program"] for r in request_map["requests"] if engine in r["resolved_ids"]}
    parents = {t for targets in chains.values() for t in targets}
    incoming = {p: ({()} if p in boot or p not in parents else set()) for p in source}   # boot: nothing loaded yet
    states, final = {p: set() for p in source}, {p: set() for p in source}
    for _ in range(4 * len(source)):
        before = sum(len(v) for v in incoming.values())
        for program in source:
            for stack in list(incoming[program]):
                current = stack
                if not resident[program]:
                    states[program].add(current)
                for fid in resident[program]:
                    current = canon(current + (fid,))
                    states[program].add(current)
                final[program].add(current)
            for target in chains[program]:
                if target not in source:
                    continue
                passed = [f for f in exits[program] if takes(target, f)]
                for stack in final[program]:
                    incoming[target] |= {canon(stack + (f,)) for f in passed} if passed else {stack}
        if sum(len(v) for v in incoming.values()) == before:
            break
    stacks = {p: {s for s in states[p] if s} for p in source}
    return source, stacks, {p: list(resident[p]) for p in source}, {p: sorted(exits[p]) for p in source}, size


def memory_for(game, stack, size=None):
    inventory = inventory_of(game)
    pristine = T.load_memory(game, stack[0])
    for fid in stack[1:]:
        data = (EXTRACTION / "files" / inventory[fid]["extracted_file"]).read_bytes()
        pristine[T.SETUP[game]["overlay_at"]:T.SETUP[game]["overlay_at"] + len(data)] = data
    T.ARG_FETCH, T.DELAY = T.locate(pristine)
    T.DELAY_PASS = T.measure_delay_pass(pristine)
    return pristine, T.find_tick(pristine)


def table_entries(game, pristine):
    base = T.SETUP[game]["overlay_at"] + 1
    entry = {i: pristine[base + 2 * i] | pristine[base + 2 * i + 1] << 8 for i in range(9, 46)}
    shared = {a for a, n in collections.Counter(entry.values()).items() if n >= 4 and a < T.SETUP[game]["overlay_at"]}
    return entry, shared


def main():
    index = {"schema_version": 3, "method": __doc__.strip().split("\n", 2)[2].strip(), "games": {}}
    for game in sys.argv[1:] or ("legacy", "blacksilver"):
        source, stacks, resident, exits, size = program_stacks(game)
        all_lines = [src for lines in source.values() for _, src in lines]
        names = {m.group(1) for src in all_lines for m in re.finditer(r"(Q[0-9]?)=50950(?!\d)", src)} | {"50950"}
        # literal ids, and ids chosen by one comparison: a-(c), a-k*(c), a+k*(c); a C64 comparison is 0 or -1
        pattern = r"SYS(?:%s),(\d+)(?:([+-])(\d*)\*?\(([^()]*[<>=][^()]*)\))?(?=:|$)" % "|".join(sorted(names))
        wanted, requests = collections.defaultdict(set), []
        for program, lines in source.items():
            for number, src in lines:
                for match in re.finditer(pattern, src):
                    ids, choice = [int(match.group(1))], None
                    if match.group(2):
                        step = int(match.group(3) or 1)
                        ids.append(ids[0] + step if match.group(2) == "-" else ids[0] - step)
                        choice = match.group(0).split(",", 1)[1]
                    for sound_id in ids:
                        if 1 <= sound_id <= 45:
                            contexts = sorted("-".join(s) for s in stacks[program])
                            requests.append({"program": program, "line": number, "id": sound_id, "contexts": contexts,
                                             **({"chosen_by": choice} if choice else {})})
                            for context in contexts:
                                wanted[context].add(sound_id)
        traced = {}
        for context in sorted(wanted):
            stack = tuple(context.split("-"))
            pristine, tick = memory_for(game, stack)
            entry, shared = table_entries(game, pristine)
            effects = {}
            for sound_id in sorted(wanted[context]):
                music = MUSIC.get(game, {}).get(stack[-1], {}).get(sound_id)
                record = {"id": sound_id, "music": music} if music else T.trace(sound_id, pristine, tick, limit=LIMIT)
                if sound_id in entry:
                    record["table_entry"] = f"${entry[sound_id]:04X}"
                record["fallback"] = entry.get(sound_id) in shared
                effects[str(sound_id)] = record
            traced[context] = {"fallback_entries": sorted(f"${a:04X}" for a in shared),
                               "ids_on_fallback": [i for i in range(9, 46) if entry[i] in shared], "effects": effects}
        (TRACES / f"{game}_sfx_contexts.json").write_text(json.dumps({
            "schema_version": 2, "format": "as <game>_sfx.json, keyed by load stack (oldest-newest) instead of single overlay; only requested ids",
            "contexts": traced}, separators=(",", ":")) + "\n")
        index["games"][game] = {
            "overlay_bytes": size,
            "program_contexts": {p: {"stacks": sorted("-".join(s) for s in stacks[p]), "resident_loads_in_line_order": resident[p], "exit_loads": exits[p]}
                                 for p in sorted(source)},
            "programs_without_context": sorted(p for p in source if not stacks[p]),
            "requests": requests,
        }
        flat = [(c, int(i), e) for c, r in traced.items() for i, e in r["effects"].items()]
        print(game, "requests", len(requests), "| contexts", sorted(traced), "| traced (context, id):", len(flat))
        print("   fallback:", sorted((c, i) for c, i, e in flat if e["fallback"]),
              "| no writes:", sorted((c, i) for c, i, e in flat if not e.get("music") and not e.get("ticks_with_writes")),
              "| music:", sorted((c, i) for c, i, e in flat if e.get("music")),
              "| programs without context:", index["games"][game]["programs_without_context"])
    existing = TRACES / "sfx_request_contexts.json"
    if len(index["games"]) < 2 and existing.exists():
        old = json.loads(existing.read_text())
        if old.get("schema_version") == index["schema_version"]:
            index["games"] = {**old["games"], **index["games"]}
    existing.write_text(json.dumps(index, indent=1) + "\n")


if __name__ == "__main__":
    main()
