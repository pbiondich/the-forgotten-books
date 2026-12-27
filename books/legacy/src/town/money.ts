// The bank and the lender. 154:5000-5180, 8000-8270.
import type { Game } from '../game.ts';
import { PACK } from '../pack.ts';
import * as R from '../rules.ts';
import type { Turn } from '../turn.ts';
import { canPay, here, leaveCounter, offered, roundGold, serve, tooDear } from './counter.ts';

/** What there is to take in a till: 150 to 240, in tens. 5004 */
export function till(g: Game) { const gold = 150 + R.int(g.dice.rnd() * 10) * 10; g.change('gold', gold); g.say('town.youGet', { gold }); roundGold(g); }
/** 5000 */
export function robBank(g: Game) { serve(g, 'bank'); if (++here(g).taken.bank > 1) return g.say('town.bankEmpty'); till(g); }

/** 5007-5180. MENDED BY PAUL, 26 December 2026: the day is noted as the interest is added, so it is paid once for the days that have passed. The original
 *  notes it only when it tells the balance, and somebody who asks for nothing is paid the same again the next time. */
export function* bank(g: Game): Turn {
  const s = g.s, h = s.hero; g.put('bank', R.withInterest(h.bank, s.days, s.dealings.bankDay)); s.dealings.bankDay = R.int(s.days); serve(g, 'bank'); g.told('town.bank'); g.say('town.services');
  const what = yield* g.pick('town.makeChoice', undefined, [{ id: 0, label: PACK.items[0] }, { id: 1, label: g.text('town.deposit') }, { id: 2, label: g.text('town.withdraw') }, { id: 3, label: g.text('town.inquiry') }], 0); let moved = 0;
  if (!what) { g.say('town.noBanking'); return yield* leaveCounter(g); }
  if (what === 1) { if (h.gold < 1) { g.say('town.nothingToDeposit'); return yield* leaveCounter(g); } moved = yield* g.amount('town.depositHowMuch', undefined, offered(h.gold)); if (!(yield* canPay(g, moved))) return; g.change('gold', -moved); g.change('bank', moved); }
  if (what === 2) { if (h.bank < 1) { g.say('town.nothingToWithdraw'); return yield* leaveCounter(g); } moved = yield* g.amount('town.withdrawHowMuch', { bank: h.bank }, offered(h.bank)); if (moved > h.bank) return yield* tooDear(g); g.change('gold', moved); g.change('bank', -moved); g.say('town.withdrew', { gold: moved }); }
  if (moved) g.sound(25); g.say('town.balance', { bank: h.bank }); yield* leaveCounter(g);
}

/** 8000-8270. You owe one and a half times what you borrow. A part payment takes only four fifths of itself off. */
export function* lender(g: Game): Turn {
  const s = g.s, h = s.hero, o = s.dealings, v = here(g); serve(g, 'lender'); g.told('town.lender'); if (o.loanDue < 0) o.loan = 0; if (!o.loan) return yield* borrow(g);
  g.say('town.youOwe', { gold: o.loan }); s.days = R.int(s.days); const due = s.days >= o.loanDue; let least = 0; if (due) g.say('town.dueNow'); else g.say('town.dueIn', { days: R.int(o.loanDue - s.days) });
  const fourteen = () => { g.say('town.fourteenDays'); o.loanDue = s.days + 14; v.lenderWaits = false; };
  if (due) { if (h.gold < 1) { fourteen(); return yield* leaveCounter(g); } least = R.leastPaid(o.loan, h.gold); }
  let paid = yield* g.amount(due ? 'town.payAtLeast' : 'town.payHowMuch', due ? { least } : undefined, offered(h.gold)); if (!(yield* canPay(g, paid))) return; paid = Math.min(paid, o.loan); g.change('gold', -paid);
  if (paid >= o.loan) { o.loan = 0; o.loanDue = -1; g.sound(25); g.say('town.repaid'); v.lenderWaits = false; return yield* leaveCounter(g); }
  o.loan = R.int(o.loan - paid * 0.8);
  if (!due) { g.sound(25); g.say('town.stillOwe', { gold: o.loan }); if (o.loanDue - s.days > 15) g.say('town.takeYourTime'); }
  else if (paid >= least) { g.sound(25); fourteen(); } else { g.say('town.betterPay'); g.sound(29); }
  yield* leaveCounter(g);
}
function* borrow(g: Game): Turn {
  const s = g.s, o = s.dealings, most = R.mostLent(s.hero.level); g.say('town.happyToLoan'); g.say('town.mayBorrow', { most }); const gold = yield* g.amount('town.borrowHowMuch', undefined, offered(most)); if (gold > most) { g.say('town.tooMuch'); return yield* leaveCounter(g); }
  if (gold) { o.loan = R.owedFor(gold); o.loanDue = R.int(s.days + 120); g.change('gold', gold); } g.say('town.borrowed', { gold }); if (gold) { g.sound(29); g.say('town.willOwe', { gold: o.loan, days: 120 }); } yield* leaveCounter(g);
}
