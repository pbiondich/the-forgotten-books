"""Trace the sound requests that tools/trace_sfx.py leaves out, from extraction/files only.

1. Four-parameter tones: every BASIC call of the tone entry whose four arguments are literals
   (Legacy Q3=$C730, Blacksilver Q3=$C703 and SYS50947). The tone plays through effect 22 of whichever
   effect-table overlay is loaded, so each call is traced under every overlay and identical results are merged.
2. Parameter-dependent effects: the two-argument entry SYS $C700,parameter,id stores the parameter in the
   byte the overlay effects 1..8 read. Parameters 1..7 are traced and kept only where the SID stream
   differs from parameter 0 (already in <game>_sfx.json).
Writes extraction/media/audio-traces/<game>_tones.json (Legacy only: the Blacksilver file comes from
tools/trace_audio.py) and <game>_sfx_parameters.json.
"""
from __future__ import annotations

import collections
import json
import re
import sys

import trace_sfx as T
from build_file_request_map import EXTRACTION, programs

TONE_ENTRY = {"legacy": 0xC730, "blacksilver": 0xC703}
TWO_ARGUMENT_ENTRY = 0xC700
SWEEP_LIMIT = 300_000


def tone_calls(game):
    """(program, line, [a, b, c, d]) for tone calls whose four arguments are all literal."""
    found = collections.OrderedDict()
    for program, lines in programs(game):
        names = {m.group(1) for _, src in lines for m in re.finditer(r"(Q[0-9]?)=%d(?!\d)" % TONE_ENTRY[game], src)}
        pattern = r"SYS(?:%s)((?:,\d+){4})(?=:|$)" % "|".join(sorted(names | {str(TONE_ENTRY[game])}))
        for number, src in lines:
            for match in re.finditer(pattern, src):
                arguments = tuple(int(v) for v in match.group(1)[1:].split(","))
                found.setdefault(arguments, []).append(f"{program}:{number}")
    return found


def prepare(game, overlay_id):
    pristine = T.load_memory(game, overlay_id)
    T.ARG_FETCH, T.DELAY = T.locate(pristine)
    T.DELAY_PASS = T.measure_delay_pass(pristine)
    return pristine, T.find_tick(pristine)


def main():
    game = sys.argv[1] if len(sys.argv) > 1 else "legacy"
    out = EXTRACTION / "media" / "audio-traces"
    overlay_ids = T.overlays(game)
    if game == "legacy":
        tones = {}
        for arguments, callers in tone_calls(game).items():
            variants = {}
            for overlay_id in overlay_ids:
                pristine, tick = prepare(game, overlay_id)
                result = T.trace(0, pristine, tick, entry=TONE_ENTRY[game], arguments=arguments)
                key = json.dumps(result.get("ticks_with_writes"))
                variants.setdefault(key, {"overlays": [], "result": result})["overlays"].append(overlay_id)
            for index, variant in enumerate(variants.values()):
                name = "tone_" + "_".join(map(str, arguments)) + (f"_v{index + 1}" if len(variants) > 1 else "")
                record = variant["result"]
                record.pop("id", None)
                tones[name] = {"name": name, "arguments": list(arguments), "entry": f"0x{TONE_ENTRY[game]:04X}",
                               "basic_callers": callers, "overlays": variant["overlays"], **record}
        (out / f"{game}_tones.json").write_text(json.dumps({
            "schema_version": 1, "entry": f"SYS ${TONE_ENTRY[game]:04X},a,b,c,d (BASIC Q3); only calls with four literal arguments are traced",
            "tick_rate": "one tick per interrupt, as in legacy_sfx.json", "tones": tones}, separators=(",", ":")) + "\n")
        print(game, "tone calls", len(tone_calls(game)), "traces", len(tones),
              "silent", [n for n, t in tones.items() if not t.get("ticks_with_writes")],
              "not completed", [n for n, t in tones.items() if not t.get("completed")])
    sweep, kept, same, halted = {}, 0, 0, 0
    for overlay_id in overlay_ids:
        pristine, tick = prepare(game, overlay_id)
        effects = {}
        for sound_id in range(1, 9):
            base = T.trace(sound_id, pristine, tick, entry=TWO_ARGUMENT_ENTRY, arguments=[0, sound_id], limit=SWEEP_LIMIT)
            per_parameter = {}
            for parameter in range(1, 8):
                result = T.trace(sound_id, pristine, tick, entry=TWO_ARGUMENT_ENTRY, arguments=[parameter, sound_id], limit=SWEEP_LIMIT)
                if "stopped" in result:
                    halted += 1
                if result.get("ticks_with_writes") == base.get("ticks_with_writes") and result.get("completed") == base.get("completed"):
                    per_parameter[str(parameter)] = {"same_as_parameter_0": True}; same += 1
                else:
                    per_parameter[str(parameter)] = result; kept += 1
            effects[str(sound_id)] = {"parameter_0": {k: base.get(k) for k in ("completed", "last_write_tick", "stopped")},
                                      "parameters": per_parameter}
        sweep[overlay_id] = effects
    (out / f"{game}_sfx_parameters.json").write_text(json.dumps({
        "schema_version": 1, "entry": "SYS $C700,parameter,id (two-argument effect request)",
        "scope": "effects 1..8 (started through the overlay's own jump table), parameters 1..7",
        "format": "as <game>_sfx.json; an entry is {same_as_parameter_0: true} when the SID stream is unchanged",
        "limit": f"{SWEEP_LIMIT} CPU cycles per call or tick; 'stopped' marks combinations that do not return",
        "overlays": sweep}, separators=(",", ":")) + "\n")
    print(game, "parameter sweep: differ from parameter 0:", kept, "| same:", same, "| did not return:", halted)


if __name__ == "__main__":
    main()
