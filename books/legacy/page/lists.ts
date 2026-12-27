import { PACK } from '../src/pack.ts';
import { ITEM } from '../src/state.ts';
import type { Question } from '../src/turn.ts';
/** A list as it is offered: whatever means "nothing" goes by 0 and stands last, the rest by 1 and on. */
export function listed(q: Extract<Question, { ask: 'pick' }>) { const none = (c: { id: number; label: string; price?: number }) => c.price === undefined && (c.label === PACK.items[ITEM.nothing] || /^(Neither|Nothing)$/i.test(c.label)); const digits = q.choices.every((c) => /^\d$/.test(c.label)); let n = 0; const all = q.choices.map((c) => ({ ...c, none: none(c), key: '' })); for (const c of all) if (digits) c.key = c.label; /* a number answers to itself */ else if (!c.none) c.key = ++n < 10 ? String(n) : ''; else c.key = '0'; return [...all.filter((c) => !c.none), ...all.filter((c) => c.none)]; }
