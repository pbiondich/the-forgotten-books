// The running game: one plain state, the calls that change it, and what happened. No drawing, no clock, no browser, so a program can play it.
//
//   const g = Game.begin('Paul', 1987);     a new game (from this number all its chances follow; left out, it is a new one by true chance)
//   g.move(1); g.do('speak'); g.pass();     what the player can do; false if it cannot be done now
//   g.question                              set when the game waits for an answer: then g.answer(true)
//   g.do('disembark', 2)                    answers can be given along with the call
//   g.take()                                what happened since last time, in order (events.ts)
//   save(g), load(text)                     save.ts; works at any moment
//
// The rules of a place are in a module of its own (overworld.ts, town.ts ...), entered in places.ts. What modules share is here: telling what
// happened, asking, changing the hero, going elsewhere. Put nothing here that one place alone needs.
import { chance, CommodoreDice, StateDice, type Dice } from './dice.ts';
import type { Event, Measure } from './events.ts';
import { PACK } from './pack.ts';
import { PLACES } from './places.ts';
import { tidy } from './rules.ts';
import { ITEM, newState, type Dir, type Place, type State } from './state.ts';
import { Elsewhere, Enough, fits, type Answer, type Arrival, type Call, type Choice, type Command, type Question, type Turn } from './turn.ts';
import { words, type Said, type WordId } from './words.ts';

/** What a module of rules for a place provides. */
export interface PlaceModule {
  /** What can be called for here; the original's list for the place [POKE 49161 to 49163]. Moving is always possible. */
  commands: readonly Command[];
  /** The place's program begins: what the original does on loading it. `from` is where the hero was; it is the same place when a game starts there. */
  arrive(g: Game, from: Place, how: Arrival): Turn;
  /** One thing the player does, and everything that follows from it before the player can do the next. */
  turn(g: Game, call: Call): Turn;
  /** The original turns the hit points yellow and warns when they fall below this [SYS 49206]. A page may use it. */
  lowAt(s: State): number;
}
/** A turn that waits for an answer, as a save keeps it. */
export interface Open { call: Call; answers: Answer[] }

export class Game {
  s: State; dice: Dice; fair: Dice; events: Event[] = []; question: Question | null = null;
  private turn: Turn | null = null; private before: State | null = null; private open: Open | null = null;
  /** `dice` are the Commodore's, `fair` the even ones of the gaming houses. One kind may be given for a test, and is both then; otherwise they are the state's own. */
  constructor(s: State, dice?: Dice) { this.s = s; this.dice = dice ?? new CommodoreDice(s); this.fair = dice ?? new StateDice(s); }
  static begin(name: string, seed = chance()): Game { const g = new Game(newState(name, seed)); g.play({ do: 'arrive', at: g.s.place }, []); return g; }

  // ---- what the player does ----
  get commands(): readonly Command[] { return this.question || this.s.over ? [] : PLACES[this.s.place].commands; }
  move(way: Dir, ...answers: Answer[]) { return this.play({ do: 'move', way }, answers); }
  do(what: Command, ...answers: Answer[]) { return this.commands.includes(what) && this.play({ do: what }, answers); }
  /** Let a moment go by. The original does it by itself when nothing is pressed for a while, so creatures do not wait for ever; whether a page does is the page's choice. */
  pass() { return this.do('pass'); }
  /** Answer the open question, and with more answers the ones that follow. False if this cannot be an answer to it. */
  answer(...answers: Answer[]): boolean {
    if (!this.question || !answers.length || !fits(this.question, answers[0])) return false; const [a, ...more] = answers;
    this.question = null; this.open!.answers.push(a); this.run(a, more); return true;
  }
  /** What happened since this was last called. */
  take(): Event[] { const e = this.events; this.events = []; return e; }

  // ---- running a turn ----
  private play(call: Call, answers: Answer[]): boolean {
    if (this.question || this.s.over) return false; this.before = structuredClone(this.s); this.open = { call, answers: [] };
    this.turn = call.do === 'arrive' ? this.arriving(call.at, call.how) : PLACES[this.s.place].turn(this, call); this.run(undefined, answers); return true;
  }
  private run(input: Answer | undefined, more: Answer[]) {
    for (;;) {
      let step: IteratorResult<Question, void>;
      try { step = this.turn!.next(input as Answer); } catch (e) {
        if (e instanceof Elsewhere) { this.turn = this.arriving(e.to, e.how); input = undefined; continue; }
        if (e instanceof Enough) return this.finish();
        this.s = this.before!; for (const d of [this.dice, this.fair]) if (d instanceof StateDice || d instanceof CommodoreDice) d.s = this.s; this.finish(); throw e; // a fault in the rules: the game stands as it was before the turn
      }
      if (step.done) return this.finish(); this.question = step.value; const a = more[0];
      if (a === undefined || !fits(this.question, a)) return; more = more.slice(1); this.question = null; this.open!.answers.push(a); input = a;
    }
  }
  private finish() { this.turn = null; this.before = null; this.open = null; this.question = null; }
  private *arriving(to: Place, how: Arrival = {}): Turn {
    const s = this.s, from = s.place; if (from !== to) { this.tell({ e: 'left', place: from }); if (from === 'town') s.town = null; if (from === 'castle' || from === 'fortress') s.castle = null; if (from === 'dungeon') s.dungeon = null; }
    s.place = to; this.tell({ e: 'entered', place: to, which: how.which ?? 0 }); yield* PLACES[to].arrive(this, from, how);
  }
  /** For save.ts: the state to keep, and the turn that is waiting, if one is. */
  get kept(): { state: State; open?: Open } { return this.question ? { state: this.before!, open: this.open! } : { state: this.s }; }
  /** For save.ts: play a waiting turn again up to its question. What it tells is dropped, since the player has seen it. */
  resume(open: Open) { this.play(open.call, open.answers); this.events = []; }

  // ---- for the modules: telling ----
  tell(e: Event) { this.events.push(e); }
  text(id: WordId, said?: Said) { return words(id, said); }
  say(id: WordId, said?: Said) { this.tell({ e: 'say', id, ...(said && { with: said }), text: words(id, said) }); }
  /** Words for something that the events beside them tell already. */
  told(id: WordId, said?: Said) { this.tell({ e: 'say', id, ...(said && { with: said }), text: words(id, said), told: true }); }
  /** One of the original's effects [SYS Q1,id and SYS Q2,level,id]. */
  sound(id: number, level?: number) { this.tell({ e: 'sound', id, ...(level !== undefined && { level }) }); }
  tone(a: number, b: number, c: number, d: number) { this.tell({ e: 'tone', tone: [a, b, c, d] }); } // [SYS Q3]

  // ---- for the modules: asking. `usual` is where the original's cursor stands ----
  *yes(id: WordId, said?: Said, usual = true): Turn<boolean> { return (yield { ask: 'yes', id, text: words(id, said), usual }) as boolean; } // [SYS 49200 and 49293, 0, 2]
  *way(id: WordId, said?: Said): Turn<Dir> { return (yield { ask: 'way', id, text: words(id, said) }) as Dir; } // [SYS 49239]
  *amount(id: WordId, said: Said | undefined, most: number): Turn<number> { return (yield { ask: 'amount', id, text: words(id, said), most: Math.max(0, Math.floor(most)) }) as number; } // [SYS 49257]
  *pick(id: WordId, said: Said | undefined, choices: Choice[], usual: number): Turn<number> { return (yield { ask: 'pick', id, text: words(id, said), choices, usual }) as number; } // [SYS 49200 with other lists]

  // ---- for the modules: the hero ----
  /** Something of the hero's goes up or down. */
  change(what: Measure, by: number) { if (!by) return; const h = this.s.hero; h[what] += by; this.tell({ e: 'change', what, by, now: h[what] }); }
  put(what: Measure, to: number) { this.change(what, to - this.s.hero[what]); if (this.s.hero[what] !== to) this.s.hero[what] = to; }
  give(item: number, count = 1) { this.s.items[item] += count; this.tell({ e: 'packs' }); }
  /** Put a weapon or armour in a place of the pack, whatever was there, and sort. */
  stow(place: number, kind: number, quality: number) { this.s.arms[place] = { kind, quality }; this.sort(); }
  /** After any change to weapons and armour [SYS 49260]. */
  sort() { tidy(this.s.arms, this.s.weapon, this.s.armor); this.tell({ e: 'packs' }); }
  /** The weapon in hand is gone. */
  loseWeapon() { const s = this.s; if (s.weapon.slot !== null) { s.arms[s.weapon.slot].kind = 0; } this.sort(); s.weapon = { slot: null, kind: 0 }; }
  loseArmor() { const s = this.s; if (s.armor.slot !== null) { s.arms[s.armor.slot].kind = 0; } this.sort(); s.armor = { slot: null, kind: 0 }; }
  /** Take up a weapon or put on armour, or neither [SYS 49203, 1 and 2]. Nothing is asked of somebody who has none. */
  *chooseArm(what: 'weapon' | 'armor'): Turn {
    const s = this.s, places = what === 'weapon' ? [0, 1, 2, 3, 4] : [5, 6, 7], have = places.filter((i) => s.arms[i].kind); if (!have.length) return;
    const label = (i: number) => `${PACK.qualities[s.arms[i].quality]} ${PACK.arms[s.arms[i].kind]}`, slot = s[what].slot;
    const i = yield* this.pick('common.chooseAbove', undefined, [{ id: -1, label: PACK.items[0] }, ...have.map((i) => ({ id: i, label: label(i) }))], slot !== null && have.includes(slot) ? slot : -1);
    s[what] = i < 0 ? { slot: null, kind: 0 } : { slot: i, kind: s.arms[i].kind }; this.tell({ e: 'packs' });
  }
  /** Take something in hand, for Use [SYS 49203, 3]. */
  *chooseHeld(): Turn { const s = this.s, i = yield* this.chooseItem([1, 16], s.held); if (i !== null) s.held = i; }
  /** Pick from the items of a stretch of the list; null if there are none, and 0 for nothing. */
  *chooseItem(range: readonly [number, number], now: number, except: readonly number[] = []): Turn<number | null> {
    const s = this.s, have: number[] = []; for (let i = range[0]; i <= range[1]; i++) if (s.items[i] > 0 && !except.includes(i)) have.push(i); if (!have.length) return null;
    const i = yield* this.pick('common.chooseAbove', undefined, [{ id: 0, label: PACK.items[0] }, ...have.map((i) => ({ id: i, label: PACK.items[i], count: s.items[i] }))], have.includes(now) ? now : 0); this.tell({ e: 'packs' }); return i;
  }
  /** The next coin on offer, or 0; it is taken off the list [SYS 5955]. */
  nextCoin(): number { const c = this.s.story.coins, coin = c[0]; c[0] = c[1]; c[1] = c[2]; c[2] = 0; return coin; }
  /** Put a coin back at the head of the list [SYS 5952]. */
  offerCoin(coin: number) { const c = this.s.story.coins; c[2] = c[1]; c[1] = c[0]; c[0] = coin; }
  /** Use a healing herb: the same everywhere but for the fraction, which only the open country, the museum and dungeons keep. */
  eatHerb(heals: number) { const s = this.s; this.sound(28); this.put('hp', heals); s.items[ITEM.herbs]--; s.held = s.items[ITEM.herbs] > 0 ? ITEM.herbs : ITEM.nothing; this.tell({ e: 'packs' }); }

  // ---- for the modules: going ----
  /** Go to another place. Nothing after this runs. */
  go(to: Place, how?: Arrival): never { throw new Elsewhere(to, how); }
  /** End the turn here and now, without what would follow it. */
  enough(): never { throw new Enough(); }
}
