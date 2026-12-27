// The menu over the game: journal, satchel, saved games, settings, how to play. The manner is Landor's (its src/menu.ts); the pages are this book's.
import { PACK } from '../src/pack.ts';
import { ITEM } from '../src/state.ts';
import type { Game } from '../src/game.ts';
import { button, h, type Kid } from './dom.ts';
import type { Sheet } from './atlas.ts';
import type { Memory } from './memory.ts';
import { itemName } from './names.ts';
import { patch } from './patch.ts';
import { calmly, icon, patience, prefs, setPrefs, type Prefs } from './prefs.ts';
import { ago, card, drop, onlyMemory, SLOTS, type Key, type Line } from './saves.ts';
import { portrait } from './dressed.ts';
import { W } from './words.ts';

export type Leaf = 'map' | 'journal' | 'satchel' | 'menu' | 'saves' | 'settings' | 'help' | 'about';
export interface Host {
  playing(): boolean; game(): Game; lines(): Line[]; place(): string; /** Whether something can be done just now. */ free(): boolean;
  /** Take up, wear or hold something: a turn, like the command. */ change(what: 'weapon' | 'armor' | 'hold', id: number): void;
  /** The map of where the hero is, or of another level. */ map(floor: number | null): Sheet; floor(): number; memory(): Memory;
  keep(k: Key): boolean; load(k: Key): void; title(): void; turned(open: boolean): void; volume(): void; pad(): string;
}
const PAGES: [Leaf, string][] = [['map', W.mapName], ['journal', W.journal], ['satchel', W.satchel], ['menu', W.menu]], LESSER: [Leaf, string][] = [['saves', W.savedGames], ['settings', W.settings], ['help', W.howToPlay], ['about', W.about]];

export class Menu {
  readonly el = h('div', { id: 'menu', role: 'dialog', 'aria-modal': 'true', 'aria-label': W.menu, hidden: true }); open = false; page: Leaf = 'menu'; private o: Host; private via = false; private sure: { k: Key; what: 'load' | 'save' | 'drop' } | null = null; private said = ''; private level: number | null = null; private back: HTMLElement | null = null;
  constructor(o: Host) { this.o = o; document.body.append(this.el); addEventListener('resize', () => { if (this.open && this.page === 'map') this.draw(); }); }
  show(p: Leaf, tab = false) {
    if (!this.open) { this.back = document.activeElement as HTMLElement | null; this.open = true; this.el.hidden = false; this.o.turned(true); } this.via = false; this.page = p; this.sure = null; this.said = ''; this.level = null; this.draw(); this.el.querySelector('.leaf')?.scrollTo(0, 0);
    const lit = this.el.querySelector<HTMLElement>('.leaves [aria-selected=true]'), inside = tab ? null : this.el.querySelector<HTMLElement>('.leaf .main, .leaf .btn:not(.crumb)'); (p === 'journal' ? lit : (inside ?? lit))?.focus({ preventScroll: true });
  }
  hide() { if (!this.open) return; this.open = false; this.el.hidden = true; this.o.turned(false); const k = this.back?.dataset.k; (this.back?.isConnected ? this.back : k ? document.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`) : null)?.focus({ preventScroll: true }); }
  back1() { const was = this.page; if (this.via) { this.show('menu'); this.focus('p-' + was); } else this.hide(); }
  turn(by: number) { const all = this.pages(), i = all.findIndex(([p]) => p === this.tab()); this.show(all[(i + by + all.length) % all.length][0], true); }
  private pages() { return this.o.playing() ? PAGES : LESSER; }
  private tab(): Leaf { return this.o.playing() && LESSER.some(([p]) => p === this.page) ? 'menu' : this.page; }
  private focus(k: string) { this.el.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
  draw() {
    if (!this.open) return; const key = (document.activeElement as HTMLElement | null)?.dataset?.k;
    const tab = ([p, name]: [Leaf, string]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(p === this.tab()), 'data-k': 'page' + p, on: () => this.show(p, true) }, icon(p === 'saves' ? 'save' : p) as unknown as Node, h('span', {}, name));
    const x = button(icon('close') as unknown as Node, () => this.hide(), { k: 'shut', cls: 'shut', label: this.o.playing() ? W.shut : W.back }), body = { map: () => this.map(), journal: () => this.journal(), satchel: () => this.satchel(), menu: () => this.pause(), saves: () => this.saves(), settings: () => this.settings(), help: () => this.help(), about: () => this.about() }[this.page]();
    if (this.o.playing() && this.page !== 'menu' && this.tab() === 'menu') { const b = button(icon('back') as unknown as Node, () => { this.via = true; this.back1(); }, { k: 'tomenu', cls: 'quiet crumb' }); b.append(h('span', {}, W.menu)); body.prepend(b); }
    const whole = [h('header', {}, h('div', { cls: 'leaves', role: 'tablist' }, ...this.pages().map(tab)), x), body]; if (this.el.dataset.page === this.page) patch(this.el, whole); else this.el.replaceChildren(...whole); this.el.dataset.page = this.page; if (key) this.focus(key);
  }

  private pause() {
    const g = this.o.game(), s = g.s, go = (p: Leaf) => () => { this.show(p); this.via = true; }, line = (pic: string, label: string, note: string, on: () => void, k: string, cls = '') => { const b = button(icon(pic) as unknown as Node, on, { k, cls }); b.append(h('span', {}, label, note ? h('small', {}, note) : null)); return b; };
    return h('div', { cls: 'leaf pause' }, h('h2', {}, s.name), h('p', { cls: 'fine' }, `${W.level(s.hero.level)}. ${W.day(Math.floor(s.days) + 1)}. ${this.o.place()}.`), h('div', { cls: 'stack' }, line('play', W.resume, '', () => this.hide(), 'resume', 'main'), line('save', W.saveOrLoad, W.saveNote, go('saves'), 'p-saves'), line('settings', W.settings, W.settingsNote, go('settings'), 'p-settings'), line('help', W.howToPlay, W.helpNote, go('help'), 'p-help'), line('about', W.about, W.aboutNote, go('about'), 'p-about'), line('leave', W.toTitle, W.toTitleNote, () => { this.hide(); this.o.title(); }, 'totitle')));
  }

  private map() {
    const m = this.o.map(this.level), here = this.o.floor(), at = this.level ?? here, go = (n: number) => { this.level = n; this.draw(); }, deep = this.o.game().s.place === 'dungeon' && m.view;
    return h('div', { cls: 'leaf atlas' }, h('h2', {}, m.title), m.note ? h('p', { cls: 'fine' }, m.note) : null, deep ? h('div', { cls: 'row' }, button(W.map.up, () => go(at - 1), { off: at < 2, k: 'levelup' }), button(W.map.down, () => go(at + 1), { off: at > 7, k: 'leveldown' })) : null, m.view);
  }
  // ---- what you carry: looking costs nothing, changing it is the command of that name and takes a turn ----
  private satchel() {
    const s = this.o.game().s, b = W.bag, free = this.o.free();
    const arm = (i: number, what: 'weapon' | 'armor') => { const a = s.arms[i], on = s[what].slot === i; if (!a.kind) return null; return h('li', {}, h('span', {}, `${PACK.qualities[a.quality]} ${PACK.arms[a.kind]}`, on ? h('small', {}, what === 'weapon' ? b.inHand : b.worn) : null), on ? null : button(what === 'weapon' ? b.wield : b.wear, () => this.o.change(what, i), { off: !free, k: `${what}${i}` })); };
    const thing = (i: number) => { const n = s.items[i]; if (n <= 0) return null; const label = itemName(s, i), on = s.held === i; return h('li', {}, h('span', {}, label, n > 1 ? ` ×${n}` : '', on ? h('small', {}, b.held) : null), on || i > ITEM.crown ? null : button(b.hold, () => this.o.change('hold', i), { off: !free, k: `hold${i}` })); };
    const list = (...l: (HTMLElement | null)[]) => { const all = l.filter(Boolean) as HTMLElement[]; return all.length ? h('ul', { cls: 'wares' }, ...all) : h('p', { cls: 'fine' }, b.empty); }, span = (a: number, z: number) => Array.from({ length: z - a + 1 }, (_, i) => thing(a + i)), stat = (n: string, v: number) => h('div', {}, h('dt', {}, n), h('dd', {}, Math.floor(v).toLocaleString('en')));
    return h('div', { cls: 'leaf bag' }, h('div', { cls: 'sheets' }, h('section', {}, h('h2', {}, b.you), h('div', { cls: 'self' }, portrait(s), h('dl', { cls: 'stats' }, stat(b.strength, s.hero.strength), stat(b.agility, s.hero.agility), stat(b.endurance, s.hero.endurance), stat(b.charm, s.hero.charm), stat(b.intelligence, s.hero.intelligence), stat(b.bank, s.hero.bank))), h('h2', {}, b.weapons), list(...[0, 1, 2, 3, 4].map((i) => arm(i, 'weapon'))), h('h2', {}, b.armour), list(...[5, 6, 7].map((i) => arm(i, 'armor')))), h('section', {}, h('h2', {}, b.things), list(...span(1, 16))), h('section', {}, h('h2', {}, b.coins), list(...span(17, 23)), h('h2', {}, b.spells), list(...span(24, 29)))), h('p', { cls: 'fine' }, free ? b.turn : b.not));
  }
  private journal() { const all = this.o.lines(), mem = this.o.memory(), known = mem.towns.map((t) => ({ ...t, houses: mem.known(t.id) })).filter((t) => t.houses.length), days = new Map<number, Line[]>(); for (const l of [...all].reverse()) { const d = days.get(l.day) ?? []; d.push(l); days.set(l.day, d); } return h('div', { cls: 'leaf diary' }, all.length ? null : h('p', { cls: 'lead' }, W.diary.empty), known.length ? h('section', { cls: 'places' }, h('h2', {}, W.diary.places), ...known.map((t) => h('p', {}, h('b', {}, t.name), '. ', t.houses.flatMap((k) => k.counters).map((c) => `${W.trades[c.at as keyof typeof W.trades] ?? c.at}${c.name ? `: ${c.name}` : ''}`).join('; '), '.'))) : null, all.length ? h('p', { cls: 'lead' }, W.diary.lead) : null, ...[...days].map(([d, l]) => h('section', {}, h('h2', {}, W.day(d)), h('ol', {}, ...l.map((x) => h('li', {}, x.t, (x.n ?? 1) > 1 ? h('span', { cls: 'times' }, ` ×${x.n}`) : null)))))); }

  private saves() {
    const playing = this.o.playing(), T = W.saves, first = playing ? SLOTS.find((q) => !card(q)) : (['auto', ...SLOTS, 'before'] as Key[]).find((q) => card(q));
    const row = (k: Key, name: string, empty: string) => {
      const v = card(k), asks = this.sure?.k === k ? this.sure.what : null; if (!v && !empty) return null; const can = playing && k !== 'auto' && k !== 'before', pic = v?.pic ? h('img', { src: v.pic, alt: '' }) : h('div', { cls: 'blank' });
      const words = v ? h('div', {}, h('h3', {}, name), h('p', {}, T.card(v.name, v.level, v.day)), h('p', { cls: 'fine' }, `${v.place ? v.place + '. ' : ''}${ago(v.at)}.`)) : h('div', {}, h('h3', {}, name), h('p', { cls: 'fine' }, empty)), ask = (what: 'load' | 'save' | 'drop') => { this.sure = { k, what }; this.draw(); this.focus('no' + k); };
      const doit = asks ? h('div', { cls: 'row' }, button({ load: T.yesLoad, save: T.yesSave, drop: T.yesDrop }[asks], () => { this.sure = null; if (asks === 'load') { this.hide(); this.o.load(k); } else if (asks === 'save') this.save(k, name); else { drop(k); this.said = T.dropped(name); this.draw(); } }, { cls: 'warn', k: 'yes' + k }), button(T.no, () => { this.sure = null; this.draw(); }, { k: 'no' + k }))
        : h('div', { cls: 'row' }, can ? button(T.here, () => (v ? ask('save') : this.save(k, name)), { k: 'save' + k, cls: k === first ? 'main' : '' }) : null, v && !(k === 'auto' && playing) ? button(T.load, () => { if (playing) ask('load'); else { this.hide(); this.o.load(k); } }, { k: 'load' + k, cls: !playing && k === first ? 'main' : '' }) : null, v && k !== 'auto' ? button(T.drop, () => ask('drop'), { k: 'drop' + k, cls: 'quiet' }) : null);
      return h('li', { cls: v ? '' : 'empty' }, pic, words, doit);
    };
    return h('div', { cls: 'leaf' }, h('p', { cls: 'lead' }, playing ? T.lead : T.choose), this.said ? h('p', { cls: 'said', role: 'status' }, this.said) : null, h('ul', { cls: 'slots' }, row('auto', playing ? T.auto : T.latest, T.none), ...SLOTS.map((k, i) => row(k, T.slot(i + 1), T.empty)), row('before', T.before, '')), h('p', { cls: 'fine' }, onlyMemory() ? T.memory : T.where));
  }
  private save(k: Key, name: string) { this.said = this.o.keep(k) ? W.saves.saved(name) : W.saves.failed; this.draw(); this.focus('save' + k); }

  private settings() {
    const S = W.settingsPage, pick = <K extends keyof Prefs>(k: K, name: string, all: [Prefs[K], string][]) => [h('h3', {}, name), h('div', { cls: 'row', role: 'radiogroup', 'aria-label': name }, ...all.map(([v, n]) => button(n, () => { setPrefs({ [k]: v } as unknown as Partial<Prefs>); this.o.volume(); this.draw(); }, { chosen: prefs[k] === v, k: `${k}${String(v)}` })))];
    const part = (name: string, ...kids: Kid[]) => h('section', {}, h('h2', {}, name), ...kids), slide = (k: 'effects' | 'music', name: string) => { const i = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: prefs[k], 'data-k': k, 'aria-label': name }) as HTMLInputElement; i.addEventListener('input', () => { setPrefs({ [k]: +i.value }); this.o.volume(); }); return h('label', { cls: 'volume' }, h('span', {}, name), i); };
    return h('div', { cls: 'leaf sheets' }, part(S.game, ...pick('speed', S.speed, [1, 2, 3, 4, 5].map((n) => [n as Prefs['speed'], S.speeds[n - 1]])), h('p', { cls: 'fine' }, calmly() ? S.speedCalm : S.speedNote((patience() / 1000).toFixed(0))), ...pick('speech', S.speech, [['letters', S.letters], ['pages', S.pages]])),
      part(S.look, ...pick('look', S.look, [['solid', S.solid], ['original', S.original]]).slice(1), h('p', { cls: 'fine' }, S.lookNote), ...pick('meter', S.meter, [[true, S.on], [false, S.off]])), part(S.comfort, ...pick('text', S.text, [['normal', S.normal], ['large', S.large], ['largest', S.largest]]), ...pick('still', S.motion, [[false, S.full], [true, S.less]]), h('p', { cls: 'fine' }, S.motionNote), ...(!matchMedia('(any-pointer: coarse)').matches ? [] : pick('stick', S.stick, [[true, S.on], [false, S.off]]))),
      part(S.sound, ...pick('sound', S.sound, [[true, S.soundOn], [false, S.soundOff]]).slice(1), slide('effects', S.effects), slide('music', S.music), h('p', { cls: 'fine' }, S.soundNote), h('h2', {}, S.pad), h('p', { cls: 'fine' }, this.o.pad() ? S.havePad(this.o.pad()) : S.noPad), ...pick('buzz', S.buzz, [[true, S.on], [false, S.off]])));
  }
  private help() { const H = W.help, part = (t: string, l: readonly string[]) => [h('h2', {}, t), ...l.map((x) => h('p', {}, x))]; return h('div', { cls: 'leaf prose' }, h('p', { cls: 'lead' }, H.lead), ...part(H.walk, H.walkText), ...part(H.verbs, H.verbsText), ...part(H.time, H.timeText), h('h2', {}, H.keys), h('table', {}, h('tbody', {}, ...H.keyList.map(([k, t]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, t)))))); }
  private about() { return h('div', { cls: 'leaf prose' }, h('h2', {}, W.title), ...W.aboutPage.map((t) => h('p', {}, t))); }
}
