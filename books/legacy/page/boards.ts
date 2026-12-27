// The two games played by hand, as the original draws them: the board of Flip-Flop (files 170 and 171) and the stadium (173 and 176). Only drawing; page/contest.ts
// runs them. test/page-games.test.ts holds the ball's way and the board to the original's machine code.
import { AT_ROW, FALL } from '../src/contests/flipflop.ts';
import type { Arrow, Bolt } from '../src/contests/stadium.ts';
import type { Arts } from './art.ts';
import { letters } from './corridor.ts';
import { WHITE, YELLOW, type Art, type Screen } from './screen.ts';

/** Where things lie on the sheet `games`, which tools/page/views.py writes. */
export const GAMES = {
  board: { x: 0, y: 0, w: 320, h: 160 }, arena: { x: 0, y: 160, w: 320, h: 200 }, /** left, right, and either as it has just turned */ bumper: (n: number) => ({ x: n * 16, y: 360, w: 16, h: 8 }), ball: { x: 64, y: 360, w: 24, h: 21 },
  number: (n: number) => ({ x: 96 + (n - 1) * 16, y: 360, w: 16, h: 16 }), red: { x: 200, y: 360, w: 40, h: 8 }, hero: (weapon: boolean, face: number) => ({ x: (face + (weapon ? 4 : 0)) * 16, y: 384, w: 16, h: 24 }), shape: (n: number) => ({ x: (n % 13) * 24, y: 416 + Math.floor(n / 13) * 24, w: 24, h: 21 }),
};

/** What stands on the board just now. `turned` is the bumper that has just gone over, white for a sixtieth of a second. `number` and `red` are what has been chosen, null before that. */
export interface BoardNow { bumpers: readonly boolean[]; turned: number | null; ball: { x: number; y: number } | null; gold: number; bet: number; number: number | null; red: boolean | null }
export const BOARD = { w: 320, h: 160 }, ARENA = { w: 320, h: 200 };
/** The column and row of each bumper on the old screen. [171 $5112] */
export const COLUMN = [23, 21, 26, 18, 23, 28, 16, 21, 26, 31, 13, 18, 23, 28, 33, 11, 16, 21, 26, 31, 36, 13, 18, 23, 28, 33, 11, 16, 21, 26, 31, 36], ROW = [1, 3, 3, 5, 5, 5, 7, 7, 7, 7, 9, 9, 9, 9, 9, 11, 11, 11, 11, 11, 11, 13, 13, 13, 13, 13, 15, 15, 15, 15, 15, 15];
const at = (s: Screen, a: Art, x: number, y: number, from: { x: number; y: number; w: number; h: number }) => s.put(x, y, a, undefined, from);
/** A number in its window, about the middle as the original reckons it. [16F:200] */
const number = (s: Screen, y: number, n: number) => { const t = String(Math.floor(n)); letters(s, (Math.floor(4 - (t.length + 1) / 2) + 1) * 8, y, t, YELLOW); };
export function boardView(s: Screen, a: Arts, b: BoardNow) {
  at(s, a.games, 0, 0, GAMES.board); b.bumpers.forEach((right, i) => at(s, a.games, COLUMN[i] * 8, ROW[i] * 8, GAMES.bumper(+right + (b.turned === i ? 2 : 0))));
  number(s, 32, b.gold); if (b.bet) number(s, 64, b.bet); if (b.number) at(s, a.games, 24, 96, GAMES.number(b.number)); if (b.red) at(s, a.games, 16, 136, GAMES.red); else if (b.red === false) letters(s, 16, 136, 'WHITE', WHITE);
  if (b.ball) at(s, a.games, b.ball.x, b.ball.y, GAMES.ball);
}
/** Which bucket lies under a dot of the board, or none. */
export const bucketAt = (x: number, y: number) => (y < 124 || x < 72 || x >= 312 ? null : [6, 5, 4, 3, 2, 1, 1, 2, 3, 4, 5, 6][Math.floor((x - 72) / 20)]);

/** When the ball is at each row, and in its bucket, a little before it is down. The rules say when, and the picture goes by them. */
const WHEN = [...AT_ROW, FALL * 0.98], LEFT = [-16, -24, -16, -24, -16, -24, -16, -8], RIGHT = [24, 16, 24, 16, 24, 16, 24, 11];
/** Where the ball is so many ticks after it was let go, as its picture is laid down. It falls evenly and goes straight from row to row. [171 $5445, $54AC] */
export function ballAt(way: readonly number[], t: number) { let x = 175; for (let r = 0; r < 8 && t > WHEN[r]; r++) x += (way[r] ? RIGHT : LEFT)[r] * Math.min(1, (t - WHEN[r]) / (WHEN[r + 1] - WHEN[r])); return { x: Math.round(x), y: 1 + Math.min(135, Math.floor((t * 136) / FALL)) }; }

export interface ArenaNow { weapon: boolean; facing: number; bolts: readonly (Bolt | null)[]; arrows: readonly (Arrow | null)[]; waiting: number; hits: number; /** What stands in the middle before it begins. */ title: string | null }
export function arenaView(s: Screen, a: Arts, v: ArenaNow) {
  at(s, a.games, 0, 0, GAMES.arena); letters(s, 160, 8, String(v.waiting).padStart(2), WHITE); letters(s, 240, 8, String(v.hits), WHITE);
  if (v.title) letters(s, Math.round((320 - v.title.length * 8) / 16) * 8, 64, v.title.toUpperCase().replace('–', '-'), YELLOW); at(s, a.games, 152, 88, GAMES.hero(v.weapon, v.facing));
  for (const o of [...v.arrows, ...v.bolts]) if (o) at(s, a.games, (o.x >> 8) - 24, (o.y >> 8) - 50, GAMES.shape(o.shape));
}
