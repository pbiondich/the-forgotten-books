// The dungeons on the page: the picture, the buttons, the plan, taps and keys. ui.ts hands over to this while the hero is below ground.
import * as R from './rules.ts';
import * as Q from './story.ts';
import * as D from './dungeon.ts';
import { DUNGEON } from './dungeon-data.ts';
import { guideOf, heard, knows } from './rumours.ts';
import { Dungeon3D } from './dungeon3d.ts';
import type { Event, Game } from './game.ts';

type Kid = Node | string | null | false | undefined;
export interface Page {
  game(): Game; act(fn: () => void): void; draw(): void; /** open the Book of Magic */ book(): void; calm: boolean; pen: CanvasRenderingContext2D; size(): [number, number];
  h(tag: string, props?: Record<string, any>, ...kids: Kid[]): HTMLElement;
  button(label: Kid, on: () => void, o?: { note?: string; key?: string; cls?: string; off?: boolean; k?: string; pressed?: boolean }): HTMLElement;
}
const LOW = 70, NAMES = ['north', 'east', 'south', 'west'], WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export class DungeonPage {
  private solid: Dungeon3D | null | undefined; private auto = 0; private held = -1; private heldAt = 0; private words: { t: number; text: string; color: string; id: number; x: number; y: number }[] = []; private inside = false; private wait: (() => void)[] = [];
  constructor(private p: Page) {}
  private get s() { return this.p.game().s; }
  get three() { return this.solid; }
  /** Is there anything about that the panel should tell of? */ get near() { const g = this.p.game(), d = g.s.delve; return !!d && (!!D.inSight(g, 4) || D.mobsHere(d).some((m) => Math.abs(m.x - d.x) + Math.abs(m.y - d.y) === 1)); }

  // ---- what happened ---------------------------------------------------------------------------------
  react(e: Event) {
    const d = this.s.delve ?? null, say = (text: string, color: string, id = 0) => { const at = id ? this.solid?.spot(id) : null; this.words.push({ t: performance.now(), text, color, id, x: at?.[0] ?? 0.5, y: at?.[1] ?? (id ? 0.35 : 0.72) }); };
    if (e.e === 'hurt') { say(`-${e.amount}`, '#ff8a6b'); } if (e.e === 'foeMiss') say('miss', '#f7e9da');
    if (e.e === 'delve') {
      if (e.what === 'hit' || e.what === 'slay') say(`-${e.amount}`, '#ffd257', e.id); if (e.what === 'miss') say('miss', '#f7e9da', e.id);
    }
    this.solid?.react(e, d);
  }
  /** Called when the hero goes in or out, or a game is loaded. */
  settle() { const d = this.s.delve; this.pause(); this.held = -1; this.words = []; this.inside = !!d; if (d) { if (this.solid === undefined) this.solid = Dungeon3D.make(this.p.calm); this.solid?.snap(d); } }

  // ---- doing things ------------------------------------------------------------------------------------
  private do(fn: (g: Game) => void) { if (this.solid?.moving) return; this.p.act(() => fn(this.p.game())); }
  private walk(dir: number) { const g = this.p.game(); if (dir === 0) { const t = D.inSight(g, 1); if (t) { this.pause(); this.held = -1; this.do(D.strike); } else this.do((q) => { D.forward(q); }); } else { const by = dir === 1 ? 1 : dir === 3 ? -1 : 2; if (!this.solid?.moving) this.p.act(() => D.turn(g, by)); } }
  pause() { clearInterval(this.auto); this.auto = 0; }
  /** Someone already below the mark stops when half of what is left has gone. */
  private floor() { const hp = this.p.game().s.hero.hp; return hp <= LOW ? Math.ceil(hp / 2) : LOW; }
  private press() {
    const g = this.p.game(), t = D.inSight(g); if (!t) return; this.pause(); const mob = t.m, floor = this.floor();
    const blow = () => { const s = g.s; if (this.p.game() !== g || !s.delve || s.over || D.inSight(g)?.m !== mob || s.hero.hp < floor) { this.pause(); this.p.draw(); return; } this.p.act(() => D.strike(g)); if (s.hero.hp < floor || !s.delve || D.inSight(g)?.m !== mob) { this.pause(); this.p.draw(); } };
    this.auto = window.setInterval(blow, 300); blow();
  }
  deeds(): Node[] {
    const { button } = this.p, g = this.p.game(), s = g.s, d = s.delve!, t = D.inSight(g), up = D.climbs(g), loot = D.treasure(g), out: Node[] = [];
    out.push(button('◀\uFE0E', () => this.walk(3), { k: 'left', cls: 'way' }), button('▲\uFE0E', () => this.walk(0), { k: 'ahead', cls: 'way' }), button('▶\uFE0E', () => this.walk(1), { k: 'right', cls: 'way' })); for (const [i, n] of ['Turn left', 'Go forward', 'Turn right'].entries()) (out[i] as HTMLElement).setAttribute('aria-label', n);
    if (loot) out.push(button(`Open the ${loot === D.CHEST ? 'chest' : loot === D.COFFIN ? 'coffin' : 'urn'}`, () => this.do(D.open), { key: 'O', cls: 'main', k: 'open' }));
    if (t) out.push(button('Attack', () => this.do(D.strike), { key: 'F', cls: 'main', k: 'strike' }), button(this.auto ? 'Stop' : 'Fight it out', () => (this.auto ? (this.pause(), this.p.draw()) : this.press()), { key: 'G', k: 'auto', note: this.auto ? '' : `stops at ${this.floor()} hit points`, pressed: this.auto ? true : undefined }));
    if (up) out.push(button(up === 'jump' ? 'Jump down the pit' : up === 'down' ? 'Climb down' : !d.level && D.cellAt(d, d.x, d.y) === D.UP ? 'Climb out' : 'Climb up', () => this.do(D.climb), { key: 'E', k: 'climb', cls: t || loot ? '' : 'main' }));
    if (!t) out.push(button('Look for traps', () => this.do(D.examine), { key: 'X', k: 'examine' }));
    s.hero.spells.forEach((n, i) => { if (n && (i > 1 ? D.mobsHere(d).length : D.inSight(g, 4))) out.push(button(R.SPELLS[i], () => this.do((q) => D.cast(q, i)), { note: `${n} left`, key: String(i + 1) })); });
    if (Q.holds(s.quest, Q.BOOK) && !s.hero.spells.some(Boolean) && [0, 2].some((i) => !g.unread(i))) out.push(button('Book of Magic', () => this.p.book(), { key: 'B', k: 'tome' }));
    if (Q.holds(s.quest, Q.WAND) && s.quest.wand && s.hero.hp < 150) out.push(button('Wave the Wand', () => this.do((q) => q.waveWand()), { key: 'Z', note: String(s.quest.wand), k: 'wand' }));
    return out;
  }
  place(): [string, string] { const g = this.p.game(), d = g.s.delve!; return [D.PLACES[d.id], `Level ${d.level + 1}, facing ${NAMES[d.dir]}`]; }
  panel(): Kid[] {
    const { h } = this.p, g = this.p.game(), d = g.s.delve!, t = D.inSight(g, 4), near = D.mobsHere(d).filter((m) => Math.abs(m.x - d.x) + Math.abs(m.y - d.y) === 1 && m !== t?.m), scroll = D.hasScroll(g), out: Kid[] = [];
    if (t) out.push(h('h2', {}, DUNGEON.names[D.look(d, t.m)]), h('p', {}, `${t.d === 1 ? 'Right in front of you' : `${t.d} squares ahead`}. ${R.count(t.m.hp, 'hit point')}.${d.frozen ? ` Frozen for ${R.count(d.frozen, 'more turn')}.` : ''}`), h('div', { cls: 'foes' }, h('div', { cls: 'bar' }, h('i', { style: `width:${(100 * t.m.hp) / t.m.max}%` }))));
    for (const m of near) { const w = WAYS.findIndex(([x, y]) => d.x + x === m.x && d.y + y === m.y), side = (w - d.dir + 4) & 3; out.push(h('p', { style: 'color:var(--blood)' }, `${DUNGEON.names[D.look(d, m)]} ${['ahead', 'on your right', 'behind you', 'on your left'][side]}!`)); }
    if (!t && !near.length) out.push(...this.goal());
    out.push(h('canvas', { id: 'chart', width: 260, height: 260, role: 'img', 'aria-label': scroll ? 'The plan the Scroll of Scalna draws' : 'The way you came' }), h('p', { style: 'margin-top:8px' }, scroll ? 'The Scroll of Scalna maps every square you explore on this visit.' : 'You can only remember your last few steps. Rumour has it something down here can map the dungeon for you.'));
    return out;
  }
  goal(): Kid[] {
    const { h } = this.p, s = this.s, q = s.quest, d = s.delve!, has = (i: number) => q.has.includes(i);
    const mode = guideOf(s), told = mode === 'journal', open = mode === 'guide', text = !open ? (d.id === 27 ? 'The sorcerers are somewhere beneath you. The only way left is down.' : told && !has(9) && !has(1) && knows(s, 'agate') ? 'Word is the Agate Key lies on the sixth level.' : told && !has(7) && heard(s, 'onyx') ? 'Word is the Onyx Key lies on the eighth and lowest level.' : has(7) ? 'You have the Onyx Key. Find your way back up.' : 'Nobody has told you what else lies down here.') : d.id === 27 ? 'Mantor waits below. Find the pit on the eighth level: it drops straight into the Conclave of Sorcerers.' : !has(21) ? 'A scroll on the third level maps the dungeon for whoever carries it. Two keys lie deeper still.' : !has(9) && !has(1) ? 'The Agate Key lies in a chest on the sixth level.' : !has(7) ? 'The Onyx Key lies in a chest on the eighth level.' : 'You have what you came for. Find your way back up.';
    return [h('h2', {}, `Level ${d.level + 1} of 8`), h('p', {}, text)];
  }

  // ---- hands and fingers -------------------------------------------------------------------------------
  tap(u: number, v: number) { void v; if (u < 0.3) this.walk(3); else if (u > 0.7) this.walk(1); else this.walk(0); }
  key(k: string, dir: number | undefined, again: boolean): boolean {
    if (dir !== undefined) { if (!again) { this.held = dir; this.heldAt = 0; this.pause(); } return true; } if (again && k !== 'f') return k === ' ';
    if (k === 'f') this.do(D.strike); else if (k === 'g') { if (this.auto) { this.pause(); this.p.draw(); } else this.press(); } else if (k === 'e') this.do(D.climb); else if (k === 'o' || k === 'l') { if (D.treasure(this.p.game())) this.do(D.open); } else if (k === 'x') this.do(D.examine); else if (k === ' ') this.do(D.rest); else if (k === 'z') { const s = this.s; if (Q.holds(s.quest, Q.WAND) && s.quest.wand && s.hero.hp < 150) this.do((g) => g.waveWand()); } else if ('1234'.includes(k)) this.do((g) => D.cast(g, +k - 1)); else return false; return true;
  }
  lift(dir: number | undefined) { if (dir === undefined || dir === this.held) { if (this.held >= 0 && !this.heldAt) this.wait.push(((w) => () => this.walk(w))(this.held)); this.held = -1; } }
  /** Keep walking while a key is held; a quick press still counts once. */
  tick(now: number) { if (this.solid?.moving) return; const w = this.wait.shift(); if (w) { w(); return; } if (this.held < 0) return; if (this.heldAt && this.held !== 0 && now - this.heldAt < 330) return; if (this.heldAt && now - this.heldAt < 60) return; this.heldAt = now; this.walk(this.held); }

  // ---- drawing -------------------------------------------------------------------------------------------
  render(now: number) {
    const g = this.p.game(), d = g.s.delve; if (!d) return; if (!this.inside) this.settle(); const { pen } = this.p, [w, h] = this.p.size(), s3 = this.solid;
    if (s3 && !s3.lost) { if (!s3.ready) return; pen.imageSmoothingEnabled = true; pen.drawImage(s3.draw(d, w, h, g.s.hero.weapon), 0, 0, w, h); pen.imageSmoothingEnabled = false; } else { const k = Math.min(w, h) * 0.8; pen.save(); pen.translate((w - k) / 2, (h - k) / 2); this.plan(pen, k, true); pen.restore(); }
    const u = Math.max(22, Math.min(w, h) * 0.055); pen.textAlign = 'center'; pen.font = `700 ${Math.round(u)}px "Alegreya Sans", sans-serif`; pen.lineWidth = u / 5; pen.lineJoin = 'round'; pen.strokeStyle = '#1b0709'; const n: Record<number, number> = {};
    for (let i = this.words.length - 1; i >= 0; i--) { const f = this.words[i], q = (now - f.t) / 900; if (q >= 1) { this.words.splice(i, 1); continue; } const k = (n[f.id] = (n[f.id] ?? -1) + 1), x = f.x * w, y = f.y * h - k * u - (this.p.calm ? 0 : q * u * 1.4); pen.globalAlpha = Math.min(1, 2.4 * (1 - q)); pen.strokeText(f.text, x, y); pen.fillStyle = f.color; pen.fillText(f.text, x, y); pen.globalAlpha = 1; }
    if (d.frozen) { pen.globalCompositeOperation = 'color'; pen.fillStyle = '#7db4ff50'; pen.fillRect(0, 0, w, h); pen.globalCompositeOperation = 'source-over'; }
  }
  chart(c: HTMLCanvasElement) { this.plan(c.getContext('2d')!, c.width, false); }
  private plan(g: CanvasRenderingContext2D, size: number, foes: boolean) {
    const d = this.s.delve!, k = size / 16.25, o = k / 8; g.fillStyle = '#160a0b'; g.fillRect(0, 0, size, size); const INK: Record<number, string> = { [D.UP]: '#8fc93a', [D.HOLE]: '#8fc93a', [D.DOWN]: '#edb84f', [D.PIT]: '#edb84f', [D.CHEST]: '#ffd257', [D.COFFIN]: '#d6c2a4', [D.URN]: '#7db4e0', 5: '#ff7a5c', 6: '#ff7a5c' };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (!D.charted(d, x, y)) continue; const c = D.cellAt(d, x, y), X = x * k + o, Y = y * k + o; g.fillStyle = '#4b2f2a'; g.fillRect(X, Y, k + 0.5, k + 0.5); if (INK[c]) { g.fillStyle = INK[c]; if (c === D.UP || c === D.HOLE || c === D.DOWN || c === D.PIT) { const s = c === D.UP || c === D.HOLE ? -1 : 1; g.beginPath(); g.moveTo(X + k / 2, Y + k / 2 + s * k * 0.28); g.lineTo(X + k * 0.2, Y + k / 2 - s * k * 0.2); g.lineTo(X + k * 0.8, Y + k / 2 - s * k * 0.2); g.fill(); } else g.fillRect(X + k * 0.3, Y + k * 0.3, k * 0.4, k * 0.4); } }
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { if (!D.charted(d, x, y)) continue; const X = x * k + o, Y = y * k + o, t = Math.max(2, k / 7); for (let w = 0; w < 4; w++) { const v = D.wallAt(d, x, y, w); if (!v) continue; g.fillStyle = v === 2 ? '#edb84f' : '#c9b2a0'; if (w === 0) g.fillRect(X, Y - t / 2, k, t); if (w === 1) g.fillRect(X + k - t / 2, Y, t, k); if (w === 2) g.fillRect(X, Y + k - t / 2, k, t); if (w === 3) g.fillRect(X - t / 2, Y, t, k); } }
    if (foes) for (const m of D.mobsHere(d)) { g.fillStyle = '#ff5a3c'; g.beginPath(); g.arc((m.x + 0.5) * k + o, (m.y + 0.5) * k + o, k * 0.3, 0, 7); g.fill(); }
    g.save(); g.translate((d.x + 0.5) * k + o, (d.y + 0.5) * k + o); g.rotate((d.dir * Math.PI) / 2); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -k * 0.46); g.lineTo(k * 0.36, k * 0.36); g.lineTo(0, k * 0.16); g.lineTo(-k * 0.36, k * 0.36); g.fill(); g.restore();
  }
}
