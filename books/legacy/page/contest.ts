// STAND-IN for the two games that are played by hand, Flip-Flop and the stadium (docs/port-map.md, "Contests played by hand"). Until their boards are drawn the
// hero gets up from the table: an answer that lets time run out. Their rules are in src/contests/ as soon as that branch is in.
import type { Game } from '../src/game.ts';
import type { Answer, Question } from '../src/turn.ts';
import { button, h } from './dom.ts';
import { W } from './words.ts';
export function ask(q: Extract<Question, { ask: 'contest' }>, _g: Game, give: (a: Answer) => void): HTMLElement {
  const answer: Record<string, number> = q.contest === 'flipflop' ? { ticks: 0, bucket: 6 } : { hits: 0 }; return h('div', { cls: 'asks' }, h('h2', {}, W.contest.title), h('p', {}, W.contest.text), button(W.contest.go, () => give(answer), { cls: 'main', k: 'getup' }));
}
