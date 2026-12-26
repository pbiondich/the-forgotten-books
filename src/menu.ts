// The menu over the game: the map, saved games, settings, and how to play. ui.ts opens it and tells it about the game.
import { Atlas, LANDS, aim, placeAt, placesKnown, plan, type Place } from './atlas.ts';
import { patch } from './patch.ts';
import { icon, onHands, prefs, setPrefs, type Prefs } from './comforts.ts';
import { SLOTS, ago, chapter, cloudState, drop, keep, onSaves, saved, type Key, type Saved } from './saves.ts';
import { RANKS, SPELLS, count } from './rules.ts';
import { TRADE } from './counter.ts';
import type { State } from './game.ts';
import { RUMOURS, directions, guideOf, mesronSaid } from './rumours.ts';
import { story } from './tale.ts';
import { TOWNS, type Town } from './world.ts';
import { VISITS, type Visit } from './visits.ts';

type Kid = Node | string | null | false | undefined;
export type Page = 'map' | 'journal' | 'satchel' | 'menu' | 'saves' | 'visit' | 'settings' | 'help';
export interface Host {
  h(tag: string, props?: Record<string, any>, ...kids: Kid[]): HTMLElement;
  button(label: Kid, on: () => void, o?: { note?: string; key?: string; cls?: string; off?: boolean; k?: string; pressed?: boolean; chosen?: boolean }): HTMLElement;
  state(): State; playing(): boolean; calm: boolean; route(): [number, number][];
  /** the menu has opened or shut */ turned(open: boolean): void;
  /** walk to a place on the land */ travel(p: Place): void; canTravel(p: Place): string | null;
  town(): Town | null; tile(g: CanvasRenderingContext2D, x: number, y: number, X: number, Y: number, z: number): void; rooms(): { x: number; y: number; name: string; main?: boolean }[]; dungeon(c: HTMLCanvasElement): void;
  /** what the hero owns */ satchel(): Kid[]; /** what is known of this level of a dungeon */ floor(): Kid[];
  goal(): { title: string; text: string; at: { x: number; y: number } | null; land: number }; card(): { place: string; pic?: string }; load(s: State, k: Key): void; title(): void;
  /** see a place without playing up to it; the name of the one being seen; go back to one's own game */ visit(v: Visit): void; visiting(): string | null; home(): void;
  look(): [string, Kid[]][]; /** every sound, to try one by one */ sounds(): HTMLElement; sound(): HTMLElement; help(): Kid[]; pad(): string; teach(): void;
}
/** The four pages of a game going on, the same four as the buttons under the picture. The rest open from the last of them; on the title screen, where there is no game, they stand by themselves. */
const PAGES: [Page, string, string][] = [['map', 'Map', 'map'], ['journal', 'Journal', 'quest'], ['satchel', 'Satchel', 'satchel'], ['menu', 'Menu', 'menu']], LESSER: typeof PAGES = [['saves', 'Saves', 'save'], ['settings', 'Settings', 'settings'], ['help', 'How to play', 'help']];
/** The page no player is told of, for whoever works on the game: five presses on the heading "How to play" open it. */
const HIDDEN: Page = 'visit';

export class Menu {
  readonly el: HTMLElement; page: Page = 'map'; open = false; /** the map has been looked at since this was last cleared */ mapped = false; private via = false; private atlas: Atlas; private side = false; private sure: { k: Key; what: 'load' | 'save' | 'drop' } | null = null; private said = ''; private back: HTMLElement | null = null; /** it was opened from a button with the keyboard */ private keys = false; private land = false; private knocks: number[] = [];
  constructor(private o: Host) {
    this.el = o.h('div', { id: 'menu', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', hidden: true }); document.body.append(this.el); this.atlas = new Atlas(() => o.state(), () => o.route(), o.calm); this.atlas.onPick = () => this.card();
    this.el.addEventListener('click', (e) => { if (this.page !== 'help' || (e.target as HTMLElement).tagName !== 'H2') return; const t = performance.now(); this.knocks = [...this.knocks.filter((k) => t - k < 4000), t]; if (this.knocks.length >= 5) { this.knocks = []; const from = this.via; this.show(HIDDEN); this.via = from; } });
    onSaves(() => { if (this.open && this.page === 'saves') this.draw(); }); onHands(() => { if (this.open && this.page === 'settings') this.draw(); });
  }
  show(p: Page, tab = false) { if (!this.open) { this.back = document.activeElement as HTMLElement | null; this.keys = !!this.back?.matches(':focus-visible') || !this.o.playing(); this.open = true; this.el.hidden = false; this.o.turned(true); } this.via = false; this.page = PAGES.some(([q]) => q === p) && !this.o.playing() ? 'saves' : p; if (this.page === 'map') this.mapped = true; this.sure = null; this.said = ''; this.land = false; this.atlas.showing = null; this.draw(); this.el.querySelector('.leaf')?.scrollTo(0, 0); const inside = !tab && this.o.playing() && this.tab() === 'menu' ? this.el.querySelector<HTMLElement>('.leaf .main, .leaf [aria-checked=true], .leaf .btn:not(.crumb)') ?? this.el.querySelector<HTMLElement>('.crumb') : null; (inside ?? this.el.querySelector<HTMLElement>('.leaves [aria-selected=true]'))?.focus({ preventScroll: true }); }
  hide() { if (!this.open) return; this.open = false; this.el.hidden = true; this.atlas.shut(); this.o.turned(false); const b = this.back, k = b?.dataset.k, now = b?.isConnected ? b : k ? document.querySelector<HTMLElement>(`[data-k="${CSS.escape(k)}"]:not(:disabled)`) : null; if (now && this.keys) now.focus({ preventScroll: true }); }
  /** One step back: from a page opened in the menu to the menu, and from anything else to the game. */
  back1() { const was = this.page; if (this.via) { this.show('menu'); this.focus('p-' + was); } else this.hide(); }
  /** The next page along, for a controller's shoulder buttons. */
  turn(by: number) { const all = this.pages(), i = all.findIndex(([p]) => p === this.tab()); this.show(all[(i + by + all.length) % all.length][0], true); }
  /** Move the map with a stick. */
  steer(dx: number, dy: number, zoom: number) { if (this.page !== 'map' || this.atlas.indoors) return false; if (dx || dy) this.atlas.push(dx, dy); if (zoom) this.atlas.zoom(Math.exp(zoom)); return true; }
  private pages() { return this.o.playing() ? PAGES : LESSER; }
  /** The page whose tab is lit. */
  private tab(): Page { return this.page === HIDDEN || LESSER.some(([p]) => p === this.page) ? (this.o.playing() ? 'menu' : this.page === HIDDEN ? 'help' : this.page) : this.page; }
  draw() {
    const { h, button } = this.o, key = (document.activeElement as HTMLElement | null)?.dataset?.k;
    const tab = ([p, name, pic]: (typeof PAGES)[number]) => { const b = h('button', { type: 'button', role: 'tab', 'aria-selected': String(p === this.tab()), 'data-k': 'page' + p, on: () => this.show(p, true) }, icon(pic) as unknown as Node, h('span', {}, name)); return b; };
    const x = button(icon('close') as unknown as Node, () => this.hide(), { k: 'shut', cls: 'shut' }); x.setAttribute('aria-label', 'Back to the game');
    const body = { map: () => this.map(), journal: () => this.journal(), satchel: () => h('div', { cls: 'leaf bag' }, this.said ? h('p', { cls: 'said', role: 'status' }, this.said) : null, ...this.o.satchel()), menu: () => this.pause(), saves: () => this.saves(), visit: () => this.visits(), settings: () => this.settings(), help: () => h('div', { cls: 'leaf prose' }, ...this.o.help()) }[this.page]();
    if (this.o.playing() && this.page !== 'menu' && this.tab() === 'menu') { const b = button(icon('back') as unknown as Node, () => { this.via = true; this.back1(); }, { k: 'tomenu', cls: 'quiet crumb' }); b.append(h('span', {}, 'Menu')); body.prepend(b); }
    const whole = [h('header', {}, h('div', { cls: 'leaves', role: 'tablist' }, ...this.pages().map(tab)), x), body]; if (this.page !== 'map' && this.el.dataset.page === this.page && this.el.childElementCount) patch(this.el, whole); else this.el.replaceChildren(...whole); this.el.dataset.page = this.page;
    if (this.page === 'map') this.atlas.open(); else this.atlas.shut(); if (key) (this.el.querySelector(`[data-k="${CSS.escape(key)}"]:not(:disabled)`) as HTMLElement | null)?.focus({ preventScroll: true });
  }

  // ---- the map -----------------------------------------------------------------------------------------
  private map() {
    const { h, button } = this.o, s = this.o.state(), def = this.o.town(), deep = !!s.delve, inside = (!!def || deep) && !this.land;
    this.atlas.indoors = !inside ? null : def && !deep ? (g, W, H) => plan(g, W, H, def, s, (...a) => this.o.tile(...a), this.o.rooms()) : (g, W, H) => { const n = Math.min(W, H) * 0.94, k = devicePixelRatio || 1, c = document.createElement('canvas'); c.width = c.height = Math.max(1, Math.round(n * k)); this.o.dungeon(c); g.drawImage(c, (W - n) / 2, (H - n) / 2, n, n); };
    const tools = h('div', { cls: 'tools' }); if (def || deep) tools.append(button(inside ? 'Show the land' : def && !deep ? 'Show this place' : 'Show this level', () => { this.land = !this.land; this.draw(); }, { k: 'land' }));
    if (!inside) { const now = this.atlas.showing ?? s.land, other = LANDS[1 - now]; if (other.seen(s).includes('1')) tools.append(button(other.name, () => { this.atlas.showing = other.id === s.land ? null : other.id; this.draw(); }, { k: 'otherland' })); }
    if (!inside) for (const [n, l, f] of [['+', 'Zoom in', () => this.atlas.zoom(1.5)], ['−', 'Zoom out', () => this.atlas.zoom(1 / 1.5)], ['All', 'The whole land', () => this.atlas.whole()]] as const) { const b = button(n, f, { k: 'zoom' + n }); b.setAttribute('aria-label', l); tools.append(b); }
    return h('div', { cls: 'leaf atlas' }, h('div', { cls: 'sea' }, this.atlas.view, tools), h('aside', { id: 'mapcard' }, ...this.cardOf(inside)));
  }
  private card() { const c = this.el.querySelector<HTMLElement>('#mapcard'); if (!c) return; const k = (document.activeElement as HTMLElement | null)?.dataset?.k; c.replaceChildren(...(this.cardOf(false).filter(Boolean) as Node[])); if (this.atlas.picked && c.scrollHeight > c.clientHeight) { c.tabIndex = 0; c.setAttribute('role', 'region'); c.setAttribute('aria-label', this.atlas.picked.name); } else for (const x of ['tabindex', 'role', 'aria-label']) c.removeAttribute(x); /* so that the arrow keys can scroll a long card */ if (k) (c.querySelector(`[data-k="${CSS.escape(k)}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); }
  private cardOf(inside: boolean): Kid[] {
    const { h, button } = this.o, s = this.o.state(), g = this.o.goal(), quest = [h('h2', {}, g.title), h('p', {}, g.text)]; if (inside) return quest;
    const l = LANDS[this.atlas.showing ?? s.land], away = l.id !== s.land, a = aim(l, s), q = a && placeAt(l, a.x, a.y), all = placesKnown(l, s), p = this.atlas.picked, far = (r: Place) => Math.abs(r.x - s.x) + Math.abs(r.y - s.y), out: Kid[] = [];
    if (p) { const no = away ? 'That’s in the other land.' : this.o.canTravel(p), kind = { town: 'A town', cathedral: 'A cathedral', castle: 'A castle', dungeon: 'An underground entrance', ruin: 'A town in ruins' }[p.kind]; out.push(h('h2', {}, p.name), h('p', {}, `${kind}${p.id === q?.id ? ', where your quest leads' : ''}.${s.town || s.delve || away ? '' : ` ${count(far(p), 'square')} ${bearing(p.x - s.x, p.y - s.y)}.`}${no ? ` ${no}` : ''}`), h('div', { cls: 'row' }, no ? null : button('Walk there', () => { this.hide(); this.o.travel(p); }, { cls: 'main', k: 'travel' }), button('Back to the list', () => this.atlas.pick(null), { k: 'unpick' })), ...this.shopsOf(p, s)); return out; }
    out.push(...quest, h('h3', {}, all.length ? 'Places you know' : 'No places found here yet'), h('div', { cls: 'gazette' }, ...all.sort((m, n) => Number(n.id === q?.id) - Number(m.id === q?.id) || far(m) - far(n)).map((r) => button(r.name, () => this.atlas.pick(r), { k: 'place' + r.id, note: r.id === q?.id ? 'Your quest' : '' })))); const seen = l.seen(s); let n = 0; for (const c of seen) if (c === '1') n++; out.push(h('p', { cls: 'fine' }, `${Math.max(1, Math.round((100 * n) / (l.w * l.h)))}% of ${l.name} explored.`)); return out;
  }

  /** The shops of a town the hero has been in, and what its magic shop asked when last looked at. */
  private shopsOf(p: Place, s: State): Kid[] {
    const { h } = this.o, shops = p.kind === 'town' && s.quest.been.includes(p.id) ? TOWNS[p.id].shops : [], magic = shops.find((q) => q.type === 1), asked = s.wares?.[p.id]; if (!shops.length) return [];
    return [h('h3', {}, 'Shops'), h('ul', { cls: 'trades' }, ...shops.map((q) => h('li', {}, h('b', {}, TRADE[q.type] ?? ''), h('span', {}, q.name)))),
      magic && h('h3', {}, `Spells at ${magic.name}`), magic && (asked ? h('ul', { cls: 'asked' }, ...asked.map((price, i) => (price ? h('li', {}, h('span', {}, SPELLS[i], magic.stock![i] > s.hero.rank ? h('small', {}, `${RANKS[magic.stock![i]]}${magic.stock![i] < 4 ? ' or higher' : ''}`) : null), h('b', {}, `${price.toLocaleString('en')} gold`)) : null))) : h('p', { cls: 'fine' }, 'Stop by its counter, and its prices will show up here.'))];
  }

  // ---- the journal -------------------------------------------------------------------------------------
  /** What to do next, what Mesron said last, and everything anyone has told the hero, the latest first. */
  private journal() {
    const { h, button } = this.o, s = this.o.state(), g = this.o.goal(), mode = guideOf(s), said = [...(s.heard ?? [])].reverse().filter((r) => RUMOURS[r.id]), q = s.quest, folk = directions(s).reverse();
    return h('div', { cls: 'leaf diary' }, h('section', {}, mode === 'mesron' ? null : h('h2', {}, g.title), mode === 'mesron' ? null : h('p', { cls: 'lead' }, g.text), g.at && mode !== 'mesron' ? h('div', { cls: 'row' }, button('Show it on the map', () => { this.show('map'); this.land = true; this.atlas.showing = g.land === s.land ? null : g.land; this.draw(); }, { k: 'onmap', cls: 'main' })) : null,
      q.won ? null : h('h2', {}, 'Mesron’s last words to you'), q.won ? null : h('blockquote', {}, mesronSaid(s)), ...(s.delve ? this.o.floor() : [])),
      h('section', {}, h('h2', {}, 'What people have told you'), said.length || folk.length ? h('ol', {}, ...said.map((r) => h('li', {}, h('p', {}, RUMOURS[r.id].text), h('p', { cls: 'fine' }, `${r.from}, day ${r.day}`))), ...folk.map((t) => h('li', {}, h('p', {}, t), h('p', { cls: 'fine' }, 'One of the townsfolk of Folman')))) : h('p', {}, 'Nothing yet. Innkeepers, bartenders, barbers and mystics share rumours when you spend a little gold, and so do some strangers on the road. The townsfolk of Folman will point you the right way if you walk up to them.')),
      h('section', { id: 'happened' }, h('h2', {}, 'Your story so far'), h('ol', { cls: 'tales deeds' }, ...story(s).map((m) => h('li', { cls: m.tone }, m.text, h('span', { cls: 'fine' }, m.day ? `Day ${m.day}` : 'Earlier')))), h('details', { id: 'lately' }, h('summary', {}, 'Recent messages'), h('ol', { cls: 'tales' }, ...[...s.log].reverse().map((l) => h('li', { cls: l.tone }, l.t + (l.n > 1 ? ` (×${l.n})` : '')))))));
  }

  // ---- the menu itself -----------------------------------------------------------------------------------
  private pause() {
    const { h, button } = this.o, s = this.o.state(), away = this.o.visiting(), go = (p: Page) => () => { this.show(p); this.via = true; };
    const line = (pic: string, label: string, note: string, on: () => void, k: string, cls = '') => { const b = button(icon(pic) as unknown as Node, on, { k, cls }); b.append(h('span', {}, label, note ? h('small', {}, note) : null)); return b; };
    return h('div', { cls: 'leaf pause' }, h('h2', {}, `${s.hero.name}, ${RANKS[s.hero.rank]}`), h('p', { cls: 'fine' }, `Day ${s.hero.day}, ${this.o.card().place}`), h('div', { cls: 'stack' },
      line('play', 'Back to the game', '', () => this.hide(), 'resume', 'main'), away ? line('visit', 'Back to my own game', `You are visiting ${away}`, () => { this.hide(); this.o.home(); }, 'p-home') : null,
      line('save', 'Save or load', 'Auto-saves as you play', go('saves'), 'p-saves'), line('settings', 'Settings', 'Visuals, sound, speed, hints and text size', go('settings'), 'p-settings'), line('help', 'How to play', 'Keyboard, controller and touch controls', go('help'), 'p-help'),
      line('leave', 'Return to title screen', away ? 'Your own game is safe' : 'Your progress is saved', () => { this.hide(); this.o.title(); }, 'totitle')));
  }
  /** Something was done from a page that stays open: say what came of it. */
  tell(t: string) { this.said = t; this.draw(); }

  // ---- saved games --------------------------------------------------------------------------------------
  private saves() {
    const { h, button } = this.o, away = this.o.visiting(), playing = this.o.playing() && !away;
    const first = playing ? SLOTS.find((q) => !saved(q)) : (['auto', ...SLOTS, 'before'] as Key[]).find((q) => saved(q)); // one gold button: the first empty place to save in, or the newest game to load
    const row = (k: Key, name: string, empty: string) => {
      const v = saved(k), asks = this.sure?.k === k ? this.sure.what : null; if (!v && !empty) return null;
      const pic = v?.pic ? h('img', { src: v.pic, alt: '', width: 176, height: 110 }) : h('div', { cls: 'blank' }), can = playing && k !== 'auto' && k !== 'before', hero = v?.state.hero;
      const words = v && hero ? h('div', {}, h('h3', {}, name), h('p', {}, `${hero.name}, ${RANKS[hero.rank]}, day ${hero.day}`), h('p', { cls: 'fine' }, `${v.place ? v.place + '. ' : ''}${chapter(v.state)}. ${ago(v.at)}.`)) : h('div', {}, h('h3', {}, name), h('p', { cls: 'fine' }, empty));
      const doit = asks ? h('div', { cls: 'row' }, button({ load: 'Yes, load it', save: 'Yes, replace it', drop: 'Yes, delete it' }[asks], () => { const w = asks; this.sure = null; if (w === 'load') this.load(k); else if (w === 'save') this.save(k); else { drop(k); this.said = `${name} has been cleared.`; this.draw(); } }, { cls: w_(asks), k: 'yes' + k }), button('No', () => { this.sure = null; this.draw(); }, { k: 'no' + k }))
        : h('div', { cls: 'row' }, can ? button('Save here', () => { if (v) { this.sure = { k, what: 'save' }; this.draw(); this.focus('no' + k); } else this.save(k); }, { k: 'save' + k, cls: k === first ? 'main' : '' }) : null, v && !(k === 'auto' && playing) ? button('Load', () => { if (playing) { this.sure = { k, what: 'load' }; this.draw(); this.focus('no' + k); } else this.load(k); }, { k: 'load' + k, cls: !playing && k === first ? 'main' : '' }) : null, v && k !== 'auto' ? button('Delete', () => { this.sure = { k, what: 'drop' }; this.draw(); this.focus('no' + k); }, { k: 'drop' + k, cls: 'quiet' }) : null);
      return h('li', { cls: v ? '' : 'empty' }, pic, words, doit);
    };
    const how = { on: 'Your saves also sync with your account, so you can pick up on another device.', home: 'Your saves also sync with your home server, so you can pick up on another device.', off: 'Your saves are stored in this browser on this device.', waiting: 'Your saves are stored in this browser.' }[cloudState()];
    return h('div', { cls: 'leaf' }, h('p', { cls: 'lead' }, playing ? 'The game auto-saves as you play. Use these slots whenever you want a backup before doing something risky.' : 'Choose a saved game to continue.'), this.said ? h('p', { cls: 'said', role: 'status' }, this.said) : null,
      h('ul', { cls: 'slots' }, row('auto', playing ? 'Auto-save' : 'Your latest game', playing ? 'Not saved yet.' : 'No game yet.'), ...SLOTS.map((k, i) => row(k, `Save ${i + 1}`, 'Empty')), row('before', 'Previous game', '')), h('p', { cls: 'fine' }, how));
  }
  private focus(k: string) { (this.el.querySelector(`[data-k="${k}"]`) as HTMLElement | null)?.focus({ preventScroll: true }); }
  private save(k: Key) { const ok = keep(k, this.o.state(), { at: Date.now(), ...this.o.card() }); this.said = ok ? `Saved in ${k.replace('slot', 'Save ')}.` : 'Your browser couldn’t save the game. Private browsing mode or low disk space can cause that.'; this.draw(); this.focus('save' + k); }
  private load(k: Key) { const v: Saved | null = saved(k); if (!v) return; this.hide(); this.o.load(v.state, k); }

  // ---- visits ---------------------------------------------------------------------------------------------
  private visits() {
    const { h, button } = this.o, now = this.o.visiting();
    return h('div', { cls: 'leaf' }, h('h2', {}, 'Visit any place'), h('p', { cls: 'lead' }, 'Tour any location right away as a fully geared Knight with every key. Your real game is saved first and stays untouched; nothing you do on a visit carries over.'), now ? h('div', { cls: 'row' }, button('Back to my own game', () => { this.hide(); this.o.home(); }, { cls: 'main', k: 'endvisit' })) : null,
      ...VISITS.flatMap(({ group, list }, i) => [h('h3', {}, group), h('div', { cls: 'row' }, ...list.map((v) => button(v.name, () => { this.hide(); this.o.visit(v); }, { k: `visit${i}${v.name}`, pressed: now === v.name })))]), h('h2', {}, 'Sounds'), h('div', { cls: 'sound' }, this.o.sounds()));
  }

  // ---- settings ----------------------------------------------------------------------------------------
  private settings() {
    const { h, button } = this.o; const pick = <K extends keyof Prefs>(k: K, all: [Prefs[K], string][]) => h('div', { cls: 'row', role: 'radiogroup' }, ...all.map(([v, n]) => button(n, () => { setPrefs({ [k]: v } as unknown as Partial<Prefs>); this.draw(); }, { chosen: prefs[k] === v, k: `${k}${String(v)}` })));
    const part = (name: string, ...kids: Kid[]) => h('section', {}, h('h2', {}, name), ...kids), look = this.o.look(), group = (names: string[]) => names.flatMap((n) => look.filter(([m]) => m === n)).flatMap(([n, kids]) => [n === 'Style' ? null : h('h3', {}, n === 'Guidance' ? 'Journal hints' : n), ...kids]);
    return h('div', { cls: 'leaf sheets' },
      part('Accessibility & comfort', h('h3', {}, 'Text size'), pick('text', [['normal', 'Normal'], ['large', 'Large'], ['largest', 'Largest']]), h('h3', {}, 'Screen motion'), pick('still', [[false, 'Full'], [true, 'Reduced']]), prefs.still ? h('p', { cls: 'fine' }, 'Takes full effect the next time you open the game.') : null,
        h('h3', {}, 'Thumb side'), pick('hand', [['left', 'Left'], ['right', 'Right']]), h('h3', {}, 'Drag on screen to walk'), pick('stick', [[true, 'On'], [false, 'Off']]), this.o.playing() ? h('h3', {}, 'New here?') : null, this.o.playing() ? h('div', { cls: 'row' }, button('Show me the controls', () => { this.hide(); this.o.teach(); }, { k: 'teach' })) : null),
      part('Gameplay', ...group(['Difficulty', 'Guidance', 'Fights']), h('h3', {}, 'Walking speed'), pick('walk', [['steady', 'Steady'], ['brisk', 'Brisk'], ['swift', 'Swift']])),
      part('Visuals', ...group(['Style', 'Close-up detail', 'Time of day', 'Weather'])), part('Sound', this.o.sound()),
      part('Controller', h('p', {}, this.o.pad()), h('h3', {}, 'Screen shake when hit'), pick('buzz', [[true, 'On'], [false, 'Off']])));
  }
}
const w_ = (_w: string) => 'warn'; // each of them loses something
export const bearing = (dx: number, dy: number) => ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'][(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
