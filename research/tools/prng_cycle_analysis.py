"""Cycle structure of the shared 8-bit PRNG at $03A6 (Legacy file 109, Blacksilver file 10C).

State is ($0393 value, $0394 additive, $0395 countdown). $0396 seeds it with (jiffy low byte, 0, 10).
The first instruction pair is LDA $0393 / ROL A, so the caller's carry flag enters bit 0; the
recurrence is therefore run once with carry-in fixed at 0 and once at 1. Prints JSON.
"""
import collections
import json


def step(state, carry_in):
    value, additive, countdown = state
    a = ((value << 1) | carry_in) & 255          # ROL A
    carry = value >> 7
    a ^= value                                   # EOR $0393
    a, carry = (a >> 1) | (carry << 7), a & 1    # ROR A
    additive = (additive + 1) & 255              # INC $0394
    total = a + additive + carry                 # ADC $0394
    overflow = (~(a ^ additive) & (a ^ total) & 0x80) != 0
    a, carry = total & 255, total >> 8
    if overflow:                                 # BVC / INC $0394
        additive = (additive + 1) & 255
    countdown = (countdown - 1) & 255            # DEC $0395
    if countdown == 0:                           # reload: $0395=13, $0394+=5+carry, DEC again
        additive = (additive + 5 + carry) & 255
        countdown = 12
    return a, additive, countdown


def analyse(carry_in):
    cycles = {}
    for seed in range(256):
        state, seen, index = (seed, 0, 10), {}, 0
        while state not in seen:
            seen[state] = index
            state = step(state, carry_in)
            index += 1
        tail, length = seen[state], index - seen[state]
        outputs, lowest, current = collections.Counter(), state, state
        for _ in range(length):
            outputs[current[0]] += 1
            lowest = min(lowest, current)
            current = step(current, carry_in)
        entry = cycles.setdefault(lowest, {"cycle_length": length, "seeds": 0, "shortest_lead_in": tail,
                                           "longest_lead_in": tail, "distinct_output_bytes": len(outputs),
                                           "most_frequent_byte_count": max(outputs.values())})
        entry["seeds"] += 1
        entry["shortest_lead_in"] = min(entry["shortest_lead_in"], tail)
        entry["longest_lead_in"] = max(entry["longest_lead_in"], tail)
    return sorted(cycles.values(), key=lambda c: c["cycle_length"])


if __name__ == "__main__":
    print(json.dumps({f"carry_in_{c}": analyse(c) for c in (0, 1)}, indent=2))
