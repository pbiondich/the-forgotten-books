// The gaming table in the original look: the cards of Blackjack and the stones of Stones of Wisdom, from the original's own pictures. It draws what the state says lies there
// (`table`, which comes with src/contests/), so it lights up by itself when those rules are in. The cards have no suits and no faces, and the dealer's hidden one is a card without
// a number. Flip-Flop's board and the stadium are played by hand and wait for page/contest.ts.
import type { Arts } from './art.ts';
import { letters } from './corridor.ts';
import { WHITE, type Screen } from './screen.ts';

/** As src/state.ts will have it. */
export type Table = { game: 'blackjack'; bet: number; hero: number[]; dealer: (number | null)[] } | { game: 'stones'; hero: number[]; dealer: (number | null)[]; bid: { by: 'hero' | 'dealer'; count: number; value: number } | null } | { game: 'flipflop' | 'stadium' };
export const tableOf = (s: object): Table | null => { const t = (s as { table?: Table | null }).table ?? null; return t && (t.game === 'blackjack' || t.game === 'stones') ? structuredClone(t) : null; };
const CLOTH = 5, CARD = 32, STONE = { w: 40, h: 32 }, HIDDEN = 10;
const total = (cards: number[]) => { const sum = cards.reduce((a, b) => a + b, 0); return cards.includes(1) && sum < 12 ? sum + 10 : sum; };
const middle = (s: Screen, y: number, t: string, c: number) => letters(s, Math.max(0, ((s.w - t.length * 8) >> 4) * 8), y, t, c);
export function tableView(s: Screen, a: Arts, t: Table, name: string) {
  if (t.game === 'blackjack') {
    s.fill(CLOTH); const row = (cards: (number | null)[], y: number) => { const x = (s.w - cards.length * (CARD + 4)) >> 1; cards.forEach((c, i) => s.put(x + i * (CARD + 4), y, a.cards, undefined, { x: (c === null ? HIDDEN : c - 1) * CARD, y: 0, w: CARD, h: CARD })); };
    middle(s, 0, ' DEALER ', WHITE); row(t.dealer, 14); middle(s, 64, ` ${name.toUpperCase()} `, WHITE); row(t.hero, 78); if (t.hero.length) middle(s, 120, ` ${total(t.hero)} `, 7);
  } else if (t.game === 'stones') { s.fill(0); const row = (l: (number | null)[], y: number) => l.forEach((n, i) => s.put(((s.w - l.length * STONE.w) >> 1) + i * STONE.w, y, a.dice, undefined, { x: (n ?? 0) * STONE.w, y: 0, w: STONE.w, h: STONE.h })); row(t.dealer, 8); row(t.hero, 92); if (t.bid) middle(s, 60, `${t.bid.count} X ${t.bid.value}`, 7); }
}
