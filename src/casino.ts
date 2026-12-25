// The casino: a window of its own over the game, with a table for Blackjack, Wizard's Squares and High-Low.
// The rules, odds and payments are the original's (src/rules.ts), except that Blackjack has doubling, splitting and a true blackjack; the table, the cards' looks and what the dealer says are invented.
// ui.ts opens it and settles the bets. Every hand is dealt from the one deck the saved game keeps, as in the original.
import * as R from './rules.ts';
import { ball, cardBack, cardFace, chipPile, chipTop, coin, nameOf, warm } from './cardart.ts';
import type { Fx } from './sound.ts';

/** The sounds the tables make: [effect, pitch, loudness]. Swap a name here to change one everywhere. */
const SOUNDS = {
  deal: ['card', 1, 1], flip: ['card.flip', 1, 1], shuffle: ['card.shuffle', 1, 1], chip: ['chip', 1, 1], clear: ['chips.lost', 1.1, 0.7], hop: ['ball', 1, 1], land: ['ball.rest', 1, 1],
  win: ['payout', 1, 1], jackpot: ['payout.big', 1, 1], lose: ['chips.lost', 1, 1], tie: ['chip', 0.85, 1], no: ['deny', 1, 1],
} satisfies Record<string, [Fx, number, number]>;
type Noise = keyof typeof SOUNDS;
type Kid = Node | string | null | false | undefined;
export interface House {
  h(tag: string, props?: Record<string, any>, ...kids: Kid[]): HTMLElement;
  gold(): number; draw(): number; left(): number; rand: () => number;
  /** pay or take the bet, and save */ settle(bet: number, times: number): void;
  dealer(): HTMLElement; fx(name: Fx, o: { pitch?: number; gain?: number; delay?: number; echo?: number }): void; turned(open: boolean): void; calm: boolean; icon(name: string): Node;
  buzz(strong: number, ms: number): void;
}
export const GAMES = ['Blackjack', "Wizard’s Squares", 'High-Low'], TEASE = ['A true blackjack pays double', 'Guess where the ball lands', 'Higher or lower than an 8?'];
const COL = [1, 3, 0, 1, 2, 3, 4, 1, 3, 0, 1, 2, 3, 4, 1, 3], ROW = [0, 0, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 3, 3, 4, 4], CELL = 20;
const pick = <T>(a: readonly T[]) => a[(Math.random() * a.length) | 0];
const SAY = {
  hello: ['“Take a seat. The cards are warm.”', '“Fair games, fast payouts.”', '“Fortune likes a full purse.”'], broke: ['“No gold, no game.”'], busy: ['“Finish this one first, friend.”'],
  win: ['“Well played.”', '“The house pays, grudgingly.”', '“Lucky hands today.”'], big: ['“By the wizard’s beard!”', '“You’re going to ruin me!”'], lose: ['“Better luck next hand.”', '“The house appreciates your generosity.”', '“So close, yet still mine.”'], tie: ['“A push. Nobody’s gold moves.”'], your: ['“Another card?”', '“Draw or stand?”'], roll: ['“Round it goes.”', '“Hands off the ball.”'], shuffle: ['“A fresh shuffle.”'], bust: ['“Bust! Too many.”'],
};

interface Hand { cards: number[]; bet: number; done: boolean; box: HTMLElement }
export class Casino {
  readonly el: HTMLElement; open = false; game = 0; private games = 7; private name = ''; private bet = 10; private busy = false; private run = 0; /** when the last hand was settled */ private ended = -1e9;
  private hand: { hands: Hand[]; now: number; dealer: number[]; hole: boolean } | null = null; private seen: number[] = []; private spot = -1; /* none until one is chosen */ private quick = false; private spins = 0; private began = 0; private shown = 0; private counting = 0;
  private felt!: HTMLElement; private rail!: HTMLElement; private purse!: HTMLElement; private says!: HTMLElement; private banner!: HTMLElement; private back: HTMLCanvasElement | null = null;
  constructor(private o: House) { this.el = o.h('div', { id: 'casino', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Casino', hidden: true }); document.body.append(this.el); this.el.addEventListener('click', (e) => { if (e.target === this.el) this.leave(); else if (this.busy && this.game === 1 && performance.now() - this.began > 200) this.quick = true; /* but not the click that set it rolling */ }); }

  show(name: string, games: number, game: number) { warm(); this.name = name; this.games = games; this.game = game; this.hand = null; this.busy = false; this.seen = []; this.run++; this.shown = this.o.gold(); this.open = true; this.el.hidden = false; this.o.turned(true); this.lay(); if (!this.o.calm) this.el.firstElementChild!.animate([{ opacity: 0, transform: 'translateY(18px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' }); }
  /** A hand in play has gold on it, so it must be finished first. */
  leave() { if (!this.open) return; if (this.busy || this.hand) { this.nope(); this.talk(pick(SAY.busy)); return; } this.hide(); }
  hide() { if (!this.open) return; this.run++; this.open = false; this.hand = null; this.busy = false; this.el.hidden = true; this.el.replaceChildren(); this.o.turned(false); }
  turn(by: number) { const all = [0, 1, 2].filter((i) => this.games >> i & 1); this.sit(all[(all.indexOf(this.game) + by + all.length) % all.length]); }
  private sit(i: number) { if (i === this.game) return; if (this.busy || this.hand) { this.nope(); this.talk(pick(SAY.busy)); return; } this.game = i; this.o.fx('page', {}); this.lay(); }

  // ---- the room ------------------------------------------------------------
  private lay() {
    const { h } = this.o, tabs = [0, 1, 2].filter((i) => this.games >> i & 1);
    this.purse = h('b', {}, this.shown.toLocaleString('en')); this.says = h('p', { cls: 'cz-says' }); this.banner = h('div', { cls: 'cz-banner', role: 'status' }); this.felt = h('div', { cls: 'cz-felt' }); this.rail = h('div', { cls: 'cz-rail', 'data-up': this.game === 1 ? '.cz-sq.pick' : null });
    const shut = h('button', { cls: 'btn shut', type: 'button', 'aria-label': 'Leave the table', 'data-k': 'cz-shut', on: () => this.leave() }, this.o.icon('close'));
    this.el.replaceChildren(h('div', { cls: 'cz-window', 'data-game': this.game }, h('header', {}, h('h2', {}, this.name), tabs.length > 1 ? h('div', { cls: 'cz-tabs', role: 'tablist', 'aria-label': 'Tables' }, ...tabs.map((i) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(i === this.game), 'data-k': 'cz-tab' + i, on: () => this.sit(i) }, GAMES[i]))) : h('span', { cls: 'cz-only' }, GAMES[this.game]), h('div', { cls: 'cz-purse' }, coin(), this.purse, h('span', { cls: 'cz-hush' }, ' gold')), shut), this.felt, this.rail));
    const dealer = h('div', { cls: 'cz-dealer' }, h('div', { cls: 'keeper' }, this.o.dealer()), this.says);
    if (this.game === 0) this.felt.append(dealer, h('div', { cls: 'cz-deck' }, this.card(null), this.card(null), this.card(null)), this.side('dealer', 'Dealer'), h('div', { cls: 'cz-mid' }, h('p', { cls: 'cz-law' }, 'Blackjack pays two to one', h('small', {}, 'An ace with a 10 or face card. Drawing five cards without busting wins too.')), this.banner), h('div', { cls: 'cz-mine' }, this.side('me', 'You')));
    else if (this.game === 1) this.felt.append(dealer, this.board(), h('div', { cls: 'cz-key' }, h('p', {}, h('i', { cls: 'pick' }), 'Your square pays six to one'), h('p', {}, h('i', { cls: 'near' }), 'Adjacent squares pay three to one'), this.banner));
    else this.felt.append(dealer, h('div', { cls: 'cz-draw' }, h('div', { cls: 'cz-deck' }, this.card(null), this.card(null), this.card(null)), h('div', { cls: 'cz-slot' })), h('div', { cls: 'cz-mid' }, h('p', { cls: 'cz-law' }, 'Will the next card be higher or lower than an 8?', h('small', {}, 'A right guess pays one to one. An 8 is a tie.')), this.banner), h('div', { cls: 'cz-seen' }));
    this.talk(this.o.gold() ? pick(SAY.hello) : SAY.broke[0]); this.trail(); this.foot(); this.lead();
  }
  private side(k: string, name: string) { const { h } = this.o; return h('div', { cls: `cz-side ${k}` }, h('div', { cls: 'cz-hand', role: 'group', 'aria-label': `${name === 'You' ? 'Your' : 'The dealer’s'} cards` }), h('div', { cls: 'cz-sum' }, h('span', {}, name), h('b', {}), h('em', {}))); }
  /** The buttons along the foot: the bet on the left, what to do on the right. */
  private foot() {
    const { h } = this.o, g = this.o.gold(), live = !!this.hand || this.busy, key = (document.activeElement as HTMLElement | null)?.dataset?.k; this.bet = Math.min(this.bet, g, R.MAX_BET);
    const act = (label: string, k: string, on: () => void, key = '', cls = 'main', no = '') => h('button', { type: 'button', cls: `btn ${cls}`, 'data-k': 'cz-' + k, 'aria-disabled': this.busy || no || (!this.hand && !this.bet) ? 'true' : null, on: () => { if (this.busy || (k === 'go' && !this.game && performance.now() - this.ended < 450) /* one Draw too many must not deal, and bet, a new hand */) return; if (no) { this.nope(); this.talk(no); return; } if (!this.hand && !this.bet) { this.nope(); this.talk(g ? '“Put some gold on the table first.”' : SAY.broke[0]); return; } on(); } }, label, key ? h('kbd', { 'aria-hidden': 'true' }, key) : null);
    const most = Math.min(g, R.MAX_BET), can = (n: number) => !live && this.bet + n <= most, put = (n: number, k: string) => () => { if (live) { this.nope(); return; } if (n > 0 && !can(n)) { this.nope(); this.talk(g > R.MAX_BET ? '“Whoa there! 1,000 gold is the house limit.”' : g ? '“You’re betting gold you don’t have.”' : SAY.broke[0]); return; } this.bet = n < 0 ? 0 : this.bet + n; this.noise(n < 0 ? 'clear' : 'chip'); this.foot(); this.mark(k); };
    const chips = this.chips().map((n, i) => { const k = 'cz-chip' + i, b = h('button', { type: 'button', cls: 'cz-chip', 'data-k': k, 'data-n': n, 'aria-label': n === 1000 ? '1k: add 1000 to your bet' : `Add ${n} to your bet`, 'aria-disabled': can(n) ? null : 'true', on: put(n, k) }, chipTop(n), h('span', {}, n === 1000 ? '1k' : String(n))); return b; });
    const small = (label: string, k: string, n: number) => h('button', { type: 'button', cls: 'btn', 'data-k': k, 'aria-disabled': live || !g ? 'true' : null, on: put(n, k) }, label);
    const acts = this.game === 0 ? (this.hand ? [act('Draw', 'hit', () => void this.hit(), 'D'), act('Stand', 'stand', () => void this.stand(), 'S', ''), act('Double', 'double', () => void this.double(), 'B', '', this.cannot('double')), act('Split', 'split', () => void this.split(), 'P', '', this.cannot('split'))] : [act('Deal', 'go', () => void this.deal(), 'D')])
      : this.game === 1 ? [act(this.busy ? 'Rolling…' : 'Roll the ball', 'go', () => void this.roll(), 'R', 'main', this.spot < 0 ? '“Choose a square first.”' : '')] : [act('Lower', 'lower', () => void this.guess(false), 'L'), act('Higher', 'go', () => void this.guess(true), 'H')];
    this.rail.replaceChildren(h('div', { cls: 'cz-bet' }, chipPile(this.staked()), h('div', { 'aria-live': 'polite' }, h('span', {}, 'Your bet'), h('b', {}, this.staked().toLocaleString('en')))), h('div', { cls: 'cz-chips', role: 'group', 'aria-label': 'Add to your bet' }, ...chips), h('div', { cls: 'cz-small' }, small('Clear', 'cz-clear', -1), small(g > R.MAX_BET ? 'Max' : 'All in', 'cz-all', most - this.bet)), h('div', { cls: 'cz-acts' }, ...acts));
    if (this.game === 1) this.rail.dataset.up = this.spot < 0 ? '[data-k="cz-sq12"]' : '.cz-sq.pick';
    this.rail.dataset.live = String(live); this.rail.dataset.playing = String(!!this.hand); if (key?.startsWith('cz-')) this.mark(key);
  }
  /** All the gold on the table: a doubled or split hand has more on it than the first bet. */
  private staked() { return this.hand ? this.hand.hands.reduce((n, q) => n + q.bet, 0) : this.bet; }
  private chips() { return this.o.gold() >= 4000 ? [5, 25, 100, 500, 1000] : [1, 5, 25, 100, 500]; }
  private mark(k: string) { (this.el.querySelector(`[data-k="${k}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); }
  /** Put the marker on the gold button. */
  private lead() { (this.rail.querySelector('.main') as HTMLElement | null)?.focus({ preventScroll: true }); }
  private talk(t: string) { this.says.textContent = t; }
  private noise(n: Noise, pitch = 1, delay = 0) { const [f, p, g] = SOUNDS[n]; this.o.fx(f, { pitch: p * pitch, gain: g, delay, echo: 0.05 }); }
  private nope() { this.noise('no'); if (!this.o.calm) this.rail.animate([{ transform: 'none' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 180 }); }
  private wait(ms: number) { return new Promise<void>((ok) => setTimeout(ok, this.o.calm ? Math.min(ms, 60) : ms)); }

  // ---- cards ---------------------------------------------------------------
  /** A card lying on the table; null lies face down. */
  private card(c: number | null) { const { h } = this.o, src = (this.back ??= cardBack()), rear = document.createElement('canvas'); rear.width = src.width; rear.height = src.height; rear.getContext('2d')!.drawImage(src, 0, 0); return h('div', { cls: `cz-card ${c === null ? 'down' : ''}`, role: 'img', 'aria-label': c === null ? 'A card, face down' : nameOf(c) }, h('div', { cls: 'cz-turn' }, c === null ? h('canvas', { cls: 'front' }) : this.front(c), rear)); }
  private front(c: number) { const f = cardFace(c); f.className = 'front'; return f; }
  private async flip(el: HTMLElement, c: number) { el.querySelector('.front')!.replaceWith(this.front(c)); el.setAttribute('aria-label', nameOf(c)); this.noise('flip'); el.classList.remove('down'); if (!this.o.calm) await this.wait(330); }
  /** Slide a card from the deck to where it now lies. */
  private async fly(el: HTMLElement) {
    this.noise('deal', 0.94 + Math.random() * 0.12); if (this.o.calm) return; const a = this.felt.querySelector('.cz-deck')!.getBoundingClientRect(), b = el.getBoundingClientRect();
    await el.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) rotate(-14deg)` }, { transform: 'translate(0, -6px) rotate(3deg)', offset: 0.85 }, { transform: 'none' }], { duration: 270, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished;
  }
  private take() { const had = this.o.left(), c = this.o.draw(); if (this.o.left() >= had) { this.seen = []; this.noise('shuffle'); this.talk(pick(SAY.shuffle)); this.trail(); } this.seen.push(c); return c; }
  private at1() { return this.felt.querySelector('.cz-side.dealer') as HTMLElement; }
  private sum(box: HTMLElement, cards: number[]) { box.querySelector('.cz-sum b')!.textContent = cards.length ? String(R.handValue(cards)) : ''; }
  /** Deal one card into a hand on the cloth, then show what the cards lying there come to. */
  private async give(box: HTMLElement, cards: number[], c: number, down = false) { const el = this.card(down ? null : c), row = box.querySelector('.cz-hand') as HTMLElement; row.append(el); row.dataset.n = String(row.children.length); await this.fly(el); if (!down) this.sum(box, cards.slice(0, row.children.length)); }

  // ---- blackjack -----------------------------------------------------------
  private async deal() {
    const run = this.start(), mine = this.felt.querySelector('.cz-mine') as HTMLElement, me = this.side('me', 'You'), it = this.at1(), row = it.querySelector('.cz-hand') as HTMLElement; mine.className = 'cz-mine'; mine.replaceChildren(me); row.replaceChildren(); row.dataset.n = '0'; it.dataset.end = ''; this.sum(it, []);
    const a = this.take(), b = this.take(), c = this.take(), d = this.take(), q = (this.hand = { hands: [{ cards: [a, c], bet: this.bet, done: false, box: me }], now: 0, dealer: [b, d], hole: false }); this.foot();
    await this.give(me, q.hands[0].cards, a); await this.give(it, q.dealer, b); await this.give(me, q.hands[0].cards, c); await this.give(it, q.dealer, d, true); if (run !== this.run) return;
    if (R.isBlackjack(q.hands[0].cards)) return this.over(); if (R.isBlackjack(q.dealer)) { await this.wait(260); await this.reveal(); return this.over(); } await this.next();
  }
  /** On to the first hand that can still be played, or to the dealer. */
  private async next() {
    const q = this.hand!; for (const w of q.hands) if (R.handFull(w.cards)) { w.done = true; if (R.handValue(w.cards) > 21) w.box.dataset.end = 'lost'; }
    const was = q.now; q.now = q.hands.findIndex((w) => !w.done); q.hands.forEach((w, i) => { w.box.dataset.now = String(q.hands.length > 1 && i === q.now); }); if (q.now < 0) { if (q.hands.length > 1) await this.wait(300); return this.house(); }
    this.talk(q.now !== was ? '“And your second hand?”' : pick(SAY.your)); this.busy = false; this.foot(); this.lead();
  }
  private async hit() { const w = this.hand!.hands[this.hand!.now]; this.busy = true; this.foot(); const c = this.take(); w.cards.push(c); await this.give(w.box, w.cards, c); await this.next(); }
  private async stand() { this.busy = true; this.foot(); this.hand!.hands[this.hand!.now].done = true; await this.next(); }
  /** Why the hand being played may not be doubled or split, or nothing. */
  private cannot(what: 'double' | 'split') {
    const q = this.hand, w = q?.hands[q.now]; if (!q || !w) return ' '; if (w.cards.length !== 2) return `“You can only ${what} on your first two cards.”`; if (what === 'split' && q.hands.length > 1) return '“Only one split per hand, friend.”'; if (what === 'split' && !R.canSplit(w.cards)) return '“You can only split two cards of the same value.”';
    return this.staked() + w.bet > this.o.gold() ? '“You don’t have enough gold for that.”' : '';
  }
  /** Twice the bet for one card more, and no choice after it. */
  private async double() { const w = this.hand!.hands[this.hand!.now]; this.busy = true; w.bet *= 2; w.box.querySelector('em')!.textContent = `Doubled to ${w.bet.toLocaleString('en')}`; this.noise('chip'); this.foot(); await this.wait(180); const c = this.take(); w.cards.push(c); await this.give(w.box, w.cards, c); w.done = true; await this.next(); }
  /** Two hands from one, each with the first bet on it. Split aces get one card each. */
  private async split() {
    const q = this.hand!, w = q.hands[0], mine = this.felt.querySelector('.cz-mine') as HTMLElement, [a, b] = w.cards, aces = R.cardValue(a) === 11; this.busy = true; this.noise('chip'); w.cards = [a]; q.hands = [w, { cards: [b], bet: w.bet, done: false, box: w.box }];
    mine.classList.add('two'); mine.replaceChildren(...q.hands.map((v, i) => { v.box = this.side('me', i ? 'Hand 2' : 'Hand 1'); const row = v.box.querySelector('.cz-hand') as HTMLElement; row.append(this.card(v.cards[0])); row.dataset.n = '1'; this.sum(v.box, v.cards); return v.box; })); this.foot();
    if (!this.o.calm) q.hands.forEach((v, i) => v.box.animate([{ transform: `translateX(${i ? -90 : 90}px)` }, { transform: 'none' }], { duration: 240, easing: 'ease-out' })); await this.wait(300);
    for (const v of q.hands) { const c = this.take(); v.cards.push(c); await this.give(v.box, v.cards, c); if (aces) v.done = true; } await this.next();
  }
  private async reveal() { const q = this.hand!, el = this.at1().querySelector('.cz-card.down') as HTMLElement | null; q.hole = true; if (el) await this.flip(el, q.dealer[1]); this.sum(this.at1(), q.dealer.slice(0, 2)); }
  /** The dealer's turn, unless every hand is already won or lost. */
  private async house() {
    const q = this.hand!; if (q.hands.every((w) => R.handSettled(w.cards) !== null)) return this.over(); R.dealerPlays(() => this.take(), q.dealer); await this.reveal(); await this.wait(420);
    for (const c of q.dealer.slice(2)) { await this.give(this.at1(), q.dealer, c); await this.wait(420); } await this.over();
  }
  private async over() {
    const q = this.hand!, it = R.handValue(q.dealer), two = q.hands.length > 1, pays = q.hands.map((w) => R.blackjackPay(w.cards, q.dealer, two)), net = q.hands.reduce((n, w, i) => n + w.bet * pays[i], 0);
    q.hands.forEach((w, i) => { w.box.dataset.now = 'false'; w.box.dataset.end = pays[i] > 0 ? 'won' : pays[i] < 0 ? 'lost' : ''; if (two) w.box.querySelector('em')!.textContent = pays[i] > 0 ? `Won ${w.bet * pays[i]}` : pays[i] < 0 ? `Lost ${w.bet}` : 'Tied'; }); if (q.hole) this.at1().dataset.end = it > 21 || pays.every((m) => m > 0) ? 'lost' : pays.every((m) => m < 0) ? 'won' : '';
    const me = R.handValue(q.hands[0].cards), m = pays[0], big = !two && m > 1, bust = q.hands.every((w) => R.handValue(w.cards) > 21);
    const why = two ? (!q.hole ? (bust ? 'Both bust (over 21)' : 'Two hands settled') : it > 21 ? 'The dealer busts!' : `The dealer has ${it}`) : big ? 'Blackjack!' : me > 21 ? 'Bust! Over 21' : m > 0 ? (q.hands[0].cards.length >= 5 ? 'Five cards!' : it > 21 ? 'The dealer busts!' : `${me} beats ${it}`) : m < 0 ? (R.isBlackjack(q.dealer) ? 'The dealer has blackjack' : `${it} beats ${me}`) : `Both have ${me}`;
    const bets = q.hands.map((w, i) => [w.bet, pays[i]] as [number, number]); this.hand = null; await this.end(bets, why, big || net >= this.bet * 4, bust ? SAY.bust : undefined);
  }

  // ---- high-low ------------------------------------------------------------
  private async guess(up: boolean) {
    const run = this.start(), slot = this.felt.querySelector('.cz-slot') as HTMLElement, old = slot.firstElementChild as HTMLElement | null; this.felt.dataset.guess = up ? 'up' : 'down'; this.foot(); if (old) { old.remove(); this.trail(); }
    const c = this.take(), el = this.card(null); slot.replaceChildren(el); await this.fly(el); await this.wait(320); if (run !== this.run) return; await this.flip(el, c); await this.wait(120);
    const m = R.highLow(c, up); await this.end([[this.bet, m]], m ? `The ${nameOf(c)}` : 'An 8. It’s a tie.', false);
  }
  /** The last cards out of the deck, newest first. */
  private trail() { const box = this.felt.querySelector('.cz-seen'); if (!box) return; const past = this.seen.slice(-12).reverse(); box.replaceChildren(...(past.length ? [this.o.h('span', {}, 'Out of this deck'), ...past.map((c) => this.card(c))] : [])); }

  // ---- wizard's squares ----------------------------------------------------
  private board() {
    const { h } = this.o, ways = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ways.setAttribute('viewBox', '0 0 100 100'); ways.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 16; i++) for (const j of R.squareNeighbours(i)) if (j > i) { const l = document.createElementNS('http://www.w3.org/2000/svg', 'line'); for (const [k, v] of Object.entries({ x1: COL[i] * CELL + 10, y1: ROW[i] * CELL + 10, x2: COL[j] * CELL + 10, y2: ROW[j] * CELL + 10, 'data-a': i, 'data-b': j })) l.setAttribute(k, String(v)); ways.append(l); }
    const b = h('div', { cls: 'cz-board', role: 'group', 'aria-label': 'The squares' }, ways, ...COL.map((x, i) => { const e = h('button', { type: 'button', cls: 'cz-sq', 'data-k': 'cz-sq' + i, style: `left:${x * CELL + 2}%;top:${ROW[i] * CELL + 2}%`, on: (ev: MouseEvent) => { if (this.busy) return; if (this.spot === i && ev.detail === 0) { (this.rail.querySelector('.main') as HTMLElement).click(); return; } this.choose(i); this.noise('chip'); } }, h('span', {}, String(i + 1))); e.addEventListener('focus', () => { if (!this.busy) this.choose(i); }); return e; }), h('div', { cls: 'cz-ball', hidden: true }, h('i', {}), ball()));
    queueMicrotask(() => this.choose(this.spot)); return h('div', { cls: 'cz-frame' }, b);
  }
  private choose(i: number) {
    const first = this.spot < 0 && i >= 0; this.spot = i; const near = i < 0 ? [] : R.squareNeighbours(i); if (first) this.foot(); if (!this.busy) this.clean();
    this.felt.querySelectorAll('.cz-sq').forEach((e, j) => { e.classList.toggle('pick', j === i); e.classList.toggle('near', near.includes(j)); e.setAttribute('aria-pressed', String(j === i)); e.setAttribute('aria-label', `Square ${j + 1}${j === i ? ', your pick' : near.includes(j) ? ', next to yours' : ''}`); });
    this.felt.querySelectorAll('line').forEach((l) => l.classList.toggle('near', +l.dataset.a! === i || +l.dataset.b! === i));
  }
  private async roll() {
    const run = this.start(), gait = [1, 0.7, 0.5][this.spins++] ?? 0.35 /* once you have watched the ball a few times it runs quicker; a tap or Space hurries it at once */; this.began = performance.now(); this.quick = false; this.foot(); this.talk(pick(SAY.roll)); const walk = R.rollBall(this.o.rand), el = this.felt.querySelector('.cz-ball') as HTMLElement, all = this.felt.querySelectorAll('.cz-sq'), inner = el.querySelector('canvas')!; el.hidden = false; all.forEach((e) => e.classList.remove('hit'));
    const place = (i: number) => { el.style.left = `${COL[i] * CELL + 10}%`; el.style.top = `${ROW[i] * CELL + 10}%`; };
    place(walk[0]); this.noise('hop', 1.2); if (!this.o.calm) { inner.animate([{ transform: 'translateY(-260%) scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'ease-in' }); await this.wait(270); }
    if (this.o.calm) place(walk[walk.length - 1]);
    else for (let n = 1; n < walk.length; n++) {
      if (run !== this.run) return; const a = walk[n - 1], b = walk[n], left = walk.length - n, ms = (this.quick ? 0.3 : gait) * (150 + 520 / (left + 0.6)), box = el.parentElement!.clientWidth / 100; place(b);
      el.animate([{ transform: `translate(${(COL[a] - COL[b]) * CELL * box}px, ${(ROW[a] - ROW[b]) * CELL * box}px)` }, { transform: 'none' }], { duration: ms, easing: 'linear' }); inner.animate([{ transform: 'none' }, { transform: 'translateY(-85%) scale(1.14)', easing: 'ease-in' }, { transform: 'none' }], { duration: ms, easing: 'ease-out' });
      await this.wait(ms); this.noise('hop', 1.15 - 0.3 * (n / walk.length)); all[b].animate([{ filter: 'brightness(1.8)' }, { filter: 'none' }], { duration: 380 });
    }
    if (run !== this.run) return; const land = walk[walk.length - 1], m = R.squaresPay(this.spot, land); this.noise('land'); all[land].classList.add('hit'); await this.wait(380);
    await this.end([[this.bet, m]], m === 6 ? 'Your square!' : m > 0 ? `Square ${land + 1}, next to yours` : `Square ${land + 1}`, m === 6);
  }

  // ---- winning and losing --------------------------------------------------
  private clean() { this.banner.className = 'cz-banner'; this.banner.replaceChildren(); this.el.firstElementChild?.removeAttribute('data-end'); }
  private start() { this.busy = true; this.clean(); return ++this.run; }
  private async end(bets: [bet: number, times: number][], why: string, big: boolean, words?: readonly string[]) {
    const { h } = this.o, m = bets.reduce((n, [bet, times]) => n + bet * times, 0), won = m > 0, from = this.shown; for (const [bet, times] of bets) this.o.settle(bet, times); this.busy = false; this.ended = performance.now();
    this.banner.replaceChildren(h('b', {}, won ? `You win ${m.toLocaleString('en')}` : m ? `You lose ${(-m).toLocaleString('en')}` : bets.length > 1 ? 'Even' : 'A tie'), h('span', {}, m || bets.length > 1 ? why : `${why.replace(/ It’s a tie\.$/, '')}. You keep your bet.`.replace('..', '.'))); this.banner.className = `cz-banner on ${big ? 'big' : ''} ${won ? 'won' : m ? 'lost' : 'tied'}`;
    (this.el.firstElementChild as HTMLElement).dataset.end = won ? 'won' : m ? 'lost' : 'tied'; this.noise(won ? (big ? 'jackpot' : 'win') : m ? 'lose' : 'tie'); if (big) { this.o.buzz(0.7, 260); } else if (won) this.o.buzz(0.3, 120);
    this.talk(this.o.gold() ? pick(words ?? (big ? SAY.big : won ? SAY.win : m ? SAY.lose : SAY.tie)) : '“Cleaned out! Come back when you’ve got more gold.”'); this.count(from, this.o.gold()); this.foot(); this.lead();
    if (!this.o.calm && m) this.shower(won ? this.felt.querySelector('.cz-dealer')! : this.rail.querySelector('.cz-bet canvas')!, won ? this.purse : this.felt.querySelector('.cz-dealer')!, won ? (big ? 26 : 12) : 6);
  }
  private count(from: number, to: number) { const id = ++this.counting, t0 = performance.now(), long = this.o.calm ? 1 : 700; const step = (now: number) => { if (id !== this.counting) return; const k = Math.min(1, Math.max(0, (now - t0) / long)); this.shown = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); this.purse.textContent = this.shown.toLocaleString('en'); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  private shower(a: Element, b: Element, n: number) {
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(), x = p.left + p.width / 2, y = p.top + p.height / 2, X = q.left + q.width / 2 - x, Y = q.top + q.height / 2 - y;
    for (let i = 0; i < n; i++) { const c = coin(), dx = (Math.random() - 0.5) * 150, dy = 40 + Math.random() * 80; c.className = 'cz-coin'; c.style.left = `${x}px`; c.style.top = `${y}px`; this.el.append(c); void c.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: `translate(${dx}px, ${dy}px) scale(1)`, opacity: 1, offset: 0.35, easing: 'ease-in' }, { transform: `translate(${X}px, ${Y}px) scale(.7)`, opacity: 1 }], { duration: 620 + Math.random() * 380, delay: i * 26, easing: 'ease-out', fill: 'backwards' }).finished.then(() => c.remove(), () => c.remove()); }
  }

  // ---- keys ----------------------------------------------------------------
  /** Returns true when the key was for the table. */
  key(e: KeyboardEvent): boolean {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, press = (s: string) => { const b = this.el.querySelector(`[data-k="cz-${s}"]`) as HTMLElement | null; if (b) { b.focus({ preventScroll: true }); b.click(); } return !!b; }, here = document.activeElement as HTMLElement | null, on = here?.tagName === 'BUTTON' && this.el.contains(here);
    if (k === 'Escape') { this.leave(); return true; }
    if (k === 'Tab') { const all = [...this.el.querySelectorAll<HTMLElement>('button')], i = all.indexOf(here!); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus(); return true; }
    if (e.repeat && (k === ' ' || k === 'Enter' || k.length === 1)) return true; if ((k === ' ' || k === 'Enter') && this.busy) { this.quick = true; return true; }
    if (k === ' ' || k === 'Enter') { if (on) return false; (this.rail.querySelector('.main') as HTMLElement | null)?.click(); return true; }
    if ('12345'.includes(k)) return press('chip' + (+k - 1)); if (k === 'Backspace' || k === '0') return press('clear');
    if (this.game === 0 && k === 'd') return press(this.hand ? 'hit' : 'go'); if (this.game === 0 && k === 's') return press('stand'); if (this.game === 0 && k === 'b') return press('double'); if (this.game === 0 && k === 'p') return press('split'); if (this.game === 1 && k === 'r') return press('go'); if (this.game === 2 && k === 'l') return press('lower'); if (this.game === 2 && k === 'h') return press('go');
    return false;
  }
  /** What a controller's buttons do here. */
  hints(): [string, string][] { return [['A', 'Choose'], ['B', 'Leave'], ...((this.games & (this.games - 1)) ? [['LB RB', 'Tables']] as [string, string][] : [])]; }
}
