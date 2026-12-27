// The Commodore 64's own number generators, bit for bit: BASIC's RND, and the small one the original's machine code brings along.
// Paul's decision (docs/decisions.md): everything outside the gaming houses goes by them. test/commodore.test.ts holds each to the
// code it was taken from. Nothing here keeps anything: where a generator stands is a few numbers that are handed in and given back.

/** Where BASIC's generator stands [$8B to $8F]: a number of the Commodore's, as its exponent (128 is a half to 1, 0 is nought) and its 32 bits, the first of them always 1. */
export type Seed = readonly [exponent: number, bits: number];
export const valueOf = ([e, m]: Seed) => (e ? m * 2 ** (e - 160) : 0);
/** What stands there when the machine is switched on [$E3BA]. */
export const SWITCHED_ON: Seed = [0x80, 0xcfc75258];
const MULTIPLIER = [0x98, 0xb5, 0x44, 0x7a, 0x00] as const, ADDEND: Seed = [0x68, 0xa8b14600]; // 11879546 and 3.92767774E-8 [$E08D, $E092]
const WORD = 2 ** 32, LONG = 2 ** 40; // 32 bits, and with the byte below them [$70] that sums are carried to

/** RND of anything above 0: the seed times one number and another added, the four bytes turned round, and that is the number and the next seed [$E0BE]. */
export function next(seed: Seed): Seed { return turned(plus(times(seed))); }
/** RND of a number below 0: that number's own bits turned round, whatever went before [$E0D3]. For whole numbers above 0, given without the sign. */
export function startedBy(n: number): Seed { let e = 160, m = n; while (m && m < WORD / 2) { m *= 2; e--; } return turned([m ? e : 0, m, 0]); }
/** RND(0): the count of a timer that runs down once a cycle, low byte first in the number and high byte third. The clock that would give the other two [$DC08,
 *  $DC09] stands still unless a program starts it, and this one does not. The high byte is read ten cycles after the low one [$E09E]. */
export function fromTimer(count: number): Seed { const later = (count + TIMER - 10) % TIMER; return settled(0, (count & 255) * 0x1000000 + (later >> 8) * 256); }
/** So many counts the timer goes through, over and over: a sixtieth of a second in America [$FDDD: $4295]. */
export const TIMER = 0x4296;

type Sum = readonly [exponent: number, bits: number, below: number];
function turned([e, m]: Sum): Seed { return settled(e, (((m & 255) << 24) | ((m & 0xff00) << 8) | ((m >>> 8) & 0xff00) | (m >>> 24)) >>> 0); }
/** The old exponent becomes the bits below the new number, which is then moved up until its first bit is 1, and rounded [$E0E3]. */
function settled(below: number, m: number): Seed { const [e, bits, rest] = raised(0x80, m, below); if (!e || rest < 128) return [e, bits]; return bits + 1 === WORD ? [e + 1, WORD / 2] : [e, bits + 1]; }
/** Move a number up until its first bit is 1 [$B8D7]. */
function raised(e: number, m: number, below: number): Sum { let all = m * 256 + below; if (!m && !below) return [0, 0, 0]; let up = 0; while (all < LONG / 2) { all *= 2; up++; } return up >= 32 && !m && all === 0 ? [0, 0, 0] : up >= e ? [0, 0, 0] : [e - up, Math.floor(all / 256), all % 256]; }

/** The Commodore's multiplication [$BA28], with its slip: bytes that are 0 are passed over by moving the sum a whole byte, and the second of two in a row moves it a bit too far. */
function times([e, m]: Seed): Sum {
  if (!e) return [0, 0, 0]; const by = MULTIPLIER[1] * 0x1000000 + MULTIPLIER[2] * 0x10000 + MULTIPLIER[3] * 256; let sum = 0, below = 0, passed = e + MULTIPLIER[0] >= 256; // whether the byte before was passed over: its carry is clear then
  for (const byte of [0, m & 255, (m >>> 8) & 255, (m >>> 16) & 255, m >>> 24]) {
    if (!byte) { below = sum % 256; sum = Math.floor(sum / 256); if (passed) sum = Math.floor(sum / 2); passed = true; continue; }
    for (let bit = 1; bit < 256; bit *= 2) { if (byte & bit) sum += by; below = (sum % 2) * 128 + (below >> 1); sum = Math.floor(sum / 2); } passed = false;
  }
  return raised(e + MULTIPLIER[0] - 128, sum, below);
}
/** And its addition [$B867]: the smaller number is moved down, and what falls off the end is lost. */
function plus([e, m, below]: Sum): Sum {
  if (!e) return [...ADDEND, 0]; const [ae, am] = ADDEND, apart = Math.abs(e - ae), long = m * 256 + below, down = (n: number) => Math.floor(n / 2 ** apart);
  let all = e >= ae ? long + down(am * 256) : down(long) + am * 256, to = Math.max(e, ae); if (!apart) all++; // two of one size: a carry is left over from finding that out
  if (all >= LONG) { all = Math.floor(all / 2); to++; } return [to, Math.floor(all / 256), all % 256];
}

/** Where the machine code's generator stands [$0393 to $0395]: the last number, one that goes up by about one each time, and a count of 13; and the carry it left. */
export type Small = readonly [last: number, adds: number, countdown: number, carry: number];
/** What the original does before it stocks a town's shelves and when it counts the people of a place: begin again from the low byte of the clock [$0396]. */
export const smallFrom = (clock: number, carry = 0): Small => [clock & 255, 0, 10, carry];
/** The next number, 0 to 255, is the first of what is given back [$03A6]. `carry` is the processor's carry as the routine that asks has left it: it goes into the sum, so the same
 *  start gives different numbers to different askers. */
export function smallNext([last, adds, countdown]: Small, carry: number): Small {
  let a = ((last << 1) | carry) & 255; a ^= last; let c = a & 1; a = (a >> 1) | ((last >> 7) << 7); adds = (adds + 1) & 255;
  const sum = a + adds + c, over = ~(a ^ adds) & (a ^ sum) & 128; c = sum >> 8; a = sum & 255; if (over) adds = (adds + 1) & 255;
  countdown = (countdown - 1) & 255; if (!countdown) { const up = adds + 5 + c; adds = up & 255; c = up >> 8; countdown = 12; } return [a, adds, countdown, c];
}
