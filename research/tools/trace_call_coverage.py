"""Enumerate and trace the BASIC sound calls that are not plain SYS $C706,id requests.

  tone calls        SYS Q3,a,b,c,d   (Legacy $C730, Blacksilver $C703)
  two-argument      SYS Q2,parameter,id   ($C700, both games; Legacy's Q2 is preset by the variable image in file 112)
  variable ids      SYS Q1,<expression>
Every call site is listed. A call is traced when its arguments are literals, or when the expression can
only take the values named in DERIVED (with the reason there). Other variable calls are listed under
"open" with their expression; their value ranges were not derived.
Each traced call runs under the first effect-table load stack of each calling program
(sfx_request_contexts.json); streams that differ between stacks are kept apart.
Writes extraction/media/audio-traces/<game>_call_traces.json. Usage: trace_call_coverage.py [legacy|blacksilver]
"""
from __future__ import annotations

import collections
import json
import re
import sys

import trace_sfx as T
from build_file_request_map import EXTRACTION, programs, split_statements
from build_sfx_contexts import memory_for

TRACES = EXTRACTION / "media" / "audio-traces"
ENTRIES = {"legacy": {"two_argument": 0xC700, "tone": 0xC730, "request": 0xC706}, "blacksilver": {"two_argument": 0xC700, "tone": 0xC703, "request": 0xC706}}
# Entry variables that no BASIC line assigns: Legacy's Q1, Q2, Q3 come from the BASIC variable image in file 112
# ($90A1 Q1 = 50950, $90A8 Q2 = 50944, $90AF Q3 = 50992), which program 116 line 1000 restores.
PRESET_NAMES = {("legacy", 0xC700): {"Q2"}, ("legacy", 0xC706): {"Q1"}, ("legacy", 0xC730): {"Q3"}}
# expression -> (argument lists, reason). C64 BASIC comparisons give -1 when true.
DERIVED = {
    ("legacy", "tone", ",240,10-10*(S0<0),1,3"): ([[240, 10, 1, 3], [240, 20, 1, 3]], "(S0<0) is 0 or -1"),
    ("legacy", "tone", ",201-(S3>250),25,2,5"): ([[201, 25, 2, 5], [202, 25, 2, 5]], "(S3>250) is 0 or -1; S3 is READ from line 1045 (935,935,407,108,108,108,435,435)"),
    ("blacksilver", "two_argument", ",TCAND3,5"): ([[p, 5] for p in range(4)], "TC AND 3 is 0..3"),
    ("legacy", "two_argument", ",TCAND3,5"): ([[p, 5] for p in range(4)], "TC AND 3 is 0..3"),
    ("legacy", "two_argument", ",TCAND7,5"): ([[p, 5] for p in range(8)], "TC AND 7 is 0..7"),
}


def call_sites(game):
    source = dict(programs(game))
    found = {kind: collections.defaultdict(list) for kind in ENTRIES[game]}
    for kind, address in ENTRIES[game].items():
        names = {str(address)} | PRESET_NAMES.get((game, address), set()) | {m.group(1) for lines in source.values() for _, s in lines for m in re.finditer(r"([A-Z][A-Z0-9]?)=%d(?!\d)" % address, s)}
        pattern = re.compile(r"SYS(?:%s)((?:,.*)?)$" % "|".join(sorted(names, key=len, reverse=True)))
        for program, lines in source.items():
            for number, text in lines:
                for statement in split_statements(text):
                    match = pattern.search(statement.strip())          # also after THEN
                    if match:
                        found[kind][match.group(1)].append(f"{program}:{number}")
    return found


def main():
    stacks = json.loads((TRACES / "sfx_request_contexts.json").read_text())["games"]
    for game in sys.argv[1:] or ("legacy", "blacksilver"):
        found, traced, calls, open_calls, memory = call_sites(game), {}, [], [], {}
        for kind in ("tone", "two_argument"):
            for text, sites in sorted(found.get(kind, {}).items()):
                literal = re.fullmatch(r"(,\d+)+", text)
                lists, reason = ([[int(v) for v in text[1:].split(",")]], "literal") if literal else DERIVED.get((game, kind, text), (None, None))
                if lists is None:
                    open_calls.append({"kind": kind, "arguments": text[1:], "sites": sites})
                    continue
                names = []
                for arguments in lists:
                    by_stream = {}
                    for site in sites:
                        program_stacks = stacks[game]["program_contexts"][site.split(":")[0]]["stacks"]
                        stack = program_stacks[0] if program_stacks else None
                        if stack is None:
                            continue
                        if stack not in memory:
                            memory[stack] = memory_for(game, tuple(stack.split("-")))
                        pristine, tick = memory[stack]
                        T.ARG_FETCH, T.DELAY = T.locate(pristine)
                        result = T.trace(arguments[-1] if kind == "two_argument" else 0, pristine, tick, entry=ENTRIES[game][kind], arguments=arguments)
                        key = json.dumps(result.get("ticks_with_writes"))
                        by_stream.setdefault(key, (result, stack, []))[2].append(site)
                    for index, (result, stack, where) in enumerate(by_stream.values()):
                        base = ("tone_" + "_".join(map(str, arguments))) if kind == "tone" else f"fx_{arguments[1]:02d}_p{arguments[0]}"
                        name = base + (f"_{stack}" if len(by_stream) > 1 else "")
                        traced[name] = {"name": name, "kind": kind, "entry": f"0x{ENTRIES[game][kind]:04X}", "arguments": arguments, "stack": stack,
                                        "sites": where, "completed": result.get("completed"), "notes": result.get("notes", []),
                                        "ticks_with_writes": result.get("ticks_with_writes") or []}
                        names.append(name)
                calls.append({"kind": kind, "arguments": text[1:], "sites": sites, "values": reason, "traces": names})
        variable_ids = [{"kind": "request", "arguments": text[1:], "sites": sites} for text, sites in sorted(found["request"].items())
                        if not re.fullmatch(r",\d+", text)]
        (TRACES / f"{game}_call_traces.json").write_text(json.dumps({
            "schema_version": 1, "method": __doc__.strip().split("\n", 1)[1].strip(), "calls": calls,
            "open": open_calls, "variable_id_requests": variable_ids, "tones": traced}, separators=(",", ":")) + "\n")
        silent = [n for n, t in traced.items() if not t["ticks_with_writes"]]
        print(game, "| call lists traced", len(calls), "-> streams", len(traced), "| no SID writes:", silent,
              "| open:", [(o["kind"], o["arguments"]) for o in open_calls], "| variable id requests:", [(v["arguments"], len(v["sites"])) for v in variable_ids])


if __name__ == "__main__":
    main()
