// The hero as Paul approved him, for the satchel. The flat original look keeps the original's white figure; the solid world to come takes its figures from the same sheet.
// SEAM: his look is to change with his armour, one for each of the five (docs/decisions.md). When those pictures are in web/art/figures.json, name them here and nowhere else.
import figures from '../web/art/figures.json' with { type: 'json' };
import type { State } from '../src/state.ts';
import { h } from './dom.ts';
type Look = keyof typeof figures.figures;
/** By the armour's number, 9 Studded Hide to 13 Mythan Plate; 0 is none. */
const LOOKS: Record<number, Look> = {};
export const lookOf = (s: State): Look => LOOKS[s.armor.kind] ?? 'hero-front-standing';
export function portrait(s: State): HTMLElement { const f = figures.figures[lookOf(s)], n = f.square, x = n % figures.columns, y = Math.floor(n / figures.columns), z = 2, c = figures.cell, across = Math.min(figures.columns, Object.keys(figures.figures).length); return h('div', { cls: 'portrait', role: 'img', 'aria-label': s.name, style: `width:${c * z}px;height:${c * z}px;background-size:${across * c * z}px auto;background-position:${-x * c * z}px ${-y * c * z}px` }); }
