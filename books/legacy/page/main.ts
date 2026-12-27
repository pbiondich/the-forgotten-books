// Where the page begins: the title, which is the sleeve; a new game or an old one; the opening's words; and the game itself (ui.ts).
import './press.ts';
import { Game } from '../src/game.ts';
import { load as loadGame, save as saveGame } from '../src/save.ts';
import * as Story from '../src/words/story.ts';
import { loadArts } from './art.ts';
import { sheetOf } from './atlas.ts';
import { button, h } from './dom.ts';
import { Menu } from './menu.ts';
import { patch } from './patch.ts';
import { calmly, dress, icon, prefs, slower } from './prefs.ts';
import { card, drop, keep, setAside, SLOTS, take, type Key } from './saves.ts';
import { Sleeve } from './sleeve.ts';
import { Sound } from './sound.ts';
import { Page } from './ui.ts';
import { W } from './words.ts';

const $ = <E extends HTMLElement = HTMLElement>(q: string) => document.querySelector(q) as E, cover = $('#cover'), sheet = $('#cover .sheet');
const sound = new Sound(), sleeve = new Sleeve({ get calm() { return calmly(); }, changed: () => { if (at === 'title') title(); }, taken: () => { if (at === 'name') begin(); else if (at === 'title') fresh(); } }, $<HTMLImageElement>('#shelf .front'));
cover.prepend(sleeve.air); let page: Page, at: 'title' | 'name' | 'opening' | 'game' = 'title', called = '';

const menu = new Menu({
  playing: () => page.playing, game: () => page.game, lines: () => page.lines, place: () => page.placeName(), free: () => !page.busy && !page.game.question && !page.game.s.over, change: (what, id) => { menu.hide(); page.command(what, id); },
  map: (f) => sheetOf(page.arts, page.memory, page.seen, page.game.s, f ?? page.seen.floor), floor: () => page.seen.floor, memory: () => page.memory,
  keep: (k) => page.keepIn(k), load: (k) => load(k), title: () => { page.leave(); open(); }, turned: (o) => { $('#game').inert = o; if (o) page?.hold_(); else if (page?.playing) page.draw(); }, volume: () => sound.volume(), pad: () => page?.padName ?? '',
});

// ---- the title ----
function open() { at = 'title'; cover.hidden = false; cover.className = 'title'; document.body.dataset.playing = 'false'; sleeve.show(); title(); sound.hush(); ready(); }
/** What the player most likely wants is ready for Enter. */
const ready = () => sheet.querySelector<HTMLElement>('.btn.main')?.focus({ preventScroll: true });
addEventListener('keydown', (e) => { if (at !== 'title' || menu.open || cover.hidden || e.ctrlKey || e.metaKey || e.altKey) return; const d = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'].indexOf(e.key); if (d >= 0) { e.preventDefault(); page.nudge(cover, d); } else if (e.key === 'Enter' && !cover.contains(document.activeElement)) ready(); });
const newest = (): Key | null => (['auto', ...SLOTS, 'before'] as Key[]).map((k) => [k, card(k)?.at ?? -1] as const).filter(([, t]) => t >= 0).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
const speaker = () => { const b = button(icon('note') as unknown as Node, () => { sound.music(sound.playing ? null : 'title'); title(); }, { k: 'theme', cls: 'speaker', pressed: sound.playing }); b.append(h('span', {}, sound.playing ? W.themeOff : W.theme)); return b; };
function title() {
  const k = newest(), c = k && card(k), side = (n: string, on: () => void, key: string) => button(n, on, { k: key }), turn = button(icon('turn') as unknown as Node, () => sleeve.flip(), { k: 'turn', cls: 'over' }); turn.append(h('span', {}, W.turnOver));
  patch(sheet, [h('div', { cls: 'choices' }, c ? button(W.goOn, () => load(k!), { k: 'goon', cls: 'main', note: W.goOnNote(c.name, c.place) }) : null, button(W.newGame, fresh, { k: 'new', cls: c ? '' : 'main' }), h('div', { cls: 'lesser' }, side(W.savedGames, () => menu.show('saves'), 'saves'), side(W.settings, () => menu.show('settings'), 'settings'), side(W.howToPlay, () => menu.show('help'), 'help'), side(W.about, () => menu.show('about'), 'about')))]);
  patch($('#extras'), [turn, speaker()]); sheet.className = 'sheet';
}
/** The disk slides out, and the game wants to know who is playing. */
function fresh() {
  at = 'name'; sleeve.pull(true); const field = h('input', { id: 'heroname', maxlength: 16, autocomplete: 'off', spellcheck: 'false', 'aria-label': W.nameLabel, value: called }) as HTMLInputElement, go = () => { called = field.value.trim(); if (!called) { note.textContent = W.nameFirst; field.focus(); return; } begin(); }, note = h('p', { cls: 'fine note', role: 'status' });
  field.addEventListener('beforeinput', (e) => { if (/^insert/.test(e.inputType) && field.value.length >= 16 && field.selectionStart === field.selectionEnd) note.textContent = W.nameLong; }); field.addEventListener('input', () => { if (field.value.length < 16) note.textContent = ''; });
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.repeat) go(); if (e.key === 'Escape') away(); }); const away = () => { at = 'title'; sleeve.pull(false); title(); ready(); };
  sheet.replaceChildren(h('div', { cls: 'choices name' }, h('h2', {}, W.whatName), field, note, button(W.begin, go, { cls: 'main', k: 'begin' }), button(W.back, away, { k: 'away' }), card('auto') && !card('auto')!.over ? h('p', { cls: 'fine' }, W.freshSure) : null)); sheet.className = 'sheet naming'; field.focus({ preventScroll: true });
}
function begin() { const f = document.querySelector<HTMLInputElement>('#heroname'); called = f?.value.trim() || called; if (!called) { const n = document.querySelector('.note'); if (n) n.textContent = W.nameFirst; f?.focus(); return; } if (at !== 'name') return; at = 'opening'; sound.music(null); setAside(); drop('auto'); sleeve.leave(() => void opening()); }
/** Words alone, on the dark, before the first picture. They are the original's, out of src/words/story.ts once it has them; until then a stand-in says the same. */
async function opening() {
  const book = Story.STORY as unknown as Record<string, readonly [string, string] | undefined>, told = W.opening.map((t, i) => book[`opening${i + 1}`]?.[1] ?? t); cover.className = 'words'; sheet.className = 'sheet'; $('#extras').replaceChildren();
  for (const t of told) await spell(t); const g = Game.begin(called, (Math.random() * 2 ** 32) >>> 0); at = 'game'; cover.hidden = true; void page.begin(g, null);
}
async function spell(t: string) {
  let hurry = false, on: (() => void) | null = null; const p = h('p', { cls: 'tale', 'aria-label': t }), next = button(W.goAhead, () => press(), { cls: 'main', k: 'goon' }), shown = performance.now(); next.style.visibility = 'hidden'; const press = () => { if (on) on(); else if (performance.now() - shown > 300) hurry = true; };
  sheet.replaceChildren(p, next); const key = (e: KeyboardEvent) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); press(); } }; addEventListener('keydown', key); cover.onclick = (e) => { if (!(e.target as Element).closest('button')) press(); };
  if (!calmly() && prefs.speech === 'letters') for (let i = 1; i <= t.length && !hurry; i++) { p.replaceChildren(t.slice(0, i), h('i', { cls: 'ahead' }, t.slice(i))); await new Promise((r) => setTimeout(r, (/[.!?…]/.test(t[i - 1]) ? 320 : t[i - 1] === ',' ? 130 : 24) * Math.min(1.5, slower()))); }
  p.textContent = t; next.style.visibility = ''; next.focus({ preventScroll: true }); await new Promise<void>((ok) => { const from = performance.now(); on = () => { if (performance.now() - from > 200) ok(); }; }); removeEventListener('keydown', key); cover.onclick = null;
}
function load(k: Key) { const v = take(k); if (!v) return; const was = page.playing; if (was && k !== 'auto') setAside(); sound.music(null); at = 'game'; const go = () => { cover.hidden = true; if (k !== 'auto') keep('auto', v.game, v.card); void page.begin(v.game, v.card); }; if (cover.hidden) go(); else sleeve.leave(go); }

// ---- begin ----
async function start() {
  dress(); try { page = new Page(await loadArts(), { menu, noise: sound, home: () => { page.leave(); open(); } }); } catch (e) { console.error(e); sheet.replaceChildren(h('p', {}, W.broken)); return; } Object.assign(window, { page, menu, sleeve, sound, text: () => saveGame(page.game), take: async (t: string) => { await new Promise<void>((ok) => sleeve.leave(ok)); cover.hidden = true; at = 'game'; return page.begin(loadGame(t)!, null); } }); open(); // the last for whoever tests the page
}
void start();
