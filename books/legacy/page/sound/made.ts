// The sounds of the two games played by hand. The original made them outside its sound program: with POKEs in BASIC (16F, 172) and in the games' own machine code
// (files 171 and 173), so there is no SID file of them. Here is what was put into the chip, and when: [sixtieths of a second from the start, register, value].
// The times of the machine code are exact; BASIC's are reckoned, as in src/contests/flipflop.ts.
export type Pokes = [number, number, number][];
const V1 = 0, V2 = 7, V3 = 14, VOLUME = 24, RESONANCE = 23, CUTOFF = 22;
const each = (n: number, f: (i: number) => Pokes): Pokes => Array.from({ length: n }, (_, i) => f(i)).flat();

// ---- Flip-Flop
/** A bumper turns over; the pitch is thrown each time. [171 $51A4-$51BF] */
export const click = (): Pokes => [[0, VOLUME, 4], [0, V1 + 5, 0], [0, V1 + 6, 0x13], [0, V1 + 3, 9], [0, V1 + 1, 16 + 2 * Math.floor(Math.random() * 8)], [0, V1 + 4, 0x41], [1, V1 + 4, 0x40]];
/** A pass of time while you choose: higher from the fourth, highest in the last. [16F:2200-2230] */
export const tick = (pitch: 10 | 12 | 16): Pokes => [[0, VOLUME, 4], [0, V2 + 5, 19], [0, V2 + 6, 247], [0, V2 + 1, pitch], [0, V2 + 4, 33], [14, V2 + 4, 0]];
/** The ball: a whistle that sinks a little at every row, and a knock there. [171 $53A7-$5419, $550C] */
export const ball = (rows: readonly number[], down: number): Pokes => [[0, VOLUME, 4], [0, V2 + 5, 0x25], [0, V2 + 6, 0xf8], [0, V2, 0x66], [0, V2 + 1, 0x66], [0, V2 + 4, 0x11], [0, V3 + 5, 0x35], [0, V3 + 6, 0], [0, V3 + 1, 6], ...rows.flatMap((t, i): Pokes => [[t, V2 + 1, 0x66 - 3 * (i + 1)], [t, V3 + 4, 0x80], [t, V3 + 4, 0x81]]), [down, V2 + 4, 0], [down, V3 + 4, 0]];

// ---- the stadium. Its machine code changes a value at every beat; `beats` is how many there are in a second.
const at = (i: number, beats: number) => (i * 60) / beats;
/** The filter's way for a bolt that sets out. [176, $6A80] */
const SWEEP = [0xcc, 0xd3, 0xfa, 0x90, 0x90, 0x90, 0x90, 0x90, 0x90, 0x0f, 0x16, 0x1d, 0x23, 0x2e, 0x37, 0x43, 0x4e, 0x59, 0x5f, 0x61, 0x62, 0x62, 0x62, 0x62, 0x61, 0x61, 0x5f, 0x5c, 0x54, 0x48, 0x3c, 0x31, 0x26, 0x1b, 0x16, 0x12, 0x0d, 0x0c, 0x0b];
/** [173 $7A74, $7AB5, $7B09, $7B31] */
export const arena: Record<'launched' | 'blocked' | 'shot' | 'hit', (beats: number) => Pokes> = {
  launched: (b) => [[0, VOLUME, 0x2f], [0, V1 + 4, 0x80], [0, RESONANCE, 0xf1], [0, V1 + 5, 0x3a], [0, V1 + 6, 0x0a], [0, V1 + 1, 0x18], [0, V1 + 4, 0x81], ...SWEEP.map((v, i): [number, number, number] => [at(i, b), CUTOFF, v])],
  blocked: (b) => [[0, VOLUME, 0x2f], [0, V2 + 4, 0x10], [0, V2 + 5, 0x49], [0, V2 + 6, 8], [0, V2 + 1, 5], [0, V2 + 4, 0x81], [at(8, b), V2 + 4, 0x15], [at(9, b), V2 + 1, 6], [at(18, b), V2 + 1, 7], [at(27, b), V2 + 1, 8]],
  shot: () => [[0, VOLUME, 0x2f], [0, V2 + 4, 0x80], [0, V2 + 1, 0x48], [0, V2 + 5, 0x28], [0, V2 + 6, 8], [0, V2 + 4, 0x81]],
  hit: () => [[0, VOLUME, 0x2f], [0, V3 + 4, 0x80], [0, V3 + 1, 5], [0, V3 + 5, 0x39], [0, V3 + 6, 9], [0, V3 + 4, 0x81]],
};
const POKE = 0.23;
/** Ten sweeps before a wave; they begin higher at a higher level. [172:5020-5040] */
export const sweeps = (level: number): Pokes => { const steps = 37 + 2 * level, long = steps * POKE; return [[0, VOLUME, 15], [0, V1 + 5, 9], [0, V1 + 6, 0], ...each(10, (n) => [[n * long, V1 + 4, 32], [n * long, V1 + 4, 33], ...each(Math.ceil(steps / 3), (i): Pokes => [[n * long + i * 3 * POKE, V1 + 1, 45 + 2 * level - 3 * i]])]), [10 * long, V1 + 4, 0]]; };
export const sweepsLast = (level: number) => (10 * (37 + 2 * level) * POKE * 1000) / 60;
/** Two low notes when it is over. [172:5210-5240] */
export const done = (): Pokes => [[0, VOLUME, 10], [0, V1 + 5, 9], [0, V1 + 6, 250], [0, V2 + 5, 9], [0, V2 + 6, 250], [0, V1 + 1, 6], [0, V1 + 4, 33], [0, V2 + 1, 9], [0, V2 + 4, 33], [70, V2 + 1, 8], [140, V1 + 4, 32], [140, V2 + 4, 32]];
