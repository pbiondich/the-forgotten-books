// The gaming table in the original look: the cards of Blackjack and the stones of Stones of Wisdom, from the original's own pictures. It draws what the state says lies there
// (`table`, in src/state.ts). The cards have no suits and no faces, and the dealer's hidden one is a card without
// a number. Flip-Flop's board and the stadium are played by hand: page/contest.ts runs them and page/boards.ts draws them.
import type { State, Table } from '../src/state.ts';
import type { Arts } from './art.ts';
import { letters } from './corridor.ts';
import { WHITE, type Screen } from './screen.ts';

export type { Table };
export const tableOf = (s: State): Table | null => (s.table ? structuredClone(s.table) : null);
const CLOTH = 5, CARD = 32, STONE = { w: 40, h: 32 }, HIDDEN = 10;
const total = (cards: number[]) => { const sum = cards.reduce((a, b) => a + b, 0); return cards.includes(1) && sum < 12 ? sum + 10 : sum; };
/** Where the original lays a hand: from the left, under its owner's name, so that no card moves when another comes [16D:310-355, 910]. */
const HAND = 16, PITCH = 36;
const middle = (s: Screen, y: number, t: string, c: number) => letters(s, Math.max(0, ((s.w - t.length * 8) >> 4) * 8), y, t, c);
export function tableView(s: Screen, a: Arts, t: Table, name: string) {
  if (t.game === 'blackjack') {
    s.fill(CLOTH); const row = (cards: (number | null)[], y: number) => { cards.forEach((c, i) => s.put(HAND + i * PITCH, y, a.cards, undefined, { x: (c === null ? HIDDEN : c - 1) * CARD, y: 0, w: CARD, h: CARD })); };
    letters(s, HAND, 8, 'DEALER', WHITE, CLOTH); row(t.dealer, 24); letters(s, HAND, 72, name.toUpperCase(), WHITE, CLOTH); row(t.hero, 88); if (t.hero.length) letters(s, HAND, 124, `TOTAL = ${total(t.hero)}`, WHITE, CLOTH);
  } else if (t.game === 'stones') { s.fill(0); const row = (l: (number | null)[], y: number) => l.forEach((n, i) => s.put(((s.w - l.length * STONE.w) >> 1) + i * STONE.w, y, a.dice, undefined, { x: (n ?? 0) * STONE.w, y: 0, w: STONE.w, h: STONE.h })); row(t.dealer, 8); row(t.hero, 92); if (t.bid) middle(s, 60, `${t.bid.count} X ${t.bid.value}`, 7); }
}
