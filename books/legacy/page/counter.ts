// Dealing in a house. In the original eight of them turned the whole screen into the shop: its name at the top, what it has and what that costs, your gold at the
// foot, and a ground and a border in colours of its own [154:6000-6020]. Here it fills the picture. Eight trades, eight pairs.
import type { Answer, Question } from '../src/turn.ts';
import { button, h } from './dom.ts';
import { PALETTE } from './screen.ts';
import { listed } from './lists.ts';
import { W } from './words.ts';
/** Ground and border by the machine's colours, from the lines that open each shop. The lettering is light on the dark ones and dark on the light ones. */
export const TRADES: Record<string, { ground: number; edge: number; list?: number; ink: string }> = {
  food: { ground: 11, edge: 11, ink: '#fff' }, weapons: { ground: 9, edge: 2, ink: '#fff' }, armor: { ground: 4, edge: 14, ink: '#1b041b' }, magic: { ground: 14, edge: 4, list: 6, ink: '#fff' }, healer: { ground: 5, edge: 12, ink: '#03240f' }, bank: { ground: 11, edge: 12, ink: '#eeee77' }, buyback: { ground: 10, edge: 2, list: 9, ink: '#2a0505' }, lender: { ground: 11, edge: 0, ink: '#fff' },
};
const css = (n: number) => `#${PALETTE[n].toString(16).padStart(6, '0')}`;
export type Priced = Extract<Question, { ask: 'pick' }>;
/** What the house has, with its prices; each line is an answer. */
export function priceList(q: Priced, give: (a: Answer) => void, asks: string): HTMLElement {
  const priced = q.choices.some((c) => c.price !== undefined); return h('div', { cls: 'list' }, h('p', { cls: 'asks-this' }, asks), priced ? h('p', { cls: 'heads' }, h('span', {}, W.items), h('span', {}, W.prices)) : null, ...listed(q).map((c) => { const b = button(c.label, () => give(c.id), { k: 'pick' + c.id, cls: `ware ${c.none ? 'none' : ''} ${c.id === q.usual && !c.none ? 'usual' : ''}`.trim() }); b.prepend(h('kbd', {}, c.key)); if (c.price !== undefined) b.append(h('b', {}, c.price.toLocaleString('en'))); return b; }));
}
export const titleOf = (shop: { at: string; name: string }) => (shop.at === 'buyback' ? W.counters.buyback(shop.name) : shop.name || W.counters[shop.at as 'bank'] || '');
export function counterCard(shop: { at: string; name: string }, gold: number, inside: HTMLElement): HTMLElement {
  const t = TRADES[shop.at];
  return h('div', { cls: 'house', 'data-trade': shop.at, style: `--ground:${css(t.ground)};--rim:${css(t.edge)};--well:${t.list === undefined ? 'transparent' : css(t.list)};--on:${t.ink}` }, h('h2', {}, titleOf(shop)), inside, h('p', { cls: 'till' }, W.goldIs, ' ', h('b', {}, Math.max(0, Math.floor(gold)).toLocaleString('en'))));
}
