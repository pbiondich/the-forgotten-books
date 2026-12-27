"""Render captured C64 SID register writes to a small, deterministic WAV.

This is an intentionally lightweight SID approximation for listening and regression
checks, not a claim of cycle-perfect analog SID emulation.  It implements the three
oscillator waveform/gate/frequency/pulse-width registers and ADSR envelopes.  Register
writes are applied at interrupt-tick boundaries; PAL timer ticks are 1/60 second.
"""
from __future__ import annotations

import argparse
import json
import math
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
TICK_RATE = 60.0
C64_CLOCK = 985248.0


def iter_trace(path: Path):
    data = json.loads(path.read_text())
    if "music" in data:
        yield "music", data["music"]
    elif "tones" in data:
        yield from data["tones"].items()
    elif "overlays" in data:
        for overlay, record in data["overlays"].items():
            for effect_id, effect in record["effects"].items():
                yield f"{overlay}_{effect_id}", effect


def envelope(env, attack, decay, sustain, release, seconds, gated):
    # SID ADSR times are table-driven in hardware.  These standard approximate times
    # preserve the audible shape without introducing a dependency on a SID library.
    times = (0.002, 0.008, 0.016, 0.024, 0.038, 0.056, 0.068, 0.080,
             0.100, 0.250, 0.500, 0.800, 1.000, 3.000, 5.000, 8.000)
    a, d, r = times[attack & 15], times[decay & 15], times[release & 15]
    if gated:
        if seconds < a:
            return seconds / max(a, 1e-9)
        if seconds < a + d:
            return 1.0 - (1.0 - (sustain & 15) / 15.0) * (seconds - a) / max(d, 1e-9)
        return (sustain & 15) / 15.0
    if seconds < a + d:
        return envelope(env, attack, decay, sustain, release, seconds, True)
    return max(0.0, (sustain & 15) / 15.0 * (1.0 - (seconds - a - d) / max(r, 1e-9)))


def render(record, seconds=30.0):
    writes = {tick: values for tick, values in record.get("ticks_with_writes", [])}
    regs = [0] * 25
    phases = [0.0, 0.0, 0.0]
    noise = [0x7FFFF8, 0x7FFFF8, 0x7FFFF8]
    samples = []
    count = int(seconds * RATE)
    tick_samples = RATE / TICK_RATE
    for n in range(count):
        tick = int(n / tick_samples)
        if n == 0 or abs(n - round(tick * tick_samples)) < 1e-7:
            for reg, value in writes.get(tick, []):
                if 0 <= reg < 25:
                    regs[reg] = value
        t = n / RATE
        mixed = 0.0
        for voice in range(3):
            base = voice * 7
            control = regs[base + 4]
            freq = regs[base] | regs[base + 1] << 8
            hz = freq * C64_CLOCK / 16777216.0
            phases[voice] = (phases[voice] + hz / RATE) % 1.0
            phase = phases[voice]
            waveform = (control >> 4) & 15
            if waveform & 8:
                # LFSR approximation, advanced at the oscillator rate.
                bit = ((noise[voice] >> 22) ^ (noise[voice] >> 17)) & 1
                noise[voice] = ((noise[voice] << 1) | bit) & 0x7FFFFF
                value = ((noise[voice] >> 16) & 255) / 127.5 - 1.0
            elif waveform & 4:
                value = 1.0 - 4.0 * abs(phase - 0.5)
            elif waveform & 2:
                value = 2.0 * phase - 1.0
            elif waveform & 1:
                pulse = (regs[base + 2] | (regs[base + 3] & 15) << 8) / 4096.0
                value = 1.0 if phase < pulse else -1.0
            else:
                value = 0.0
            env = envelope(None, regs[base + 5] >> 4, regs[base + 5] & 15,
                           regs[base + 6] >> 4, regs[base + 6] & 15, t,
                           bool(control & 1))
            mixed += value * env
        samples.append(int(max(-1.0, min(1.0, mixed / 3.0)) * 18000))
    return samples


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("trace", type=Path)
    parser.add_argument("--out-dir", type=Path, default=ROOT / "extraction" / "media" / "audio-renders")
    parser.add_argument("--seconds", type=float, default=30.0)
    parser.add_argument("--only", action="append")
    args = parser.parse_args()
    args.out_dir.mkdir(parents=True, exist_ok=True)
    for name, record in iter_trace(args.trace):
        if args.only and name not in args.only:
            continue
        samples = render(record, args.seconds)
        path = args.out_dir / f"{args.trace.stem}_{name}.wav"
        with wave.open(str(path), "wb") as output:
            output.setnchannels(1)
            output.setsampwidth(2)
            output.setframerate(RATE)
            output.writeframes(b"".join(struct.pack("<h", sample) for sample in samples))
        print(path, len(samples), "samples", flush=True)


if __name__ == "__main__":
    main()
