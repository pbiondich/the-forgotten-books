// The people of the towns: what a shopkeeper wears, so that the figure behind the counter is the one in the portrait, and the mark over someone who has something to tell. All invented.
import type { Who } from './cast.ts';
import type { State } from './game.ts';
import { pointer } from './rumours.ts';

/** `hue` of the cloth, how strong (`sat`) and how light (`lum`) it is, the colour of the hair if it is not to stay yellow, and what the pale skin is multiplied by. */
export interface Dress { hue: number; sat: number; lum: number; hair: readonly [number, number, number] | null; skin: number }
const GREY = [0.78, 0.78, 0.84] as const, RED = [0.95, 0.4, 0.2] as const, BLACK = [0.27, 0.24, 0.27] as const, WHITE = [1, 0.98, 0.95] as const, BROWN = [0.5, 0.32, 0.2] as const;
/** By the trade of the portrait in cast.ts. Anyone left out is dyed by their place in the town. */
export const TRADE_DRESS: Partial<Record<Who, Dress>> = {
  weapons: { hue: 18, sat: 0.62, lum: 0.62, hair: null, skin: 1 },
  smith: { hue: 25, sat: 0.6, lum: 0.6, hair: BROWN, skin: 0.95 },
  armour: { hue: 215, sat: 0.14, lum: 0.75, hair: BLACK, skin: 0.6 },
  magic: { hue: 2, sat: 1, lum: 0.9, hair: null, skin: 0.72 },
  food: { hue: 212, sat: 0.6, lum: 1, hair: WHITE, skin: 1 },
  travel: { hue: 26, sat: 0.65, lum: 0.75, hair: [0.95, 0.5, 0.25], skin: 1 },
  inn: { hue: 130, sat: 0.55, lum: 0.75, hair: GREY, skin: 1 },
  barber: { hue: 205, sat: 0.35, lum: 1.15, hair: BLACK, skin: 1 },
  tavern: { hue: 125, sat: 0.7, lum: 0.75, hair: RED, skin: 1 },
  bank: { hue: 230, sat: 0.2, lum: 0.4, hair: GREY, skin: 1 },
  healer: { hue: 120, sat: 0.25, lum: 1.15, hair: WHITE, skin: 0.64 },
  dealer: { hue: 348, sat: 0.8, lum: 0.7, hair: BLACK, skin: 0.9 },
};

/** Whether this person still has something to tell the hero. */
export const unheard = (s: State, id: number) => !!s.town && !s.town.hostile && !s.folk?.includes(id) && !!pointer(s, id);
export const anyUnheard = (s: State) => !!s.town && s.town.people.some((p) => p.kind === 'folk' && unheard(s, p.id));
/** A small speech balloon with its point at (x, y); `u` is the width of a square. */
export function balloon(pen: CanvasRenderingContext2D, x: number, y: number, u: number) {
  const w = Math.max(18, u * 0.5), h = w * 0.7, r = h * 0.38, t = y - w * 0.26 - h, l = x - w / 2;
  pen.save(); pen.beginPath(); pen.roundRect(l, t, w, h, r); pen.moveTo(x - w * 0.14, t + h - 1); pen.lineTo(x, y); pen.lineTo(x + w * 0.16, t + h - 1);
  pen.lineJoin = 'round'; pen.strokeStyle = '#1b1430'; pen.lineWidth = Math.max(2, w / 9); pen.stroke(); pen.fillStyle = '#fff6dc'; pen.fill();
  pen.fillStyle = '#3a2a5e'; for (const k of [-1, 0, 1]) { pen.beginPath(); pen.arc(x + k * w * 0.23, t + h / 2, w * 0.075, 0, 7); pen.fill(); } pen.restore();
}
