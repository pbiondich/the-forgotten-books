// The page of the game: the picture, the words under it, the commands beside it, and everything a player can press. It listens, calls the game (src/game.ts), and
// has the turn shown (show.ts). Nothing here knows a rule.
//
// The arrangement is the original's inside the family's page (docs/distinctives.md, 11): commands in a column on the left with hit points, food and gold, the
// picture to the right of them, and one window at the foot for all that is said. While a question is open its answers stand where the commands were.
import { Game } from '../src/game.ts';
import { PACK } from '../src/pack.ts';
import { PLACES } from '../src/places.ts';
import type { Dir } from '../src/state.ts';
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
import { calmly, icon, onPrefs, patience, prefs, setHands, slower } from './prefs.ts';
import { keep, type Card, type Key, type Line } from './saves.ts';
import type { Screen } from './screen.ts';
import { Seen } from './seen.ts';
import { Show, type Tone } from './show.ts';
import { counterCard, priceList, titleOf, TRADES } from './counter.ts';
import { Solid } from './solid/solid.ts';
import { plain, tell } from './solid/quick.ts';
import { thumb } from './thumb.ts';
import { W } from './words.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as E;
const ORDER: Command[] = ['armor', 'climb', 'disembark', 'fight', 'hold', 'leave', 'magic', 'open', 'pass', 'rob', 'speak', 'take', 'use', 'weapon', 'xamine'];
const name = (c: string) => c[0].toUpperCase() + c.slice(1);
/** The original's own keys for walking [101 $AB0D], beside the arrows. */
const WALK: Record<string, Dir> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, '@': 0, ';': 1, '/': 2, ':': 3, '8': 0, '6': 1, '2': 2, '4': 3 };
interface Said { t: string; tone: Tone; step: boolean; n: number; turn: number; /** A question: what is answered is put behind it. */ asked?: boolean; /** Steps taken one after another share a line. */ trail?: { t: string; n: number }[] }
/** What the menu and the title need of the page. */
export interface Room { menu: { open: boolean; show(p: 'map' | 'journal' | 'satchel' | 'menu' | 'saves' | 'settings'): void; hide(): void; back1(): void; turn(by: number): void; el: HTMLElement }; noise: Noise; /** To the title. */ home(): void }

export class Page {
  memory = new Memory(); game!: Game; seen!: Seen; lines: Line[] = []; playing = false; busy = false; last: Command = 'pass';
  private look: Look; private motion: Motion = { ...STILL, guards: new Map() }; private show: Show; private room: Room; private feed: Said[] = []; private turn = 0; private fresh = 0;
  private view = $<HTMLCanvasElement>('#view'); private g = this.view.getContext('2d')!; private image: ImageData | null = null; private blank = 1; private blanking = 0; private next: (() => void) | null = null; private held: Dir | -1 = -1; private heldKey = ''; private typing: (() => void) | null = null; private waiting: (() => void) | null = null; private asked = 0; private idle = 0; private shop: { at: string; name: string } | null = null; private pad: Pad; private group = 1; private dealtFrom = 0; private offered: { can: readonly Command[]; note: Partial<Record<Command, string>> } | null = null; private pic = ''; private picAt = 0;
  readonly contest: Contest; private beat = 0; private wonAt = 0; private keys: Dir[] = [];
  readonly arts: Arts; /** The solid world, when it is the look that was chosen and this machine can draw it. */ solid: Solid | null = null; private kept = 0;
  constructor(arts: Arts, room: Room) {
    this.arts = arts; this.room = room; this.look = new Flat(arts); const self = this; this.choose();
    this.contest = new Contest({ noise: room.noise, answer: (a) => this.answer(a), draw: () => this.draw(), late: (on) => { $('#frame').dataset.late = String(on); }, hurt: () => this.glow('hurt'), gold: () => this.seen.hero.gold });
    this.show = new Show({ get seen() { return self.seen; }, motion: this.motion, noise: room.noise, slower: () => slower() * (this.inSolid ? 0.67 : 1), calm: calmly, say: (t, o) => this.say(t, o), ask: () => this.ask(), full: () => this.fresh >= this.room_(), numbers: () => this.status(), ball: (way) => this.contest.fall(way), glow: (k) => this.glow(k), dark: (on, ms) => this.dark(on, ms), fight: () => this.fight(), other: (e) => this.other(e) });
    const frame = (now: number) => { this.frame(now); requestAnimationFrame(frame); }; requestAnimationFrame(frame);
    new ResizeObserver(() => this.fit()).observe($('#stage')); addEventListener('resize', () => this.fit());
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { if (e.key in WALK) this.solid?.release(WALK[e.key]); if (e.key === this.heldKey && !this.inSolid) this.hold(-1); this.unplay(e); }); addEventListener('blur', () => { this.hold(-1); this.keys = []; this.contest.hands(null, false); }); document.addEventListener('visibilitychange', () => { this.idle = performance.now(); if (document.hidden) this.hold(-1); });
    thumb($('#stage'), { may: () => this.playing && !this.inSolid && !this.game.question && !this.waiting && prefs.stick, hold: (d) => this.hold(d as Dir | -1), tap: (e) => this.tap(e) });
    $('#words').addEventListener('click', () => { if (this.waiting || this.typing) this.goOn(); });
    this.pad = new Pad({ scope: () => (this.room.menu.open ? this.room.menu.el : this.contest.live ? null : !this.playing ? $('#cover') : this.waiting ? $('#go') : this.game.question ? this.box() : null), hold: (d) => (this.contest.live ? this.contest.turn(d as Dir | -1) : this.hold(d as Dir | -1)), act: (w) => this.button(w), steer: () => false, tick() {}, found: () => this.draw(), used: () => setHands('pad') });
    onPrefs(() => { this.choose(); this.fit(); if (this.playing) this.draw(); });
  }

  // ---- the solid world (page/solid/) -------------------------------------------------------------------------
  private choose() { const on = prefs.look === 'solid'; if (on && !this.solid) { this.solid = Solid.make(this.arts, { seen: () => this.seen, state: () => this.game.s, motion: this.motion, free: () => this.free(), stride: (d) => this.stride(d), command: (c) => this.command(c), pace: () => 1.5 / slower() }); if (this.solid) this.view.before(this.solid.canvas); } else if (!on && this.solid) { this.solid.canvas.remove(); this.solid = null; } }
  /** Whether what is seen just now is the solid world, and not the original's picture in its frame. */
  get inSolid() { return !!this.solid && !!this.seen && this.solid.shows(this.seen); }
  /** One step of a walk in the solid world: a whole turn of the rules. When it was nothing but walking it is taken in at once and the walk goes on; anything else is shown as every turn is. */
  private stride(way: Dir): boolean {
    if (!this.free()) return false; const g = this.game; this.turn++; this.fresh = 0; try { if (!g.move(way)) return false; } catch (x) { console.error(x); g.take(); this.seen.all(g.s); return false; }
    if (g.question || !plain(g.events)) { void this.run(() => true); return false; } tell(g.take(), g, this.seen, this.room.noise); this.memory.look(this.seen, g.s); this.idle = performance.now(); this.status(); const now = performance.now(); if (now - this.kept > 900) { this.kept = now; this.save(); } return true;
  }

  // ---- a game begins, or goes on ---------------------------------------------------------------------------
  /** Take up a game. What it has just told (a new one has been told nothing yet) is shown. */
  async begin(g: Game, card: Card | null) {
    this.show.stop(); this.contest.stop(); this.typing = this.waiting = this.next = null; this.game = g; this.seen = new Seen(g.s); if (g.question && g.s.place === 'museum' && g.s.museum.stale) this.seen.plaque = g.s.museum.display; this.memory = new Memory(card?.memory); this.lines = card?.lines ?? []; this.feed = []; this.fresh = 0; this.shop = null; this.offered = null; this.group = g.s.road.meeting?.count ?? 1; this.playing = true; this.busy = true; this.last = 'pass'; Object.assign(this.motion, STILL, { guards: new Map(), calm: calmly() }); for (const l of this.lines.slice(-4)) this.feed.push({ t: l.t, tone: 'dim', step: false, n: l.n ?? 1, turn: 0 });
    document.body.dataset.playing = 'true'; this.blank = 1; this.fit(); this.draw(); this.words(); this.memory.look(this.seen, g.s); const e = g.take(); await this.dark(false); if (g !== this.game) return; if (e.length) await this.shown(e); this.busy = false; this.contest.sync(this.seen.table); if (g.question) this.put(g.question, !e.length); this.idle = performance.now(); this.draw(); this.save();
  }
  leave() { this.show.stop(); this.contest.stop(); this.room.noise.music(null); this.room.noise.where(null); this.playing = false; this.hold(-1); document.body.dataset.playing = 'false'; this.typing = this.waiting = null; }
  card(): Card { const s = this.game.s; return { at: Date.now(), place: this.placeName(), name: s.name, level: s.hero.level, day: Math.floor(s.days) + 1, pic: this.snap(), over: !!s.over, lines: this.lines.slice(-400), memory: this.memory.kept() }; }
  /** The picture as it stands, for the list of saved games. */
  private snap() { if (this.inSolid) return this.solid!.snap(); if (this.blank > 0) return this.pic; if (performance.now() - this.picAt > 1500 || !this.pic) { try { this.pic = this.view.toDataURL('image/png'); } catch { /* no picture then */ } this.picAt = performance.now(); } return this.pic; }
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
    const g = this.game; this.busy = true; this.draw(); await this.show.play(e, g); if (g !== this.game || !this.playing) return; this.memory.look(this.seen, g.s); this.contest.sync(this.seen.table); this.busy = false; this.idle = performance.now(); if (g.question) this.put(g.question); else this.shop = null; this.draw(); this.words(); this.save();
    const n = this.next; this.next = null; if (n && !g.question) n(); else if (this.held >= 0) this.walk(this.held as Dir);
  }
  move(way: Dir) { this.act(() => this.game.move(way)); }
  command(c: Command, ...answers: Answer[]) { this.act(() => { if (!this.game.commands.includes(c)) return false; this.last = c; this.name(c); return this.game.do(c, ...answers); }); }
  /** The original writes the command's name before anything comes of it; where the rules say it themselves, it is not said twice. */
  private name(c: Command) { const s = this.game.s.place; if (s === 'town' && /^(speak|rob|xamine|pass|fight)$/.test(c)) return; this.line(name(c), 'dim', true); }
  answer(a: Answer) { const g = this.game, q = g.question; if (!q || this.busy) return; this.asked = 0; const l = this.feed.at(-1), said = saidOf(q, a); if (l?.asked && said) l.t += `${q.ask === 'amount' ? ':' : ''} ${said}`; void this.run(() => g.answer(a)); }
  private walk(d: Dir) { if (this.free()) this.move(d); }
  private hold(d: Dir | -1) { if (this.inSolid && d >= 0) { this.solid!.press(d as Dir); return; } if (d < 0) this.solid?.release(); this.held = d; if (d < 0) this.heldKey = ''; else if (this.free()) this.walk(d as Dir); else if (this.playing && this.busy && !this.waiting && !this.typing && !this.room.menu.open) this.next = () => this.walk(d as Dir); }
  /** A press on the picture: one step that way, or a turn. */
  private tap(e: PointerEvent) {
    if (!this.playing) return; if (this.waiting || this.typing) return this.goOn(); if (this.game.question?.ask === 'contest') return this.point(e); if (this.inSolid) { if (this.free()) this.solid!.pointer(e); return; } const r = this.view.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (x < 0 || y < 0 || x > 1 || y > 1) return; let d: Dir;
    if (this.seen.above) { const hx = 12 / (this.view.width / 8), hy = 8 / 17, dx = (x - hx) * this.view.width, dy = (y - hy) * this.view.height; if (Math.hypot(dx, dy) < 8) return; d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; } else d = x < 0.25 ? 3 : x > 0.75 ? 1 : y > 0.82 ? 2 : 0;
    if (e.pointerType === 'mouse') { this.hold(d); addEventListener('pointerup', () => this.hold(-1), { once: true }); } else this.move(d);
  }
  private key(e: KeyboardEvent) {
    if (!this.playing || e.ctrlKey || e.metaKey || e.altKey) return; const typing = (e.target as Element)?.tagName === 'INPUT', k = e.key;
    if (this.room.menu.open) { if (k === 'Escape') { e.preventDefault(); this.room.menu.back1(); } else if (/^Arrow/.test(k) && !typing) { e.preventDefault(); this.pad.nudge(this.room.menu.el, WALK[k]); } return; }
    if (k === 'Escape') { e.preventDefault(); if (e.repeat) return; this.room.menu.show('menu'); return; }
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
    else if (k === 'Enter' && !box.contains(document.activeElement)) { e.preventDefault(); box.querySelector<HTMLElement>('.main')?.click(); }
  }
  /** While the stadium runs, the keys are the hero's: the last way that is still held counts [173 $7658]. */
  private play(e: KeyboardEvent): boolean {
    const d = WALK[e.key]; if (d !== undefined && !(e.key >= '0' && e.key <= '9' && e.location !== 3)) { e.preventDefault(); if (!e.repeat) { this.keys = [...this.keys.filter((x) => x !== d), d]; this.contest.turn(d); } return true; }
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Shift') { e.preventDefault(); if (!e.repeat) this.contest.shoot(true); return true; } return false;
  }
  private unplay(e: KeyboardEvent) { const d = WALK[e.key]; if (d !== undefined) { this.keys = this.keys.filter((x) => x !== d); this.contest.turn(this.keys.at(-1) ?? -1); } if (e.key === ' ' || e.key === 'Enter' || e.key === 'Shift') this.contest.shoot(false); }
  /** A finger on the picture of one of those games: the bucket under it, or the side it points to, for as long as it stays. */
  private point(e: PointerEvent) {
    const where = (o: PointerEvent) => { const r = this.view.getBoundingClientRect(); return [((o.clientX - r.left) / r.width) * this.view.width, ((o.clientY - r.top) / r.height) * this.view.height]; }, [x, y] = where(e); if (!this.contest.live) return this.contest.bucket(x, y);
    const q = this.game.question as Extract<Question, { ask: 'contest' }>, at = (o: PointerEvent) => { const [px, py] = where(o), dx = px - 160, dy = py - 100; if (Math.hypot(dx, dy) > 10) this.contest.hands((Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0) as Dir, !!q.terms.weapon); }, end = (o: PointerEvent) => { if (o.pointerId !== e.pointerId) return; this.contest.hands(null, false); removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); }, go = (o: PointerEvent) => { if (o.pointerId === e.pointerId) at(o); };
    at(e); addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end);
  }
  /** The controller's buttons. */
  private button(w: string) {
    const m = this.room.menu; if (m.open) { if (w === 'back') m.back1(); if (w === 'prev') m.turn(-1); if (w === 'next') m.turn(1); if (w === 'menu') m.hide(); return; } if (!this.playing) return;
    if (this.waiting || this.typing) { if (w === 'main' || w === 'back') this.goOn(); return; } if (this.contest.live) { if (w === 'main') { this.contest.shoot(true); this.contest.shoot(false); } return; } if (w === 'main') this.command(this.last); if (w === 'back' && this.game.question?.ask === 'yes') this.answer(false); if (w === 'more') $('#panel').querySelector<HTMLElement>('button')?.focus(); if (w === 'map') m.show('map'); if (w === 'prev') m.show('satchel'); if (w === 'next' || w === 'menu') m.show('menu');
  }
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
    if (!this.free() || document.hidden || m.calm) { this.idle = now; return; } if (now - this.idle > patience()) { this.idle = now; this.act(() => { this.name('pass'); return this.game.pass(); }, false); }
  }
  private paint() {
    const solid = this.inSolid, f = $('#frame'); if (f.dataset.look !== (solid ? 'solid' : 'old')) { f.dataset.look = $('#stage').dataset.look = solid ? 'solid' : 'old'; this.fit(); } if (solid) return this.solid!.draw(this.beat, this.blank);
    const s = this.seen, t = s.table; if (this.game.s.over !== 'won' || this.busy) this.wonAt = this.beat; else if (!this.motion.calm) s.ending = 1 + ((4 + Math.floor((this.beat - this.wonAt) / 7000)) % 5); s.board = t?.game === 'flipflop' ? this.contest.boardNow(t) : null; if (s.board && this.game.question?.id === 'contests.whatColor') s.board.red = null; s.arena = t?.game === 'stadium' ? this.contest.arenaNow(t) : null; const p = this.look.draw(s, this.motion), v = this.view; if (v.width !== p.w || v.height !== p.h || !this.image) { v.width = p.w; v.height = p.h; this.image = this.g.createImageData(p.w, p.h); this.fit(); }
    const out = new Uint32Array(this.image.data.buffer); if (this.blank >= 1) out.fill(0xff000000); else { (p as Screen).paint(out); if (this.blank > 0) shade(out, p.w, this.blank); } this.g.putImageData(this.image, 0, 0);
  }
  /** Black comes over the picture and goes again in the machine's own way, by whole dots. */
  private dark(on: boolean, ms = 220): Promise<void> {
    const to = on ? 1 : 0, from = this.blank, mine = ++this.blanking; if (from === to) return Promise.resolve(); if (calmly()) { this.blank = to; return Promise.resolve(); } const t0 = performance.now();
    return new Promise((ok) => { const go = () => { if (mine !== this.blanking) return ok(); const q = Math.min(1, (performance.now() - t0) / ms); this.blank = from + (to - from) * q; if (q < 1) requestAnimationFrame(go); else ok(); }; go(); });
  }
  /** Who is fought: told to the scene, and remembered, so that a first battle can be told from a later one. */
  private fight(): Fight | null { const c = this.seen.card; if (!c) return null; const first = !this.memory.met.has(c.kind); this.memory.met.add(c.kind); return { kind: c.kind, count: this.group, name: PACK.foes[c.kind].name, first }; }
  private glow(k: string) { const f = $('#frame'); f.dataset.glow = ''; void f.offsetWidth; f.dataset.glow = k; }
  /** The picture as large as whole dots allow. */
  private fit() {
    if (!this.playing) return; if (this.inSolid) { const s = $('#stage'); this.solid!.size(s.clientWidth, s.clientHeight, devicePixelRatio || 1); return; } const s = $('#stage'), v = this.view, r = devicePixelRatio || 1, f = $('#frame'), pad = f.offsetWidth - f.clientWidth, tall = innerWidth <= 820 && innerHeight >= innerWidth, short = innerHeight <= 520 && innerWidth > innerHeight; // the same two as in web/style.css
    // Where the picture's own size decides how large its place is, the place cannot be asked: upright it takes what words and commands leave, on its side the full height.
    const w = ((tall ? innerWidth : short ? innerWidth * 0.6 : s.clientWidth) - pad) * r, t = ((tall ? innerHeight - 348 : short ? innerHeight : s.clientHeight) - pad) * r, n = Math.max(1, Math.floor(Math.min(w / (tall || short ? v.width : Math.max(200, v.width)), t / v.height))); v.style.width = `${(v.width * n) / r}px`; v.style.height = `${(v.height * n) / r}px`;
  }

  // ---- words ----------------------------------------------------------------------------------------------------
  /** How many lines the window holds before a press must clear it. */
  private room_() { return Math.max(3, Math.floor(($('#feed').clientHeight - 20) / 25)); }
  private line(t: string, tone: Tone, step: boolean, told = false): Said {
    const was = this.feed.at(-1); if (was?.trail && step) { const l = was.trail.at(-1)!; if (l.t === t) l.n++; else was.trail.push({ t, n: 1 }); if (was.trail.length > 6) was.trail.shift(); was.turn = this.turn; this.words(); return was; }
    if (!step && !told) { const l = this.lines.at(-1), day = Math.floor(this.game.s.days) + 1; if (l && l.t === t && l.day === day) l.n = (l.n ?? 1) + 1; else this.lines.push({ t, day }); if (this.lines.length > 600) this.lines.splice(0, 200); }
    const s: Said = { t, tone, step, n: 1, turn: this.turn, ...(step && { trail: [{ t, n: 1 }] }) }; this.feed.push(s); if (this.feed.length > 60) this.feed.splice(0, 20); return s;
  }
  private async say(text: string, o: { tone: Tone; step: boolean; spell: boolean; told: boolean }) {
    const s = this.line(text, o.tone, o.step, o.told); if (!o.step && !o.told) this.fresh += 1 + Math.floor(text.length / 90); this.words(); if (!o.spell || calmly() || prefs.speech === 'pages') return;
    const el = $('#feed').lastElementChild as HTMLElement; let done = false; this.typing = () => { done = true; }; el.setAttribute('aria-label', text); const full = text; let i = 0; const pace = 17 * slower();
    while (i < full.length && !done && this.playing) { i++; el.innerHTML = ''; el.append(full.slice(0, i), h('i', { cls: 'ahead' }, full.slice(i))); const c = full[i - 1]; await new Promise((r) => setTimeout(r, /[.!?…]/.test(c) && full[i] === ' ' ? pace * 14 : c === ',' ? pace * 6 : pace)); }
    el.textContent = full; this.typing = null; void s;
  }
  private ask() { this.asked = performance.now(); return new Promise<void>((ok) => { const was = this.game; this.waiting = () => { this.waiting = null; this.fresh = 0; this.draw(); if (was === this.game) ok(); }; this.draw(); }); }
  /** Finish the speech that is being spelled out, or go on from one that has been read. Not in the same breath as it appeared. */
  private goOn() { if (this.typing) return this.typing(); if (this.waiting && performance.now() - this.asked > 250) this.waiting(); }
  private words() {
    const now = this.turn, f = $('#feed'); patch(f, this.feed.slice(-24).map((l, i, a) => h('p', { cls: `${l.tone} ${l.turn < now ? 'old' : ''} ${i === a.length - 1 ? 'latest' : ''}`.trim() }, ...(l.trail ?? [l]).flatMap((x, j, all) => [x.t, x.n > 1 ? h('span', { cls: 'times' }, ` ×${x.n}`) : null, j < all.length - 1 ? ', ' : null])))); f.scrollTop = f.scrollHeight;
  }
  private other(e: Event) { if (e.e === 'counter') { this.dealtFrom = this.turn; this.shop = { at: e.at, name: e.name }; this.memory.served(this.seen, this.game.s, this.shop); this.dealing(); } if (e.e === 'met') this.group = e.count; if (e.e === 'slain') this.group--; if (e.e === 'alarm') $('#frame').dataset.alarm = String(e.on); }

  // ---- beside the picture -------------------------------------------------------------------------------------------
  placeName() { const v = this.seen; switch (v.place) { case 'overworld': return W.lands[Math.min(this.seen.land, 3)]; case 'town': return PACK.towns[v.which]; case 'museum': return W.museum; case 'dungeon': return `${W.dungeons[v.which]}, ${W.floor(v.floor)}`; case 'castle': return W.castle; case 'fortress': return W.fortress; } }
  status() {
    const v = this.seen, s = this.game.s, hp = v.hero, low = hp.hp <= PLACES[s.place].lowAt(s), n = (x: number) => Math.max(0, Math.floor(x)).toLocaleString('en');
    patch($('#status'), [h('h1', {}, h('b', {}, s.name), h('span', {}, W.level(hp.level))), h('p', { cls: 'where' }, this.placeName()), h('div', { cls: `bar ${low ? 'low' : ''}`, role: 'img', 'aria-label': `${W.hitPoints} ${n(hp.hp)}` }, h('i', { style: `width:${Math.max(0, Math.min(100, (100 * hp.hp) / hp.maxHp))}%` })),
      h('div', { cls: 'purse' }, h('span', { cls: low ? 'low' : '' }, W.hitPoints, ' ', h('b', {}, n(hp.hp))), h('span', { cls: hp.food < 15 ? 'low' : '' }, W.food, ' ', h('b', {}, n(hp.food))), h('span', { cls: 'g' }, W.gold, ' ', h('b', {}, n(hp.gold))))]);
    document.body.dataset.flying = String(v.flying); this.room.noise.where({ place: v.place, fight: !!v.fight, alarm: v.alarm }); const f = $('#frame'); f.dataset.place = v.place; f.dataset.alarm = String(v.alarm); f.dataset.water = v.water; f.dataset.siren = String(v.siren);
  }
  /** Everything beside the picture, from what is so now. */
  draw() {
    if (!this.playing) return; const q = this.busy ? null : this.game.question, b = document.body.dataset; b.panel = this.waiting || (q && this.dealt) ? 'wait' : q ? 'ask' : 'free'; this.status();
    const p = $('#panel'), was = (document.activeElement as HTMLElement | null)?.dataset?.k;
    if (q && !this.dealt) patch(p, this.questions(q)); else patch(p, this.game.s.over ? [this.end()] : this.seen.table || this.seen.ending ? [] : [this.commands()]); /* nobody walks off in the middle of a game */ const go = $('#go'); go.hidden = !this.waiting; if (this.waiting) patch(go, [button(W.goAhead, () => this.goOn(), { cls: 'main', k: 'goon', key: 'Enter' })]); if (this.waiting) { const f = $('#feed'); f.scrollTop = f.scrollHeight; }
    patch($('#bar'), (['map', 'journal', 'satchel', 'menu'] as const).map((k) => { const x = button(icon(k) as unknown as Node, () => this.room.menu.show(k), { k: 'bar' + k, key: { map: 'V', journal: 'J', satchel: 'I', menu: 'Esc' }[k] }); x.querySelector('kbd')!.before(h('span', {}, k === 'map' ? W.mapName : W[k])); return x; }));
    this.dealing(); if (!q && was) document.querySelector<HTMLElement>(`#panel [data-k="${CSS.escape(was)}"]`)?.focus({ preventScroll: true });
  }
  /** Dealing in one of eight houses fills the picture with that house, from the moment its keeper serves you until the turn is over: what he says, and what he asks. */
  private get dealt() { return !!this.shop && this.shop.at in TRADES; }
  private dealing() {
    const c = $('#counter'), q = this.busy ? null : this.game.question; c.hidden = !this.dealt; if (!this.dealt) return; const priced = q?.ask === 'pick' && q.choices.some((x) => x.price !== undefined), said = this.feed.filter((l) => l.turn >= this.dealtFrom && !l.step && !l.asked && l.t !== titleOf(this.shop!) && l.t !== q?.text).slice(-4);
    patch(c, [counterCard(this.shop!, this.seen.hero.gold, priced ? priceList(q as Extract<Question, { ask: 'pick' }>, (a) => this.answer(a)) : h('div', { cls: 'talk' }, ...said.map((l) => h('p', {}, l.t)), ...(q ? this.questions(q) : [])))]);
  }
  /** The story is told. The original goes round with its five pictures for ever [131:330-341]. */
  private end() { return this.busy ? h('div', {}) : h('div', { cls: 'asks' }, h('h2', {}, W.over.title), h('p', {}, W.over.text), button(W.toTitle, () => this.room.home(), { cls: 'main', k: 'home' }), button(W.journal, () => this.room.menu.show('journal'), { k: 'endjournal' })); }
  /** Where the open question stands. */
  private box() { return this.dealt ? $('#counter') : $('#panel'); }
  private commands() {
    const s = this.game.s; if (!this.busy || !this.offered) { const arm = (w: 'weapon' | 'armor') => { const o = s[w]; return o.kind ? PACK.arms[o.kind] : w === 'weapon' ? W.bareHands : W.noArmour; }; this.offered = { can: PLACES[s.place].commands, note: { armor: arm('armor'), weapon: arm('weapon'), hold: s.held ? PACK.items[s.held] : W.nothing.toLowerCase() } }; } const { can, note } = this.offered; // not before the turn has been shown
    const one = (label: string, on: () => void, k: string, o: { note?: string; last?: boolean; page?: boolean } = {}) => { const b = h('button', { type: 'button', cls: `cmd ${o.last ? 'last' : ''} ${o.page ? 'page' : ''}`.trim(), on, 'data-k': k, title: o.last ? W.repeats : undefined, 'aria-keyshortcuts': label[0] }, h('span', {}, h('b', {}, label[0]), label.slice(1)), o.note ? h('small', {}, o.note) : null); return b; };
    const own: [string, () => void, string, string?][] = [[W.end, () => this.room.menu.show('saves'), 'c-end', W.endNote], [W.gamespeed, () => this.speed(), 'c-speed', String(prefs.speed)], [W.inventory, () => this.room.menu.show('satchel'), 'c-inventory']];
    const all = [...ORDER.filter((c) => can.includes(c)).map((c) => ({ label: name(c), el: one(name(c), () => this.command(c), 'c-' + c, { note: note[c], last: c === this.last }) })), ...own.filter(([, , k]) => k !== 'c-end' || this.saves()).map(([label, on, k, n]) => ({ label, el: one(label, on, k, { note: n, page: true }) }))].sort((a, b) => (a.label < b.label ? -1 : 1));
    return h('div', { cls: 'cmds', role: 'toolbar', 'aria-label': W.commands }, ...all.map((a) => a.el));
  }

  // ---- questions ------------------------------------------------------------------------------------------------------
  private put(q: Question, cold = false) { const t = q.text; if (q.ask === 'contest') this.contest.ask(q, cold); if (!LISTS.has(q.id) && this.feed.at(-1)?.t !== t) { this.line(t, 'gold', false, true).asked = true; } this.words(); this.draw(); const box = this.box(); (box.querySelector<HTMLElement>('input') ?? box.querySelector<HTMLElement>('.main') ?? box.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); }
  private questions(q: Question): HTMLElement[] {
    const head = h('h2', {}, LISTS.has(q.id) ? name(this.last) : q.text); // the original's list stood above its question; here it has the name of the command for a heading
    switch (q.ask) {
      case 'yes': return [h('div', { cls: 'asks' }, head, button(W.yes, () => this.answer(true), { k: 'yes', key: 'Y', cls: q.usual ? 'main' : '' }), button(W.no, () => this.answer(false), { k: 'no', key: 'N', cls: q.usual ? '' : 'main' }))];
      case 'way': return [h('div', { cls: 'asks ways' }, head, ...(['north', 'west', 'east', 'south'] as const).map((k) => button(icon({ north: 'up', west: 'left', east: 'right', south: 'down' }[k]) as unknown as Node, () => this.answer(['north', 'east', 'south', 'west'].indexOf(k)), { k, cls: `way ${k}`, label: W[k], note: W[k] })))];
      case 'pick': return [h('div', { cls: `asks picks ${q.choices.length > 3 && q.choices.every((c) => c.label.length < 4) ? 'short' : ''}`.trim() }, head, ...listed(q).map((c) => { const b = button(c.label, () => this.answer(c.id), { k: 'pick' + c.id, key: c.key, note: [c.count !== undefined && c.count !== 1 ? `×${c.count}` : '', c.price !== undefined ? c.price.toLocaleString('en') : ''].filter(Boolean).join(' ') || undefined, cls: c.id === q.usual ? 'main' : '' }); return b; }))];
      case 'amount': return [this.amount(q, head)];
      case 'contest': return [this.contest.panel(q)];
    }
  }
  private amount(q: Extract<Question, { ask: 'amount' }>, head: HTMLElement) {
    const bet = q.id.startsWith('contests.enterBet'), all = q.id === 'contests.enterBetOrQuit' ? Math.min(q.most, 500) : q.most; /* nobody bets all he has by leaning on Enter */
    const box = h('input', { type: 'number', inputmode: 'numeric', min: 0, max: 65535, value: bet ? '' : q.most, 'aria-label': W.howMany, 'data-k': 'amount' }) as HTMLInputElement, send = () => { if (!box.value) return box.focus(); const n = Math.floor(+box.value); if (Number.isFinite(n) && n >= 0 && n <= 65535) this.answer(n); }, by = (d: number) => { box.value = String(Math.max(0, Math.min(65535, Math.floor(+box.value || 0) + d))); };
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) send(); } }); setTimeout(() => box.select(), 0);
    return h('div', { cls: 'asks amount' }, head, h('div', { cls: 'count' }, button('−', () => by(-1), { k: 'less', label: W.less }), box, button('+', () => by(1), { k: 'more', label: W.more })), h('div', { cls: 'row' }, button(bet ? W.most(all) : W.all(all), () => { box.value = String(all); }, { k: 'all' }), button(W.none, () => { box.value = '0'; send(); }, { k: 'none' })), button(W.done, send, { k: 'done', cls: 'main', key: 'Enter' }));
  }
}
/** An answer in words, to stand behind its question. */
const saidOf = (q: Question, a: Answer) => (q.ask === 'yes' ? (a ? W.yes : W.no) : q.ask === 'pick' ? (q.choices.find((c) => c.id === a)?.label ?? '') : q.ask === 'amount' ? Number(a).toLocaleString('en') : q.ask === 'way' ? [W.north, W.east, W.south, W.west][a as number] : '');
/** “– choose above”: the original's list stood above these words. Here it stands beside them, under the name of the command, and they would only mislead. */
const LISTS = new Set<string>(['common.chooseAbove', 'common.selectAbove']);
/** Who starves in a dungeon dies there, and again in the open after the next turn: `woke` comes only then. The rules keep both deaths and the page shows one (Paul, 26 December 2026), so it lets that turn go by at once. */
const starved = (e: Event[]) => { let at = -1; e.forEach((x, i) => { if (x.e === 'fell' && x.how === 'died') at = i; }); return at >= 0 && !e.slice(at).some((x) => x.e === 'woke'); };
/** Take dots away in the order of a small table, so that a picture goes in grains and not in greys. */
const GRAIN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function shade(out: Uint32Array, w: number, q: number) { const n = q * 16; for (let i = 0; i < out.length; i++) if (GRAIN[((i % w) >> 1) % 4 + 4 * ((Math.floor(i / w) >> 1) % 4)] < n) out[i] = 0xff000000; }
