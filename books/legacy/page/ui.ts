// The page of the game: the picture, the words under it, the commands beside it, and everything a player can press. It listens, calls the game (src/game.ts), and
// has the turn shown (show.ts). Nothing here knows a rule.
//
// The arrangement is the original's inside the family's page (docs/distinctives.md, 11): commands in a column on the left with hit points, food and gold, the
// picture to the right of them, and one window at the foot for all that is said. While a question is open its answers stand where the commands were.
import { Game } from '../src/game.ts';
import { PACK } from '../src/pack.ts';
import { PLACES } from '../src/places.ts';
import { EXHIBIT, ITEM, type Dir } from '../src/state.ts';
import type { Answer, Command, Question } from '../src/turn.ts';
import type { Event } from '../src/events.ts';
import type { Arts } from './art.ts';
import { Contest } from './contest.ts';
import { button, h } from './dom.ts';
import { listed } from './lists.ts';
import type { Fight } from './fight.ts';
import { Flat } from './flat.ts';
import { STILL, type Look, type Motion } from './look.ts';
import type { Noise } from './noise.ts';
import { Pad } from './pad.ts';
import { Memory } from './memory.ts';
import { patch } from './patch.ts';
import { calmly, handsNow, icon, onPrefs, patience, prefs, setHands, slower } from './prefs.ts';
import { keep, type Card, type Key, type Line } from './saves.ts';
import { grain, type Screen } from './screen.ts';
import { Seen } from './seen.ts';
import { Show, type Tone } from './show.ts';
import { counterCard, priceList, titleOf, TRADES } from './counter.ts';
import { choiceName, coins, itemName } from './names.ts';
import { Solid } from './solid/solid.ts';
import { chase, inSight, nearer, plain, startles, tell } from './solid/quick.ts';
import { thumb } from './thumb.ts';
import { W } from './words.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as E;
/** The sound with which something is first seen below: the original's own for a creature that comes near out of doors. */
const GROWL = 24;
const ORDER: Command[] = ['armor', 'climb', 'disembark', 'fight', 'hold', 'leave', 'magic', 'open', 'pass', 'rob', 'speak', 'take', 'use', 'weapon', 'xamine'];
const name = (c: string) => c[0].toUpperCase() + c.slice(1);
/** The original's own keys for walking [101 $AB0D], beside the arrows. */
/** Under a thumb the three that are wanted most come first: what one reads with, speaks with and uses things with. */
const firstBy = (e: HTMLElement, below: boolean) => (below ? ['c-xamine', 'c-climb', 'c-open', 'c-fight'] : ['c-use', 'c-speak', 'c-xamine']).indexOf(e.dataset.k ?? '') + 1;
const WALK: Record<string, Dir> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, '@': 0, ';': 1, '/': 2, ':': 3, '8': 0, '6': 1, '2': 2, '4': 3 };
interface Said { t: string; tone: Tone; step: boolean; n: number; turn: number; /** A question: what is answered is put behind it. */ asked?: boolean; }
/** What the menu and the title need of the page. */
export interface Room { menu: { open: boolean; show(p: 'map' | 'journal' | 'satchel' | 'menu' | 'saves' | 'settings'): void; hide(): void; back1(): void; turn(by: number): void; el: HTMLElement }; noise: Noise; /** To the title. */ home(): void }

export class Page {
  memory = new Memory(); game!: Game; seen!: Seen; lines: Line[] = []; playing = false; busy = false; /** The last command used, for the mark beside it and for Space; none in a game nobody has touched. */ last: Command | null = null;
  private look: Look; private motion: Motion = { ...STILL, guards: new Map() }; private show: Show; private room: Room; private feed: Said[] = []; private turn = 0; private fresh = 0;
  private view = $<HTMLCanvasElement>('#view'); private g = this.view.getContext('2d')!; private image: ImageData | null = null; private blank = 1; private blanking = 0; private next: (() => void) | null = null; private held: Dir | -1 = -1; private heldKey = ''; private typing: (() => void) | null = null; private waiting: (() => void) | null = null; private asked = 0; private idle = 0; private shop: { at: string; name: string } | null = null; private pad: Pad; private group = 1; private dealtFrom = 0; private offered: { can: readonly Command[]; note: Partial<Record<Command, string>> } | null = null; private pic = ''; private picAt = 0;
  readonly contest: Contest; private beat = 0; /** Nothing goes by until the player has done something. */ private awake = false; /** Somebody is speaking in this turn. */ private speaks = false; private did: { t: string; n: number } | null = null; private picked = 0; private shot: { w: number; h: number; dots: Uint8Array } | null = null; private wonAt = 0; private keys: Dir[] = [];
  readonly arts: Arts; /** The solid world, when it is the look that was chosen and this machine can draw it. */ solid: Solid | null = null; private keptAt = 0;
  constructor(arts: Arts, room: Room) {
    this.arts = arts; this.room = room; this.look = new Flat(arts); const self = this; this.choose();
    this.contest = new Contest({ noise: room.noise, answer: (a) => this.answer(a), draw: () => this.draw(), late: (on) => { $('#frame').dataset.late = String(on); }, hurt: () => this.glow('hurt'), gold: () => this.seen.hero.gold, told: () => { const t = this.seen.table; return this.tall && t?.game === 'flipflop' ? h('p', { cls: 'stake' }, t.bet ? W.contest.stands(t.bet.toLocaleString('en'), t.red) : W.contest.practice) : null; } });
    this.show = new Show({ get seen() { return self.seen; }, motion: this.motion, noise: room.noise, slower: () => (this.inSolid ? 1 + (prefs.speed - 1) / 4 : slower()), calm: calmly, say: (t, o) => this.say(t, o), ask: () => this.ask(), full: () => this.fresh >= this.room_(), numbers: () => this.status(), ball: (way) => this.contest.fall(way), glow: (k) => this.glow(k), dark: (on, ms) => this.dark(on, ms), fight: () => this.fight(), through: (d) => (this.inSolid ? this.solid!.into(d) : null), sweeps: () => this.inSolid && !calmly(), staged: (s) => (this.inSolid ? this.solid!.staged(s) : null), travels: (how, swap) => { const t = this.inSolid ? this.solid!.travels(how, swap) : null; if (t && how === 'in') { this.words_([this.placeName()], true); void t.then(() => this.words_(null)); } return t; }, opened: (e) => (this.inSolid ? this.solid!.opened(e) : 0), falls: (how) => (this.inSolid ? this.solid!.falls(how) : null), curtain: (l) => this.words_(l), wakes: (where) => this.solid?.wakes(where), other: (e) => this.other(e) });
    const frame = (now: number) => { this.frame(now); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
    new ResizeObserver(() => this.fit()).observe($('#stage')); addEventListener('resize', () => this.fit());
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { if (e.key in WALK) this.solid?.release(WALK[e.key]); if (e.key === this.heldKey && !this.inSolid) this.hold(-1); this.unplay(e); }); addEventListener('blur', () => { this.hold(-1); this.keys = []; this.contest.hands(null, false); }); document.addEventListener('visibilitychange', () => { this.idle = performance.now(); if (document.hidden) this.hold(-1); });
    thumb($('#stage'), { may: () => this.playing && !this.inSolid && !this.game.question && !this.waiting && prefs.stick, hold: (d) => this.hold(d as Dir | -1), tap: (e) => this.tap(e) });
    $('#words').addEventListener('click', () => { if (this.waiting || this.typing) this.goOn(); });
    this.pad = new Pad({ scope: () => (this.room.menu.open ? this.room.menu.el : this.contest.live ? null : !this.playing ? $('#cover') : this.waiting ? $('#go') : this.game.question ? this.box() : null), hold: (d) => (this.contest.live ? this.contest.turn(d as Dir | -1) : this.hold(d as Dir | -1)), act: (w) => this.button(w), steer: () => false, tick() {}, found: () => this.draw(), used: () => setHands('pad') });
    onPrefs(() => { this.choose(); this.fit(); if (this.playing) this.draw(); });
  }

  // ---- the solid world (page/solid/) -------------------------------------------------------------------------
  private choose() { const on = prefs.look === 'solid'; if (on && !this.solid) { this.solid = Solid.make(this.arts, { seen: () => this.seen, state: () => this.game.s, motion: this.motion, free: () => this.free(), stride: (d) => this.stride(d), command: (c) => this.command(c), staged: (k, now) => { const was = this.memory.staged.has(k); if (now) this.memory.staged.add(k); return was; }, pace: () => [1, 0.86, 0.72, 0.6, 0.5][prefs.speed - 1] }); if (this.solid) this.view.before(this.solid.canvas); else this.cannot = true; } else if (!on && this.solid) { this.solid.canvas.remove(); this.solid = null; } }
  /** The new world was asked for and cannot be drawn here. It is said once in a game. */ private cannot = false;
  /** What the page has to say about its own picture, each thing once. */
  private ofTheLook() { const say = (k: string, t: string) => { if (this.memory.told.has(k)) return; this.memory.told.add(k); this.line(t, 'page', false, true); }; if (prefs.look !== 'solid') return; if (this.cannot || this.solid?.lost) say('noWorld', W.noWorld); else if (this.solid && !this.seen.table && !this.solid.shows(this.seen)) say('unbuilt', W.unbuilt); }
  private meter: HTMLElement | null = null; private meterAt = 0;
  private measure(now: number) { const on = prefs.meter && this.inSolid; if (!on) { this.meter?.remove(); this.meter = null; return; } if (!this.meter) { this.meter = document.createElement('div'); this.meter.id = 'meter'; this.view.after(this.meter); } if (now - this.meterAt < 500) return; this.meterAt = now; const t = this.solid!.told(); this.meter.textContent = W.meter(Math.round(1000 / Math.max(1, t.beat)), t.step, t.of, t.size.join(' × ')) + this.toll(); }
  private toll() { const c = this.room.noise.cost?.(); return c ? ` ${W.toll(c.sounds, (c.ready / 1000).toFixed(1))}` : ''; }
  /** Whether what is seen just now is the solid world, and not the original's picture in its frame. */
  get inSolid() { return !!this.solid && !!this.seen && this.solid.shows(this.seen); }
  /** Whether the hero is walking there, for whoever waits for him to stand still. */
  get strolls() { return this.inSolid && this.solid!.walking; }
  /** One step of a walk in the solid world: a whole turn of the rules. When it was nothing but walking it is taken in at once and the walk goes on; anything else is shown as every turn is. */
  private stride(way: Dir): boolean {
    if (!this.free()) return false; const g = this.game; this.turn++; this.fresh = 0; try { if (!g.move(way)) return false; } catch (x) { console.error(x); g.take(); this.seen.all(g.s); return false; }
    const place = this.seen.place, eyes = place === 'dungeon' ? inSight(this.seen) : null; if (!this.seen.alarm || place !== 'town') this.chased = false;
    if (this.chased && !g.question && chase(g.events) && g.s.hero.hp > 0) return this.runs(g); if (place === 'town' && g.events.some((e) => e.e === 'attacked')) this.chased = true;
    if (g.question || !plain(g.events)) { const stop = !!g.question || startles(g.events); if (stop) this.solid!.halt(); void this.run(() => true).then(() => { if (stop) this.solid?.halt(); }); return false; } tell(g.take(), g, this.seen, this.room.noise); this.memory.look(this.seen, g.s); this.idle = performance.now(); const said = this.feed.length; this.after(g); if (this.feed.length !== said) this.words(); this.status(); const now = performance.now(); if (now - this.keptAt > 900) { this.keptAt = now; this.save(); }
    if (eyes && this.seen.place === 'dungeon' && nearer(eyes, inSight(this.seen))) { if (inSight(this.seen).some((d, i) => d < 99 && (eyes[i] ?? 99) > 90)) this.room.noise.play(GROWL); this.solid!.halt(); return false; } return true;
  }
  /** The first blow of a chase has been seen. After it a held key goes on until he is truly stopped. */ private chased = false;
  /** Blows that fall while he runs: they are seen, heard and counted, and he runs on. */
  private runs(g: Game): boolean {
    for (const e of g.take()) { if (e.e === 'sound') this.room.noise.play(e.id, e.level); else if (e.e === 'tone') this.room.noise.tone(e.tone); else if (e.e === 'say') { if (!e.told || /blow/.test(e.id)) this.line(e.text, 'bad', false, !!e.told); } else { this.seen.apply(e, g); if (e.e === 'attacked') void this.solid!.staged({ what: 'lunge', hit: e.total > 0, at: e.blows[0]?.at }); if (e.e === 'change' && e.what === 'hp') this.glow('hurt'); } }
    this.seen.settle(g.s); this.memory.look(this.seen, g.s); this.idle = performance.now(); this.words(); this.status(); return true;
  }

  // ---- a game begins, or goes on ---------------------------------------------------------------------------
  /** Take up a game. What it has just told (a new one has been told nothing yet) is shown. */
  async begin(g: Game, card: Card | null) {
    this.show.stop(); this.contest.stop(); this.typing = this.waiting = this.next = null; this.game = g; this.seen = new Seen(g.s); if (g.question && g.s.place === 'museum' && g.s.museum.stale) this.seen.plaque = g.s.museum.display; this.memory = new Memory(card?.memory); this.lines = card?.lines ?? []; this.feed = []; this.fresh = 0; this.shop = null; this.offered = null; this.group = g.s.road.meeting?.count ?? 1; this.playing = true; this.busy = true; this.last = null; this.awake = this.speaks = false; this.did = null; Object.assign(this.motion, STILL, { guards: new Map(), calm: calmly() }); for (const l of this.lines.slice(-4)) this.feed.push({ t: l.t, tone: 'dim', step: false, n: l.n ?? 1, turn: 0 }); if (!card) this.first(g);
    document.body.dataset.playing = 'true'; this.blank = 1; this.fit(); this.draw(); this.words(); this.memory.look(this.seen, g.s); const e = g.take(); await this.dark(false); if (g !== this.game) return; if (e.length) await this.shown(e); this.busy = false; this.contest.sync(this.seen.table); if (g.question) this.put(g.question, !e.length); this.idle = performance.now(); this.draw(); this.save();
  }
  leave() { this.show.stop(); this.contest.stop(); this.room.noise.music(null); this.room.noise.where(null); this.playing = false; this.hold(-1); document.body.dataset.playing = 'false'; this.typing = this.waiting = null; }
  card(): Card { const s = this.game.s; return { at: Date.now(), place: this.placeName(), name: s.name, level: s.hero.level, day: Math.floor(s.days) + 1, pic: this.snap(), over: !!s.over, lines: this.lines.slice(-400), memory: this.memory.kept() }; }
  /** The middle of the picture as it was drawn, without whatever darkness lies over it, dot for dot: for the list of saved games. */
  private snap() {
    if (this.inSolid) return this.solid!.snap(); if (this.pic && performance.now() - this.picAt < 1500) return this.pic; if (!this.shot) this.paint(); const p = this.shot!, [w, t] = THUMB, c = document.createElement('canvas'); c.width = w; c.height = t; const g = c.getContext('2d')!, d = g.createImageData(w, t), all = new Uint32Array(p.w * p.h), out = new Uint32Array(d.data.buffer), x = (p.w - w) >> 1, y = (p.h - t) >> 1; (p as Screen).paint(all); for (let j = 0; j < t; j++) for (let i = 0; i < w; i++) out[j * w + i] = all[(j + y) * p.w + i + x];
    g.putImageData(d, 0, 0); try { this.pic = c.toDataURL('image/png'); } catch { /* no picture then */ } this.picAt = performance.now(); return this.pic;
  }
  /** After every turn (Paul, 26 December 2026). The game is whole at any moment, also in the middle of a question. */
  private save() { if (this.playing) keep('auto', this.game, this.card()); }
  keepIn(k: Key) { return keep(k, this.game, this.card()); }

  // ---- what the player does ----------------------------------------------------------------------------------
  private free() { return this.playing && !this.busy && !this.game.question && !this.room.menu.open && !this.waiting && !this.game.s.over; }
  /** Do something in the game, or keep it for the moment this turn has been shown. One thing is kept, the latest. */
  private act(f: () => boolean, keeps = true) { if (!this.playing || this.room.menu.open) return; if (this.busy) { if (keeps && !this.waiting && !this.typing) this.next = () => this.act(f, false); return; } if (this.game.question || this.game.s.over) return; void this.run(f); }
  private async run(f: () => boolean) {
    const g = this.game; this.busy = true; this.turn++; this.fresh = 0; let e: Event[] = []; try { if (!f()) { this.busy = false; return; } e = g.take(); if (starved(e)) { g.pass(); let dropped = 0; e.push(...g.take().filter((x) => !(x.e === 'fell' || (x.e === 'say' && x.id === 'overworld.died')) || dropped++ > 1)); } } catch (x) { console.error(x); g.take(); this.line(W.fault, 'bad', false); this.seen.all(g.s); }
    await this.shown(e);
  }
  private async shown(e: Event[]) {
    const g = this.game; this.busy = true; this.draw(); await this.show.play(e, g); if (g !== this.game || !this.playing) return; this.memory.look(this.seen, g.s); this.contest.sync(this.seen.table); this.busy = this.speaks = this.uproar = false; if (!g.question) this.after(g); this.idle = performance.now(); if (g.question) this.put(g.question); else this.shop = null; this.draw(); this.words(); this.save();
    const n = this.next; this.next = null; if (n && !g.question) n(); else if (this.held >= 0) { const left = (this.seen.above ? 140 : 210) - (performance.now() - this.heldAt); if (left > 0) setTimeout(() => { if (this.held >= 0) this.walk(this.held as Dir); }, left); else this.walk(this.held as Dir); } // a step is quicker than a tap of the finger, and one tap is one step
  }
  move(way: Dir) { this.act(() => this.game.move(way)); }
  command(c: Command | null, ...answers: Answer[]) { if (!c) return; this.act(() => { if (!this.game.commands.includes(c)) return false; this.last = c; this.changing = c === 'hold' || c === 'weapon' || c === 'armor' ? c : null; if (c === 'xamine') this.memory.told.add('case'); this.name(c); return this.game.do(c, ...answers); }); }
  /** The original writes the command's name before anything comes of it; where the rules say it themselves, it is not said twice. */
  private name(c: Command) { const s = this.game.s.place; if (s === 'town' && /^(speak|rob|xamine|pass|fight)$/.test(c)) return; this.line(name(c), 'dim', true); }
  answer(a: Answer) {
    const g = this.game, q = g.question; if (!q || this.busy) return; this.asked = 0; if (q.ask === 'pick') this.picked = Number(a); const said = saidOf(g, q, a); if (said && !LISTS.has(q.id)) { this.line(`${q.text}${q.ask === 'amount' && !/\?$/.test(q.text) ? ':' : ''} ${said}`, 'gold', false, true).asked = true; this.words(); } void this.run(() => g.answer(a));
  }
  private changing: 'hold' | 'weapon' | 'armor' | null = null;
  /** A turn is over: what a stranger would want to know is said, each thing once, and what is now in hand or worn after it was changed. The words are the page's own. */
  private after(g: Game) {
    const s = g.s, c = this.changing; this.changing = null; if (s.over) return; this.ofTheLook(); if (c) this.line(c === 'hold' ? (s.held ? W.nowHeld(itemName(s, s.held)) : W.nowNothing) : c === 'weapon' ? (s.weapon.kind ? W.nowUsed(PACK.arms[s.weapon.kind]) : W.nowBare) : s.armor.kind ? W.nowWorn(PACK.arms[s.armor.kind]) : W.nowPlain, 'page', false, true);
    const tell = (k: keyof typeof W.hints, on: boolean) => { if (!on || s.hero.level > 1 || this.memory.told.has(k)) return; this.memory.told.add(k); this.line(W.hints[k](handsNow() === 'touch'), 'page', false, true); };
    tell('onward', s.place === 'museum' && !!s.weapon.kind && s.story.exhibits[EXHIBIT.welcome] < 2);
    if (s.place === 'museum') { const m = s.museum, v = this.seen.you, [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][v.face], t = this.seen.corridor[v.x + dx + (v.y + dy) * 24]; tell('way', s.story.exhibits[EXHIBIT.welcome] >= 2); tell('case', t >= 224 && !m.close); tell('door', t === 129); } tell('knife', !s.weapon.kind && s.arms.slice(0, 5).some((a) => a.kind)); tell('outside', s.place === 'overworld' && !s.road.aboard && !s.road.meeting); tell('town', s.place === 'town');
  }
  /** A new game: what the manual of 1987 told its reader before he began. It stays until there is something else to read. */
  private first(g: Game) { if (g.s.turns > 0 || g.s.place !== 'museum') return; const have = coins(g.s); for (const t of W.first(handsNow() === 'touch', have.reduce((n, c) => n + c.count, 0), have[0]?.name ?? '')) this.line(t, 'page', false, true); }
  private walk(d: Dir) { if (this.free()) this.move(d); }
  private heldAt = 0;
  private hold(d: Dir | -1) { if (d >= 0) this.awake = true; if (this.inSolid && d >= 0) { this.solid!.press(d as Dir); return; } if (d < 0) this.solid?.release(); if (d !== this.held) this.heldAt = performance.now(); this.held = d; if (d >= 0) this.awake = true; if (d < 0) this.heldKey = ''; else if (this.free()) this.walk(d as Dir); else if (this.playing && this.busy && !this.waiting && !this.typing && !this.room.menu.open) this.next = () => this.walk(d as Dir); }
  /** A press on the picture: one step that way, or a turn. */
  private tap(e: PointerEvent) {
    if (!this.playing) return; this.awake = true; if (this.waiting || this.typing) return this.goOn(); if (this.game.question?.ask === 'contest') return this.point(e); if (this.inSolid) { if (this.free()) this.solid!.pointer(e); return; } const r = this.view.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (x < 0 || y < 0 || x > 1 || y > 1) return; let d: Dir;
    if (this.seen.above) { const hx = 12 / (this.view.width / 8), hy = 8 / 17, dx = (x - hx) * this.view.width, dy = (y - hy) * this.view.height; if (Math.hypot(dx, dy) < 8) return; d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; } else d = x < 0.25 ? 3 : x > 0.75 ? 1 : y > 0.82 ? 2 : 0;
    if (e.pointerType === 'mouse') { this.hold(d); addEventListener('pointerup', () => this.hold(-1), { once: true }); } else this.move(d);
  }
  private key(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || (!this.playing && !this.room.menu.open)) return; const typing = (e.target as Element)?.tagName === 'INPUT', k = e.key;
    if (this.room.menu.open) { if (k === 'Escape') { e.preventDefault(); this.room.menu.back1(); } else if (/^Arrow/.test(k) && !typing) { e.preventDefault(); this.pad.nudge(this.room.menu.el, WALK[k]); } return; }
    this.awake = true; if (k === 'Escape') { e.preventDefault(); if (e.repeat) return; const q = this.busy ? null : this.game.question, back = q && this.wayBack(q); if (back !== null && back !== undefined) return this.answer(back); this.room.menu.show('menu'); return; }
    if (this.waiting || this.typing) { if (k === 'Enter' || k === ' ') { e.preventDefault(); if (!e.repeat) this.goOn(); } return; }
    if (this.contest.live && this.play(e)) return; const q = this.game.question; if (q) return this.keyFor(q, e, typing); const on = (document.activeElement as HTMLElement | null)?.closest('#panel button, #bar button, #cross button');
    if (k in WALK && !(k >= '0' && k <= '9' && e.location !== 3)) { e.preventDefault(); if (e.repeat) return; this.heldKey = k; this.hold(WALK[k]); return; }
    if (k === 'Enter' && on) return; if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat) this.command(this.last); return; } if (e.repeat || k.length !== 1) return; const c = k.toLowerCase();
    if (c === 'g') return this.speed(); if (c === 'i') return this.room.menu.show('satchel'); if (c === 'v') return this.room.menu.show('map'); if (c === 'j') return this.room.menu.show('journal'); if (c === 'e' && this.saves()) return this.room.menu.show('saves');
    const cmd = this.game.commands.find((o) => o[0] === c); if (cmd) { e.preventDefault(); this.command(cmd); } else if (this.busy) { const o = ORDER.find((x) => x[0] === c); if (o) this.next = () => this.command(o); }
  }
  private keyFor(q: Question, e: KeyboardEvent, typing: boolean) {
    const k = e.key, box = this.box(); if (this.busy) return; if (q.ask === 'way' && k in WALK) { e.preventDefault(); if (!e.repeat) this.answer(WALK[k]); return; } if (/^Arrow/.test(k) && !(typing && WALK[k] % 2)) { e.preventDefault(); this.pad.nudge(box, WALK[k]); return; } if (e.repeat) return;
    if (q.ask === 'contest' && /^[1-6]$/.test(k)) { e.preventDefault(); box.querySelector<HTMLElement>(`[data-k="bucket${k}"]`)?.click(); return; } if (q.ask === 'yes' && /^[yn]$/i.test(k)) { e.preventDefault(); this.answer(k.toLowerCase() === 'y'); } else if (q.ask === 'pick' && /^[0-9]$/.test(k)) { const all = listed(q), n = +k ? all.filter((c) => !c.none)[+k - 1] : all.find((c) => c.none); if (n) { e.preventDefault(); this.answer(n.id); } }
    else if (k === 'Enter' && !box.contains(document.activeElement)) { e.preventDefault(); box.querySelector<HTMLElement>('.usual, .main')?.click(); }
  }
  /** The answer that leaves things as they are, if there is one: what was in hand stays in hand, a shop is left, no gold is put down. */
  private wayBack(q: Question): Answer | null { if (q.ask === 'amount') return 0; if (q.ask !== 'pick') return null; const keeps = this.kept(q); return keeps ?? listed(q).find((c) => c.none)?.id ?? null; }
  /** What is in use now, when the list is one to change it. */
  private kept(q: Question): number | null { const s = this.game.s, c = this.changing; if (q.ask !== 'pick' || !LISTS.has(q.id) || !c) return null; const now = c === 'hold' ? s.held || null : s[c].slot; return now !== null && q.choices.some((o) => o.id === now) ? now : null; }
  /** While the stadium runs, the keys are the hero's: the last way that is still held counts [173 $7658]. */
  private play(e: KeyboardEvent): boolean {
    const d = WALK[e.key]; if (d !== undefined && !(e.key >= '0' && e.key <= '9' && e.location !== 3)) { e.preventDefault(); if (!e.repeat) { this.keys = [...this.keys.filter((x) => x !== d), d]; this.contest.turn(d); } return true; }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Shift') { e.preventDefault(); if (!e.repeat) this.contest.shoot(true); return true; } return false;
  }
  private unplay(e: KeyboardEvent) { const d = WALK[e.key]; if (d !== undefined) { this.keys = this.keys.filter((x) => x !== d); this.contest.turn(this.keys.at(-1) ?? -1); } if (e.key === ' ' || e.key === 'Enter' || e.key === 'Shift') this.contest.shoot(false); }
  /** A finger on the picture of one of those games: the bucket under it, or the side it points to, for as long as it stays. */
  private point(e: PointerEvent) {
    const where = (o: PointerEvent) => { const r = this.view.getBoundingClientRect(); return [((o.clientX - r.left) / r.width) * this.view.width, ((o.clientY - r.top) / r.height) * this.view.height]; }, [x, y] = where(e); if (!this.contest.live) return this.contest.bucket(x, y, this.view.width);
    const q = this.game.question as Extract<Question, { ask: 'contest' }>, at = (o: PointerEvent) => { const [px, py] = where(o), dx = px - 160, dy = py - 100; if (Math.hypot(dx, dy) > 10) this.contest.hands((Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir, !!q.terms.weapon); }, end = (o: PointerEvent) => { if (o.pointerId !== e.pointerId) return; this.contest.hands(null, false); removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); }, go = (o: PointerEvent) => { if (o.pointerId === e.pointerId) at(o); };
    at(e); addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  /** The controller's buttons. */
  private button(w: string) {
    const m = this.room.menu; if (m.open) { if (w === 'back') m.back1(); if (w === 'prev') m.turn(-1); if (w === 'next') m.turn(1); if (w === 'menu') m.hide(); return; } if (!this.playing) return;
    if (this.waiting || this.typing) { if (w === 'main' || w === 'back') this.goOn(); return; } if (this.contest.live) { if (w === 'main') { this.contest.shoot(true); this.contest.shoot(false); } return; } if (w === 'main') this.command(this.last); if (w === 'back' && this.game.question?.ask === 'yes') this.answer(false); if (w === 'more') $('#panel').querySelector<HTMLElement>('button')?.focus(); if (w === 'map') m.show('map'); if (w === 'prev') m.show('satchel'); if (w === 'next' || w === 'menu') m.show('menu');
  }
  /** The arrow keys move from button to button. */
  nudge(scope: HTMLElement, d: number) { this.pad.nudge(scope, d); }
  /** The menu has opened: nobody walks on under it. */
  hold_() { this.hold(-1); this.next = null; }
  get padName() { return this.pad.name; }
  private speed() { this.room.menu.show('settings'); }
  /** The original's End, which saves, is there only outdoors and in a dungeon. */
  private saves() { return this.game.s.place === 'overworld' || this.game.s.place === 'dungeon'; }

  // ---- the clock ------------------------------------------------------------------------------------------------
  private frame(now: number) {
    this.pad.poll(now); if (!this.playing) return; const m = this.motion; m.calm = calmly(); if (!m.calm) { const t = (now * 60) / 1000; m.since += t - m.clock; m.clock = t; } const past = now - this.beat; this.beat = now; if (!this.room.menu.open) { if (!document.hidden) this.contest.frame(past, m.calm); this.paint(); }
    // Whoever waits too long loses the turn. Not while anything is open, being told, or out of sight, and not with less motion.
    this.measure(now); if (!this.free() || !this.awake || document.hidden || m.calm || this.solid?.looksAbout) { this.idle = now; return; } if (now - this.idle > patience()) { this.idle = now; this.act(() => { if (this.inSolid) this.line(W.timePasses, 'dim', true); else this.name('pass'); return this.game.pass(); }, false); }
  }
  private paint() {
    const solid = this.inSolid, f = $('#frame'); if (f.dataset.look !== (solid ? 'solid' : 'old')) { f.dataset.look = $('#game').dataset.look = solid ? 'solid' : 'old'; f.dataset.hung = String(!solid && !!this.solid); this.fit(); }
    const s = this.seen, t = s.table; if (this.game.s.over !== 'won' || this.busy) this.wonAt = this.beat; else if (!this.motion.calm) s.ending = 1 + ((4 + Math.floor((this.beat - this.wonAt) / 7000)) % 5); if (solid) return this.solid!.draw(this.beat, this.blank); s.board = t?.game === 'flipflop' ? this.contest.boardNow(t) : null; if (s.board && this.game.question?.id === 'contests.whatColor') s.board.red = null; s.arena = t?.game === 'stadium' ? this.contest.arenaNow(t) : null; if (s.board) s.board.narrow = this.tall; const p = (this.shot = this.look.draw(s, this.motion)), v = this.view; if (v.width !== p.w || v.height !== p.h || !this.image) { v.width = p.w; v.height = p.h; this.image = this.g.createImageData(p.w, p.h); this.fit(); }
    const out = new Uint32Array(this.image.data.buffer); if (this.blank >= 1) out.fill(0xff000000); else { (p as Screen).paint(out); if (this.blank > 0) shade(out, p.w, this.blank); } this.g.putImageData(this.image, 0, 0);
  }
  /** Black comes over the picture and goes again in the machine's own way, by whole dots. */
  private dark(on: boolean, ms = 120): Promise<void> {
    const to = on ? 1 : 0, from = this.blank, mine = ++this.blanking; if (from === to) return Promise.resolve(); if (calmly()) { this.blank = to; return Promise.resolve(); } const t0 = performance.now();
    return new Promise((ok) => { const go = () => { if (mine !== this.blanking) return ok(); const q = Math.min(1, (performance.now() - t0) / ms); this.blank = from + (to - from) * q; if (q < 1) requestAnimationFrame(go); else ok(); }; go(); });
  }
  /** Who is fought: told to the scene, and remembered, so that a first battle can be told from a later one. */
  private fight(): Fight | null { const c = this.seen.card; if (!c) return null; const first = !this.memory.met.has(c.kind); this.memory.met.add(c.kind); return { kind: c.kind, count: this.group, name: PACK.foes[c.kind].name, first }; }
  private glow(k: string) { const f = $('#frame'); f.dataset.glow = ''; void f.offsetWidth; f.dataset.glow = k; }
  private get tall() { return innerWidth <= 820 && innerHeight >= innerWidth; } // this and the next as in web/style.css
  private get short() { return innerHeight <= 520 && innerWidth > innerHeight; }
  /** The picture as large as whole dots allow. All that is seen in play has one frame, as wide as a town, and what is narrower stands in the middle of it on black; the boards of the two games played by hand have another. */
  private fit() {
    if (!this.playing) return; if (this.inSolid) { const s = $('#stage'), f = $('#frame'); f.style.width = f.style.height = ''; this.solid!.size(s.clientWidth, s.clientHeight, devicePixelRatio || 1); this.squeeze(); return; } const s = $('#stage'), v = this.view, r = devicePixelRatio || 1, f = $('#frame'), pad = f.offsetWidth - f.clientWidth, { tall, short } = this, big = v.width > 200 && !tall; f.dataset.big = String(v.width > 200);
    // Where the picture's own size decides how large its place is, the place cannot be asked: upright it takes what words and commands leave, on its side the full height.
    const w = ((tall ? innerWidth : short ? innerWidth * 0.6 : s.clientWidth - 4) - pad) * r, t = ((tall ? innerHeight - 384 : short ? innerHeight : s.clientHeight - 2) - pad) * r, wide = tall || short ? v.width : Math.max(200, v.width), high = big ? 200 : v.height, n = Math.max(1, Math.floor(Math.min(w / wide, t / (tall || short ? v.height : high)))); v.style.width = `${(v.width * n) / r}px`; v.style.height = `${(v.height * n) / r}px`; f.style.width = tall || short ? '' : `${(wide * n) / r + pad}px`; f.style.height = tall || short ? '' : `${(high * n) / r + pad}px`; this.squeeze();
  }
  /** The commands closer together, and then side by side, before one of them is hidden. */
  private squeeze() {
    const p = $('#panel'); delete p.dataset.tight; if (!this.tall && !this.short) for (const t of ['1', '2']) { if (p.scrollHeight <= p.clientHeight + 1) break; p.dataset.tight = t; } p.dataset.more = String(p.scrollHeight > p.clientHeight + 1);
  }

  // ---- words ----------------------------------------------------------------------------------------------------
  /** How many lines the window holds before a press must clear it. */
  private room_() { return Math.max(3, Math.floor($('#feed').clientHeight / (parseFloat(getComputedStyle($('#feed')).lineHeight) || 26))); }
  private line(t: string, tone: Tone, step: boolean, told = false): Said {
    if (step) { if (this.did?.t === t) this.did.n++; else this.did = { t, n: 1 }; this.words(); return { t, tone, step, n: 1, turn: this.turn }; } // what was done has a line of its own, always in the same place
    if (!step && !told) { const l = this.lines.at(-1), day = Math.floor(this.game.s.days) + 1; if (l && l.t === t && l.day === day) l.n = (l.n ?? 1) + 1; else this.lines.push({ t, day }); if (this.lines.length > 600) this.lines.splice(0, 200); }
    const s: Said = { t, tone, step, n: 1, turn: this.turn }; this.feed.push(s); if (this.feed.length > 60) this.feed.splice(0, 20); return s;
  }
  private async say(text: string, o: { tone: Tone; step: boolean; spell: boolean; told: boolean }) {
    const s = this.line(text, o.tone, o.step, o.told); if (!o.step && !o.told) this.fresh += 1 + Math.floor(text.length / 90); this.words(); if (o.spell) this.speak(); if (!o.spell || calmly() || prefs.speech === 'pages') return;
    const el = $('#feed').lastElementChild as HTMLElement; let done = false; this.typing = () => { done = true; }; el.setAttribute('aria-label', text); const full = text; let i = 0; const pace = 8 * slower();
    while (i < full.length && !done && this.playing) { i++; el.innerHTML = ''; el.append(full.slice(0, i), h('i', { cls: 'ahead' }, full.slice(i))); const c = full[i - 1]; await new Promise((r) => setTimeout(r, /[.!?…]/.test(c) && full[i] === ' ' ? pace * 14 : c === ',' ? pace * 6 : pace)); }
    el.textContent = full; this.typing = null; void s;
  }
  /** While somebody speaks the commands are dim, from the first word to the end of the turn. */
  private speak() { this.speaks = true; document.body.dataset.panel = 'wait'; }
  private ask() { this.speaks = true; this.asked = performance.now(); return new Promise<void>((ok) => { const was = this.game; this.waiting = () => { this.waiting = null; this.fresh = 0; this.draw(); if (was === this.game) ok(); }; this.draw(); }); }
  /** Finish the speech that is being spelled out, or go on from one that has been read. Not in the same breath as it appeared. */
  private goOn() { if (this.typing) return this.typing(); if (this.waiting && performance.now() - this.asked > 150) this.waiting(); }
  private words() {
    const now = this.turn, f = $('#feed'); patch(f, this.feed.filter((l) => !this.dealt || l.turn < this.dealtFrom).slice(-24) /* what is said in a shop is read in the shop, and here afterwards */
      .map((l, i, a) => h('p', { cls: `${l.tone} ${l.turn < now ? 'old' : ''} ${i === a.length - 1 ? 'latest' : ''}`.trim() }, l.t, l.n > 1 ? h('span', { cls: 'times' }, ` ×${l.n}`) : null))); f.scrollTop = f.scrollHeight;
    const d = this.did; patch($('#did'), d ? [d.t, d.n > 1 ? h('span', { cls: 'times' }, ` ×${d.n}`) : ''].map((x) => (typeof x === 'string' ? document.createTextNode(x) : x)) : []);
  }
  /** The alarm has just gone up: what follows is seen in the street and not on a shop's board. */ private uproar = false;
  /** Words large on the black, or the name of a place as one comes down to it. */
  private words_(lines: readonly string[] | null, name = false) { document.querySelector('#black')?.remove(); if (!lines) return; const b = h('div', { id: 'black', cls: name ? 'name' : '' }, ...lines.map((t) => h('p', {}, t))); $('#frame').append(b); }
  private other(e: Event) { if (e.e === 'counter') { this.dealtFrom = this.turn; this.shop = { at: e.at, name: e.name }; this.memory.served(this.seen, this.game.s, this.shop); this.dealing(); } if (e.e === 'scene') { this.solid?.scene(e.id); if (e.id === 'guardians' && this.inSolid) { this.shop = null; $('#counter').hidden = true; } } if (e.e === 'met') this.group = e.count; if (e.e === 'slain') this.group--; if (e.e === 'alarm') { $('#frame').dataset.alarm = String(e.on); if (e.on && this.inSolid) this.uproar = true; } if (e.e === 'counter' && this.uproar && this.inSolid) { this.shop = null; $('#counter').hidden = true; } }

  // ---- beside the picture -------------------------------------------------------------------------------------------
  placeName() { const v = this.seen; switch (v.place) { case 'overworld': return W.lands[Math.min(this.seen.land, 3)]; case 'town': return PACK.towns[v.which]; case 'museum': return W.museum; case 'dungeon': return `${W.dungeons[v.which]}, ${W.floor(v.floor)}`; case 'castle': return W.castle; case 'fortress': return W.fortress; } }
  status() {
    const v = this.seen, s = this.game.s, hp = v.hero, low = hp.hp <= PLACES[s.place].lowAt(s), n = (x: number) => Math.max(0, Math.floor(x)).toLocaleString('en');
    patch($('#status'), [h('h1', {}, h('b', {}, s.name), h('span', {}, W.level(hp.level))), h('p', { cls: 'where' }, this.placeName()), h('div', { cls: `bar ${low ? 'low' : ''}`, role: 'img', 'aria-label': `${W.hitPoints} ${n(hp.hp)}` }, h('i', { style: `width:${Math.max(0, Math.min(100, (100 * hp.hp) / hp.maxHp))}%` })),
      h('div', { cls: 'purse' }, h('span', { cls: low ? 'low' : '' }, W.hitPoints, ' ', h('b', {}, n(hp.hp))), h('span', { cls: hp.food < 15 ? 'low' : '' }, W.food, ' ', h('b', {}, n(hp.food))), h('span', { cls: 'g' }, W.gold, ' ', h('b', {}, n(hp.gold)))), v.place === 'museum' ? h('p', { cls: 'coins' }, W.coins, ' ', h('b', {}, coins(s).map((c) => `${c.count} ${c.name}`).join(', ') || W.noCoins)) : null].filter((x) => x !== null));
    document.body.dataset.flying = String(v.flying); this.room.noise.where(v.ending ? null : { place: v.place, fight: !!v.fight, alarm: v.alarm }); const f = $('#frame'); f.dataset.place = v.place; f.dataset.alarm = String(v.alarm); f.dataset.water = v.water; f.dataset.siren = String(v.siren);
  }
  /** Everything beside the picture, from what is so now. */
  draw() {
    if (!this.playing) return; const q = this.busy ? null : this.game.question, b = document.body.dataset; b.panel = this.speaks || this.waiting || (this.shop && this.dealt) || (this.busy && this.seen.table) ? 'wait' : q ? 'ask' : 'free'; this.status();
    const p = $('#panel'), was = (document.activeElement as HTMLElement | null)?.dataset?.k;
    if (q && !this.dealt) patch(p, this.questions(q)); else if (this.busy && this.seen.table) { const c = this.contest.standing(); if (c) patch(p, [c]); } /* in a game what was asked last stays, dimmed, until something else is asked */ else patch(p, this.game.s.over && !this.busy ? [this.end()] : [this.commands()]); const go = $('#go'); go.hidden = !this.waiting; if (this.waiting) patch(go, [button(W.goAhead, () => this.goOn(), { cls: 'main', k: 'goon', key: 'Enter' })]); if (this.waiting) { const f = $('#feed'); f.scrollTop = f.scrollHeight; }
    patch($('#bar'), (['map', 'journal', 'satchel', 'menu'] as const).map((k) => { const x = button(icon(k) as unknown as Node, () => this.room.menu.show(k), { k: 'bar' + k, key: { map: 'V', journal: 'J', satchel: 'I', menu: 'Esc' }[k] }); x.querySelector('kbd')!.before(h('span', {}, k === 'map' ? W.mapName : W[k])); return x; }));
    this.dealing(); this.squeeze(); if (!q && was) document.querySelector<HTMLElement>(`#panel [data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  /** Dealing in one of eight houses fills the picture with that house, from the moment its keeper serves you until the turn is over: what he says, and what he asks. */
  private get dealt() { return !!this.shop && this.shop.at in TRADES; }
  private dealing() {
    const c = $('#counter'), q = this.busy ? null : this.game.question; c.hidden = !this.dealt; if (!this.dealt) return; const rows = q?.ask === 'pick', priced = rows && q.choices.some((x) => x.price !== undefined), said = this.feed.filter((l) => l.turn >= this.dealtFrom && !l.step && !l.asked && l.t !== titleOf(this.shop!) && l.t !== q?.text).slice(-4);
    patch(c, [counterCard(this.shop!, this.seen.hero.gold, priced ? priceList(q as Extract<Question, { ask: 'pick' }>, (a) => this.answer(a), q!.text) : h('div', { cls: 'talk' }, ...said.map((l) => h('p', {}, l.t)), ...(rows ? [priceList(q as Extract<Question, { ask: 'pick' }>, (a) => this.answer(a), q!.text)] : q ? this.questions(q) : [])))]); this.shrink(c);
  }
  /** Large letters in a small shop: a little smaller again, until the whole list can be seen. */
  private shrink(c: HTMLElement) { c.style.zoom = ''; const box = c.querySelector<HTMLElement>('.list, .talk'); if (!box) return; let z = parseFloat(getComputedStyle(c).zoom) || 1; while (z > 0.75 && box.scrollHeight > box.clientHeight + 1) { z -= 0.06; c.style.zoom = String(z); } }
  /** The story is told. The original goes round with its five pictures for ever [131:330-341]. */
  private end() { return h('div', { cls: 'asks' }, h('h2', {}, W.over.title), h('p', {}, W.over.text), button(W.toTitle, () => this.room.home(), { cls: 'main', k: 'home' }), button(W.journal, () => this.room.menu.show('journal'), { k: 'endjournal' })); }
  /** Where the open question stands. */
  private box() { return this.dealt ? $('#counter') : $('#panel'); }
  private commands() {
    const s = this.game.s; if (!this.busy || !this.offered) { const arm = (w: 'weapon' | 'armor') => { const o = s[w]; return o.kind ? PACK.arms[o.kind] : w === 'weapon' ? W.bareHands : W.noArmour; }; this.offered = { can: PLACES[s.place].commands, note: { armor: arm('armor'), weapon: arm('weapon'), hold: s.held ? itemName(s, s.held) : W.nothing.toLowerCase() } }; } const { can, note } = this.offered; // not before the turn has been shown
    const here = s.place === 'dungeon' && !this.busy ? s.dungeon?.here : 0, apt = here === 10 || here === 13 ? 'c-climb' : here === 14 || here === 15 ? 'c-open' : ''; const one = (label: string, on: () => void, k: string, o: { note?: string; last?: boolean; page?: boolean } = {}) => { const b = h('button', { type: 'button', cls: `cmd ${o.last ? 'last' : ''} ${o.page ? 'page' : ''} ${k === apt ? 'apt' : ''}`.replace(/ +/g, ' ').trim(), on, 'data-k': k, title: o.last ? W.repeats : undefined, 'aria-keyshortcuts': label[0] }, h('span', {}, h('b', {}, label[0]), label.slice(1)), o.note ? h('small', {}, o.note) : null); return b; };
    const own: [string, () => void, string, string?][] = [[W.end, () => this.room.menu.show('saves'), 'c-end', W.endNote], [W.gamespeed, () => this.speed(), 'c-speed', String(prefs.speed)], [W.inventory, () => this.room.menu.show('satchel'), 'c-inventory', W.satchel.toLowerCase()]];
    const all = [...ORDER.filter((c) => can.includes(c)).map((c) => ({ label: name(c), el: one(name(c), () => this.command(c), 'c-' + c, { note: note[c], last: c === this.last }) })), ...own.filter(([, , k]) => k !== 'c-end' || this.saves()).map(([label, on, k, n]) => ({ label, el: one(label, on, k, { note: n, page: true }) }))].sort((a, b) => (handsNow() === 'touch' ? firstBy(b.el, s.place === 'dungeon') - firstBy(a.el, s.place === 'dungeon') : 0) || (a.label < b.label ? -1 : 1));
    return h('div', { cls: 'cmds', role: 'toolbar', 'aria-label': W.commands }, ...all.map((a) => a.el));
  }

  // ---- questions ------------------------------------------------------------------------------------------------------
  private put(q: Question, cold = false) { if (q.ask === 'contest') this.contest.ask(q, cold); this.words(); this.draw(); const box = this.box(); (box.querySelector<HTMLElement>('input') ?? box.querySelector<HTMLElement>('.usual') ?? box.querySelector<HTMLElement>('.main') ?? box.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); }
  private questions(q: Question): HTMLElement[] {
    const head = h('h2', {}, LISTS.has(q.id) && this.last ? name(this.last) : q.text); // the original's list stood above its question; here it has the name of the command for a heading
    switch (q.ask) {
      case 'yes': return [h('div', { cls: 'asks' }, head, button(W.yes, () => this.answer(true), { k: 'yes', key: 'Y', cls: q.usual ? 'usual' : '' }), button(W.no, () => this.answer(false), { k: 'no', key: 'N', cls: q.usual ? '' : 'usual' }))];
      case 'way': return [h('div', { cls: 'asks ways' }, head, ...(['north', 'west', 'east', 'south'] as const).map((k) => button(icon({ north: 'up', west: 'left', east: 'right', south: 'down' }[k]) as unknown as Node, () => this.answer(['north', 'east', 'south', 'west'].indexOf(k)), { k, cls: `way ${k}`, label: W[k], note: W[k] })))];
      case 'pick': return [h('div', { cls: `asks picks ${q.choices.length > 3 && q.choices.every((c) => c.label.length < 4) ? 'short' : ''}`.trim() }, head, ...listed(q).map((c) => { const b = button(choiceName(this.game.s, c.label), () => this.answer(c.id), { k: 'pick' + c.id, key: c.key, note: [c.id === this.kept(q) ? (this.changing === 'hold' ? W.bag.held : this.changing === 'armor' ? W.bag.worn : W.bag.inHand) : '', c.count !== undefined && c.count !== 1 ? `×${c.count}` : '', c.price !== undefined ? c.price.toLocaleString('en') : ''].filter(Boolean).join(' ') || undefined, cls: c.id === q.usual ? 'usual' : '' }); return b; }), this.kept(q) === null ? null : button(W.keep, () => this.answer(this.kept(q)!), { k: 'keep', key: 'Esc', cls: 'keep' }))];
      case 'amount': return [this.amount(q, head)];
      case 'contest': return [this.contest.panel(q)];
    }
  }
  /** The most it makes sense to name: what the purse holds, and for spells and herbs no more than can be carried, which the shop says only after you have asked [154:4950, 5470; src/town/shops.ts]. */
  private most(q: Extract<Question, { ask: 'amount' }>) { const have = this.game.s.items, spell = this.picked + ITEM.flame - 1; if (q.id === 'contests.enterBetOrQuit') return Math.min(q.most, 500); if (q.id !== 'town.howMany') return q.most; return Math.min(q.most, this.shop?.at === 'magic' ? (spell === ITEM.killFlash ? 20 : 100) - have[spell] : 40 - have[ITEM.herbs]); }
  private amount(q: Extract<Question, { ask: 'amount' }>, head: HTMLElement) {
    const all = this.most(q), whole = /deposit|withdraw|pay/i.test(q.id); /* it starts at one thing or at nothing: nobody spends all he has by leaning on Enter */
    const box = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 65535, value: q.id === 'town.howMany' ? 1 : '', 'aria-label': W.howMany, 'data-k': 'amount' }) as HTMLInputElement, send = () => { if (!box.value) return box.focus(); const n = Math.floor(+box.value); if (Number.isFinite(n) && n >= 0) this.answer(Math.min(65535, n)); }, by = (d: number) => { box.value = String(Math.max(0, Math.min(65535, Math.floor(+box.value || 0) + d))); };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) send(); } }); setTimeout(() => box.select(), 0);
    return h('div', { cls: 'asks amount' }, head, h('div', { cls: 'count' }, button('−', () => by(-1), { k: 'less', label: W.less }), box, button('+', () => by(1), { k: 'more', label: W.more })), h('div', { cls: 'row' }, all > 0 && all < 32767 ? button(whole ? W.all(all.toLocaleString('en')) : W.most(all.toLocaleString('en')), () => { box.value = String(all); }, { k: 'all' }) : null, button(W.none, () => { box.value = '0'; send(); }, { k: 'none', key: 'Esc' })), button(W.done, send, { k: 'done', cls: 'main', key: 'Enter' }));
  }
}
/** An answer in words, to stand behind its question. */
const saidOf = (g: Game, q: Question, a: Answer) => (q.ask === 'yes' ? (a ? W.yes : W.no) : q.ask === 'pick' ? choiceName(g.s, q.choices.find((c) => c.id === a)?.label ?? '') : q.ask === 'amount' ? Number(a).toLocaleString('en') : q.ask === 'way' ? [W.north, W.east, W.south, W.west][a as number] : '');
/** The size of the picture beside a saved game: as much as is seen out of doors. */
const THUMB = [184, 136] as const;
/** “– choose above”: the original's list stood above these words. Here it stands beside them, under the name of the command, and they would only mislead. */
const LISTS = new Set<string>(['common.chooseAbove', 'common.selectAbove']);
/** Who starves in a dungeon dies there, and again in the open after the next turn: `woke` comes only then. The rules keep both deaths and the page shows one (Paul, 26 December 2026), so it lets that turn go by at once. */
const starved = (e: Event[]) => { let at = -1; e.forEach((x, i) => { if (x.e === 'fell' && x.how === 'died') at = i; }); return at >= 0 && !e.slice(at).some((x) => x.e === 'woke'); };
/** Take dots away in their order. */
function shade(out: Uint32Array, w: number, q: number) { const n = q * 16; for (let i = 0; i < out.length; i++) if (grain(i % w, Math.floor(i / w)) < n) out[i] = 0xff000000; }
