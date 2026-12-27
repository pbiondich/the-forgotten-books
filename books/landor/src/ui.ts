// The browser side: draws the world on a canvas and the panels in HTML.
import * as R from './rules.ts';
import { wayOut } from './wayout.ts';
import { clearCard, placard } from './placard.ts';
import { wonder } from './wonders.ts';
import { acclaim, behold, relic, unhold } from './relics.ts';
import { guest, type Visit } from './visits.ts';
import { remember } from './tale.ts';
import { CASTLE, ENTRANCES, ISLE, LANDS, RUINS, SEACREST, findPath, findRoute, inside, roughness, isleTerrain, tileAt, type Shop, TOWNS } from './world.ts';
import { Climate, Lamp, Motes, newSky, readStuff, silhouette, type Hour, type Light, type Sky, type Weather } from './light.ts';
import { A, Painter, SPAN, model, triple } from './redraw.ts';
import { World3D, roomed, type Figure3D, type Mood } from './world3d.ts';
import { townLook, creatures, type Plan } from './town3d.ts'; import { STYLES, styleOf } from './townstyle.ts'; import { signboard, wordAt } from './signs.ts';
import { Siege } from './siege.ts'; import { Voyage } from './voyage.ts'; import { Skirmish } from './skirmish.ts'; import { Brush, settledHere, type Foe, type Meet } from './brush.ts'; import { Spectacle, condense, weaponSheet, type Cue, type Layout, type Pace } from './spectacle.ts'; import { carrying, lookOf, wearing, fists, grasp } from './outfit.ts'; import outfits48 from '../web/art/outfits48.png'; import outfits96 from '../web/art/outfits96.png';
import isleArt from '../web/art/isle.png'; import townArt from '../web/art/town.png'; import heroArt from '../web/art/hero.png'; import new48 from '../web/art/new48.png'; import new96 from '../web/art/new96.png'; import { NEW_ART, BULK } from './newart.ts';
import castleArt from '../web/art/castle.png'; import cast48 from '../web/art/cast48.png'; import cast96 from '../web/art/cast96.png'; import { figure, member, TOMB_KEYS, FAR_KEYS, portraitOf, keeperOf, type Beast, type Who } from './cast.ts';
import { TRADE_DRESS, balloon, unheard } from './folk.ts';
import { Game, DIRS, plural, type Fight, type Person, type State } from './game.ts';
import * as Q from './story.ts'; import { easeOf, terms, type Ease } from './ease.ts'; import { DREADS, dreadKnown, guideOf, type Guide } from './rumours.ts';
import { DATA } from './data.ts';
import { sound } from './sound.ts'; import { noise } from './micro-sound.ts'; import { fought, overhear, setScene, tread } from './sound/scene.ts'; import { soundControls, titleSpeaker, tryOut } from './sound/panel.ts';
import { sightOf } from './sight.ts'; import type { Choice } from './places.ts';
import churchArt from '../web/art/church.png'; import tombArt from '../web/art/tomb.png'; import ruinArt from '../web/art/ruin.png'; import fortArt from '../web/art/fortress.png'; import ringArt from '../web/art/conclave.png';
import { DungeonPage } from './dungeon-ui.ts';
import { Finale, type FinaleCue } from './finale.ts'; import { Prologue, fetchPaintings } from './prologue.ts'; import { rise } from './rising.ts'; import { Box } from './box.ts';
import { DUNGEON } from './dungeon-data.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
import { SAVE, SLOTS, connect, keep, onSaves, saved as kept_, setAside, type Key as SaveKey } from './saves.ts';
import { Casino, GAMES, TEASE } from './casino.ts';
import { STEPS, calmly, handsNow, icon, onHands, prefs, setHands } from './comforts.ts';
import { Counter, SPELL, TRADE } from './counter.ts';
import './press.ts';
import { Menu, type Page as Leaf } from './menu.ts'; import { smallChart, type Place } from './atlas.ts'; import { Pad } from './pad.ts'; import { thumb } from './thumb.ts'; import { answer, resume, stopTeaching, teach, teaching, watch, type Coach } from './coach.ts';
const calm = calmly(); // a change of mind in the settings is complete the next time the game is opened
const image = (src: string) => { const i = new Image(); i.src = src; return i; };
const art = { isle: image(isleArt), town: image(townArt), hero: image(heroArt), castle: image(castleArt), church: image(churchArt), tomb: image(tombArt), ruin: image(ruinArt), fortress: image(fortArt), conclave: image(ringArt) }, fresh = { 48: image(new48), 96: image(new96) }, players = { 48: image(cast48), 96: image(cast96) }, outfits = { 48: image(outfits48), 96: image(outfits96) };

import { patch, press as onPress } from './patch.ts';
type Kid = Node | string | null | false | undefined;
function h(tag: string, props: Record<string, any> = {}, ...kids: Kid[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'on') onPress(el, v); else if (k === 'cls') el.className = v; else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids) if (k) el.append(k);
  return el;
}
/** Every sum on the screen is written alike: 1,000. */
const num = (n: number) => n.toLocaleString('en');
const button = (label: Kid, on: () => void, o: { note?: Kid | Kid[]; key?: string; cls?: string; off?: boolean; k?: string; pressed?: boolean; /** one of several, of which one is on */ chosen?: boolean } = {}) =>
  h('button', { cls: `btn ${o.cls ?? ''}`, type: 'button', on, disabled: o.off, 'data-k': o.k ?? (typeof label === 'string' ? label : undefined), 'aria-pressed': o.pressed === undefined ? null : String(o.pressed), role: o.chosen === undefined ? null : 'radio', 'aria-checked': o.chosen === undefined ? null : String(o.chosen) },
    label, o.note ? h('small', {}, ' ', ...[o.note].flat()) : null, o.key ? h('kbd', { 'aria-hidden': 'true' }, o.key) : null);

// ---- state --------------------------------------------------------------------
let game = new Game(), started = false, saved: State | null = null;
let tab: 'map' | 'maps' = 'map', tended = false, asking: null | { text: string; yes: string; go: () => void } = null;
let path: [number, number][] = [], after: (() => void) | null = null, held = -1, target = 0, lastShop: Shop | null = null, covered: 'title' | 'dead' | 'menu' | 'casino' | null = 'title', naming = false, quiet = false, peek = false, journey: Place | null = null;
/** Someone is speaking: their words, a page at a time, over the picture. */
let talk: { who: Who | null; title: string; pages: string[]; page: number } | null = null, vision = 0, lastFrame = 0, chosen = 0;
const inCastle = () => game.s.town?.id === CASTLE;
/** A place with rooms and rules of its own: a cathedral, a tomb, the fortress or the Conclave. */
const hall = () => { const k = game.townDef?.kind; return k && k !== 'castle' ? k : null; };

// ---- the look: original, or the same pixels with light and weather ------------------
const climate = new Climate((() => { try { return { ...newSky(), ...JSON.parse(localStorage.getItem(SAVE + '-sky') ?? '{}') } as Sky; } catch { return newSky(); } })());
const lamp = Lamp.make(), motes = new Motes(), sparks = new Motes();
climate.onflash = (wait) => { if (!started || covered || game.s.delve || inCastle()) return; sound.fx(wait < 1.1 ? 'thunder' : 'thunder.far', { delay: wait * 1000, gain: 1.15 - wait * 0.25 }); };
const lit = () => climate.sky.look !== 'old' && !!lamp && !lamp.lost;
const drawn = () => (climate.sky.look === 'drawn' || climate.sky.look === 'deep') && lit();
let land3d: World3D | null | undefined;
/** The town we are in, as the solid world wants to hear of it, or null if it has no 3D form. */
const plans = new Map<number, Plan>();
function townPlan(): Plan | null {
  const d = game.townDef; if (!d || d.doors || !(d.id in STYLES)) return null; let p = plans.get(d.id); if (!p) plans.set(d.id, (p = { id: d.id, grid: d.map, shops: d.shops, look: townLook, style: styleOf(d.id) })); return p;
}
/** The solid world, when it is chosen, possible, and we are somewhere it knows. */
const deep = () => (game.s.town && !roomed(game.s.town.id) && !townPlan() && !halls() ? null : solid());
/** The fortress or the Conclave, as the solid world wants to hear of it. */
function halls() { const d = game.townDef, t = game.s.town, q = game.s.quest; return d && t && (d.kind === 'fortress' || d.kind === 'conclave') ? { id: d.id, grid: d.map, doors: d.doors ?? [], open: t.open ?? [], chests: q.fort ?? [], prize: !Q.holds(q, Q.FLAME), stir: t.flags?.inside ? 1 : t.flags?.awake ? 0.7 : 0 } : null; }
const solid = () => { if (climate.sky.look !== 'deep' || !lit()) return null; if (land3d === undefined) land3d = World3D.make(once('stuffisle', () => readStuff(art.isle, false))); return land3d && !land3d.lost ? land3d : null; };
const keepSky = () => { try { localStorage.setItem(SAVE + '-sky', JSON.stringify(climate.sky)); } catch { /* convenience only */ } };
let fading: { f: NonNullable<State['fight']>; t: number } | null = null, curtain = 0, glance: { t: number; go: number; long: number } | null = null; const auras: { t: number; spell: number }[] = [];

/** A small picture of the moment, for the list of saved games. */
let photo = '', shotAt = -1e9;
function snapshot(force = false) { const now = performance.now(); if (!force && now - shotAt < 25000) return photo; shotAt = now; try { const c = document.createElement('canvas'); c.width = 176; c.height = 110; const k = Math.max(176 / vw, 110 / vh); c.getContext('2d')!.drawImage(view, (176 - vw * k) / 2, (110 - vh * k) / 2, vw * k, vh * k); photo = c.toDataURL('image/jpeg', 0.62); } catch { photo = ''; } return photo; }
const whereNow = () => { const s = game.s; return s.delve ? den.place()[0] : s.town ? game.townDef!.name : LANDS[s.land].name; };
let visiting: string | null = null; // the place being visited; nothing that happens there is saved
const save = () => { if (!started) return; keepSky(); if (visiting) return; keep('auto', game.s, { at: Date.now(), place: whereNow(), pic: snapshot() || undefined }); };
const load = (): State | null => kept_('auto')?.state ?? null;

/** Every action goes through here: act, animate what happened, redraw, save. */
function act(fn: () => void) {
  const wasTown = game.s.town?.id, wasLand = game.s.land, was = game.s.fight, wasFight = !!was, slight = settledHere(was, climate.sky.meet), staged = !!was && !!solid() && !slight, below = !!game.s.delve; if (staged && show().fight !== was) show().begin(was, game.s.hero.weapon, layout(was)); const had = new Set(game.s.quest.has); fn(); remember(game.s); finds.push(...game.s.quest.has.filter((i) => !had.has(i)));
  if (staged && (game.events.length || game.s.fight !== was)) { const ended = game.s.fight !== was, how = !ended ? 'on' : !was.foes.some((q) => q.hp > 0) ? 'won' : game.s.over ? 'dead' : was.stranger || was.offer ? 'parted' : 'fled'; show().round(game.events, how); game.events = game.events.filter((e) => !PLAYED.has(e.e)); if (ended) fading = { f: was, t: performance.now() }; }
  else if (was && !slight && !game.s.fight && !was.foes.some((q) => q.hp > 0)) { if (lit()) fading = { f: was, t: performance.now() }; }
  const crossed = game.events.some((e) => e.e === 'cross'); if (crossed || wasTown !== game.s.town?.id) herald(wasTown, crossed);
  if (wasTown !== game.s.town?.id || (!wasFight && game.s.fight && !small()) || crossed) { curtain = performance.now(); motes.all = []; sparks.all = []; if (!staged) fading = null; }
  if (wasTown !== game.s.town?.id) glance = game.s.town && !calm ? { t: performance.now(), go: 0, long: 1300 } : null;
  if (below !== !!game.s.delve) { curtain = performance.now(); stop(); snap(); tab = 'map'; peek = false; asking = null; den.settle(); }
  if (!was && !game.s.fight && !below && !game.s.delve && game.events.length && deep()) scrap().show(game.events, game.s, (id) => game.s.town?.people.find((p) => p.id === id), performance.now());
  if (slight || (!was && small())) return scuffle(was ?? game.s.fight!, !was);
  const late: typeof game.events = auto && was && !solid() ? game.events.filter((e) => e.e === 'hurt' || e.e === 'foeMiss') : [], first = late.length ? game.events.filter((e) => !late.includes(e)) : game.events; // in the flat looks too, the foes answer after the hero's blow
  overhear(first, game, was, !!solid()); for (const e of first) react(e); if (late.length) setTimeout(() => { overhear(late, game, was, false); late.forEach(react); }, 400);
  aftermath(wasTown, wasLand, wasFight);
}
function aftermath(wasTown: number | undefined, wasLand: number, wasFight: boolean) {
  game.events.length = 0; giveBack();
  if (game.s.town?.id !== wasTown || game.s.land !== wasLand) { stop(); snap(); asking = null; for (const k of Object.keys(tween)) delete tween[k]; }
  if (!wasFight && game.s.fight) { stop(); target = 0; arming = reading = false; asking = null; unhold(); clearCard(); }
  if (game.s.over === 'dead') { stop(); if (!fading) covered = 'dead'; }
  if (game.shop !== lastShop) { lastShop = game.shop; peek = false; tended = false; asking = null; if (innerWidth <= 820) $('side').scrollTop = 0; }
  if (journey && (game.s.town || game.s.over)) journey = null; draw(); save(); watch();
}
/** Whether the fight going on is settled on the map. */
const small = () => settledHere(game.s.fight, climate.sky.meet);
let brush: Brush | null = null;
const brushed = (f: Fight): Brush => { if (brush?.f !== f) { const s = game.s, here = isleTerrain(s.x, s.y); brush = new Brush(f, s.x, s.y, s.dir, (x, y) => inside(ISLE, x, y) && isleTerrain(x, y) !== R.TOWN && (isleTerrain(x, y) === R.WATER) === (here === R.WATER) && !s.parked.some((p) => p && (p.land ?? 0) === s.land && p.x === x && p.y === y)); } return brush; };
/** What has just happened in a fight on the map: the hero's part at once, the foes' answer a moment after. */
function scuffle(f: Fight, fresh: boolean) {
  const s = game.s, now = performance.now(), b = brushed(f), won = game.events.some((e) => e.e === 'win'), all = b.take(game.events, now), answer = (e: Game['events'][number]) => (e.e === 'hurt' && e.by !== undefined) || e.e === 'foeMiss'; // what the Book of Magic takes is nobody's blow
  overhear(game.events.filter((e) => e.e !== 'win'), game, f, false); if (won) sound.fx('coins', { delay: 320, gain: 0.6 }); if (s.fight !== f) b.end(now);
  if (deep()) scrap().show(all, s, (i) => b.spots[i], now); all.filter((e) => !answer(e)).forEach(react); const late = all.filter(answer), acted = late.length < all.length; if (acted) setTimeout(() => late.forEach(react), 300); else late.forEach(react);
  aftermath(s.town?.id, s.land, !fresh);
}
/** Things of the story just found, held up one at a time as soon as nothing else is being shown. */
let finds: number[] = [], shown = 0;
function marvel(now: number) {
  if (!finds.length || now < shown || !started || covered || talk || risen || fading || asking || voyage || menu.open || booth.open || game.s.fight || stage?.busy) return; const i = finds.shift()!, w = game.s.delve ? null : solid(), { x, y } = game.s; if (!game.s.quest.has.includes(i)) return;
  shown = now + 2600; clearCard(); behold(i, noteOf(i), calm); if (w) acclaim(w.fx, w.floor(x + 0.5, y + 0.72), x + 0.5, y + 0.72, i, calm);
}
const met = new Set<number>(); let hushed = 320, pale = false; // places whose name has been shown, and how long the view stays dark on arrival
/** Say where you have come to: always for a land or a place in the story, once for a town. */
function herald(from: number | undefined, crossed: boolean) {
  const { town, land, over } = game.s, id = town?.id; hushed = crossed ? 1500 : 320; pale = false; clearCard(); unhold(); if (over || game.events.some((e) => e.e === 'finale')) return;
  if (crossed) placard(LANDS[land].name, land ? 'Where the evil sorcerers rule' : 'You are home', 4600, calm); else if (id !== undefined && id !== from && (TOWNS[id].kind || !met.has(id))) { met.add(id); placard(TOWNS[id].name, LANDS[land].name, 2600, calm); }
}
/** What the 3D fight shows for itself. */
const PLAYED = new Set(['hitFoe', 'missFoe', 'spellFoe', 'aura', 'hurt', 'foeMiss', 'win', 'mend', 'fizzle', 'backfire']);
let stage: Spectacle | null = null, stale = false, brawl: Skirmish | null = null;
let voyage: Voyage | null = null; // between the two lands; `game.s.sea` says how far out a boat lies that was stopped on the way
const siege = new Siege(), usurper = () => (game.s.town?.id === SEACREST ? game.s.town.people.find((p) => p.cast === 'mantor') : undefined); // Mantor, while he holds Seacrest
const scrap = () => (brawl ??= new Skirmish(solid()!.fx, (x, z) => solid()?.floor(x, z) ?? 0, calm, (g) => show().radiance(g, 1.1, [1.3, 1.15, 0.45])));
const show = () => { if (!stage) { stage = new Spectacle(solid()!.fx, calm); stage.cue = cue; stage.landed = () => { stale = true; }; } stage.pace = climate.sky.fights ?? 'full'; return stage; };
const cue = (c: Cue, power: number) => fought(c, power, game, stage?.fight ?? null);
function react(e: Game['events'][number]) {
  const now = performance.now(); if (game.s.delve) { den.react(e); if (e.e === 'hurt' || e.e === 'foeMiss' || e.e === 'door' || e.e === 'bolt' || e.e === 'delve' || e.e === 'aura') return; }
  if (e.e === 'hurt') { floats.push({ t: now, text: `-${e.amount}`, color: '#ff8a6b', who: 'hero' }); flash.hero = now; if (prefs.buzz) { const k = Math.min(1, 0.25 + e.amount / 60); if (handsNow() === 'pad') pad.buzz(k, 160); else if (handsNow() === 'touch') navigator.vibrate?.(30 + k * 50); } }
  if (e.e === 'foeMiss') floats.push({ t: now, text: 'miss', color: '#f7e9da', who: 'hero' });
  if (e.e === 'hitFoe') { floats.push({ t: now, text: `-${e.amount}`, color: '#ffd257', who: e.i }); flash[e.i] = now; lunge = now; }
  if (e.e === 'missFoe') { floats.push({ t: now, text: 'miss', color: '#f7e9da', who: e.i }); lunge = now; }
  if (e.e === 'hitPerson') { floats.push({ t: now, text: e.amount ? `-${e.amount}` : 'miss', color: '#ffd257', x: e.x, y: e.y }); flash['p' + e.id] = now; }
  if (e.e === 'bolt') bolts.push({ t: now, x0: game.s.x, y0: game.s.y, x1: e.tx, y1: e.ty, spell: e.spell });
  if (e.e === 'spellFoe') { bolts.push({ t: now, x0: -1, y0: 0, x1: e.i, y1: 0, spell: e.spell }); }
  if (lit()) dazzle(e, now);
  if (e.e === 'banish' && solid()) { const w = solid()!; siege.vanish(w.fx, (x, z) => w.floor(x, z), e, calm); }
  if (e.e === 'wonder') { pale = e.what === 'passage'; if (solid()) { const w = solid()!; wonder(w.fx, (x, z) => w.floor(x, z), e.what, e, calm); } }
  if (e.e === 'dare') { stop(); ask(e.text, 'Go down anyway', () => act(() => { game.step(game.s.dir); })); }
  if (e.e === 'finale') ending();
  if (e.e === 'rank' && e.to) risen = { to: e.to, gains: e.gains ?? '' };
  if (e.e === 'zap') { zapped = performance.now(); sound.fx('spark'); }
  if (e.e === 'cross') { sound.sting('victory'); painter = null; }
  if (e.e === 'scene') { stop(); held = -1; talk = { who: e.who === 'moral' ? 'morle' : e.who, title: e.title, pages: pages(e.text), page: 0 }; }
}
/** One page to a paragraph; a short line, such as a gain, stays with the one before it. */
const pages = (text: string) => text.split('\n').filter(Boolean).reduce<string[]>((all, t) => { if (all.length && t.length < 32) all[all.length - 1] += '\n' + t; else all.push(t); return all; }, []);
function hearOn() { if (!talk) return; if (++talk.page >= talk.pages.length) talk = null; if (!talk && risen) return raising(); draw(); (talk ? $('talk').querySelector('button') as HTMLElement : $('view')).focus({ preventScroll: true }); }
function speech() {
  const c = $('talk'), t = talk; c.hidden = !t || !!fading; if (!t) { c.dataset.on = ''; return; } const key = t.title + t.page; if (c.dataset.on === key || c.hidden) return; c.dataset.on = key;
  const last = t.page === t.pages.length - 1; c.replaceChildren(...(t.who ? [bust(t.who, t.title)] : []), h('div', { cls: 'says' }, h('h2', {}, t.who === 'mesron' ? 'Mesron' : t.title), ...t.pages[t.page].split('\n').map((q, i) => h('p', { cls: i ? 'gain' : '' }, q)), button(last ? 'Continue' : 'Go on', hearOn, { cls: 'main', k: 'hear' }))); (c.querySelector('button') as HTMLElement).focus({ preventScroll: true });
}
const floats: { t: number; text: string; color: string; who?: 'hero' | number; x?: number; y?: number }[] = [];
const bolts: { t: number; x0: number; y0: number; x1: number; y1: number; spell: number }[] = [];
const flash: Record<string, number> = {}; let lunge = 0;
const tween: Record<string, { x: number; y: number }> = {};

// ---- panels -------------------------------------------------------------------
function draw() {
  const at = document.activeElement as HTMLElement | null, key = at?.dataset?.k;
  const s = game.s, hero = { ...s.hero, hp: stage?.heroHp(s.hero.hp) ?? s.hero.hp }, cap = R.hpCap(hero.rank); // in a 3D fight the figures wait for the blow to land
  const shownCap = Math.min(cap, Math.max(hero.hp, 600));
  patch($('status'), [
    h('h1', {}, hero.name, h('span', {}, `${R.RANKS[hero.rank]}, day ${hero.day}`)),
    h('div', { cls: `bar ${hero.hp < 70 ? 'low' : ''}`, role: 'img', 'aria-label': R.count(hero.hp, 'hit point') }, h('i', { style: `width:${Math.min(100, (100 * hero.hp) / (hero.rank >= 4 ? shownCap : cap))}%` })),
    h('div', { cls: 'purse' }, stat('Hit points', hero.rank >= 4 ? num(hero.hp) : `${hero.hp}/${cap}`, hero.hp < 70 ? 'low' : ''), stat('Food', num(hero.food), hero.food <= 20 ? 'low' : ''), stat('Gold', num(hero.gold), 'g'), hero.bank ? stat('In bank', num(hero.bank), 'g') : null)]);
  quiet = false; const here = panel().filter(Boolean).map((n) => (typeof n === 'string' ? document.createTextNode(n) : n as Node)); if (quiet && peek) here.unshift(h('div', { cls: 'row shutter' }, button('Hide', () => { peek = false; draw(); }, { k: 'unpeek' }))); const acts = deeds(); if (acts.some((b) => (b as HTMLElement).matches('.main:not(:disabled)'))) for (const n of here) (n as HTMLElement).querySelectorAll?.('.btn.main').forEach((b) => b.classList.remove('main')); // one gold button at a time: the one that Space presses
  patch($('panel'), here);
  const amid = !!s.fight || !!(fading && stage?.fight); /* in a fight, and until its end has been seen */ document.body.dataset.panel = quiet && !peek ? 'quiet' : 'busy'; document.body.dataset.ask = String(!!asking); document.body.dataset.book = String(reading && !!s.fight); document.body.dataset.fight = String(amid); patch($('deeds'), acts); $('bar').hidden = !started || covered === 'title' || covered === 'dead' || !!talk || !!voyage; patch($('bar'), standing());
  if (!stage?.fight || (stale && (stage.outcome === 'on' || stage.told)) || !stage.busy) chronicle(s.log), patch($('last'), [h('span', {}, ...s.log.slice(-2).reverse().map((l) => h('span', { cls: l.tone }, l.t + (l.n > 1 ? ` (×${l.n})` : '')))), icon('more')]); freshen(); $('last').hidden = !!covered || !!talk || !s.log.length;
  const names = ['Open water', 'Field', 'Forest', 'Swamp', 'Mountains', 'Town'];
  const place: (Node | string)[] = [amid ? '' : voyage || s.sea ? 'Open sea' : s.town ? game.townDef!.name : LANDS[s.land].name, h('small', {}, amid || voyage || s.sea ? '' : s.town ? (s.town.hostile ? (s.town.id === 31 ? 'Mantor knows you are here' : 'The guards are after you') : game.shop?.name ?? (game.room ? ROOM[game.room] : '')) : names[isleTerrain(s.x, s.y)] + (lit() ? `, ${climate.name}` : '') + (s.riding ? `, ${s.riding === 2 ? 'aboard the' : 'riding the'} ${R.TRANSPORTS[s.riding].toLowerCase()}` : ''))];
  if (s.delve && !amid) { const [n, m] = den.place(); place.splice(0, 2, n, h('small', {}, m)); }
  if (!amid && !s.over) { const p = button(game.goal.title, () => openMenu('journal'), { k: 'task', cls: 'pill' }); p.prepend(icon('quest')); place.push(p); }
  if (visiting && !amid) { const p = button('Back to my own game', goHome, { k: 'home', cls: 'pill home' }); p.prepend(icon('visit')); place.push(p); }
  patch($('place'), place.map((n) => (typeof n === 'string' ? document.createTextNode(n) : n)));
  cover(); chart(); speech(); booth.draw();
  hush(); deeper();
  $('game').inert = !!finale || menu.open || booth.open || parlour.open;
  if (key) (document.querySelector(`[data-k="${CSS.escape(key)}"]:not(:disabled)`) as HTMLElement | null)?.focus({ preventScroll: true });
  if (booth.open && !booth.el.contains(document.activeElement)) booth.el.querySelector<HTMLElement>('[data-k="b-leave"]')?.focus({ preventScroll: true }); // what was pressed can't be pressed again
  else if (at?.tagName === 'BUTTON' && (!at.isConnected || (at as HTMLButtonElement).disabled) && !covered && (document.activeElement === document.body || document.activeElement === at)) view.focus({ preventScroll: true }); // the button has gone with what it did
}
/** Whether the panel holds more than can be seen: its foot fades while it does. */
function deeper() { const p = $('panel'); p.dataset.more = String(p.scrollHeight - p.scrollTop - p.clientHeight > 12); }
$('panel').addEventListener('scroll', deeper, { passive: true }); addEventListener('resize', deeper);
/** Whatever stands in front holds the keyboard: a cover, the opening and the ending, and someone who is speaking. The picture stays open to a tap while they speak, but Tab passes it by. */
function hush() {
  const said = !!talk && !$('talk').hidden, shut = covered === 'title' || covered === 'dead' || !!finale; view.inert = shut; view.tabIndex = said ? -1 : 0;
  for (const id of ['side', 'deeds', 'bar', 'place', 'last']) $(id).inert = shut || said;
}
/** What has happened, the newest first. A line once written stays, so that a screen reader hears only what is new. */
const lines = new WeakMap<State['log'][number], HTMLElement>();
function chronicle(log: State['log']) {
  const box = $('log'), now = log.slice(-30).reverse().map((l, i) => { let p = lines.get(l); if (!p) lines.set(l, (p = h('p'))); const t = l.t + (l.n > 1 ? ` (×${l.n})` : ''), c = `${l.tone} ${i > 4 ? 'old' : ''}`; if (p.textContent !== t) p.textContent = t; if (p.className !== c) p.className = c; return p; }), keep = new Set<Node>(now);
  for (const o of [...box.childNodes]) if (!keep.has(o)) o.remove(); now.forEach((p, i) => { if (box.childNodes[i] !== p) box.insertBefore(p, box.childNodes[i] ?? null); });
}
const ROOM = { visions: 'The Hall of Visions', elfron: 'Elfron the Beguiler', maps: 'The Hall of Maps' };
const stat = (n: string, v: number | string, cls = '') => h('span', { cls }, n === 'Hit points' ? h('span', { cls: 'long' }, `${n} `) : `${n} `, n === 'Hit points' ? h('span', { cls: 'short', 'aria-hidden': 'true' }, 'HP ') : null, h('b', {}, String(v)));

function deeds(): Node[] {
  const s = game.s, out: Node[] = []; if (covered || talk || voyage || asking) return out; // while a question stands, only its own two buttons
  if (s.fight || (fading && stage?.fight)) return out; if (s.delve) return den.deeds();
  if (s.town) {
    const q = game.shop, foe = game.targets()[0];
    const war = s.town.hostile || foe?.p.kind === 'beast', near = game.company; if (near) out.push(button('Talk', () => act(() => game.chat()), { key: 'T', k: 'chat', cls: unheard(s, near.id) ? 'main' : '' })); if (foe) out.push(button(war ? 'Strike' : 'Attack', strike, { key: 'F', cls: !war ? 'risk' : usurper() && foe.p !== usurper() ? '' : 'main' }));
    if (q) out.push(button('Loot', loot, { key: 'L', cls: 'risk' }));
    if (game.ahead) out.push(button(game.ahead.label, reach, { key: 'O', cls: 'main', k: 'reach' }));
    out.push(...[0, 1, 3].filter((i) => s.hero.spells[i] && (s.town!.hostile || i === 3 || (hall() && game.targets(6).length))).map((i) => button(R.SPELLS[i], () => act(() => game.cast(i)), { note: `${s.hero.spells[i]} left`, key: s.town!.hostile ? String(i + 1) : '' })));
    if (s.town.id !== 31 && Q.holds(s.quest, Q.BOOK) && ![0, 1, 3].some((i) => s.hero.spells[i]) && !game.unread(0)) out.push(button('Book of Magic', consult, { key: 'B', k: 'tome' })); // for want of a spell of your own
    if (!s.town.hostile && !hall() && !inCastle() && !game.townDef!.ruined && !usurper()) out.push(button('Leave town', walkOut, { key: 'E', k: 'leave', cls: 'aside' })); // seen only on a phone on its side, where the list is too long for it
    out.push(button('Wait', () => act(() => game.wait()), { key: out.some((b) => (b as HTMLElement).classList.contains('main')) || (q && booth.serves(q)) ? '' : 'Space' }));
  } else if (game.horizon) out.push(button(`${s.riding === 2 ? 'Sail' : 'Fly'} on`, sail, { key: 'O', cls: 'main', k: 'sail' }));
  const ride = game.mount ? (game.mount === 2 ? 'Board' : 'Mount') : s.town || !s.riding || s.sea ? '' : s.riding === 2 ? (game.shore < 0 ? '' : 'Step ashore') : 'Dismount'; if (ride) out.push(button(ride, () => act(() => game.alight()), { key: 'E' }));
  const coat = game.spare; if (coat >= 0) out.push(button(`Put on ${R.ARMORS[coat]}`, () => act(() => game.equip('armor', coat)), { key: 'P', cls: out.some((b) => (b as HTMLElement).classList.contains('main')) ? '' : 'main', k: 'dress' }));
  if (journey && !s.town && !path.length) { const p = journey; out.push(button(`On to ${p.name}`, () => travel(p), { key: 'J', cls: out.some((b) => (b as HTMLElement).classList.contains('main')) ? '' : 'main', k: 'onward' })); }
  return out;
}
const openMenu = (p: Leaf) => { if (!started && !visiting) saved = load() ?? saved; /* Continue and Saved games name the same game */ if (!finale && !(p === 'map' && game.s.fight)) menu.show(p); };
/** The buttons that are always there: the four pages of the menu. */
function standing(): HTMLElement[] {
  const b = (name: string, pic: string, key: string, on: () => void) => { const e = button(icon(pic) as unknown as Node, on, { key, k: name, off: name === 'Map' && !!game.s.fight }); e.classList.add('tool'); (e.firstChild as Element).after(h('span', {}, name)); return e; };
  return [b('Map', 'map', 'M', () => openMenu('map')), b('Journal', 'quest', 'Q', () => openMenu('journal')), b('Satchel', 'satchel', 'I', () => openMenu('satchel')), b('Menu', 'menu', 'Esc', () => openMenu('menu'))];
}
function strike() {
  const t = game.targets()[0]; if (!t) return;
  const go = () => act(() => { const n = game.targets()[0]; if (n) game.townStrike(n.p); });
  if (game.s.town!.hostile || t.p.kind === 'beast') go(); else ask(`Attack the ${t.p.kind === 'folk' ? 'townsperson' : t.p.kind === 'keeper' && !inCastle() ? 'merchant' : t.p.kind === 'keeper' ? 'old man' : 'guard'}? ${inCastle() ? 'Every guard in the castle' : 'The entire town'} will turn on you.`, 'Attack', go);
}
/** Open or take what stands in front of you. */
function reach() { const a = game.ahead; if (!a) return; const go = () => act(() => game.take()); if (!a.ask || game.s.town!.hostile) go(); else ask(a.ask.text, a.ask.yes, go); }
/** Out over the edge of the map, to the other land. */
function sail() { if (!game.horizon) return; if (asking) { const a = asking; asking = null; a.go(); return; } /* pressed again: yes */ const s = game.s, to = LANDS[1 - s.land].name.replace('The', 'the'); if (s.sea) { setOut(); return; } ask(`${s.riding === 2 ? 'Sail' : 'Fly'} across the open sea to ${to}? It’s a long trip and takes ${s.riding === 2 ? 15 : 3} food.${s.riding === 2 && !terms(s).soft ? ' Fair warning: a boat is a small thing to whatever lives out there.' : ''}`, s.riding === 2 ? 'Sail on' : 'Fly on', setOut); }
/** Out over the edge of the map. The rules settle it in one go, half way across, while the picture is of the open sea. */
function setOut() {
  const s = game.s; if (calm || !lit()) { act(() => game.crossSea()); return; } stop(); held = -1; const [dx, dy] = DIRS[s.dir]; voyage = new Voyage(dx, dy, performance.now(), s.sea ? 0.36 : 0);
  if (!s.sea) placard('Open sea', `${s.land ? 'The Realm' : 'Landor'} sinks away behind you`, 2800, calm); draw();
}
function underway(now: number, v: Voyage) {
  if (!v.over && v.at(now) >= 0.5) { const was = game.s.land; v.over = true; act(() => game.crossSea()); curtain = -9999; if (game.s.land === was) { voyage = null; climate.turn = 0; draw(); return 0; } }
  if (v.at(now) >= 1) { voyage = null; climate.turn = 0; draw(); return 0; } climate.turn = v.light(now); return v.off(now);
}
function loot() {
  const go = () => act(() => game.loot());
  if (game.s.town!.hostile || game.keeper) go(); else ask('Help yourself to someone else’s goods? The guards tend to take that personally.', 'Loot', go);
}
function ask(text: string, yes: string, go: () => void) { asking = { text, yes, go }; draw(); $('panel').querySelector<HTMLElement>('[data-k="no"]')?.focus({ preventScroll: true }); /* whatever the hands: the safe answer comes first */ if (innerWidth <= 820) $('side').scrollTop = 0; }

function panel(): Kid[] {
  const s = game.s;
  if (asking) { const a = asking; return [h('h2', {}, 'Are you sure?'), h('p', { id: 'doubt' }, a.text), h('div', { cls: 'row' }, ...[button(a.yes, () => { asking = null; a.go(); }, { cls: 'warn', k: 'yes' }), button('Never mind', () => { asking = null; draw(); }, { k: 'no' })].map((b) => { b.setAttribute('aria-describedby', 'doubt'); return b; }))]; }
  if (fading && stage?.fight) return endPanel();
  if (s.fight) return fightPanel();
  if (tab === 'maps') return mapsPanel();
  if (s.delve) { quiet = !den.near; return den.panel(); }
  if (inCastle()) return castlePanel(); if (hall()) return herePanel();
  if (game.shop) return shopPanel(game.shop);
  quiet = !s.town; return mapPanel();
}
/** The picture's settings, in parts, for the settings page. */
const GUIDES: Record<Guide, string> = { mesron: 'Just Mesron’s clues and whatever rumours you uncover. The map shows only places you’ve seen.', journal: 'Places appear in your journal and on your map as soon as someone tells you about them. At first you know only Folman, just north, and Redstone Castle, where Mesron waits.', guide: 'Your journal always tells you where to go next, and your map marks the spot.' };
function lookParts(): [string, Kid[]][] {
  const s = climate.sky, set = (fn: () => void) => () => { fn(); keepSky(); draw(); if (menu.open) menu.draw(); }, pick = <T extends string>(now: T, all: [T, string][], go: (v: T) => void) => h('div', { cls: 'row', role: 'radiogroup' }, ...all.map(([v, l]) => button(l, set(() => go(v)), { chosen: now === v, k: 'look' + v + l })));
  if (!lamp) return [['Style', [h('p', {}, 'Your browser doesn’t support the new lighting, so you’re seeing the original visuals.')]]]; const fine = s.look === 'deep' || s.look === 'drawn';
  return [['Style', [pick(s.look, [['deep', '3D world'], ['drawn', 'Redrawn'], ['new', 'Enhanced lighting'], ['old', 'Original']], (v) => { s.look = v; size(); }),
      h('p', { cls: 'fine' }, { deep: land3d === null ? 'Your browser doesn’t support the 3D view, so you’re seeing the redrawn visuals.' : 'A 3D world populated by flat, pixel-art characters.', drawn: 'Newly painted top-down art for the world and towns.', new: 'Original pixel art upgraded with dynamic lighting and weather.', old: 'Pure 1988 Atari ST graphics, pixel for pixel.' }[s.look])]],
    ...(fine ? [['Close-up detail', [pick<'96' | '48'>(s.detail === 48 ? '48' : '96', [['96', 'Sharper'], ['48', 'Chunkier']], (v) => { s.detail = v === '48' ? 48 : 96; })]] as [string, Kid[]]] : []),
    ...(s.look !== 'old' ? [['Time of day', [pick<Hour>(s.hour, [['auto', 'As you walk'], ['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']], (v) => { s.hour = v; })]], ['Weather', [pick<Weather>(s.weather, [['auto', 'Changeable'], ['clear', 'Clear'], ['rain', 'Rain'], ['storm', 'Storm'], ...((s.look === 'deep' ? [['mist', 'Mist'], ['snow', 'Snow']] : []) as [Weather, string][])], (v) => { s.weather = v; })]]] as [string, Kid[]][] : []),
    ['Fights', [h('p', {}, 'Repeat encounters'), pick<Meet>(s.meet ?? 'first', [['first', 'Quick resolve on map'], ['all', 'Full battle scene'], ['none', 'Always quick resolve']], (v) => { s.meet = v; }), h('p', { cls: 'fine' }, { first: 'The first time you meet a creature type, you get the full battle scene. After that, fights resolve quickly right on the map.', all: 'Every fight plays out in the full battle scene.', none: 'Even first encounters resolve quickly right on the map.' }[s.meet ?? 'first'] + ' Bosses always get the full battle scene, and the combat rules and odds never change.'),
      ...(s.look === 'deep' ? [h('p', {}, 'Full battle scene'), pick<Pace>(s.fights ?? 'full', [['full', 'Full'], ['quick', 'Quick'], ['plain', 'Minimal']], (v) => { s.fights = v; })] : [])]],
    ...(!started ? [] : [['Difficulty', [pick<Ease>(easeOf(game.s), HARD, (v) => { game.s.ease = v; }), h('p', {}, EASE[easeOf(game.s)])]],
    ['Guidance', [pick<Guide>(guideOf(game.s), [['mesron', 'Mesron’s words'], ['journal', 'Rumours only'], ['guide', 'Full guide']], (v) => { game.s.guide = v; }), h('p', {}, GUIDES[guideOf(game.s)])]]] as [string, Kid[]][])]; // these two belong to a game, so the title's settings leave them out
}
/** The heading of a panel. On a phone it is left out where it only repeats the name that stands on the picture. */
const heading = (title: string) => { const bare = (q: string) => q.replace(/^(The|A) /, ''); return h('h2', { cls: bare(title) === bare(game.townDef?.name ?? '') ? 'echo' : '' }, title); };
/** Wherever a place has rules of its own, it says for itself who is here and what can be done. */
function herePanel(): Kid[] {
  const s = game.s, w = game.here, m = game.townDef!.map, c = h('canvas', { id: 'chart', cls: 'plan', width: m.w * 2, height: m.h * 2, role: 'img', 'aria-label': `Map of the parts of ${game.townDef!.name} you’ve explored` });
  const pick = (q: Choice) => button(q.label, () => { talk = null; if (q.walk) { tab = 'map'; walkTo(...q.walk, faceIt); draw(); } else if (q.go) act(() => q.go!(game)); }, { note: q.note, off: q.off, cls: q.main ? 'main' : '' });
  if (s.town!.hostile && !w?.brave) return [h('h2', {}, 'The guards are after you'), h('p', {}, 'They’ll stop chasing once you’re out of sight outside, though they hold a grudge for a while.'), h('div', { cls: 'row' }, button('Run for the door', walkOut, { key: 'E', cls: 'main' }))];
  if (!w) return [heading(game.townDef!.name), h('div', { cls: 'row' }, button('Leave', walkOut, { key: 'E' }))];
  return [w.who ? face(w.who, w.text, w.title) : heading(w.title), w.who ? null : h('p', {}, w.text), h('div', { cls: 'row' }, ...w.choices.map(pick), button('Leave', walkOut, { key: 'E' })), w.chart ? c : null];
}
/** The shops of a town by what one wants of them: trade, care, talk and play. The number of each chooses it from the keyboard. */
const KINDS = [2, 3, 1, 4, 6, 18, 5, 7, 10, 8, 9, 11]; let folded = false, yonder = false;
const directory = () => [...game.townDef!.shops].sort((a, b) => KINDS.indexOf(a.type) - KINDS.indexOf(b.type));
function shopRows(but?: Shop): Kid[] {
  const s = game.s, hero = s.hero, cap = R.hpCap(hero.rank), hurt = hero.rank < 4 && hero.hp < cap / 2, hungry = hero.food <= 40;
  const note = (q: Shop) => (q.type === 18 && hero.rank < 4 && hero.hp < cap ? `you are at ${hero.hp} of ${cap}` : q.type === 6 && hero.food < 100 ? `${hero.food} left` : q.type === 5 && hero.bank ? `${hero.bank.toLocaleString('en')} kept here` : s.town!.served[game.townDef!.shops.indexOf(q)] ? 'visited today' : '');
  return [h('div', { cls: 'shops' }, ...directory().map((q, i) => (q === but ? null : button(h('span', {}, TRADE[q.type], note(q) ? h('small', {}, note(q)) : null), () => walkToShop(q), { k: 'to' + q.name, key: i < 9 ? String(i + 1) : '', cls: !but && (hurt ? q.type === 18 : hungry && q.type === 6) ? 'main' : '' })))), h('div', { cls: 'row apart' }, button('Leave town', walkOut, { key: 'E', cls: 'away' }))];
}
function mapPanel(): Kid[] {
  const s = game.s, c = h('canvas', { id: 'chart', width: 600, height: 600, title: 'Open the map', on: () => openMenu('map'), role: 'img', 'aria-label': `Map of the parts of ${LANDS[s.land].name.replace('The', 'the')} you’ve explored` });
  if (s.town && game.townDef!.ruined) return [heading(game.townDef!.name), h('p', {}, 'Mantor has been here. The shops are open to the sky, and nobody is left to bury the dead.'), h('div', { cls: 'row' }, button('Leave', walkOut, { key: 'E', cls: 'main' }))];
  if (s.town) {
    const foe = usurper();
    if (foe) return [face('mantor', 'Every guard in Seacrest obeys him now. Land just one blow of any kind on Mantor to break the spell.', 'Mantor is here'), h('div', { cls: 'row' }, button('Go to Mantor', () => { walkTo(foe.x, foe.y + 1, () => { game.s.dir = 0; draw(); }); draw(); }, { cls: 'main' }), button('Leave town', walkOut, { key: 'E' }))];
    if (s.town.hostile) return [h('h2', {}, 'The guards are after you'), h('p', {}, 'Nobody here will trade with you right now. The guards stop chasing once you make it out of town, though they won’t forget your face anytime soon.'), h('div', { cls: 'row' }, button('Run for the gate', walkOut, { key: 'E', cls: 'main' }))];
    const def = game.townDef!, word = def.mod === 0 ? 'Prices here are fair and average.' : def.mod & 128 ? 'Bargain town: prices run cheaper here.' : 'Bring extra gold: prices run steep here.';
    const fold = button(`${def.name}, ${def.shops.length} shops`, () => { folded = !folded; draw(); }, { k: 'fold', cls: 'quiet fold' }); fold.setAttribute('aria-expanded', String(!folded)); fold.append(icon('more'));
    return [h('div', { cls: 'head' }, fold, button('Leave town', walkOut, { k: 'leave3', cls: 'away' })), h('div', { cls: 'task here' }, h('h2', {}, def.name), h('p', {}, word)), h('div', { cls: `folds${folded ? ' folded' : ''}${def.shops.length > 6 ? ' many' : ''}` }, ...shopRows())];
  }
  return [...journal(), c, h('p', { style: 'margin-top:8px' }, s.hero.wins === 0 ? `${{ keys: 'Walk with the arrow keys, or click the ground.', touch: 'Tap the ground to walk.', pad: 'Walk with the left stick.' }[handsNow()]} Step onto a town to enter it.` : 'Open the map to see the whole land, or travel straight to any place you’ve discovered.')];
}
/** What to do next. */
function journal(): Node[] { const g = game.goal; return [h('div', { cls: 'task' }, h('h2', {}, g.title), h('p', {}, g.text))]; }
const portrait = (f: number, name: string) => h('div', { cls: drawn() ? 'face drawn' : 'face', style: drawn() ? `background-position:${f * 20}% 0` : `background-position:${(f % 5) * 24.89}% ${f >= 5 ? 100 : 0}%`, role: 'img', 'aria-label': name });
/** The old wizard in blue and Elfron have no portraits of their own, so show their figures close up. */
function sage(name: string, t = 82, who?: Who) {
  if (!drawn() && (who === undefined || who === 'morle' || t === 255)) return portrait(t === 82 ? 4 : 2, name);
  if (!drawn()) { const c = h('canvas', { cls: 'face sage', width: 16, height: 16, role: 'img', 'aria-label': name }) as HTMLCanvasElement; c.getContext('2d')!.drawImage(art.town, (t % 16) * 16, (t >> 4) * 16, 16, 16, 0, 0, 16, 16); return c; } // their own figure, not someone else's face
  const c = h('canvas', { cls: 'face sage', width: 54, height: 54, role: 'img', 'aria-label': name }) as HTMLCanvasElement; c.getContext('2d')!.drawImage(sheet(art.town, 96), (t % 16) * 96 + (t === 82 ? 26 : 21), (t >> 4) * 96 + 2, 54, 54, 0, 0, 54, 54); return c; }
/** Someone's face, large: their painted portrait, or until there is one the best older picture. The original look keeps the original's. */
function bust(who: Who, name = member(who).name): HTMLElement {
  const src = drawn() ? portraitOf(who) : null, m = member(who), old = () => (who === 'mesron' ? h('div', { cls: 'mug mesron', role: 'img', 'aria-label': 'Mesron the wizard' }) : m.face !== undefined ? portrait(m.face, name) : sage(name, m.tile, who));
  if (!src) return old(); const i = h('img', { cls: `bust of-${who}`, src, width: 512, height: 512, alt: `${name}, ${m.about}`, draggable: 'false' }); i.addEventListener('error', () => i.replaceWith(old()), { once: true }); return i;
}
const face = (who: Who, line: string, name = member(who).name) => h('div', { cls: 'keeper' }, bust(who, name), h('div', {}, h('h2', {}, name), h('p', {}, line)));
function castlePanel(): Kid[] {
  const s = game.s, q = s.quest, hero = s.hero, r = game.room, plan = h('canvas', { id: 'chart', cls: 'plan', width: 240, height: 200, role: 'img', 'aria-label': 'Map of Redstone Castle' }), bye = button('Leave castle', walkOut, { key: 'E' });
  if (s.town!.hostile) return [h('h2', {}, 'The guards are after you'), h('p', {}, 'They stop chasing once you leave the castle, and conveniently forget your face by your next visit.'), h('div', { cls: 'row' }, button('Run for the gate', walkOut, { key: 'E', cls: 'main' })), plan];
  if (r === 'elfron') {
    if (!game.host) return [h('h2', {}, 'An empty room'), bye]; const l = game.lesson, says = (Q.LESSONS[q.lessons] && !s.town!.taught ? DATA.castle.elfron[Q.LESSONS[q.lessons].says] : DATA.castle.elfron[1]).split('\n')[0];
    return [face('elfron', `“${says}”`, 'Elfron the Beguiler'), h('div', { cls: 'row' }, l ? button('Learn to charm', () => act(() => game.learnCharm()), { cls: steep(l.cost) ? '' : 'main', note: `${l.cost} gold, Charisma +${l.charisma}`, off: hero.gold < l.cost }) : null, bye), l && hero.gold < l.cost ? h('p', {}, `You have ${hero.gold} gold with you.`) : null];
  }
  if (r === 'maps') {
    if (!game.host) return [h('h2', {}, 'The Hall of Maps'), h('p', {}, 'Nobody is here.'), bye];
    return [face('maps', q.maps ? '“You know the way of the world now. Look as long as you like.”' : '“Every land there is, drawn true. One look costs 1,000 gold, and once you’ve seen them, the maps are yours to keep.”', 'The Hall of Maps'), h('div', { cls: 'row' }, q.maps ? button('Look at the maps', () => { tab = 'maps'; draw(); }, { cls: 'main' }) : button('Buy the maps', () => { act(() => game.buyMaps()); if (q.maps) { tab = 'maps'; draw(); } }, { cls: steep(1000) ? '' : 'main', note: '1,000 gold', off: hero.gold < 1000 }), bye)];
  }
  return [...journal(), h('div', { cls: 'row' }, r === 'visions' ? button('Call on Mesron', () => act(() => game.vision()), { cls: Q.ready(q) ? 'main' : '' }) : Q.fits(q, Q.GOLD) ? button('Hall of Visions', () => { tab = 'map'; walkTo(39, 34); draw(); }, { cls: Q.ready(q) ? 'main' : '' }) : null, bye), plan,
    h('p', { cls: 'task', style: 'margin-top:8px' }, `${q.chests.length ? `${q.chests.length} of 45 chests opened. ` : ''}Doors on the map are colour-coded to match the keys that unlock them.`)];
}
const MAPS: [string, string][] = [['Landor', 'landor'], ['Realm of Sorcerers', 'realm'], ['Twilight Tomb', 'tomb']];
function mapsPanel(): Kid[] {
  return [h('h2', {}, 'The maps'), h('div', { cls: 'tabs' }, ...MAPS.map(([n], i) => button(n, () => { chosen = i; draw(); }, { pressed: chosen === i }))), h('img', { cls: 'oldmap', src: `art/map-${MAPS[chosen][1]}.png`, alt: `Map of ${MAPS[chosen][0]}` }), h('div', { cls: 'row' }, button('Close', () => { tab = 'map'; draw(); }))];
}

function shopPanel(q: Shop): Kid[] {
  const s = game.s, hero = s.hero, mod = game.townDef!.mod;
  const head = (line: string) => h('div', { cls: 'keeper' }, game.keeper && bust(keeperOf(q), 'The shopkeeper'), h('div', {}, h('h2', {}, q.name), h('p', {}, line)));
  const more = button('Elsewhere in town', () => { yonder = !yonder; draw(); }, { k: 'yonder', cls: 'quiet fold' }); more.setAttribute('aria-expanded', String(yonder)); more.append(icon('more'));
  const away = () => [h('div', { cls: 'head yon' }, more, button('Leave town', walkOut, { k: 'leave3', cls: 'away' })), h('div', { cls: `folds yon${yonder ? '' : ' folded'}${game.townDef!.shops.length > 7 ? ' many' : ''}` }, h('h3', {}, 'Elsewhere in town'), ...shopRows(q))]; // so nobody has to step back from a counter to see the way on
  if (booth.serves(q)) return [head(`${TRADE[q.type]}. The shopkeeper looks up as you approach the counter.`), h('div', { cls: 'row' }, button({ 1: 'Look at the magic', 2: 'Look at the weapons', 3: 'Look at the armour', 4: 'Ask about travel', 5: 'Speak to the banker', 6: 'Buy food', 18: 'See the healer' }[q.type] ?? 'Go in', () => booth.show(q), { cls: 'main', k: 'counter', key: 'Space' })), ...away()];
  if (!game.keeper) return [head(`Nobody’s watching the counter. ${s.town!.tries[game.townDef!.shops.indexOf(q)]} tries left before someone notices and clears it out.`), button('Loot', loot, { cls: 'warn', k: 'loot2' }), ...away()];
  if (s.town!.hostile) return [head('“Get out! Guards!”'), h('div', { cls: 'row' }, button('Run for the gate', walkOut, { key: 'E', cls: 'main' }))];
  return [head('“Which table will it be?”'), h('div', { cls: 'stack tables' }, ...GAMES.map((n, i) => (q.games! >> i & 1 ? button(h('span', {}, n, h('small', {}, TEASE[i])), () => sitDown(q, i), { k: 'table' + i, cls: q.games! & ((1 << i) - 1) ? '' : 'main' }) : null))), ...away()];
}
function blowsOf(w: number): [number, number] { const b = (game.s.hero.strength - (w ? 0 : 5)) * (Math.trunc(w / 3) + 2), k = terms(game.s).force, far = 2 * game.s.land; return [Math.round((Math.trunc(b / (5 + far)) + 1) * k), Math.round((Math.trunc(b / (2 + far)) + 1) * k)]; }
const blows = (w: number) => blowsOf(w).join(' to ');
/** What the hero has on, to compare with. */
const worn = () => (game.s.hero.armor < 0 ? 'wearing no armour' : 'your current armour');
const softer = (a: number) => Math.round((1 - (game.s.hero.armor + 2) / (a + 2)) * 100);


// The original's dice make early fights twenty rounds long, so the hero can press on alone.
let auto = 0; const LOW = 70;
/** Where the hero stops to think: in a fight on the map, also when half of what he began with is gone. */
let floor = LOW, lent: { s: State; back: number; took: number } | null = null;
const pause = () => { clearInterval(auto); auto = 0; if (stage) stage.brisk = false; draw(); };
function press() {
  const s = game.s, foes = s.fight; clearInterval(auto); if (small()) return settle(); floor = floorNow(); if (solid()) show().brisk = true;
  let turn = 0;
  // A few rounds are told as one exchange, more as the fight wears on, but a fall is always shown by itself.
  const next = () => {
    if (s !== game.s || s.fight !== foes || !foes || covered) { pause(); return; } if (stage?.fight && !stage.ready) return;
    const rounds = Math.min(foes.boss ? 3 : 6, [1, 1, 2, 3, 4][turn++] ?? turn), standing = foes.foes.filter((q) => q.hp > 0).length;
    act(() => { for (let k = 0; k < rounds; k++) { game.attack(target); if (s.fight !== foes || s.hero.hp < floor || foes.foes.filter((q) => q.hp > 0).length < standing) break; } game.events = condense(game.events, (i) => foes.foes[i].hp <= 0); });
    if (!s.fight || s.hero.hp < floor) { const alone = !s.fight; pause(); if (stage) stage.brisk = alone; }
  };
  auto = window.setInterval(next, solid() ? 40 : 800); next();
}
/** The same on the map: a handful of exchanges, a blow and its answer each, that together tell the whole fight. */
function settle() {
  const s = game.s, f = s.fight!; let turn = 0; floor = floorNow();
  const next = () => { if (s !== game.s || s.fight !== f || covered || !small()) { pause(); return; } act(() => { game.brawl(target, [1, 3, 6, 10][turn++] ?? 14, floor); game.events = condense(game.events, (i) => f.foes[i].hp <= 0); }); if (s.fight !== f || s.hero.hp < floor) pause(); };
  auto = window.setInterval(next, 560); next();
}
/** Someone already below the mark stops when half of what is left has gone. */
const weak = () => game.s.hero.hp <= LOW;
const floorNow = () => { const half = Math.ceil(game.s.hero.hp / 2); return weak() ? half : small() ? Math.max(LOW, half) : LOW; };
const hpOf = (hp: number, i: number) => stage?.foeHp(i, hp) ?? hp;
const called = (f: NonNullable<State['fight']>) => f.boss?.name ?? f.alias ?? R.monsterName(f.monster);
/** While the end of a fight plays out. How it ended is not said before it is seen. */
function endPanel(): Kid[] { const o = stage!.outcome; return [h('h2', {}, !stage!.told ? called(fading!.f) : o === 'won' ? 'Victory!' : o === 'dead' ? 'You fall' : 'You get away'), h('div', { cls: 'stack' }, button('Go on', () => show().hurry(), { cls: 'main', k: 'goon', key: 'Space' }))]; }
/** Strike now: if the last blow is still playing, run on to the end of it first. */
function blow(fn: () => void) { if (fading) { stage?.hurry(); return; } if (stage?.fight && stage.fight === game.s.fight && !stage.ready) stage.hurry(); act(fn); }
let arming = false, reading = false;
const change = (note: string) => { const b = button('Change weapon', () => { arming = !arming; reading = false; draw(); }, { k: 'change', note }); b.setAttribute('aria-expanded', String(arming)); return b; };
/** The Book of Magic in a fight. Its spells open under the buttons, so that nothing above them moves. */
/** When the Book was opened: what was pressed just before that is not for its first spell. */
let readAt = -1e9;
const leaf = () => { reading = !reading; arming = false; readAt = performance.now(); draw(); if (handsNow() !== 'touch') $('panel').querySelector<HTMLElement>(reading ? '.tome .btn' : '[data-k="tome"]')?.focus({ preventScroll: true }); if (reading) document.querySelector('#panel .tome')?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
const tome = () => { const b = button('Book of Magic', leaf, { k: 'tome', key: 'B', note: 'paid in hit points' }); b.setAttribute('aria-expanded', String(reading)); return b; };
/** Its spells, each with its price. One that would be a waste here says why instead of being a button. */
const litany = (all: number[], read: (i: number) => void) => {
  const no = all.map((i) => game.unread(i)), same = no.slice(0, 4).every((t) => t === no[0]) ? no[0] : '';
  return h('div', { cls: 'tome' }, same ? h('p', {}, same) : null, h('ul', { cls: 'racks' }, ...all.map((i, n) => { const what = h('span', {}, R.SPELLS[i] ?? 'Destruct', h('small', {}, no[n] !== same && no[n] ? no[n] : i === 2 && game.s.delve ? 'Dissolves whatever stands beside you' : SPELL[i])), cost = `${R.BLOOD[i]} hit points`; return h('li', {}, no[n] ? h('div', { cls: 'sealed' }, what, h('small', {}, cost)) : button(what, () => read(i), { k: 'read' + i, note: cost })); })));
};
/** Take up the weapon this foe dreads, for this fight only. */
const borrow = (w: number) => { const h = game.s.hero; if (h.weapon !== w) lent = { s: game.s, back: lent?.s === game.s ? lent.back : h.weapon, took: w }; arm(w); };
function giveBack() { const l = lent, h = game.s.hero; if (!l || game.s.fight) return; lent = null; if (l.s === game.s && !game.s.over && h.weapon === l.took && h.weapons[l.back]) { h.weapon = l.back; game.say(`You raise your ${R.WEAPONS[l.back]} again.`, 'dim'); } }
const arm = (w: number) => { arming = false; if (auto) pause(); blow(() => game.equip('weapon', w)); };
/** Words there is no room for on a phone. */
const roomy = (t: string) => h('span', { cls: 'roomy' }, t);
/** Whether a price would take most of the purse. The gold button answers to Space, so it is never one of these. */
const steep = (cost: number) => cost * 2 > game.s.hero.gold;
/** What a stranger's goods are worth beside your own. */
function against(o: R.Offer): string {
  const x = game.s.hero; if (o.kind === 'weapon') return x.weapons[o.item] ? 'You already own one.' : `It does ${blows(o.item)} damage. Your ${R.WEAPONS[x.weapon]} does ${blows(x.weapon)}.`;
  if (o.kind !== 'armor') return ''; if (x.armors[o.item]) return x.armor === o.item ? 'You’re already wearing that.' : 'You already own that.'; const less = softer(o.item); return less > 0 ? `Takes ${less}% less damage than ${worn()}.` : `Weaker than ${worn()}.`;
}
function fightPanel(): Kid[] {
  const s = game.s, f = s.fight!, hero = s.hero, n = called(f), o = f.offer;
  if (o) return [h('h2', {}, n), h('p', {}, { hp: `“I can patch you up: ${R.count((o as any).amount, 'hit point')} for ${o.cost} gold.”`, news: `“I know something worth ${o.cost} gold.”`, weapon: `“A fine ${R.WEAPONS[(o as any).item]}, ${o.cost} gold.”`, armor: `“Good ${R.ARMORS[(o as any).item]}, ${o.cost} gold.”` }[o.kind]),
    against(o) ? h('p', {}, against(o)) : null, h('div', { cls: 'row' }, button('Accept', () => blow(() => game.accept()), { cls: steep(o.cost) || ((o.kind === 'weapon' || o.kind === 'armor') && (o.kind === 'weapon' ? hero.weapons : hero.armors)[o.item]) ? '' : 'main', note: `${o.cost} gold`, off: hero.gold < o.cost }), button('Decline', () => blow(() => game.decline())))];
  if (f.stranger) return [h('h2', {}, n), h('p', {}, 'A stranger on the road. They might have something useful to sell, and they don’t always take “no” gracefully.'), h('div', { cls: 'stack' }, button('Talk', () => blow(() => game.talk()), { cls: 'main', key: 'T' }), button('Walk on', () => blow(() => game.flee()), { key: 'R' }), button('Attack', () => blow(() => game.attack()), { cls: 'warn', key: 'F' }))];
  const alive = f.foes.map((q, i) => ({ q, i })).filter(({ q }) => q.hp > 0); if (!alive.some(({ i }) => i === target)) target = alive[0]?.i ?? 0;
  const slight = small(), known = dreadKnown(s, f.monster), dread = DATA.monsters.weak[f.monster], pct = game.odds(f.monster), run = Math.round(100 * (1 - ((101 - Math.min(101, hero.agility)) / 102) * 0.5) ** alive.length);
  // the same two acts, words and keys in both kinds of fight; the gold one is what most people want there
  const flee = weak() && !f.frozen && !f.boss && !auto, book = Q.holds(s.quest, Q.BOOK), open = book && reading; // too weak to press on without thinking, so the gold button gets away
  const one = button('Attack', () => { if (auto) pause(); blow(() => game.attack(target)); }, { cls: slight || flee ? '' : 'main', note: [`${R.WEAPONS[hero.weapon]}, ${pct}%`, roomy(' to hit')], key: 'F', k: 'one' }), out = button(auto ? 'Stop' : 'Fight it out', () => (auto ? pause() : press()), { cls: slight && !flee ? 'main' : '', key: 'G', k: 'auto', note: auto ? '' : [`stops at ${floorNow()}`, h('span', { cls: 'long' }, ' hit points')], pressed: auto ? true : undefined }), spare = hero.weapons.map((c, i) => (c && i !== hero.weapon ? i : -1)).filter((i) => i >= 0);
  const charms = [...hero.spells.map((c, i) => (c ? button(R.SPELLS[i], () => blow(() => game.cast(i, target)), { note: `${c} left`, key: String(i + 1) }) : null)), Q.holds(s.quest, Q.WAND) && s.quest.wand ? button(h('span', {}, h('span', { cls: 'long' }, 'Wave the '), 'Wand'), () => blow(() => game.waveWand()), { note: ['+200', roomy(' hit points'), `, ${s.quest.wand} left`], key: 'Z', k: 'wand' }) : null].filter(Boolean) as Node[];
  return [h('div', { cls: 'facing' }, h('h2', {}, alive.length > 1 ? `${alive.length} ${plural(n)}` : n), f.foes.length > 1 ? null : h('b', {}, R.count(hpOf(f.foes[0].hp, 0), 'hit point'))),
    f.frozen ? h('p', {}, `Frozen in time for ${R.count(f.frozen, 'more turn')}.`) : null,
    h('div', { cls: 'foes' }, ...f.foes.map((q, i) => f.foes.length > 1 && hpOf(q.hp, i) <= 0 ? h('div', { cls: 'btn fallen' }, 'Fallen', h('div', { cls: 'bar' })) : /* a fallen foe keeps its row, so that nothing below it moves under a finger */ h(f.foes.length > 1 ? 'button' : 'div', f.foes.length > 1 ? { cls: 'btn', type: 'button', 'data-k': 'foe' + i, 'aria-pressed': String(i === target), 'aria-label': `Aim at ${n} ${i + 1}, ${R.count(hpOf(q.hp, i), 'hit point')}`, on: () => { target = i; draw(); } } : { cls: 'foe' }, f.foes.length > 1 ? h('span', {}, `${hpOf(q.hp, i)}`, h('span', { cls: 'long' }, hpOf(q.hp, i) === 1 ? ' hit point' : ' hit points')) : null, h('div', { cls: 'bar' }, h('i', { style: `width:${(100 * hpOf(q.hp, i)) / q.max}%` }))))),
    // these three keep their places, whatever else the hero carries
    h('div', { cls: 'stack' }, ...(slight ? [out, one] : [one, out]), button('Run', () => blow(() => game.flee()), { cls: flee ? 'main' : '', note: `${f.frozen ? 100 : run}% chance to escape`, key: 'R' })),
    /* while the Book is open, what lies between Run and the Book is folded away */ !open && known && hero.weapons[dread] && hero.weapon !== dread ? h('div', { cls: 'stack lone' }, button(`Switch to the ${R.WEAPONS[dread as 0]}`, () => borrow(dread), { cls: 'dreaded', key: 'C', k: 'dread', note: f.frozen ? 'it dreads this' : 'it dreads this, takes your turn' })) : null,
    charms.length && !open ? h('div', { cls: 'stack charms' }, ...charms) : null,
    known && !hero.weapons[dread] && !open ? h('p', { cls: 'fine' }, `It dreads the ${R.WEAPONS[dread as 0]}, though you don’t have one.`) : null,
    spare.length || book ? h('div', { cls: 'stack change' }, spare.length && !open ? change(f.frozen ? 'while they stand frozen' : 'takes your turn') : null, book ? tome() : null) : null,
    book && reading ? litany([0, 1, 2, 3], (i) => { reading = false; if (auto) pause(); blow(() => game.read(i, target)); }) : null,
    spare.length && arming ? h('ul', { cls: 'racks' }, ...spare.map((i) => h('li', {}, button(h('span', {}, R.WEAPONS[i], h('small', {}, `${blows(i)} damage${known && dread === i ? '. It dreads this' : ''}`)), () => arm(i), { k: 'arm' + i, cls: known && dread === i ? 'dreaded' : '', note: 'Equip' })))) : null];
}
/** What a thing you carry does, and how much of it is left. */
function noteOf(i: number) { const q = game.s.quest, n = Q.ITEMS[i]?.note ?? ''; return i === Q.WAND ? (q.wand ? `${n}. ${q.wand} left` : 'Its power is spent') : i === Q.AMULET ? (q.amulet ? `${n}. ${q.amulet} rubs left` : 'Lets you pass the unseen barrier in cathedrals') : i === Q.BREAD ? `${n}. You have ${q.bread}` : n; }
let opened = false; // the Book of Magic, in the satchel
/** Where the panel has no list of its own for the Book: the satchel, open at its spells. */
function consult() {
  if (!Q.holds(game.s.quest, Q.BOOK)) return; openMenu('satchel'); if (!menu.open) return; opened = true; menu.draw(); const b = menu.el.querySelector<HTMLElement>('.tome .btn') ?? menu.el.querySelector<HTMLElement>(`[data-k="use${Q.BOOK}"]`); b?.scrollIntoView({ block: 'center' }); b?.focus({ preventScroll: true });
}
/** What each is for, by the rules in rules.ts. */
const STAT = { strength: 'Your blows do more damage', agility: 'You land more blows, dodge more and escape more easily', stamina: 'Blows against you do less damage', charisma: 'More food for your gold and better prices when you sell, though inns and gossip cost more', intelligence: 'Your spells fail less often' };
function satchel(): Kid[] {
  const s = game.s, x = s.hero, busy = !!s.fight, was = s.log.at(-1);
  const after = () => { const l = s.log.at(-1); if (s.fight || s.over || talk) menu.hide(); else menu.tell(l && l !== was ? l.t : ''); };
  const wear = (kind: 'weapon' | 'armor', i: number) => act(() => game.equip(kind, i));
  const own = (kind: 'weapon' | 'armor') => { const hand = kind === 'weapon', all = hand ? x.weapons : x.armors, names = hand ? R.WEAPONS : R.ARMORS; if (!all.some(Boolean)) return h('p', {}, hand ? 'Nothing but your fists. Bold choice.' : 'No armour at all. Try not to get hit.');
    return h('ul', { cls: 'racks' }, ...all.map((c, i) => { if (!c) return null; const on = x[kind] === i, foe = hand ? DREADS.find((d) => d.weapon === i && dreadKnown(s, d.monster)) : null, reachOf = hand ? R.weaponRange(i) : 1, less = hand ? 0 : softer(i);
      return h('li', {}, button(h('span', {}, names[i], c > 1 ? ` ×${c}` : '', h('small', {}, hand ? `${blows(i)} damage${reachOf > 1 ? `, range ${reachOf} squares` : ''}${foe ? `. A ${R.monsterName(foe.monster)} dreads it` : ''}` : on ? `Takes ${Math.round((1 - 1 / (i + 2)) * 100)}% less damage than wearing no armour` : less > 0 ? `Takes ${less}% less damage than ${worn()}` : less < 0 ? `Takes ${-less}% more damage than ${worn()}` : 'Same protection as your current armour')), () => { if (on) return; wear(kind, i); after(); }, { k: kind + i, off: busy && !on, pressed: on, note: on ? 'In use' : hand ? 'Equip' : 'Equip' })); }).filter(Boolean) as Node[]); };
  const herds = s.parked.map((p, i) => (p ? R.TRANSPORTS[i] : '')).filter(Boolean), gear: [string, string][] = [...x.spells.map((c, i): [string, string] => [c ? `${R.SPELLS[i]} ×${c}` : '', SPELL[i]]), [x.rope ? 'Rope & Hooks' : '', 'For climbing down into a dungeon'], ...herds.map((n): [string, string] => [n, 'Waiting where you left it'])].filter(([n]) => n) as [string, string][];
  const use = (i: number) => { if (i === Q.BREAD || i === Q.AMULET || i === Q.WAND) { const hp = x.hp; act(() => game.use(i)); if (x.hp < hp) menu.hide(); else after(); } else { menu.hide(); act(() => game.use(i)); } };
  const cover = () => { const b = button(opened ? 'Close' : 'Read', () => { opened = !opened; menu.draw(); }, { k: 'use' + Q.BOOK, off: busy }); b.setAttribute('aria-expanded', String(opened)); b.setAttribute('aria-label', opened ? 'Close the Book of Magic' : 'Read the Book of Magic'); return b; };
  return [busy ? h('p', { cls: 'said' }, 'You’re in a fight! Switch weapons or read the Book of Magic right from the battle screen.') : null,
    h('section', {}, h('h2', {}, 'Weapons'), own('weapon'), h('h2', {}, 'Armour'), own('armor')),
    h('section', {}, h('h2', {}, 'Quest'), h('ul', { cls: 'wares' }, ...[...s.quest.has].sort((a, b) => Number(b === Q.WAND || b === Q.AMULET) - Number(a === Q.WAND || a === Q.AMULET)).map((i) => h('li', { cls: 'thing' }, relic(i), h('div', {}, Q.ITEMS[i]?.name ?? 'Something', h('small', {}, noteOf(i))), i === Q.BOOK ? cover() : Q.USES[i] && !(i === Q.WAND && !s.quest.wand) && !(i === Q.AMULET && !s.quest.amulet) ? button(Q.USES[i], () => use(i), { k: 'use' + i, off: busy }) : null, i === Q.BOOK && opened && !busy ? litany([0, 1, 2, 3, 4], (p) => { menu.hide(); act(() => game.read(p)); }) : null)), s.quest.maps ? h('li', {}, h('div', {}, 'Maps', h('small', {}, 'Landor, the Realm and the Twilight Tomb')), button('Look', () => { menu.hide(); tab = 'maps'; draw(); }, { k: 'seemaps', off: busy })) : null)),
    h('section', {}, h('h2', {}, 'Magic and gear'), gear.length ? h('ul', { cls: 'wares' }, ...gear.map(([n, w]) => h('li', {}, h('div', {}, n, h('small', {}, w))))) : h('p', {}, 'None yet. Magic is sold in towns.'),
      h('h2', {}, 'You'), h('dl', { cls: 'stats' }, ...(['strength', 'agility', 'stamina', 'charisma', 'intelligence'] as const).map((k) => h('div', {}, h('dt', {}, k[0].toUpperCase() + k.slice(1), h('small', {}, STAT[k])), h('dd', {}, String(x[k])))), h('div', {}, h('dt', {}, 'Victories'), h('dd', {}, String(x.wins)))))];
}

// ---- casino: a window of its own, in src/casino.ts -----------------------------
const parlour: Casino = new Casino({
  h, calm, icon, gold: () => game.s.hero.gold, draw: () => game.draw(), left: () => game.s.deck.length, rand: () => game.r(), settle: (bet, times) => act(() => game.settle(bet, times)), dealer: () => bust('dealer', 'The dealer'), fx: (n, o) => sound.fx(n, o), buzz: (n, ms) => { if (prefs.buzz) pad.buzz(n, ms); },
  turned: (open) => { if (open) { stop(); pause(); path = []; covered = 'casino'; } else if (covered === 'casino') covered = game.s.over ? 'dead' : null; $('game').inert = open; draw(); if (!open) { view.focus({ preventScroll: true }); watch(); } },
});
function sitDown(q: Shop, i: number) { sound.fx('open'); parlour.show(q.name, q.games!, i); }

// ---- covers: title, death, notes ---------------------------------------------------
/** The painted title. It is part of the page, so it shows while the game is still loading. */
const painting = $('shelf');
/** The title's box, with the game's own country out of focus behind it when there is one to show. */
const crate: Box = new Box({ calm, scene: () => !!solid() && !game.s.town && !game.s.delve && !game.s.fight && !game.s.sea, ready: () => land3d!.ready > 0.98 && warm > 8, sound: (n) => sound.raw((c, to) => noise(c, to, n)) }, painting.querySelector('img')!);
/** What a new game will be played on, and what each choice means. */
let hardness: Ease = '1988';
const HARD: [Ease, string][] = [['1988', 'Normal'], ['story', 'Casual']], EASE: Record<Ease, string> = { 1988: 'True to the 1988 original. You start with 200 gold and a dagger, fights are long, and death strips away your gear and your magic and leaves you with 200 gold again.', story: 'The same story and the same prices, with less sting. Fights take half as long, guards are slower to spot you, and death lets you keep your gear and half your gold.' };
function hardOrSoft(): Kid[] {
  const say = h('p', { cls: 'fine', 'aria-live': 'polite' }, EASE[hardness]), all = HARD.map(([v, n]) => button(n, () => { hardness = v; say.textContent = EASE[v]; all.forEach((b, i) => b.setAttribute('aria-checked', String(HARD[i][0] === v))); }, { chosen: v === hardness, k: 'hard' + v }));
  return [h('div', { cls: 'row', role: 'radiogroup', 'aria-label': 'Choose your difficulty' }, ...all), say];
}
/** What the Casual death would take of the gold you have. */
const toll = () => { const g = game.s.hero.gold; return Math.max(0, g - Math.max(200, g >> 1)); };
function cover() {
  const c = $('cover'); if (covered === 'menu' || covered === 'casino') return; c.hidden = !covered; if (!covered) { c.dataset.on = ''; return; } const now = covered + naming; if (c.dataset.on === now) return; c.dataset.on = now; c.className = covered; if (covered === 'title') crate.show();
  if (covered === 'title') { const call = h('input', { type: 'text', id: 'heroname', maxlength: 14, value: 'Hero', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Your name' }) as HTMLInputElement, go = () => begin(null, null, call.value.trim());
    c.replaceChildren(crate.air, painting, titleSpeaker, naming ? h('form', { cls: 'sheet name' }, h('label', { for: 'heroname' }, 'What shall we call you?'), call, ...hardOrSoft(), h('div', { cls: 'row' }, button('Begin', go, { cls: 'main' }), button('Back', () => { naming = false; draw(); })), saved ? h('p', { cls: 'fine' }, 'Your current game is safely tucked away under Saved games.') : null)
      : h('div', { cls: 'sheet' }, h('div', { cls: 'row' }, saved ? button('Continue', () => begin(saved), { cls: 'main', note: `${saved.hero.name}, day ${saved.hero.day}` }) : null, button('New game', () => { naming = true; fetchPaintings(); draw(); }, { cls: saved ? '' : 'main' })), h('div', { cls: 'row lesser' }, button('Saved games', () => openMenu('saves')), button('Settings', () => openMenu('settings')), button('How to play', () => openMenu('help')))));
    c.querySelector('form')?.addEventListener('submit', (e) => { e.preventDefault(); go(); }); if (naming) { if (handsNow() === 'keys') { call.focus(); call.select(); return; } } }
  if (covered === 'dead') c.replaceChildren(h('div', { cls: 'sheet' }, bust('mesron'), h('h2', {}, 'You have died'), h('p', {}, (game.second ? 'You can try the last road again with everything you brought to it, or ' : '') + `Mesron can call you back from the winds of time. ${easeOf(game.s) === '1988' ? 'You’ll wake with 200 hit points, some food, 200 gold, a single dagger and battered armour, with no magic to speak of. Your keys and banked gold stay safe.' : `You’ll wake with 200 hit points and all your gear${toll() ? `, though ${toll()} of your gold won’t make the trip` : ''}. Your banked gold stays safe.`}`), game.second ? button('Try again from the edge of the Conclave', () => { covered = null; act(() => game.retry()); snap(); $('view').focus(); }, { cls: 'main' }) : null, game.nearby && !game.second ? button('Wake outside the last gate', () => { covered = null; act(() => game.resurrect(true)); snap(); $('view').focus(); }, { cls: 'main' }) : null, button(easeOf(game.s) === '1988' ? 'Return to Landor' : 'Return to Folman, in Landor', () => { covered = null; act(() => game.resurrect()); snap(); $('view').focus(); }, { cls: game.nearby || game.second ? '' : 'main' }), SLOTS.some((k) => kept_(k)) ? button('Load a saved game', () => openMenu('saves')) : null));
  (c.querySelector('.btn.main') as HTMLElement | null)?.focus({ preventScroll: true });
}

/** Take up a game, or begin a new one. The one being left is put aside, never lost. */
function begin(s: State | null, from: SaveKey | null = null, name = '', visit: string | null = null) {
  visiting = visit;   if (!s || from) setAside(); climate.sky.clock = !s ? newSky().clock : s.hour ?? climate.sky.clock; game = new Game(R.systemRand, s ?? undefined); started = true; naming = false; journey = null; talk = null; fading = null; voyage = null; climate.turn = 0; painter = null; peek = false; tab = 'map'; pause(); stage?.end(); covered = game.s.over ? 'dead' : null;
  if (!s) { game.s.hero.name = name || 'Hero'; game.s.ease = hardness; game.begin(); } lastShop = null; snap(); den.settle(); shotAt = -1e9; act(() => {}); view.focus(); stopTeaching(); if (!s) opening(); else { if (crate.up && deep()) landfall = performance.now(); crate.leave(); if (!visit) resume(coach); }
}
/** See a place at once, as a seasoned hero. */
function visit(v: Visit) { save(); begin(guest(), null, '', v.name); act(() => { game.s.log.length = 0; v.go(game); }); snap(); view.focus({ preventScroll: true }); }
/** Back from a visit to one's own game, or to the title if there is none. */
function goHome() { const own = kept_('auto'); if (own) begin(structuredClone(own.state)); else toTitle(); }
function toTitle() { save(); saved = visiting ? load() : structuredClone(game.s); visiting = null; started = false; covered = 'title'; naming = false; stop(); pause(); stopTeaching(); draw(); }
const HANDS: [string, string, string][] = [['Walk', 'Arrow keys, WASD or click', 'Left stick or D-pad'], ['Use the highlighted gold button', 'Space or Enter', 'A'], ['Open or grab what’s in front of you', 'O', 'A'], ['Pick a shop in town', '1 to 9', 'A, then choose'], ['Wait a moment', 'Space (when no gold button is active)', 'B'],
  ['Attack once', 'F', 'Choose with A'], ['Fight it out, or stop', 'G', 'X'], ['Cast a spell', '1 to 4', 'Choose with A'], ['Open the Book of Magic', 'B', 'Left shoulder, then Read'], ['Wave the Wand', 'Z', 'Choose with A'], ['Equip the weapon it dreads', 'C', 'Choose with A'], ['Leave a town or castle', 'E', 'Choose with A'], ['Talk, or run from a stranger', 'T, R', 'Choose with A'],
  ['Mount, board or dismount; climb underground', 'E', 'Right shoulder, then A'], ['Equip armour', 'P', 'A'], ['Steal from an unattended counter', 'L', 'Right shoulder, then A'], ['Check for traps underground', 'X', 'Right shoulder, then A'], ['Continue your journey', 'J', 'Right shoulder, then A'],
  ['Map', 'M', 'Y'], ['Journal', 'Q', 'Y, then right shoulder'], ['Satchel', 'I', 'Left shoulder'], ['Menu, or one step back', 'Esc', 'Start, or B'], ['Settings', 'V', 'Start'], ['Sound on or off', 'N', 'In Settings'], ['This page', '?', 'Start']];
/** The page that explains the game. */
function helpPage(): Kid[] {
  return [h('h2', {}, 'How to play'), h('p', {}, 'Explore the map, step onto any town to enter it, and walk up to a counter to trade. Your current objective appears right below the location name. Ask around: innkeepers, bartenders, barbers, mystics and road strangers all trade in rumours, and everything they tell you is logged in your journal and marked on your map. Want clearer directions? Switch to Full guide in Settings. The game auto-saves as you play.'),
    h('p', {}, 'On a phone, press and drag anywhere on the screen to walk in that direction, or tap a spot to walk straight there.'),
    h('div', { cls: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Action'), h('th', {}, 'Keyboard'), h('th', {}, 'Controller'))), h('tbody', {}, ...HANDS.map((q) => h('tr', {}, h('th', { scope: 'row' }, q[0]), h('td', {}, q[1]), h('td', {}, q[2])))))),
    h('h3', {}, 'Staying alive'), h('ul', {}, ...['You start with 200 gold, a Dagger and some Rawhide. A better weapon helps more than better armour, but Folman, your starting town, only sells armour and food. The nearest shop with something better than a Dagger is in Bay View. Always keep enough food for the walk home.', 'Hit points don’t regenerate on their own. Healers in Santor, Lyton and Seacrest sell health, and sleeping at an inn recovers a few points.', 'Know when to fight and when to run. Until your first promotion, most fights cost more in healing than they pay in gold, and forests, swamps and mountains hide far nastier things than open fields.', 'Magic is your best friend in the toughest places. Fireballs stop castle guards and tomb monsters cold, and Time Sap freezes them in their tracks. Your Book of Magic casts the same spells, paid for out of your hit points.', 'Gold stored in a bank survives your death, along with your keys, your rank and your story progress.', 'Always save before cracking open a castle chest or climbing down into a tomb. Trust us on this one.'].map((t) => h('li', {}, t))),
    h('p', {}, 'The Book of Landor is a remake of Questron II, made by Westwood Associates for Strategic Simulations, Inc., 1988.'), h('h3', {}, 'From the 1988 original'), h('ul', {}, ...['Maps, art, shops, prices and stock', 'Combat, encounters, spells, theft and healing rules', 'Travel, hunger and mountain-climbing rules', 'Casino odds and payouts (except Blackjack)', 'Layouts, locks, keys and chests for the castle, fortress, cathedrals, tombs and dungeons', 'The full story, and what Mesron and the rest of the cast say, with the wording edited'].map((t) => h('li', {}, t))),
      h('h3', {}, 'New in this edition'), h('ul', {}, ...['The title, The Book of Landor, and the sequel teased at the end (the original promised Questron III).', 'Casual difficulty, for a smoother ride. Normal uses the 1988 original’s exact numbers.', 'The two tomb guardians, directions inside the tombs, and warnings before risky descents or guarded chests.', 'The terrain shapes, the palette of the Realm, and the ominous sky over Seacrest.', 'Crossing the sea in a single trip, unless something in the water interrupts you. The original made you steer every mile.', 'Illustrated icons for keys and treasures, which used to be text only.', 'The interactive map, the journal, and the directional rumours. All other rumours come from the 1988 original.', 'Torches, carpets, banners and banquet tables inside the castle.', 'The light and fanfare whenever Mesron promotes you.', 'The illustrated opening sequence (adapted from the original story).', 'Gentler death penalties on Casual. Normal matches the original, except you wake up with the dagger already in your hand.', 'Expanded town and shopkeeper dialogue, plus redesigned casino tables and cards.', 'Upgraded Blackjack: doubling, splitting and double payouts for a true blackjack only (in 1988, any 21 paid double).', 'On Casual, all blows traded in regular fights deal double damage (both yours and the enemy’s), so battles finish twice as fast. Tomb and dungeon monsters still hit normally. Guards are slower to spot you, Mantor’s Mind Zap strikes only every third turn, and dying in the Conclave lets you retry from the start of the road.'].map((t) => h('li', {}, t)))];
}

// ---- the chart -----------------------------------------------------------------------
const narrow = matchMedia('(max-width: 820px)'); narrow.addEventListener('change', () => draw());
function chart() {
  const c = document.getElementById('chart') as HTMLCanvasElement | null; if (!c || (narrow.matches && document.body.dataset.panel === 'quiet')) return; /* on an upright phone the panel is put away until asked for */ if (game.s.delve) { den.chart(c); return; } const g = c.getContext('2d')!, s = game.s; if (inCastle()) { plan(g); return; } if (hall()) { cave(g); return; }
  smallChart(g, s);
}

/** As much of a tomb as you have walked through. */
function cave(g: CanvasRenderingContext2D) {
  const m = game.townDef!.map, s = game.s, v = sightOf(game), k = 2; g.fillStyle = '#140a0c'; g.fillRect(0, 0, m.w * k, m.h * k); if (!v) return;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const i = y * m.w + x; if (!v.seen[i]) continue; const t = game.cell(x, y); g.fillStyle = t === 94 || t === 97 ? '#a8713a' : t === 92 || t === 93 ? '#8fd0ff' : t >= 74 && t <= 77 ? '#ffd257' : t >= 29 && t <= 32 ? '#c98a4a' : t === 85 ? '#5fe08a' : t >= m.walk ? (v.lit[i] ? '#8d7f98' : '#5c5068') : '#2c2130'; g.fillRect(x * k, y * k, k, k); }
  for (const p of s.town!.people) if (p.beast !== undefined ? v.lit[p.y * m.w + p.x] : v.seen[p.y * m.w + p.x]) { g.fillStyle = p.beast !== undefined ? '#ff6a4c' : '#7db4ff'; g.fillRect(p.x * k - 1, p.y * k - 1, 4, 4); }
  g.fillStyle = '#fff'; g.fillRect(s.x * k - 3, s.y * k - 3, 8, 8); g.fillStyle = '#d8241f'; g.fillRect(s.x * k - 2, s.y * k - 2, 6, 6);
}
/** The plan of the castle: walls, doors in the colour of their keys, chests still shut, and you. */
const LOCKS: Record<number, string> = { [Q.GOLD]: '#ffd257', [Q.IRON]: '#c3cad6', [Q.BRASS]: '#c9b04a', [Q.COPPER]: '#e2783f' };
function plan(g: CanvasRenderingContext2D) {
  const def = game.townDef!, m = def.map, s = game.s, k = 4; g.fillStyle = '#2b4a22'; g.fillRect(0, 0, 240, 200);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const t = game.cell(x, y); if (t >= 119 && t <= 149) continue; g.fillStyle = t <= 13 ? '#c0705a' : t >= 160 ? '#6470c4' : t >= 113 && t <= 118 ? '#6a1d22' : t >= 74 && t <= 77 ? '#6fbf4a' : t === 89 ? '#5fe08a' : t >= 62 && t <= 71 ? '#3f6b34' : t < m.walk && !(t >= 51 && t <= 55) && t < 78 ? '#7a5238' : '#3a2019'; g.fillRect(x * k, y * k, k, k); }
  for (const d of def.doors!) { g.fillStyle = LOCKS[d.key]; for (let y = d.y1; y <= d.y2; y++) for (let x = d.x1; x <= d.x2; x++) { const t = m.cells[y * m.w + x]; if (t >= 51 && t <= 55) g.fillRect(x * k, y * k, k, k); } }
  g.fillStyle = '#fff'; g.fillRect(s.x * k - 2, s.y * k - 2, 8, 8); g.fillStyle = '#d8241f'; g.fillRect(s.x * k - 1, s.y * k - 1, 6, 6);
}

// ---- walking -------------------------------------------------------------------------
let STEP = STEPS[prefs.walk]; let stepAt = 0, stepNo = 0; const cam = { x: 0, y: 0 }, from = { x: 0, y: 0 };
const snap = () => { from.x = cam.x = game.s.x; from.y = cam.y = game.s.y; stepAt = 0; };
const stop = () => { path = []; after = null; held = tapped = -1; };
function go(dir: number) {
  const s = game.s, ox = s.x, oy = s.y; let res = ''; const place = s.town;
  act(() => { res = game.step(dir); });
  if (game.s.town === place && (s.x !== ox || s.y !== oy)) { from.x = ox; from.y = oy; const t = performance.now(), due = stepAt + STEP; stepAt = t >= due && t - due < 40 ? due : t; /* one step runs straight into the next, with no hitch between them */ stepNo++; }
  if (res === 'moved') { climate.step(); game.s.hour = climate.sky.clock; tread(game, STEP); if (lit() && !calm) footfall(ox, oy); }
  if (res !== 'moved') { path = []; after = null; if (res === 'turned' && game.ahead) { held = -1; reach(); } else if (res === 'stopped' && game.horizon) { held = -1; sail(); } }
}
/** Walk to a place on the map by the way the hero has seen, and offer to go on if something interrupts. */
const flat = (x: number, y: number) => (game.s.riding === 1 ? 1 : roughness(x, y)); // nothing troubles an eagle
const way = (p: Place) => { const s = game.s, seen = game.charted, g = ISLE; let best: ReturnType<typeof findRoute> = null; for (let i = 0; i < p.w; i++) for (let j = 0; j < p.h; j++) { const q = findRoute(g.w, g.h, s.x, s.y, p.x + i, p.y + j, (a, b) => seen[b * g.w + a] === '1' && game.open(a, b), flat); if (q && (!best || q.cost < best.cost)) best = q; } return best && best.path; };
function travel(p: Place) { const q = way(p); tab = 'map'; peek = false; if (!q) { journey = null; act(() => game.say(`You haven’t found a path to ${p.name} yet.`, 'dim')); return; } journey = p; pending = null; held = -1; path = q; after = null; draw(); }
function walkTo(x: number, y: number, then: (() => void) | null = null) {
  const s = game.s, m = game.townDef?.map ?? ISLE, p = (game.townDef ? findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => game.open(a, b), 40000) : findRoute(m.w, m.h, s.x, s.y, x, y, (a, b) => game.open(a, b), flat)?.path)
    ?? (game.townDef ? findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => game.open(a, b) || (!!game.personAt(a, b) && game.cell(a, b) >= game.townDef!.map.walk), 40000) : null); // someone stands in a narrow place: walk up to them
  if (!p) { act(() => game.say('No clear path there.', 'dim')); return; }
  path = p; after = then; if (!p.length && then) { after = null; then(); }
}
/** On arriving somewhere, turn to the chest or treasure that stands beside you. */
function faceIt() { const s = game.s, was = s.dir; if (!s.town || game.ahead) return; for (let d = 0; d < 4; d++) { s.dir = d; if (game.ahead) { act(() => {}); return; } } s.dir = was; }
function walkToShop(q: Shop) {
  const m = game.townDef!.map, s = game.s; let best: [number, number][] | null = null;
  for (let y = q.y1; y <= q.y2; y++) for (let x = q.x1; x <= q.x2; x++) if (game.townOpen(x, y) || (x === s.x && y === s.y)) {
    const p = findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => game.open(a, b)); // stand near the keeper, not just inside the door
    if (p && (!best || p.length + dist(p, q) < best.length + dist(best, q))) best = p;
  }
  tab = 'map'; if (best) { path = best; after = null; draw(); } else act(() => game.say('No clear path there.', 'dim'));
}
const dist = (p: [number, number][], q: Shop) => { const [x, y] = p[p.length - 1] ?? [game.s.x, game.s.y]; return 3 * Math.abs(Math.abs(x - q.kx) + Math.abs(y - q.ky) - 2); }; // two squares off is across the counter
function walkOut() {
  const m = game.townDef!.map, s = game.s; let best: [number, number][] | null = null;
  const rule = game.rules; if (rule?.out) { // the way out may be a stair or the grass by the door, not the edge of the map
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (rule.out(game, x, y) && Math.abs(x - s.x) + Math.abs(y - s.y) < (best ? best.length + 1 : 999)) { const p = findPath(m.w, m.h, s.x, s.y, x, y, (a, b) => game.open(a, b), 40000); if (p?.length && (!best || p.length < best.length)) best = p; }
    if (best) { path = best; after = null; return; }
  }
  patience = 5; stroll();
}
/** Head for the gate, and look again whenever someone steps in the way. If they shut you in, let a few turns pass, then take any gap in the trees. */
let patience = 0, outside: (() => void) | null = null;
function stroll() {
  if (!game.s.town) return; const w = wayOut(game) ?? (patience > 0 && !game.s.town.hostile ? null : wayOut(game, true)); path = []; after = null;
  if (!w && patience-- > 0 && !game.s.town.hostile) { stepAt = performance.now(); act(() => game.wait()); pending = stroll; return; }
  if (!w) { act(() => game.say('No clear way out.', 'bad')); return; }
  path = w.path; after = outside = () => go(w.dir); if (!path.length) { after = null; go(w.dir); }
}
/** Someone wandered into the way of a planned walk: find another route rather than bump into them. */
const blocked = () => !!game.s.town && path.length > (after && after === outside ? 0 : 1) && !!game.personAt(...path[0]);
function detour() {
  if (after && after === outside) { stroll(); return; }
  const m = game.townDef!.map, [x, y] = path[path.length - 1], p = findPath(m.w, m.h, game.s.x, game.s.y, x, y, (a, b) => game.open(a, b));
  path = p ?? []; if (!p) { after = null; act(() => game.say('Someone is in the way.', 'dim')); }
}
/** The keeper's window opens by itself, once a visit, when you come to rest at the counter. */
function attend(now: number) {
  const q = game.shop; if (tended || !q || !started || covered || talk || fading || asking || menu.open || tab !== 'map' || game.s.fight || path.length || held >= 0 || now - stepAt < STEP + 260 || !game.keeper || game.s.town?.hostile) return;
  tended = true; if (q.type === 11) sitDown(q, [0, 1, 2].find((i) => q.games! >> i & 1) ?? 0); else booth.show(q);
}
/** One fault in a picture or a step must not stop the game for good. */
function tick(now: number) { try { beat(now); } catch (e) { console.error(e); } requestAnimationFrame(tick); }
function beat(now: number) {
  pad.poll(now);
  if (finale) { if (waking) render(now); return; }
  attend(now); marvel(now); if (now - listened > 200) { listened = now; setScene(game, { covered: covered === 'menu' && !started ? 'title' : covered === 'menu' || covered === 'casino' ? null : covered, talk: fading ? null : talk, time: climate.name.split(',')[0], raining: climate.raining, snowing: climate.sky.weather === 'snow', realm: game.s.land === 1, slight: small(), fight: game.s.fight ?? (stage && !stage.done && (stage.outcome === 'won' || stage.outcome === 'dead') ? stage.fight : null) }); }
  if (game.s.delve) { if (started && !covered && !talk && !game.busy) den.tick(now); }
  else if (started && !covered && !talk && !game.busy && !fading && !voyage && !booth.open && now - stepAt >= STEP) {
    STEP = path.length && journey ? Math.min(90, STEPS[prefs.walk]) : STEPS[prefs.walk]; if (held >= 0 || tapped >= 0) { const d = held >= 0 ? held : tapped; tapped = -1; path = []; go(d); }
    else if (path.length) {
      if (blocked()) detour();
      if (!path.length) return render(now);
      const [x, y] = path.shift()!, s = game.s, d = DIRS.findIndex(([dx, dy]) => s.x + dx === x && s.y + dy === y);
      if (d < 0) stop(); else { const then = after; go(d); if (!path.length && then && after === then) { after = null; pending = then; } }
    } else if (pending) { const f = pending; pending = null; f(); }
  }
  if (crate.wants(warm) || (covered !== 'title' && !(covered === 'menu' && (!started || menu.page === 'map' || (warm & 7))) && !((covered === 'casino' || booth.open) && (warm & 7))) || warm < 4) render(now); warm++; // behind the title a few pictures are enough to have everything ready
}
let tapped = -1; // a key pressed and let go while a step was still being taken: it gets its step too
let pending: (() => void) | null = null, warm = 0, listened = 0, zapped = -9999;

// ---- drawing the world ------------------------------------------------------------------
const view = $<HTMLCanvasElement>('view'), pen = view.getContext('2d')!; let px = 48, vw = 0, vh = 0, lift = 0;
function size() {
  const r = view.getBoundingClientRect(), dpr = devicePixelRatio || 1; vw = view.width = Math.max(1, Math.round(r.width * dpr)); vh = view.height = Math.max(1, Math.round(r.height * dpr));
  px = 16 * Math.max(1, Math.round(Math.max(1.9 * dpr, Math.min(vw / (17 * 16), vh / (12.5 * 16))))); if (drawn()) px = A * Math.max(1, Math.round(px / A)); lift = Math.round(px * 0.6);
}
const tile = (img: HTMLImageElement, t: number, x: number, y: number, s = px) => pen.drawImage(img, (t % 16) * 16, (t >> 4) * 16, 16, 16, Math.round(x), Math.round(y), s, s);
function heroSprite(x: number, y: number, s: number, dir: number, walking: boolean, now: number, c = cellOf()) {
  const f = walking ? stepNo % 2 * 2 + (((now - stepAt) / (STEP / 2)) | 0) % 2 : 0, idx = dir === 2 ? 8 + (walking ? f % 5 : 1) : dir === 0 ? 13 + (walking ? f : 1) : walking ? f : 3;
  pen.save(); pen.translate(Math.round(x) + (dir === 3 ? s : 0), Math.round(y)); if (dir === 3) pen.scale(-1, 1); pen.drawImage(armed(c), idx * c, 0, c, c, 0, 0, s, s); pen.restore();
}
/** Side-on, front and back frames in the original transport art. */
const RIDE: Record<number, { side: number[]; down: number[]; up: number[]; flip: boolean }> = {
  1: { side: [226, 227, 228], down: [229, 230], up: [232, 233], flip: false }, 2: { side: [210, 211], down: [213, 214], up: [216, 217], flip: false },
  3: { side: [219, 220], down: [222, 223], up: [224, 225], flip: false }, 4: { side: [203, 204], down: [206, 207], up: [208, 209], flip: false }, 5: { side: [235, 236], down: [239, 240], up: [241, 242], flip: false },
};
function rideSprite(kind: number, x: number, y: number, dir: number, now: number, moving: boolean) {
  const r = RIDE[kind], set = dir === 0 ? r.up : dir === 2 ? r.down : r.side, t = set[moving || kind < 3 ? ((now / 180) | 0) % set.length : 0];
  pen.save(); pen.translate(Math.round(x) + (dir === 3 ? px : 0), Math.round(y)); if (dir === 3) pen.scale(-1, 1); pen.drawImage(art.isle, (t % 16) * 16, (t >> 4) * 16, 16, 16, 0, 0, px, px); pen.restore();
}
const ground = () => { const d = game.townDef; return !d ? art.isle : d.kind === 'castle' ? art.castle : d.kind === 'cathedral' ? art.church : d.kind === 'tomb' ? art.tomb : d.kind === 'fortress' ? art.fortress : d.kind === 'conclave' ? art.conclave : d.ruined ? art.ruin : art.town; };
/** Places drawn from their own original tiles, with no painted version for the redrawn look. */
const tiled = () => !!game.townDef?.kind || !!game.townDef?.ruined;
const bare = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); return c; };
/** How dark a square is drawn: 1 for somewhere you have never been, something less for somewhere remembered, 0 for what you can see. */
function murk(x: number, y: number) { const v = game.townDef?.kind === 'tomb' ? sightOf(game) : null; if (!v) return 0; if (x < 0 || y < 0 || x >= v.w || y >= v.h) return 1; const i = y * v.w + x; return v.lit[i] ? 0 : v.seen[i] ? 0.62 : 1; }
/** Which of the original's wall tiles to show for solid rock: a brick face over open floor, or the top of the wall. */
function rock(x: number, y: number, t: number) { if (t) return t; const s = game.cell(x, y + 1); return s >= 29 && s !== 60 ? 17 : 18; }
function backdrop(now: number, zoom = 1) {
  const s = game.s, town = game.townDef, m = town?.map ?? ISLE, img = ground(); const keep = px; px = Math.round(px * zoom);
  const ox = vw / 2 - px / 2 - cam.x * px, oy = vh / 2 - px / 2 - lift - cam.y * px, x0 = Math.floor(-ox / px), y0 = Math.floor(-oy / px), sway = calm ? 0 : (now / 700) | 0;
  for (let y = y0; y * px + oy < vh; y++) for (let x = x0; x * px + ox < vw; x++) {
    let t = town && inside(m, x, y) ? game.cell(x, y) : tileAt(m, x, y); const gloom = murk(x, y); if (gloom === 1) continue; if (town?.kind === 'tomb') t = rock(x, y, t);
    if (!town && t >= 87 && t <= 90) t = 87 + ((t - 87 + sway + ((x * 7 + y * 13) & 3)) & 3);
    tile(img, t, Math.floor(x * px + ox), Math.floor(y * px + oy), px);
    if (gloom) { pen.fillStyle = `rgba(6,3,8,${gloom})`; pen.fillRect(Math.floor(x * px + ox), Math.floor(y * px + oy), px, px); }
    if (town && !inside(m, x, y)) { pen.fillStyle = '#0006'; pen.fillRect(Math.floor(x * px + ox), Math.floor(y * px + oy), px, px); }
  }
  px = keep; return { ox, oy };
}
function render(now: number) {
  if (stage?.fight && !solid()) stage.end();
  if (fading && (stage?.fight ? stage.done : now - fading.t > 750 || !lit())) { fading = null; curtain = now; if (stage?.fight) { stage.end(); stage.brisk = false; } if (game.s.over === 'dead') covered = 'dead'; draw(); }
  const jolt = lit() && !calm && !stage?.fight ? now - (flash.hero ?? -999) : 999; view.style.transform = jolt < 170 ? `translate(${Math.round(Math.sin(jolt / 14) * 5 * (1 - jolt / 170))}px, ${Math.round(Math.cos(jolt / 11) * 3 * (1 - jolt / 170))}px)` : '';
  const s = game.s; pen.imageSmoothingEnabled = false; pen.fillStyle = '#000'; pen.fillRect(0, 0, vw, vh); if (!art.isle.complete || !art.town.complete || !art.hero.complete || !art.castle.complete || !art.church.complete || !art.tomb.complete || !art.ruin.complete || !fresh[48].complete || !fresh[96].complete || !players[48].complete || !players[96].complete || !outfits[48].complete || !outfits[96].complete) return;
  let k = calm ? 1 : Math.min(1, (now - stepAt) / STEP), hx = from.x + (s.x - from.x) * k, hy = from.y + (s.y - from.y) * k, moving = k < 1 || !!voyage; if (k >= 1) { from.x = s.x; from.y = s.y; }
  if (voyage) { const v = voyage, off = underway(now, v); hx = game.s.x + v.dx * off; hy = game.s.y + v.dy * off; } else if (s.sea && !s.town) { hx += DIRS[s.dir][0] * 30; hy += DIRS[s.dir][1] * 30; } cam.x = hx; cam.y = hy;
  if (brush && (brush.done(now) || (s.fight && s.fight !== brush.f) || s.town || s.delve)) brush = null; if (small()) brushed(s.fight!);
  if (curtain !== dimmed) { dimmed = curtain; if (now - curtain < 300 && solid() && (!calm || land3d!.strange(s.town?.id))) { dimmed = curtain = shut = now; unbuilt = true; pen.fillStyle = `rgb(${darkness()})`; pen.fillRect(0, 0, vw, vh); return; } } // the step is answered at once, and what has to be built is built in the dark
  if ((s.fight && !small()) || fading) { const f = fading?.f ?? s.fight!; if (solid()) spectacle(now, f); else battle(now, f); veil(now); return; }
  const dt = Math.min(200, now - lastFrame); lastFrame = now; vision = !s.town ? 0 : clamp01(vision + (talk?.who === 'mesron' && !fading ? dt / 1200 : -dt / 500)); if (talk && !fading && $('talk').hidden) { speech(); hush(); }
  if (s.delve) { den.render(now); veil(now); return; }
  if (deep()) { if (s.town) indoors(now, hx, hy, moving); else outdoors(now, hx, hy, moving); veil(now); return; }
  const glow = lit(), { ox, oy } = glow ? relight(now, 1, moving) : backdrop(now), at = (x: number, y: number) => [x * px + ox, y * px + oy] as const;
  if (s.town) {
    const dim = (p: { x: number; y: number }) => murk(p.x, p.y) > 0;
    if (!glow) for (const b of s.town.bodies) tile(folk(), 91, ...at(b.x, b.y));
    for (const p of s.town.people) {
      if (dim(p)) { delete tween[p.id]; continue; } const w = (tween[p.id] ??= { x: p.x, y: p.y }); w.x += (p.x - w.x) * (calm ? 1 : 0.2); w.y += (p.y - w.y) * (calm ? 1 : 0.2); if (Math.abs(w.x - p.x) + Math.abs(w.y - p.y) < 0.02) { w.x = p.x; w.y = p.y; }
      const [x, y] = at(w.x, w.y), hot = now - (flash['p' + p.id] ?? -999) < 110;
      if (!glow) { pen.fillStyle = '#0005'; pen.beginPath(); pen.ellipse(x + px / 2, y + px * 0.9, px * 0.34, px * 0.11, 0, 0, 7); pen.fill();
      if (hot) pen.filter = 'brightness(3)'; tile(folkOf(p), p.tile + stir(p, now), x, y - (s.town.hostile && p.kind === 'guard' && !calm ? Math.abs(Math.sin(now / 130 + p.id)) * px * 0.05 : 0)); pen.filter = 'none'; }
      if (p.kind === 'folk' && unheard(s, p.id)) balloon(pen, x + px / 2, y - px * 0.02, px);
      if (p.hp < p.max) { pen.fillStyle = '#000a'; pen.fillRect(x + px * 0.1, y - px * 0.12, px * 0.8, px * 0.09); pen.fillStyle = '#ff7a5c'; pen.fillRect(x + px * 0.1, y - px * 0.12, (px * 0.8 * p.hp) / p.max, px * 0.09); }
    }
    const aim = s.town.hostile && game.targets()[0]; if (aim) { const [x, y] = at(aim.p.x, aim.p.y); pen.strokeStyle = '#edb84f'; pen.lineWidth = Math.max(2, px / 20); pen.strokeRect(x + 1, y + 1, px - 2, px - 2); }
  } else if (!glow) {
    s.parked.forEach((p, i) => { if (p && (p.land ?? 0) === s.land) rideSprite(i, ...at(p.x + beside(p), p.y), 1, now, false); });
    for (const q of brush?.foes(now) ?? []) { const [x, y] = at(q.x, q.y); pen.globalAlpha = 1 - q.gone; if (struck(q, now)) pen.filter = 'brightness(3)'; tile(art.isle, brush!.f.monster * 2 + 1 + shifting(q, now), x, y); pen.filter = 'none'; pen.globalAlpha = 1; }
  }
  gauges(now, (x, y) => { const [X, Y] = at(x, y); return [X + px / 2, Y - px * 0.12]; }, px);
  if (inCastle()) glints(now, at);
  if (path.length) { const [x, y] = at(...path[path.length - 1]); pen.strokeStyle = '#fff9'; pen.lineWidth = Math.max(2, px / 24); pen.strokeRect(x + px * 0.12, y + px * 0.12, px * 0.76, px * 0.76); }
  const [x, y] = at(hx, hy), hurt = now - (flash.hero ?? -999) < 120;
  if (!glow) { pen.fillStyle = '#0006'; pen.beginPath(); pen.ellipse(x + px / 2, y + px * 0.94, px * 0.32, px * 0.1, 0, 0, 7); pen.fill();
  if (hurt) pen.filter = 'brightness(2.4)'; if (s.riding && !s.town) rideSprite(s.riding, x, y - (s.riding === 1 ? px * 0.3 : 0), s.dir, now, moving); else heroSprite(x, y, px, s.dir, moving, now); pen.filter = 'none'; }
  else { if (!calm) smoulder(now); motes.draw(pen, now, px / 16, ox, oy); rings(now, x + px / 2, y + px / 2, px); }
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i], q = (now - b.t) / 220; if (q >= 1) { bolts.splice(i, 1); continue; } const [bx, by] = at(b.x0 + (b.x1 - b.x0) * q, b.y0 + (b.y1 - b.y0) * q), v = b.x0 === b.x1; pen.drawImage(art.hero, (b.spell < 0 ? (v ? 27 : 28) : (b.spell ? 19 : 22) + (((now / 60) | 0) % 3)) * 16, 0, 16, 16, bx, by, px, px); }
  words(now, (f) => (f.who === 'hero' ? [x + px / 2, y] : [f.x! * px + ox + px / 2, f.y! * px + oy])); veil(now);
}
const struck = (q: Foe, now: number) => now - (flash['p' + q.i] ?? -999) < 90 || (q.gone > 0 && q.gone < 0.35);
/** Which of its two poses a creature on the map is in. */
const shifting = (q: Foe, now: number) => (calm || brush?.f.frozen ? 0 : ((now / 420 + q.i * 0.4) | 0) % 2);
/** What each creature on the map has left, and which one you are aiming at. */
function gauges(now: number, at: (x: number, y: number) => readonly [number, number], unit: number) {
  const b = brush, f = b?.f; if (!b || !f || f.stranger) return; const all = b.foes(now).filter((q) => q.hp > 0);
  for (const q of all) { const [x, y] = at(q.x, q.y); pen.fillStyle = '#000b'; pen.fillRect(x - unit * 0.4, y, unit * 0.8, unit * 0.1); pen.fillStyle = '#ff7a5c'; pen.fillRect(x - unit * 0.4, y, (unit * 0.8 * q.hp) / q.max, unit * 0.1);
    if (all.length > 1 && q.i === target && game.s.fight === f) { pen.fillStyle = '#edb84f'; pen.beginPath(); pen.moveTo(x - unit * 0.13, y - unit * 0.2); pen.lineTo(x + unit * 0.13, y - unit * 0.2); pen.lineTo(x, y - unit * 0.04); pen.fill(); } }
}
/** In the flat pictures the five fine chests look like the rest, as they always did, so let them catch the light; and show Mesron over the pool. */
function glints(now: number, at: (x: number, y: number) => readonly [number, number]) {
  const m = game.townDef!.map; for (let y = Math.floor(cam.y) - 10; y < cam.y + 11; y++) for (let x = Math.floor(cam.x) - 14; x < cam.x + 15; x++) if (inside(m, x, y) && game.cell(x, y) === 74) { const q = calm ? 0.5 : ((now / 1700 + x * 0.37) % 1), r = Math.sin(q * Math.PI) ** 6 * px * 0.22, [X, Y] = at(x + 1.3, y + 0.25); pen.fillStyle = '#fff6c8'; pen.fillRect(X - r, Y - px / 32, r * 2, px / 16); pen.fillRect(X - px / 32, Y - r, px / 16, r * 2); }
  if (vision > 0) { const [x, y] = at(40.5 - 1.1, 31.2 + (calm ? 0 : Math.sin(now / 700) * 0.07)), c = fineOf() === 16 ? 16 : fineOf(); pen.globalAlpha = vision * 0.8; pen.globalCompositeOperation = 'lighter'; tileOf(sheet(folk(), c), 82, x, y, px * 2.2, c); pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 1; }
}
function words(now: number, where: (f: (typeof floats)[number]) => readonly number[]) {
  pen.textAlign = 'center'; pen.font = `700 ${Math.round(px * 0.42)}px "Alegreya Sans", sans-serif`; pen.lineWidth = px / 12; pen.strokeStyle = '#1b0709'; pen.lineJoin = 'round';
  const stack: Record<string, number> = {};
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i], q = (now - f.t) / 850; if (q >= 1) { floats.splice(i, 1); continue; } const id = String(f.who ?? `${f.x},${f.y}`), n = (stack[id] = (stack[id] ?? -1) + 1), [x, y] = where(f); const yy = y - n * px * 0.4 - (calm ? 0 : q * px * 0.5); pen.globalAlpha = Math.min(1, 2.4 * (1 - q)); pen.strokeText(f.text, x, yy); pen.fillStyle = f.color; pen.fillText(f.text, x, yy); pen.globalAlpha = 1; }
}
function battle(now: number, f: NonNullable<State['fight']>) {
  const n = f.foes.length, glow = lit(), unit = fineOf(); if (glow) relight(now, 2, false); else backdrop(now, 2);
  const g = pen.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, glow ? '#0e050690' : '#0e0506d0'); g.addColorStop(0.55, glow ? '#0e050630' : '#0e050680'); g.addColorStop(1, glow ? '#0e0506a0' : '#0e0506d8'); pen.fillStyle = g; pen.fillRect(0, 0, vw, vh);
  const fit = Math.min(vw / (n > 2 ? 5 : 3.4), vh / (n > 2 ? 3.4 : 2.3)), room = drawn() ? fit : unit * Math.max(1, Math.floor(fit / unit)), big = drawn() ? Math.round(room * 0.78 * (BULK[f.monster] ?? 1)) : room, hb = drawn() ? Math.round(room * 0.78) : unit * Math.max(1, Math.floor(big * 0.75 / unit)), ground = Math.round(vh * 0.66), l = calm ? 9 : (now - lunge) / 200, reach = l < 1 ? Math.sin(l * Math.PI) * px * 0.7 : 0;
  const hx = Math.round(vw * (n > 2 ? 0.05 : 0.1)) + reach, hy = ground - hb, shade = (x: number, w: number, y: number) => { pen.fillStyle = '#0009'; pen.beginPath(); pen.ellipse(x + w / 2, y, w * 0.4, w * 0.09, 0, 0, 7); pen.fill(); };
  if (glow) for (const [x, w] of [[hx, hb], [vw * 0.42, vw * 0.5]]) { const r = pen.createRadialGradient(x + w / 2, ground - hb * 0.3, 0, x + w / 2, ground - hb * 0.3, w * 0.95); r.addColorStop(0, '#ffcf8a3a'); r.addColorStop(1, '#ffcf8a00'); pen.fillStyle = r; pen.fillRect(0, 0, vw, vh); }
  shade(hx, hb, ground); if (now - (flash.hero ?? -999) < 140 && !glow) pen.filter = 'brightness(2.6)'; heroSprite(hx, hy, hb, 1, false, now, fineOf()); pen.filter = 'none';
  if (glow && now - (flash.hero ?? -999) < 90) pen.drawImage(white(art.hero, fineOf()), 3 * fineOf(), 0, fineOf(), fineOf(), hx, hy, hb, hb);
  const g2 = guise(f), wide = big * (g2?.over ?? 1), foePic = (hot: boolean, i: number, x: number, y: number) => { const t = f.frozen || calm ? 0 : ((now / 420 + i * 0.4) | 0) % 2; if (g2) tileOf(hot ? castSheet(fineOf() as 48 | 96, true) : g2.img, g2.t[t], x + big / 2 - wide / 2, y + big - wide, wide, fineOf()); else tileOf(hot ? white(art.isle, fineOf()) : sheet(art.isle, fineOf()), f.monster * 2 + 1 + t, x, y, big, fineOf()); };
  const spot = (i: number) => { const cols = n > 2 ? 3 : n, row = n > 2 && i >= 3 ? 1 : 0, w = vw * (n > 2 ? 0.7 : 0.56); return [Math.round(vw * (n > 2 ? 0.28 : 0.4) + (w / cols) * ((i % 3) + 0.5 + row * 0.5) - big / 2), ground - big - row * big * 0.62 + (n > 3 ? big * 0.2 : 0)] as const; };
  stand = { big, hb, hx, hy, spot, monster: f.monster };
  for (const i of f.foes.map((_, i) => i).reverse()) {
    const q = f.foes[i]; if (q.hp <= 0) continue; const [x, y] = spot(i); shade(x, big, y + big);
    if (glow && now - (flash[i] ?? -999) < 90) { foePic(true, i, x + big * 0.05, y); continue; }
    if (now - (flash[i] ?? -999) < 130) pen.filter = 'brightness(3)'; else if (f.frozen) pen.filter = 'saturate(.2) brightness(1.3)'; foePic(false, i, x, y); pen.filter = 'none';
    if (!f.stranger) { const w = big * 0.7, bx = x + big * 0.15, by = y - px * 0.18; pen.fillStyle = '#000b'; pen.fillRect(bx, by, w, px * 0.12); pen.fillStyle = '#ff7a5c'; pen.fillRect(bx, by, (w * q.hp) / q.max, px * 0.12); }
    if (n > 1 && i === target) { pen.fillStyle = '#edb84f'; const cx = x + big / 2, cy = y - px * 0.35; pen.beginPath(); pen.moveTo(cx - px * 0.16, cy - px * 0.2); pen.lineTo(cx + px * 0.16, cy - px * 0.2); pen.lineTo(cx, cy); pen.fill(); }
  }
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i], q = (now - b.t) / 260; if (q >= 1) { bolts.splice(i, 1); continue; } const [tx, ty] = spot(b.x1); pen.drawImage(art.hero, ((b.spell ? 19 : 22) + (((now / 60) | 0) % 3)) * 16, 0, 16, 16, hx + hb + (tx - hx - hb) * q, hy + (ty + big / 4 - hy) * q, hb, hb); }
  if (glow) { sparks.draw(pen, now, big / 16, 0, 0); rings(now, hx + hb / 2, hy + hb / 2, hb); if (f.frozen) { pen.globalCompositeOperation = 'color'; pen.fillStyle = '#7db4ff70'; pen.fillRect(0, 0, vw, vh); pen.globalCompositeOperation = 'source-over'; } }
  words(now, (w) => { if (w.who === 'hero') return [hx + hb / 2, hy - px * 0.1]; const [x, y] = spot(typeof w.who === 'number' && w.who < n ? w.who : 0); return [x + big / 2, y - px * 0.35]; });
}

// ---- the new look --------------------------------------------------------------------------
const tileOf = (img: CanvasImageSource, t: number, x: number, y: number, s: number, c = cellOf()) => pen.drawImage(img, (t % 16) * c, (t >> 4) * c, c, c, Math.round(x), Math.round(y), s, s);
const kept = new Map<string, HTMLCanvasElement>();
const once = (k: string, make: () => HTMLCanvasElement) => { let c = kept.get(k); if (!c) kept.set(k, (c = make())); return c; };
const nameOf = (img: HTMLImageElement) => Object.entries(art).find(([, v]) => v === img)?.[0] ?? 'hero', clamp01 = (v: number) => Math.max(0, Math.min(1, v));
/** The sprite sheet to use: the original, or in the redrawn look an enlarged and shaded one. */
const sheet = (img: HTMLImageElement, c = cellOf()): HTMLImageElement | HTMLCanvasElement => (c > 16 ? once('big' + nameOf(img) + c, () => renew(img, c as 48 | 96)) : img);
const cellOf = () => (drawn() ? A : 16);
/** Dots to a figure where it is seen close up: in the 3D world and in fights. */
const fineOf = () => (drawn() ? (climate.sky.detail === 48 ? 48 : 96) : 16);
/** The enlarged originals, with every figure that has been redrawn put in its place. */
function renew(img: HTMLImageElement, c: 48 | 96): HTMLCanvasElement {
  const old = c === 48 ? model(triple(img)) : sheet(img, 48), out = document.createElement('canvas'), wide = img.naturalWidth / 16; out.width = wide * c; out.height = (img.naturalHeight / 16) * c; const g = out.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(old, 0, 0, out.width, out.height);
  NEW_ART.forEach(([from, t], i) => { if (from !== nameOf(img)) return; const x = (t % wide) * c, y = ((t / wide) | 0) * c; g.clearRect(x, y, c, c); g.drawImage(fresh[c], (i % 16) * c, (i >> 4) * c, c, c, x, y, c, c); });
  if (img === art.town) { const at = (t: number) => [(t % wide) * c, ((t / wide) | 0) * c] as const, d = g.getImageData(...at(83), c, c), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 1] > a[i] * 1.12 && a[i + 1] > a[i + 2]) { const v = a[i + 1]; a[i] = v * 1.12; a[i + 1] = a[i + 2] * 0.5; a[i + 2] = a[i + 2] * 0.85 + v * 0.1; } g.putImageData(d, ...at(ELFRON)); }
  return out;
}
/** The hero in what he wears, and as he walks about with his weapon in his hand too. The 1988 pictures stay as they were. */
const clad = (c = cellOf()) => { const k = lookOf(game.s.hero); return c > 16 ? once(`worn${k}-${c}`, () => wearing(sheet(art.hero, c) as HTMLCanvasElement, c, outfits[c as 48 | 96], k)) : sheet(art.hero, c); };
const outfit = () => `${lookOf(game.s.hero)}-${game.s.hero.weapon}`;
const armed = (c = cellOf()) => (c > 16 ? once(`armed${outfit()}-${c}`, () => carrying(clad(c) as HTMLCanvasElement, c, game.s.hero.weapon, lookOf(game.s.hero) >= 0)) : sheet(art.hero, c));
const armedDark = () => once(`armeddark${outfit()}-${cellOf()}`, () => silhouette(armed()));
const dark = (img: HTMLImageElement) => once('dark' + nameOf(img) + cellOf(), () => silhouette(sheet(img)));
const white = (img: HTMLImageElement, n = cellOf()) => once('white' + nameOf(img) + n, () => { const c = silhouette(sheet(img, n)), g = c.getContext('2d')!; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff6e0'; g.fillRect(0, 0, c.width, c.height); return c; });
let stand: { big: number; hb: number; hx: number; hy: number; spot: (i: number) => readonly [number, number]; monster: number } | null = null;

interface Figure { img: HTMLImageElement; cast?: { t: number; size: number }; t: number; x: number; y: number; flip?: boolean; hot?: boolean; high?: number; flat?: boolean }
const WARM = [1.0, 0.66, 0.34] as const, FIRE = [1.0, 0.5, 0.18] as const, COOL = [0.45, 0.7, 1.0] as const;
/** Draw the world small, note what each pixel is made of, and let the shader light it. */
function relight(now: number, zoom: number, moving: boolean) {
  const s = game.s, town = game.townDef, m = town?.map ?? ISLE, img = ground(), stuff = once('stuff' + nameOf(img), () => (tiled() ? bare() : readStuff(img, !!town))), l = lamp!, P = px * zoom, D = cellOf(), Z = D / 16, u = P / D;
  const cx = Math.round(cam.x * D) / D, cy = Math.round(cam.y * D) / D, ox = Math.round(vw / 2 - P / 2 - cx * P), oy = Math.round(vh / 2 - P / 2 - lift - cy * P), x0 = Math.floor(-ox / P), y0 = Math.floor(-oy / P) - 1;
  const cols = Math.ceil(vw / P) + 1, rows = Math.ceil(vh / P) + 2, air = siege.sky(climate.now(calm), !!usurper(), now, calm), t = calm ? 40 : now / 1000; if (town?.kind) air.rain = 0; l.begin(cols * D, rows * D);
  const cellAt = (x: number, y: number) => { const t = town && inside(m, x, y) ? game.cell(x, y) : tileAt(m, x, y); return town?.kind === 'tomb' ? rock(x, y, t) : t; };
  if (drawn() && tiled()) { const raw = once('raw' + nameOf(img), () => calmed(triple(img))); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const c = cellAt(x0 + i, y0 + j); l.pen.drawImage(raw, (c % 16) * A, (c >> 4) * A, A, A, i * A, j * A, A, A); l.mark.fillStyle = '#000'; l.mark.fillRect(i * A, j * A, A, A); }
    if (town?.ruined) for (let j = 0; j < rows; j++) for (let i = -2; i < cols; i++) { const x = x0 + i, y = y0 + j, word = inside(m, x, y) && wordAt(cellAt(x, y)); if (word) l.pen.drawImage(signboard(word, A, styleOf(town.id).cloth[0], styleOf(town.id).ruined, x * 7 + y), i * A, j * A); } }
  else if (drawn()) paint(l, x0, y0, cols, rows, town?.id ?? -s.land, m, img, stuff, cellAt, now);
  else for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = x0 + i, y = y0 + j, on = inside(m, x, y), c = cellAt(x, y), sx = (c % 16) * 16, sy = (c >> 4) * 16;
    l.pen.drawImage(img, sx, sy, 16, 16, i * 16, j * 16, 16, 16); l.mark.drawImage(stuff, sx, sy, 16, 16, i * 16, j * 16, 16, 16);
    if (town && !on) { l.pen.fillStyle = '#0007'; l.pen.fillRect(i * 16, j * 16, 16, 16); }
  }
  if (town?.kind === 'tomb') for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = murk(x0 + i, y0 + j); if (k) { l.pen.fillStyle = `rgba(6,3,8,${k})`; l.pen.fillRect(i * D, j * D, D, D); } }
  const lights: Light[] = [], flick = (k: number) => (calm ? 1 : 0.93 + 0.07 * Math.sin(now / 90 + k * 7) * Math.sin(now / 173 + k));
  const add = (x: number, y: number, r: number, c: Light['c'], k: number) => lights.push({ x: x * 16 + 8, y: y * 16 + 8, r, c, k: k * flick(x + y) });
  if (town) { for (const q of town.shops) { add(q.kx, q.ky, 78, WARM, 0.85); add((q.x1 + q.x2) / 2, (q.y1 + q.y2) / 2, 70, WARM, 0.45); } if (inCastle()) { add(40.5, 32.5, 110, COOL, 1.1 + vision); for (const d of town.doors!) add((d.x1 + d.x2) / 2, d.y2 + 1, 80, WARM, 0.8); if (!Q.holds(s.quest, Q.ORB)) add(3, 29, 50, [0.4, 1, 0.5], 0.9); } } else for (const e of ENTRANCES) { if (Math.abs(e.x - cx) < cols && Math.abs(e.y - cy) < rows) add(e.x + e.w / 2 - 0.5, e.y + (e.h - 1) / 2, 46 + e.h * 10, WARM, 1.15); }
  if (zoom === 1) {
    const all: Figure[] = [];
    if (s.town) {
      for (const b of s.town.bodies) all.push({ img: folk(), t: 91, x: b.x, y: b.y, flat: true });
      for (const p of s.town.people) { if (murk(p.x, p.y) > 0) continue; const w = tween[p.id] ?? p, angry = s.town.hostile && p.kind === 'guard'; if (p.kind === 'guard') add(w.x, w.y, 40, WARM, angry ? 0.9 : 0.55); all.push({ img: folkOf(p), cast: own(p, cellOf()) ?? undefined, t: looks(p) + stir(p, now), x: w.x, y: w.y, hot: now - (flash['p' + p.id] ?? -999) < 90, high: angry && !calm ? Math.abs(Math.sin(now / 130 + p.id)) * 1.6 : 0 }); }
    } else s.parked.forEach((p, i) => { if (p && (p.land ?? 0) === s.land) all.push({ img: art.isle, t: RIDE[i].side[0], x: p.x + beside(p), y: p.y }); });
    if (!s.town) for (const q of brush?.foes(now) ?? []) { if (q.gone > 0.6) continue; const m = brush!.f.monster, pose = shifting(q, now), key = FAR_KEYS[m - 32]; all.push({ img: art.isle, cast: (key && actor(key, pose ? 'strike' : '', cellOf())) || undefined, t: m * 2 + 1 + pose, x: q.x, y: q.y, hot: struck(q, now) }); }
    const hot = now - (flash.hero ?? -999) < 90;
    if (s.riding && !s.town) { const r = RIDE[s.riding], set = s.dir === 0 ? r.up : s.dir === 2 ? r.down : r.side; all.push({ img: art.isle, t: set[moving || (s.riding < 3 && !calm) ? ((now / 180) | 0) % set.length : 0], x: cx, y: cy, flip: s.dir === 3, hot, high: s.riding === 1 ? 9 + (calm ? 0 : Math.sin(now / 400) * 2) : s.riding === 2 && !calm ? Math.round(Math.sin(now / 520)) * 0.6 : 0 }); }
    else { const f = moving ? (stepNo % 2) * 2 + (((now - stepAt) / (STEP / 2)) | 0) % 2 : 0; all.push({ img: art.hero, t: s.dir === 2 ? 8 + (moving ? f % 5 : 1) : s.dir === 0 ? 13 + (moving ? f : 1) : moving ? f : 3, x: cx, y: cy, flip: s.dir === 3, hot }); }
    add(cx, cy, 96, WARM, 1.05);
    const wide = (f: Figure) => (f.img === art.hero ? 32 : 16), at = (f: Figure) => [Math.round((f.x - x0) * D), Math.round((f.y - y0) * D)] as const, day = (1 - air.night) * (1 - air.rain * 0.7);
    for (const f of all) { if (f.flat) continue; // long shadows that swing round with the sun
      const [X, Y] = at(f), n = wide(f), lean = air.sun * 0.95, len = 0.42; l.pen.save(); l.pen.globalAlpha = 0.16 + 0.26 * day;
      if (f.cast) { const k = Math.round(D * f.cast.size), t_ = f.cast.t; l.pen.transform(1, 0, -lean, len, X + D / 2 - k / 2 + k * 0.97 * lean, Y + 15 * Z - k * 0.97 * len); l.pen.drawImage(castDark(D as 48 | 96), (t_ % 16) * D, (t_ >> 4) * D, D, D, 0, 0, k, k); l.pen.restore(); continue; }
      if (f.high && f.high > 5) { l.pen.drawImage(dark(f.img), (f.t % n) * D, ((f.t / n) | 0) * D, D, D, X + 3 * Z, Y + 10 * Z, 13 * Z, 6 * Z); l.pen.restore(); continue; }
      l.pen.transform(f.flip ? -1 : 1, 0, -lean, len, X + (f.flip ? D : 0) + 15 * Z * lean, Y + 15 * Z - 15 * Z * len); l.pen.drawImage(dark(f.img), (f.t % n) * D, ((f.t / n) | 0) * D, D, D, 0, 0, D, D); l.pen.restore();
    }
    for (const f of all.sort((a, b) => Number(!!b.flat) - Number(!!a.flat) || a.y - b.y)) {
      const [X, Y0] = at(f), n = wide(f), Y = Y0 - Math.round((f.high ?? 0) * Z), src = [(f.t % n) * D, ((f.t / n) | 0) * D, D, D] as const;
      if (f.cast) { const k = Math.round(D * f.cast.size), c = D as 48 | 96, t_ = f.cast.t; for (const [g, from] of [[l.pen, castSheet(c, !!f.hot)], [l.mark, castDark(c)]] as const) g.drawImage(from, (t_ % 16) * D, (t_ >> 4) * D, D, D, Math.round(X + D / 2 - k / 2), Y + D - k, k, k); continue; }
      for (const [g, from] of [[l.pen, f.hot ? white(f.img) : f.img === art.hero ? armed() : sheet(f.img)], [l.mark, f.img === art.hero && !f.hot ? armedDark() : dark(f.img)]] as const) { g.save(); g.translate(X + (f.flip ? D : 0), Y); if (f.flip) g.scale(-1, 1); g.drawImage(from, ...src, 0, 0, D, D); g.restore(); }
    }
    for (const b of bolts) { const q = Math.min(1, (now - b.t) / 220); if (b.spell >= 0) lights.push({ x: (b.x0 + (b.x1 - b.x0) * q) * 16 + 8, y: (b.y0 + (b.y1 - b.y0) * q) * 16 + 8, r: 90, c: b.spell ? FIRE : COOL, k: 2.6 }); }
  } else add(cx, cy, 120, WARM, 0.9);
  const fine = Z > 1 ? 1 : u % 2 === 0 ? 2 : u % 3 === 0 ? 3 : u; // lit dots per original pixel; must divide the scale evenly
  const out = l.finish(x0 * D, y0 * D, Z, fine, t, air, lights, !!town); pen.drawImage(out, x0 * P + ox, y0 * P + oy, cols * P, rows * P); return { ox, oy };
}
/** How far to raise the picture so that the words do not cover what they are about, as a part of its height. */
const hidden = () => { const a = $('talk').getBoundingClientRect(), b = view.getBoundingClientRect(); return a.height ? Math.max(0, Math.min(0.3, (b.bottom - a.top) / 2 / Math.max(1, b.height))) : 0; };
const shoved = (id: number | 'hero', x: number, y: number, now: number) => { const n = brawl?.nudge(id, now); return n ? { x: x + n.dx, y: y + n.dy, sx: n.sx, sy: n.sy, lean: n.lean } : null; };
const HERO3D = 1.08; // the height of the hero's picture in the solid world, in tiles
const reach3d = () => Math.max(8.5, Math.min(15, (vw / vh) * 10.5));
/** The solid world, drawn to the page. In a fight the camera drops low and the figures step out of it. */
/** Coming to a new place, the camera starts close to the hero and draws back. */
function arriving(now: number, x = 0, z = 0, across = 9): Mood | undefined {
  const town = game.s.town && townPlan() ? game.townDef : null;
  if (town) { // near the edge of town the camera leans inward, so that less of the picture is spent on the trees outside
    const { w, h } = town.map, lean = (at: number, size: number, room: number, most: number) => Math.max(-most, Math.min(most, Math.max(room, Math.min(size - 1 - room, at)) - at)), out = { x: lean(x, w, across * 0.5, across * 0.27), y: 0, z: lean(z, h, 5, 2), near: 1, pitch: 0, yaw: 0, roll: 0 };
    if (glance && !glance.go && stepAt <= curtain + 50 && land3d!.ready < 1 && now - curtain < 2200) glance.t = now; // wait for the ground to be laid
    if (glance && !calm) { // on walking in, it first takes in the hero and the nearest shop together, then comes down to the hero
      if (!glance.go) { if (stepAt > curtain + 50) { glance.go = now; glance.long = 650; } else if (now - glance.t > 1100) glance.go = now; }
      const q = glance.go ? Math.min(1, (now - glance.go) / glance.long) : 0, k = 1 - q * q * (3 - 2 * q), far = (v: { kx: number; ky: number }) => Math.hypot(v.kx - x, v.ky - z), to = town.shops.length ? town.shops.reduce((a, b) => (far(b) < far(a) ? b : a)) : { kx: w / 2, ky: h / 2 };
      const need = Math.max((Math.abs(to.kx - x) + 5) / across, (Math.abs(to.ky - z) * 0.8 + 5) / ((across * vh) / vw)), both = need < 2.2; // too far apart for one picture: begin at the shop and travel back to the hero
      const sway = both ? 0.5 : 1; out.x += ((to.kx - x) * sway - out.x) * k; out.z += ((to.ky - z) * sway - out.z) * k; out.near = both ? 1 + (Math.max(1.35, need) - 1) * k : 1.25 + Math.sin(Math.PI * k) * 0.55 - 0.25 * (1 - k); if (!both && glance.long === 1300) glance.long = 2000; if (q >= 1) glance = null;
    }
    return { cam: out };
  }
  if (voyage && game.s.riding === 2) { const k = voyage.close(now), sway = Math.sin(now / 2600) * 0.06; return { cam: { x: voyage.dx * 0.7 * k, y: 1.15 * k, z: voyage.dy * 0.7 * k, near: 1 - 0.36 * k, pitch: -0.3 * k, yaw: ((voyage.dx ? -voyage.dx * 0.55 : 0.4) + sway) * k, roll: 0 } }; } // the camera comes down to the boat for the crossing
  const l = waking || crate.up ? 0 : (now - landfall) / 3200; if (!calm && l >= 0 && l < 1) { const k = 1 - l * l * (3 - 2 * l), s = waking || crate.up ? { x: 0, z: 0, near: 1 } : slide; return { cam: { x: (s.x * Math.cos(CLOSE.yaw) + s.z * Math.sin(CLOSE.yaw)) * k, y: 0, z: (s.z * Math.cos(CLOSE.yaw) - s.x * Math.sin(CLOSE.yaw)) * k, near: 1 + (CLOSE.near * s.near - 1) * k, pitch: CLOSE.pitch * k, yaw: CLOSE.yaw * k, roll: 0 } }; } // the opening leaves the camera low and close, and it draws back to its usual place
  const q = (now - curtain) / 1100; if (calm || q >= 1 || q < 0) return; const k = (1 - q) ** 3; return { cam: { x: 0, y: 0, z: 0, near: 1 - k * 0.3, pitch: -k * 0.1, yaw: 0, roll: 0 } };
}
/** Nothing should lie over the hero: not the name and the task above, nor the last message, the buttons, a tip or a talk below. Where one of them would, the picture moves up or down, and well clear of the shade under the name. The answer is a part of its height. */
let nudge = 0, wish = 0, felt = 0, eased = 0, idle = 0, lifted = 0;
function clearOf(now: number): number {
  if (now - felt > 150 && !glance && now - curtain > 60) {
    felt = now; const v = view.getBoundingClientRect(), w = land3d!, [u, foot] = w.spot(cam.x + 0.5, cam.y + 0.9), [, head] = w.spot(cam.x + 0.5, cam.y + 0.6, 1.2), x = v.left + u * v.width, half = v.width / reach3d() * 0.45, y1 = head + lifted, y2 = foot + lifted, gap = 7 / v.height; let top = 0, low = 1;
    for (const e of document.querySelectorAll('#place > *, #last, #deeds > *, #talk, #coach')) { const b = e.getBoundingClientRect(); if (b.height < 5 || b.right < x - half || b.left > x + half || b.bottom <= v.top || b.top >= v.bottom) continue; const a = (b.top - v.top) / v.height, z = (b.bottom - v.top) / v.height; if ((a + z) / 2 < 0.42) top = Math.max(top, z + (e.parentElement?.id === 'place' ? gap * 6 : gap)); else low = Math.min(low, a - gap); }
    const up = Math.max(0, y2 - low), down = Math.max(0, top - y1), to = Math.max(-0.25, Math.min(0.3, up && down ? (y1 + y2 - top - low) / 2 : up ? Math.min(up, Math.max(0, y1 - top)) || up / 2 : -Math.min(down, Math.max(0, low - y2)))); if (to) idle = now; if (to || now - idle > 1500) wish = to;
  }
  const k = calm ? 1 : Math.min(1, (now - eased) / 260); eased = now; nudge += (wish - nudge) * k; if (Math.abs(wish - nudge) < 0.001) nudge = wish; return nudge;
}
/** What you have just got off stands at your side, not on top of you. */
const beside = (p: { x: number; y: number }) => (!game.s.riding && p.x === game.s.x && p.y === game.s.y ? 0.5 : 0);
/** Out on the open sea in the boat, which is then a real one under a sail. Along the coast it is the small picture of the map. */
const aboard = () => game.s.riding === 2 && !game.s.town && (!!voyage || !!game.s.sea);
function diorama(now: number, fight: boolean, moving: boolean, extra: Figure3D[] = [], [mx, my] = [cam.x, cam.y], hear = 0, mood?: Mood) {
  const s = game.s, w = land3d!, figures: Figure3D[] = [...extra], hot = calm || !brawl ? now - (flash.hero ?? -999) < 90 : brawl.hot('hero', now), isle = sheet(art.isle, fineOf()) as HTMLCanvasElement, walk = moving ? (stepNo % 2) * 2 + (((now - stepAt) / (STEP / 2)) | 0) % 2 : 0;
  if (!fight && !s.town) s.parked.forEach((p, i) => { if (p && (p.land ?? 0) === s.land) figures.push({ img: isle, t: RIDE[i].side[0], x: p.x + beside(p), y: p.y }); });
  if (!fight) {
    if (aboard()) figures.push({ img: armed(fineOf()) as HTMLCanvasElement, t: s.dir === 2 ? 9 : s.dir === 0 ? 14 : 3, x: cam.x - DIRS[s.dir][0] * 0.35, y: cam.y - DIRS[s.dir][1] * 0.35, flip: s.dir === 3, size: 0.95, high: 0.34 + (calm ? 0 : Math.sin(now / 588) * 0.035) });
    else if (s.riding) { const r = RIDE[s.riding], set = s.dir === 0 ? r.up : s.dir === 2 ? r.down : r.side; figures.push({ img: hot ? white(art.isle, fineOf()) : isle, t: set[moving || (s.riding < 3 && !calm) ? ((now / 180) | 0) % set.length : 0], x: cam.x, y: cam.y, flip: s.dir === 3, size: 1.3, high: s.riding === 1 ? 1.1 + (calm ? 0 : Math.sin(now / 400) * 0.1) : s.riding === 2 && !calm ? Math.sin(now / 520) * 0.03 - 0.04 : 0 }); }
    else figures.push({ img: hot ? white(art.hero, fineOf()) : armed(fineOf()) as HTMLCanvasElement, t: s.dir === 2 ? 8 + (moving ? walk : 1) : s.dir === 0 ? 13 + (moving ? walk : 1) : moving ? walk : 3, x: cam.x, y: cam.y, flip: s.dir === 3, ...shoved('hero', cam.x, cam.y, now) });
  }
  const across = reach3d(), raise = fight ? 0 : clearOf(now); pen.imageSmoothingEnabled = true; lifted = fight ? 0 : raise * (1 - hear) + (hear && hear * hidden() - (hear * (vw < vh * 1.1 ? 0.07 : 0)));
  pen.drawImage(w.draw({ x: mx, y: my, w: vw, h: vh, across: fight ? across * 0.62 : roomed(s.town?.id) ? across * (0.92 + hear * 0.16) : across, lift: lifted, pitch: fight ? 0.42 : s.town ? (roomed(s.town.id) ? 0.96 : 0.84) : 0.68, halls: s.town && !fight ? halls() : null, town: s.town && !fight && townPlan() ? { plan: townPlan()!, art: () => ({ stuff: once('stufftown', () => readStuff(art.town, true)), big: once('flat', () => triple(art.town)) }) } : null, rooms: s.town && roomed(s.town.id) && !fight ? { id: s.town.id, cell: (x, z) => game.cell(x, z), folk: s.town.people, flags: s.town.flags ?? {}, sight: sightOf(game), veil: !Q.holds(s.quest, Q.AMULET), grid: game.townDef!.map, doors: game.townDef!.doors ?? [], open: s.town.open ?? [], chests: s.quest.chests, orb: !Q.holds(s.quest, Q.ORB), vision, mage: actor('mesron', 'arms') ?? { img: inRed(), t: 82 } } : null, clearing: fight ? 3.6 : 0, air: siege.sky(climate.now(calm), !!usurper(), now, calm), time: calm ? 40 : now / 1000, figures, vessel: !fight && aboard() ? { x: mx, y: my, dx: DIRS[s.dir][0], dy: DIRS[s.dir][1] } : null, hurry: now - curtain < 60 || !w.ready, moving, mood: mood ?? (fight ? undefined : arriving(now, mx, my, across)) }), 0, 0, vw, vh); pen.imageSmoothingEnabled = false;
}
const hero3d = (wide: number) => Math.min(wide * 0.21, (wide * vh) / vw * 0.25), foe3d = (wide: number, n: number, kind: number) => Math.min(hero3d(wide) * (BULK[kind] ?? 1), wide * (n > 2 ? 0.25 : 0.32));
/** Where each foe stands, in tiles from the middle of the clearing: a front row of up to three, then a second behind. */
function place3d(i: number, n: number, wide: number): [number, number] { const row = i >= 3 ? 1 : 0, cols = Math.min(3, n); return [wide * (n === 1 ? 0.2 : n === 2 ? 0.02 + i * 0.3 : -0.09 + (i % 3) * (0.42 / (cols - 1)) + row * 0.1), row ? -1.5 : (i % 2) * 0.35 - 0.1]; }
/** The level ground a 3D fight is staged on. In a town, or where the story says so, it has a place of its own. */
/** A foe drawn from the cast sheet instead of among the 32: its two poses, its height beside the hero, and how much bigger its square is than the figure in it. */
function guise(f: NonNullable<State['fight']>) {
  const own = f.boss?.figure, key = (typeof own === 'string' ? own : f.cast) as Beast | undefined ?? (f.boss ? undefined : FAR_KEYS[f.monster - 32]), a = key && actor(key); if (!a) return null; const b = actor(key, 'strike')!, c = fineOf();
  let k = shares.get(key + c); if (!k) { const d = a.img.getContext('2d')!.getImageData((a.t % 16) * c, (a.t >> 4) * c, c, c).data; let top = 0; while (top < c * c && d[top * 4 + 3] < 128) top++; k = Math.max(0.2, 1 - Math.floor(top / c) / c); shares.set(key + c, k); }
  return { img: a.img, t: [a.t, b.t === a.t ? actor(key, 'cast')!.t : b.t] as [number, number], over: 1 / k, high: a.size * k, burns: EMBERS[key] };
}
const shares = new Map<string, number>();
/** Which foes have eyes or a mouth that glow in the dark (Figure3D's burns). */
const EMBERS: Partial<Record<Beast, number>> = { mantray: 4, ghoul: 4, pincer: 4, jovine: 4, flicker: 4, gilgore: 4, mindscream: 5 };
function layout(f: NonNullable<State['fight']>): Layout {
  const w = solid()!, wide = reach3d() * 0.62, n = f.foes.length, set = f.set ?? (game.s.delve ? 'dungeon' : game.s.town ? (inCastle() ? 'throne' : 'dungeon') : undefined), [sx, sy] = set ? [0, 0] : w.stage(game.s.x, game.s.y, wide, game.s.riding === 2);
  const g = guise(f), foe = g ? Math.min(hero3d(wide) * g.high, wide * (n > 2 ? 0.25 : 0.32)) : foe3d(wide, n, f.monster); return { sx, sy, wide, set, guise: g, hero: hero3d(wide), foe, place: (i) => place3d(i, n, wide), floor: (x, z) => w.floor(x, z), aim: (x, y, z) => w.aim(x, y, z), heroSheet: clad(fineOf()), fists: fineOf() > 16 ? once(`fists${lookOf(game.s.hero)}-${fineOf()}`, () => fists(clad(fineOf()) as HTMLCanvasElement, fineOf(), lookOf(game.s.hero))) : undefined, hold: (t, front) => grasp(t, lookOf(game.s.hero), front), sheet: (k) => sheet(art[k], fineOf()), tall: vh / vw };
}
let arms: HTMLCanvasElement | null = null;
/** How much of the foot of the picture lies under the last message or the row of pages, in its own pixels. */
function footing() { const v = view.getBoundingClientRect(); let low = v.bottom; for (const id of ['last', 'bar']) { const b = $(id).getBoundingClientRect(); if (b.height > 4 && b.left < v.right - 9 && b.bottom > v.top && b.top < low) low = b.top; } return ((v.bottom - low) / v.height) * vh; }
/** One picture of a fight in the solid world; src/spectacle.ts decides what everyone is doing. */
function spectacle(now: number, f: NonNullable<State['fight']>) {
  const p = show(), lay = layout(f); if (p.fight !== f) p.begin(f, game.s.hero.weapon, lay); p.target = target; p.hp = game.s.hero.hp; const was = p.busy, knew = p.told, { figures, mood } = p.frame(now, lay, (arms ??= weaponSheet()), game.s.hero.weapon);
  diorama(now, true, p.busy, figures, [lay.sx, lay.sy], 0, mood); p.overlay(pen, vw, vh, px, devicePixelRatio || 1, f.boss && p.titled ? footing() : 0); if (stale || (was && !p.busy) || p.told !== knew) { stale = true; draw(); stale = false; }
}
function outdoors(now: number, hx: number, hy: number, moving: boolean) {
  const near = brush ? brush.foes(now).map((q): Figure3D => { const m = brush!.f.monster, pose = shifting(q, now), hit = struck(q, now), key = FAR_KEYS[m - 32], a = key && actor(key, pose ? 'strike' : '');
    return { img: hit ? (a ? castSheet(fineOf() as 48 | 96, true) : white(art.isle, fineOf())) : a ? a.img : sheet(art.isle, fineOf()) as HTMLCanvasElement, t: a ? a.t : m * 2 + 1 + pose, x: q.x, y: q.y, size: a ? a.size : 1.1 * (BULK[m] ?? 1), melt: q.gone || undefined, ...(brush!.f.frozen ? { tint: [0.5, 0.75, 1.3] as [number, number, number], wash: 0.5 } : null), ...shoved(q.i, q.x, q.y, now) }; }) : [];
  diorama(now, false, moving, near); const w = land3d!, at = (x: number, y: number, up = 0) => { const [u, v] = w.spot(x, y, up); return [u * vw, v * vh] as const; };
  if (brush) gauges(now, (x, y) => at(x + 0.5, y + 0.6, 1.2 * Math.max(1, BULK[brush!.f.monster] ?? 1)), (vw / reach3d()) * 1.05);
  if (voyage && game.s.riding === 2) { const { dx, dy } = voyage; w.fx.sparks(3, () => { const side = Math.random() < 0.5 ? -1 : 1, a = Math.random() * 0.5; return { x: hx + 0.5 - dx * (0.2 + a) + side * dy * 0.24, y: 0.06, z: hy + 0.78 - dy * (0.2 + a) + side * dx * 0.12, vx: -dx * 0.6 + side * dy * 0.7, vy: 0.25 + Math.random() * 0.5, vz: -dy * 0.6 + side * dx * 0.5, g: 1.6, drag: 1.1, life: 0.5 + Math.random() * 0.5, c0: [0.8, 0.9, 0.95], c1: [0.3, 0.42, 0.5], s0: 0.07, s1: 0.03 }; }); }
  if (path.length) { const [x, y] = path[path.length - 1]; pen.strokeStyle = '#fffa'; pen.lineWidth = Math.max(2, px / 24); pen.beginPath(); for (const [i, j] of [[0.14, 0.14], [0.86, 0.14], [0.86, 0.86], [0.14, 0.86]]) pen.lineTo(...at(x + i, y + j, 0.03)); pen.closePath(); pen.stroke(); }
  auras.length = 0; words(now, (f) => (f.who === 'hero' ? at(hx + 0.5, hy + 0.6, 1.25) : at((f.x ?? hx) + 0.5, (f.y ?? hy) + 0.5, 0.6)));
}
/** Elfron shares a picture with the mystics in the original, but he is "a stout man": the new art gives him the townsman's figure, in crimson. */
const ELFRON = 255;
/** Tomb creatures shift between their two poses. */
const stir = (p: Person, now: number) => (p.beast !== undefined && !calm && !game.s.town!.frozen && ((now / 460 + p.id * 0.37) | 0) % 2 ? 14 : 0);
const folk = () => (inCastle() && !drawn() ? art.castle : art.town);
/** A named person's own figure on the cast sheet, or null while it has not been drawn (or in the original look). */
function actor(who: Who | Beast, pose = '', c = fineOf()) { const f = drawn() && c > 16 ? figure(who, pose) : null; return f && { img: castSheet(c as 48 | 96), t: f.t, size: 1.08 * f.size }; }
/** Until Mesron has a figure of his own: the old mage, his blue robe turned to Mesron's orange-red. */
const inRed = () => { const c = fineOf(), src = sheet(art.town, c) as HTMLCanvasElement; return !drawn() ? src : once('inred' + c, () => { const o = document.createElement('canvas'); o.width = o.height = c * 16; const g = o.getContext('2d')!, x = 2 * c, y = 5 * c; g.drawImage(src, x, y, c, c, x, y, c, c); const d = g.getImageData(x, y, c, c), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 2] > a[i] * 1.15) { const v = Math.max(a[i + 1], a[i + 2]); a[i + 1] = v * 0.34; a[i + 2] = v * 0.12; a[i] = Math.min(255, v * 1.2); } g.putImageData(d, x, y); return o; }); };
const castSheet = (c: 48 | 96, lit_ = false) => once(`cast${c}${lit_}`, () => { const o = document.createElement('canvas'); o.width = o.height = c * 16; const g = o.getContext('2d')!; g.drawImage(players[c], 0, 0); if (lit_) { g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff6e0'; g.fillRect(0, 0, o.width, o.height); } return o; });
/** Somebody whose own figure has not been drawn yet, made up from another's: the usual figure, and one lit up for when they are hit. */
function understudy(who: Who): { img: HTMLCanvasElement; t: number; size: number } | null {
  const c = fineOf(), part = ({ sorcerer: ['mantor', 0.9, [0.35, 1.5, 1.15], 1.7], demon: ['hulk', 0.62, [1.5, 0.3, 0.26], 1.25], kelfar: ['elfron', 1.1, [1.25, 0.8, 0.5], 1.25], simon: [83, 1, [1.25, 0.9, 0.5], 1], fortguard: [80, 1, [0.78, 0.72, 1.5], 1], morle: [82, 1, [0.6, 0.8, 1.6], 1.1], holyone: [82, 1.15, [1.15, 0.95, 1.7], 1.35], priest: [82, 1, [0.5, 1.25, 0.75], 1.25], blindpriest: [82, 1, [1.15, 1.05, 0.9], 1.5], ghost: [82, 1, [0.75, 1.1, 1.6], 1.7] } as Partial<Record<Who, [Who | Beast | number, number, [number, number, number], number]>>)[who]; if (!part) return null;
  const [from, big, tint, lift_] = part, a = typeof from === 'number' ? null : actor(from), n = typeof from === 'number' ? from : a ? a.t : 80, src = a ? a.img : sheet(art.town, c);
  return { size: (a?.size ?? 1.08) * big, t: 0, img: once(`under${who}${c}`, () => { const o = document.createElement('canvas'); o.width = c * 2; o.height = c; const g = o.getContext('2d', { willReadFrequently: true })!; for (const i of [0, 1]) g.drawImage(src, (n % 16) * c, (n >> 4) * c, c, c, i * c, 0, c, c); const d = g.getImageData(0, 0, c * 2, c), p = d.data; for (let i = 0; i < p.length; i += 4) { if (((i / 4) % (c * 2)) >= c) { p[i] = 255; p[i + 1] = 246; p[i + 2] = 224; continue; } const l = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) * lift_; for (const k of [0, 1, 2]) p[i + k] = Math.min(255, (p[i + k] * 0.25 + l * 0.75) * tint[k]); } g.putImageData(d, 0, 0);
    if (who === 'kelfar') { let y = 0, x = 0; for (; y < c && !x; y++) for (let i = 0, n = 0, sum = 0; i < c; i++) { if (p[(y * c * 2 + i) * 4 + 3] > 128) { n++; sum += i; } if (i === c - 1 && n) x = Math.round(sum / n); } const u = c / 48, w = 5 * u; g.fillStyle = '#e8b23a'; g.fillRect(x - w, y - 1 * u, w * 2, 2.5 * u); for (const k of [-1, -0.33, 0.33, 1]) g.fillRect(x + k * (w - u) - u * 0.7, y - 3.2 * u, u * 1.4, 2.5 * u); g.fillStyle = '#c8242e'; g.fillRect(x - u * 0.6, y - 0.4 * u, u * 1.2, u * 1.2); }
    return o; }) };
}
/** Who a person on the map is, if they are somebody. */
const whoIs = (p: Person): Who | null => p.cast ?? (!inCastle() ? null : p.kind === 'guard' ? 'guard' : p.tile === 82 ? (p.y === 33 ? 'elfron' : 'maps') : null);
const castDark = (c: 48 | 96) => once('castdark' + c, () => silhouette(castSheet(c)));
/** The figure drawn for a person or a tomb creature, if there is one. A creature shows its other pose while it is close enough to bite. */
function own(p: Person, c = fineOf()) {
  if (p.beast === undefined) { const who = whoIs(p); return who && actor(who, '', c); }
  const s = game.s, near = Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) < 2 && !s.town!.frozen; return actor(TOMB_KEYS[p.beast], near && (calm || ((performance.now() / 460 + p.id * 0.37) | 0) % 2) ? 'strike' : '', c);
}
/** The sheet a person's figure is on, where they have none of their own: tomb creatures have only the original's. */
const folkOf = (p: Person) => (p.beast !== undefined ? art.tomb : folk());
const looks = (p: { tile: number; y: number; beast?: number }) => (drawn() && inCastle() && p.tile === 82 && p.y === 33 ? ELFRON : p.tile);
/** The cathedrals, whose guards wear violet, as the original's do. */
const sworn = (id: number) => TOWNS[id].kind === 'cathedral';
/** Tomb creatures in the solid world: their own figures where there are any, and until then the wild ones most like them. They lunge when a blow lands. */
const LIKE = [28, 13, 14, 24, 17, 18, 23, 21];
function prowler(p: Person, x: number, y: number, now: number, hit: boolean): Figure3D {
  const s = game.s, c = fineOf(), dx = s.x - p.x, dy = s.y - p.y, near = Math.abs(dx) + Math.abs(dy) === 1, bite = near && now - (flash.hero ?? -999) < 240, name = TOMB_KEYS[p.beast!], own = (bite ? actor(name, 'strike') : null) ?? actor(name), k = LIKE[p.beast!], up = calm || s.town!.frozen ? 0 : 1;
  return { img: own ? (hit ? castSheet(c as 48 | 96, true) : own.img) : hit ? white(art.isle, c) : (sheet(art.isle, c) as HTMLCanvasElement), t: own ? own.t : k * 2 + (bite ? 2 : 1), size: own ? own.size * 0.8 : 1.08 * (drawn() ? BULK[k] : 1), x: x + (bite ? dx * 0.3 : 0), y: y + (bite ? dy * 0.3 : 0), flip: dx < 0, high: up * Math.abs(Math.sin(now / 260 + p.id)) * 0.05 };
}
/** What glows on somebody: the candle, the eyes and the green fire. The numbers are Figure3D's `burns`. */
const BURNS: Partial<Record<Who, number>> = { blindpriest: 1, demon: 1, mantor: 1, sorcerer: 2, ghost: 3 };
/** The demons and sorcerers of the Conclave change their stance when they strike at the hero. */
function attitude(p: Person, who: Who, now: number): string {
  if (who !== 'demon' && who !== 'sorcerer') return ''; const s = game.s, d = Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)), struck = now - Math.max(flash.hero ?? -999, zapped); if (s.town!.frozen) return '';
  return who === 'demon' ? (d < 2 && struck < 420 ? 'strike' : '') : d < 14 && struck < 600 ? 'cast' : '';
}
/** Townsfolk in clothes of their own: the same figures with the cloth, hair and skin dyed. Guards wear their town's colours. */
function dressed(kind: Person['kind'], id: number): HTMLCanvasElement {
  const town = game.s.town!.id, shop = kind === 'keeper' && game.townDef?.shops.find((q) => q.ky * 100 + q.kx === id), trade = shop ? keeperOf(shop) : null, own = trade && TRADE_DRESS[trade], n = kind === 'guard' ? 0 : (id * 7 + ((id / 100) | 0) * 3) % 12, c = fineOf(); if (!drawn()) return sheet(art.town, c) as HTMLCanvasElement;
  return once(`dress${kind}${own ? trade : kind === 'guard' ? town : n}-${c}`, () => {
    const src = sheet(art.town, c), out = document.createElement('canvas'); out.width = out.height = 16 * c; const g = out.getContext('2d', { willReadFrequently: true })!; for (const t of [80, 81, 82, 83]) g.drawImage(src, (t % 16) * c, (t >> 4) * c, c, c, (t % 16) * c, (t >> 4) * c, c, c);
    const d = g.getImageData(0, 5 * c, 16 * c, c), a = d.data, robe = trade === 'magic' /* the figure in a hooded robe */, base = robe ? 212 : { guard: 172, keeper: 2, folk: 105, beast: 105 }[kind], tight = kind === 'keeper' && !robe, want = own ? own.hue : kind === 'guard' ? (sworn(town) ? 262 : styleOf(town).livery) : [105, 2, 212, 32, 285, 172, 48, 335, 235, 140, 18, 262][n], hair = own || kind === 'guard' ? null : [null, [0.42, 0.34, 0.32], [0.62, 0.45, 0.42], [1.02, 0.62, 0.5], null, [0.3, 0.28, 0.34], [0.82, 1, 2.6], [0.5, 0.38, 0.36]][(n * 5 + 1) % 8], skin = own ? own.skin : [1, 0.74, 0.9, 0.82, 1, 0.64][n % 6], lum = own ? own.lum : 1, dull = own ? own.sat : kind === 'folk' && n % 3 === 1 ? 0.55 : 0.88;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue; const y = Math.floor(i / 4 / (16 * c)) / c, r = a[i] / 255, gr = a[i + 1] / 255, b = a[i + 2] / 255, hi = Math.max(r, gr, b), lo = Math.min(r, gr, b), s = hi ? (hi - lo) / hi : 0; if (s < 0.2 || hi < 0.13) continue;
      let h = hi === r ? ((gr - b) / (hi - lo)) * 60 : hi === gr ? 120 + ((b - r) / (hi - lo)) * 60 : 240 + ((r - gr) / (hi - lo)) * 60; if (h < 0) h += 360; const off = Math.abs(((h - base + 540) % 360) - 180);
      if (off < (tight ? 9 : 40) && s > (tight ? 0.62 : 0.3) && (!tight || y > 0.3)) { const H = (((want + (h - base) * 0.6) % 360) + 360) % 360, S = s * dull, f = (k: number) => { const q = (k + H / 60) % 6; return Math.min(1, lum * (hi - hi * S * Math.max(0, Math.min(q, 4 - q, 1)))); }; a[i] = f(5) * 255; a[i + 1] = f(3) * 255; a[i + 2] = f(1) * 255; }
      else if (kind !== 'guard' && h > 14 && h < 52 && y < 0.45) { if (s > 0.74 || y < 0.14) { if (own?.hair) for (const k of [0, 1, 2]) a[i + k] = hi * 255 * own.hair[k]; else if (hair) { a[i] *= hair[0]; a[i + 1] *= hair[1]; a[i + 2] = Math.min(255, a[i + 2] * hair[2]); } } else { a[i] *= skin; a[i + 1] *= skin * 0.97; a[i + 2] *= skin * 0.95; } }
      else if (kind !== 'guard' && h > 14 && h < 40 && s < 0.74 && hi > 0.6) { a[i] *= skin; a[i + 1] *= skin * 0.97; a[i + 2] *= skin * 0.95; }
    }
    g.putImageData(d, 0, 5 * c); return out;
  });
}
/** The castle's rooms and the towns, with everyone near enough to see. */
function indoors(now: number, hx: number, hy: number, moving: boolean) {
  const s = game.s, all: Figure3D[] = [], v = s.town!, img = sheet(art.town, fineOf()) as HTMLCanvasElement, wide = reach3d() / 2 + 2, seen = (x: number, y: number) => Math.abs(x - hx) < wide && y > hy - 13 && y < hy + 8;
  const shut = (x: number, y: number) => !!townPlan() && !!land3d!.town && land3d!.town.plan.id === v.id && land3d!.town.hides(x, y), shy = !!townPlan();
  if (shy && land3d?.town?.plan === townPlan()) for (const b of land3d!.town!.bones) if (seen(b.x, b.z) && !shut(b.x, b.z)) all.push({ img, t: 91, shy, x: b.x, y: b.z, size: 0.9, flip: (b.x + b.z) % 2 === 0 });
  const lord = usurper(); if (lord) siege.smoulder(land3d!.fx, (x, z) => land3d!.floor(x, z), lord, now, calm);
  for (const b of v.bodies) if (seen(b.x, b.y) && !shut(b.x, b.y)) all.push({ img, t: 91, shy, x: b.x, y: b.y, size: 0.9 });
  for (const p of v.people) {
    const w = (tween[p.id] ??= { x: p.x, y: p.y }); w.x += (p.x - w.x) * (calm ? 1 : 0.2); w.y += (p.y - w.y) * (calm ? 1 : 0.2); if (Math.abs(w.x - p.x) + Math.abs(w.y - p.y) < 0.02) { w.x = p.x; w.y = p.y; } if (!seen(w.x, w.y) || shut(w.x, w.y) || murk(p.x, p.y) > 0) continue;
    const hit = calm || !brawl ? now - (flash['p' + p.id] ?? -999) < 90 : brawl.hot(p.id, now); if (p.beast !== undefined) { all.push({ ...prowler(p, w.x, w.y, now, hit), ...shoved(p.id, w.x, w.y, now) }); continue; } const who = whoIs(p), b = who && !actor(who) ? understudy(who) : null, a = b ? { ...b, t: hit ? 1 : 0 } : who && actor(who, attitude(p, who, now)), idle = shy && !v.hostile && p.kind !== 'guard' && !calm; all.push({ img: b ? b.img : hit ? (a ? castSheet(fineOf() as 48 | 96, true) : white(art.town, fineOf())) : a ? a.img : shy || (p.kind === 'guard' && sworn(v.id)) ? dressed(p.kind, p.id) : img, t: a ? a.t : looks(p), size: a ? a.size : undefined, burns: who && !hit ? BURNS[who] : undefined, ...(lord && (p === lord || p.kind === 'guard') ? { rim: (p === lord ? [0.75, 0.2, 1.2] : [0.3, 0.06, 0.5]) as [number, number, number] } : null), shy, flip: idle && Math.sin(now / 2900 + p.id * 1.7) > 0.55, x: w.x, y: w.y, high: v.hostile && p.kind === 'guard' && !calm ? Math.abs(Math.sin(now / 130 + p.id)) * 0.06 : 0, ...shoved(p.id, w.x, w.y, now) });
  }
  if (sworn(v.id)) { const k = actor('holyone') ?? understudy('holyone')!, m = game.townDef!.map, i = m.cells.indexOf(72), x = (i % m.w) + 0.5, y = Math.floor(i / m.w) + 0.3; if (seen(x, y)) all.push({ img: k.img, t: k.t, size: k.size * 1.3, x, y, high: 0.26 + (calm ? 0 : Math.sin(now / 1400) * 0.025) }); }
  if (v.id === 28) { const k = actor('kelfar') ?? understudy('kelfar')!; if (seen(16.5, 9)) all.push({ img: k.img, t: k.t, size: k.size, x: 16.5, y: 8.45, high: 0.42 }); }
  if (v.id === 31) { const k = actor('morle') ?? understudy('morle')!; if (seen(22.5, 26)) all.push({ img: k.img, t: k.t, size: k.size, x: 22.5, y: 25.4, flip: true }); }
  if (shy) for (const q of land3d?.town?.plan.id === v.id ? land3d!.town!.herd : []) if (seen(q.x, q.z)) all.push({ img: sheet(art.isle, fineOf()) as HTMLCanvasElement, t: RIDE[3 + q.k].side[!calm && Math.sin(now / 900 + q.r * 40) > 0.8 ? 1 : 0], x: q.x, y: q.z, size: 1.12, shy: true, flip: Math.sin((calm ? 0 : now / 5200) + q.r * 20) > 0 });
  if (shy) for (const c of land3d?.town?.critters(calm ? 40 : now / 1000, hx + 0.5, hy + 0.5) ?? []) all.push({ img: creatures(), t: c.kind, x: c.x, y: c.y, flip: c.flip, high: c.high, size: c.size, shy: true });
  const q = vision * vision * (3 - 2 * vision), pool = [40.5, 33.4]; // while Mesron speaks, look at him over the top of his words
  diorama(now, false, moving, all, [hx + (pool[0] - hx) * q, hy + (pool[1] - hy) * q], q); const w = land3d!, at = (x: number, y: number, up = 0) => { const [a, b] = w.spot(x, y, up); return [a * vw, b * vh] as const; }, square = (x: number, y: number, m: number) => { pen.beginPath(); for (const [i, j] of [[m, m], [1 - m, m], [1 - m, 1 - m], [m, 1 - m]]) pen.lineTo(...at(x + i, y + j, 0.02)); pen.closePath(); pen.stroke(); }, unit = (vw / reach3d()) * 1.05;
  if (path.length) { pen.strokeStyle = '#fffa'; pen.lineWidth = Math.max(2, px / 24); square(...path[path.length - 1], 0.14); }
  const aim = v.hostile && game.targets()[0]; if (aim) { pen.strokeStyle = '#edb84f'; pen.lineWidth = Math.max(2, px / 20); square(aim.p.x, aim.p.y, 0.04); }
  for (const p of v.people) if (p.kind === 'folk' && unheard(game.s, p.id) && seen(p.x, p.y) && !shut(p.x, p.y)) { const q = tween[p.id] ?? p; balloon(pen, ...at(q.x + 0.5, q.y + 0.6, 1.1), unit); }
  for (const p of v.people) if (p.hp < p.max && seen(p.x, p.y) && !shut(p.x, p.y) && !murk(p.x, p.y)) { const q = tween[p.id] ?? p, [x, y] = at(q.x + 0.5, q.y + 0.6, 1.12); pen.fillStyle = '#000a'; pen.fillRect(x - unit * 0.4, y, unit * 0.8, unit * 0.09); pen.fillStyle = '#ff7a5c'; pen.fillRect(x - unit * 0.4, y, (unit * 0.8 * p.hp) / p.max, unit * 0.09); }
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i], q = (now - b.t) / 220; if (q >= 1) { bolts.splice(i, 1); continue; } if (b.spell >= 0 && !calm) continue; const [x, y] = at(b.x0 + (b.x1 - b.x0) * q + 0.5, b.y0 + (b.y1 - b.y0) * q + 0.6, 0.5), up = b.x0 === b.x1; pen.drawImage(art.hero, (b.spell < 0 ? (up ? 27 : 28) : (b.spell ? 19 : 22) + (((now / 60) | 0) % 3)) * 16, 0, 16, 16, x - unit / 2, y - unit / 2, unit, unit); }
  { const q = (now - zapped) / 420; if (q >= 0 && q < 1) { const g = pen.createRadialGradient(vw / 2, vh / 2, Math.min(vw, vh) * 0.18, vw / 2, vh / 2, Math.max(vw, vh) * 0.62); g.addColorStop(0, '#b03cff00'); g.addColorStop(1, `rgba(190,40,255,${0.55 * (1 - q)})`); pen.fillStyle = g; pen.fillRect(0, 0, vw, vh); if (!calm) { const [x, y] = at(hx + 0.5, hy + 0.6, 0.9); pen.strokeStyle = `rgba(236,190,255,${1 - q})`; pen.lineWidth = Math.max(2, px / 14); for (let k = 0; k < 3; k++) { pen.beginPath(); pen.moveTo(x + Math.sin(k * 2.1 + ((now / 70) | 0)) * unit * 3, 0); for (let n = 1; n <= 6; n++) pen.lineTo(x + Math.sin(k * 5 + n * 3.7 + ((now / 70) | 0) * 1.3) * unit * (1 - n / 6) * 1.1, (y * n) / 6); pen.stroke(); } } } }
  auras.length = 0; words(now, (f) => (f.who === 'hero' ? at(hx + 0.5, hy + 0.6, 1.25) : at((f.x ?? hx) + 0.5, (f.y ?? hy) + 0.5, 1.1)));
}
/** Which square a tap in the castle means: a person or a chest if one is under the finger, or else the floor. */
function touched(u: number, v: number): [number, number] {
  const w = land3d!, s = game.s, unit = 1.05 / reach3d(), m = game.townDef!.map; let best = 1, at: [number, number] | null = null;
  const try_ = (x: number, y: number, up: number, rx: number, ry: number, to: [number, number]) => { const [a, b] = w.spot(x, y, up), d = Math.max(Math.abs(a - u) / (unit * rx), (Math.abs(b - v) * vh) / vw / (unit * ry)); if (d < best) { best = d; at = to; } };
  const below = game.townDef!.kind === 'tomb'; for (const p of s.town!.people) if (!murk(p.x, p.y)) try_(p.x + 0.5, p.y + 0.6, 0.5, 0.42, 0.55, [p.x, p.y]); const [fx, fy] = w.pick(u, v);
  if (!at) for (let y = Math.floor(fy) - 1; y <= fy + 2; y++) for (let x = Math.floor(fx) - 1; x <= fx + 1; x++) if (inside(m, x, y)) { const t = game.cell(x, y); if ((t >= 74 && t <= 77) || (below && t >= 29 && t <= 32)) try_(x + 0.5, y + 0.55, 0.3, 0.5, 0.42, [x, y]); }
  return at ?? [fx, fy];
}
/** Which square a tap on the open land means: that of a foe, a mount or the hero if one is under the finger, or else the building or the ground. They stand up, so most of each picture lies over the squares behind it. */
function trodden(u: number, v: number): [number, number] {
  const w = land3d!, s = game.s, unit = 1.05 / reach3d(); let best = 1, at: [number, number] | null = null;
  const try_ = (x: number, y: number, k: number, to: [number, number]) => { const [a, b] = w.spot(x + 0.5, y + 0.6, 0.5 * k), d = Math.max(Math.abs(a - u) / (unit * 0.45 * k), (Math.abs(b - v) * vh) / vw / (unit * 0.55 * k)); if (d < best) { best = d; at = to; } };
  if (brush && s.fight) { const k = Math.max(1, BULK[s.fight.monster] ?? 1); for (const q of brush.foes(performance.now())) if (q.hp > 0) try_(q.x, q.y, k, [q.x, q.y]); }
  else { try_(s.x, s.y, 1, [s.x, s.y]); for (const p of s.parked) if (p && (p.land ?? 0) === s.land) try_(p.x + beside(p), p.y, 1, [p.x, p.y]); }
  return at ?? w.pick(u, v);
}
/** The castle's bright original colours, brought down to sit with the redrawn figures. */
function calmed(c: HTMLCanvasElement) {
  const g = c.getContext('2d', { willReadFrequently: true })!, d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) { const l = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11, blue = a[i + 2] > a[i], k = 0.6; a[i] = (l + (a[i] - l) * k) * 0.86; a[i + 1] = (l + (a[i + 1] - l) * k) * (blue ? 0.78 : 0.8); a[i + 2] = (l + (a[i + 2] - l) * k) * (blue ? 0.92 : 0.8); }
  g.putImageData(d, 0, 0); return c;
}
let painter: Painter | null = null;
/** Lay down the redrawn squares. Any not painted yet show the original tiles for a moment. */
function paint(l: Lamp, x0: number, y0: number, cols: number, rows: number, id: number, m: typeof ISLE, img: HTMLImageElement, stuff: HTMLCanvasElement, cell: (x: number, y: number) => number, now: number) {
  painter ??= new Painter(once('stuffisle', () => readStuff(art.isle, false)), once('stufftown', () => readStuff(art.town, true)), once('flat', () => triple(art.town)));
  const until = performance.now() + (now - curtain < 60 ? 160 : 9), raw = once('raw' + nameOf(img), () => triple(img)), midX = x0 + cols / 2, midY = y0 + rows / 2, todo: [number, number][] = [];
  for (let j = Math.floor(y0 / SPAN); j * SPAN < y0 + rows; j++) for (let i = Math.floor(x0 / SPAN); i * SPAN < x0 + cols; i++) todo.push([i, j]);
  const off = ([i, j]: [number, number]) => Math.hypot((i + 0.5) * SPAN - midX, (j + 0.5) * SPAN - midY); todo.sort((a, b) => off(a) - off(b));
  for (const [i, j] of todo) {
    const s = painter.get(id, i, j, until, m, cell), X = (i * SPAN - x0) * A, Y = (j * SPAN - y0) * A; if (s) { l.pen.drawImage(s.col, X, Y); l.mark.drawImage(s.mat, X, Y); continue; }
    for (let b = 0; b < SPAN; b++) for (let a = 0; a < SPAN; a++) { const c = cell(i * SPAN + a, j * SPAN + b); l.pen.drawImage(raw, (c % 16) * A, (c >> 4) * A, A, A, X + a * A, Y + b * A, A, A); if (id <= 0 && c >= 87 && c <= 92) l.mark.drawImage(stuff, (c % 16) * 16, (c >> 4) * 16, 16, 16, X + a * A, Y + b * A, A, A); }
  }
}
/** A short fade when the scene changes. */
let dimmed = 0, shut = 0, unbuilt = false; const darkness = () => (pale ? '232,240,255' : '14,5,6'); // the last curtain that has been let down, and when
function veil(now: number) {
  if (voyage) { const k = voyage.dark(now); if (k > 0) { pen.fillStyle = `rgba(5,6,16,${k})`; pen.fillRect(0, 0, vw, vh); } return; }
  if (unbuilt) { unbuilt = now - shut < 4000 && !!solid() && land3d!.ready < 0.8; dimmed = curtain = performance.now(); } // it begins to lift only when the place is there to be seen
  const q = (now - curtain) / hushed; if (lit() && !calm && q < 1) { pen.fillStyle = `rgba(${darkness()},${1 - Math.max(0, q)})`; pen.fillRect(0, 0, vw, vh); }
}
function rings(now: number, x: number, y: number, unit: number) {
  for (let i = auras.length - 1; i >= 0; i--) {
    const a = auras[i], q = (now - a.t) / 800; if (q >= 1) { auras.splice(i, 1); continue; } pen.save(); pen.globalCompositeOperation = 'lighter';
    for (let k = 0; k < (a.spell === 2 ? 4 : 2); k++) { const r = q * 1.3 - k * 0.12; if (r <= 0) continue; pen.globalAlpha = Math.max(0, 1 - q) * 0.8; pen.strokeStyle = a.spell === 2 ? '#c9a2ff' : '#8fc4ff'; pen.lineWidth = Math.max(2, unit * 0.09); pen.beginPath(); pen.ellipse(x, y, r * vw * 0.75, r * vw * 0.75 * 0.62, 0, 0, 7); pen.stroke(); } pen.restore();
  }
}
const spread = (n: number) => (Math.random() - 0.5) * 2 * n;
const EMBER = ['#fff1b0', '#ffc23d', '#ff7a1f', '#e0341a'], FROST = ['#ffffff', '#bfe0ff', '#6fa8ff'], any = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0];
/** Sparks, embers and crumbling foes for things that just happened. */
function dazzle(e: Game['events'][number], now: number) {
  if (e.e === 'aura') auras.push({ t: now, spell: e.spell }); if (calm) return;
  if (e.e === 'hitPerson' && e.amount) motes.add(12, () => ({ x: e.x * 16 + 8, y: e.y * 16 + 6, vx: spread(55), vy: -20 + spread(40), g: 160, life: 420, color: any(['#ffd257', '#ff8a4c', '#fff1c4']), add: true }));
  if (e.e === 'hurt' && !game.s.fight) motes.add(10, () => ({ x: game.s.x * 16 + 8, y: game.s.y * 16 + 6, vx: spread(45), vy: -15 + spread(35), g: 170, life: 380, color: any(['#ff5a3c', '#c42a1e']) }));
  if (e.e === 'bolt' && e.spell >= 0) { const s = game.s, long = 220; motes.add(46, (i) => { const q = i / 46; return { x: (s.x + (e.tx - s.x) * q) * 16 + 8 + spread(2), y: (s.y + (e.ty - s.y) * q) * 16 + 8 + spread(2), vx: spread(12), vy: spread(12) - 6, born: now + q * long, life: 420, color: any(e.spell ? EMBER : FROST), add: true, size: Math.random() < 0.3 ? 2 : 1 }; }); }
  if (!stand) return; const st = stand, k = 16 / st.big;
  if (e.e === 'hitFoe') {
    const f = game.s.fight ?? fading?.f, [x, y] = st.spot(e.i), dead = !f || !f.foes[e.i] || f.foes[e.i].hp <= 0;
    if (dead) crumble(x * k, y * k, st.monster * 2 + 1, now); else sparks.add(16, () => ({ x: x * k + 8 + spread(3), y: y * k + 8 + spread(3), vx: 10 + spread(45), vy: -12 + spread(38), g: 120, life: 420, color: any(['#fff1c4', '#ffd257', '#ff9a4c']), add: true }));
  }
  if (e.e === 'spellFoe') {
    const [tx, ty] = st.spot(e.i), ax = (st.hx + st.hb) * k, ay = (st.hy + st.hb / 2) * k, bx = tx * k + 8, by = ty * k + 8;
    sparks.add(60, (i) => { const q = i / 60; return { x: ax + (bx - ax) * q, y: ay + (by - ay) * q + spread(1.5), vx: spread(9), vy: spread(9) - 4, born: now + q * 250, life: 430, color: any(e.spell ? EMBER : FROST), add: true, size: Math.random() < 0.4 ? 1.6 : 0.8 }; });
    sparks.add(e.spell ? 70 : 34, () => { const a = Math.random() * 6.3, v = Math.random() * (e.spell ? 46 : 32); return { x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, born: now + 250, life: 560, drag: 2, color: any(e.spell ? EMBER : FROST), add: true, size: Math.random() < 0.4 ? 1.8 : 1 }; });
  }
}
function crumble(x: number, y: number, t: number, now: number) {
  const d = once('read' + t, () => { const c = document.createElement('canvas'); c.width = c.height = 16; c.getContext('2d', { willReadFrequently: true })!.drawImage(art.isle, (t % 16) * 16, (t >> 4) * 16, 16, 16, 0, 0, 16, 16); return c; }).getContext('2d')!.getImageData(0, 0, 16, 16).data;
  const dots: number[] = []; for (let i = 0; i < 256; i++) if (d[i * 4 + 3]) dots.push(i);
  sparks.add(dots.length, (n) => { const i = dots[n], px = i % 16, py = i >> 4; return { x: x + px, y: y + py, vx: 6 + (px - 8) * 1.6 + spread(9), vy: -8 + spread(12), g: 34, born: now + py * 9 + Math.random() * 90, life: 380 + Math.random() * 260, color: `rgb(${d[i * 4]},${d[i * 4 + 1]},${d[i * 4 + 2]})` }; }, now);
}
function footfall(x: number, y: number) {
  const s = game.s, wet = s.riding === 2, d = game.townDef; if (s.riding === 1 || (d && !wet && (!climate.raining || (!d.ruined && (d.kind || ['floor', 'sign', 'counter', 'person', 'pillar'].includes(townLook(game.cell(x, y)))))))) return; // it is dry indoors
  motes.add(wet ? 7 : 3, () => ({ x: x * 16 + 8 + spread(5), y: y * 16 + 14 + spread(1), vx: spread(wet ? 16 : 7), vy: -4 - Math.random() * 7, g: 20, life: wet ? 620 : 380, color: wet || climate.raining ? '#cfe6ee' : any(['#b99a72', '#a98a63']) }));
}
let puff = 0;
/** Chimney smoke over the towns on the map. */
function smoulder(now: number) {
  if (game.s.town || now - puff < 210) return; puff = now;
  for (const e of ENTRANCES) if (e.id <= 12 && Math.abs(e.x - cam.x) < 14 && Math.abs(e.y - cam.y) < 11) motes.add(1, () => ({ x: e.x * 16 + (Math.random() < 0.5 ? 9 : 22), y: e.y * 16 + 1, vx: 2.5 + Math.random() * 2, vy: -6 - Math.random() * 3, life: 2300, drag: 0.2, size: Math.random() < 0.5 ? 1 : 2, color: any(['#c9c3c8aa', '#a9a2aaaa', '#e2dcdc88']) }));
}

// ---- the end of the game: src/finale.ts ------------------------------------------------------
let finale: Finale | null = null;
const TOLL: Record<FinaleCue, () => void> = {
  book: () => { sound.music('boss'); sound.fx('page'); sound.fx('ward', { delay: 900 }); }, ignite: () => { sound.fx('crit'); sound.fx('fire.cast', { gain: 1.4 }); sound.fx('sonic', { delay: 500, pitch: 0.6 }); }, burn: () => { sound.fx('fire.hit', { gain: 1.2, pitch: 0.85 }); sound.fx('cry.moan', { delay: 120 }); sound.fx('dust', { delay: 500 }); },
  mantor: () => { sound.fx('cry.roar', { gain: 1.6, pitch: 0.7 }); sound.fx('curse', { delay: 700 }); }, swallow: () => { sound.fx('vanish', { gain: 1.4 }); sound.fx('time.stop', { gain: 1.6, pitch: 0.5 }); sound.fx('sonic', { delay: 900, pitch: 0.45, gain: 1.3 }); }, silence: () => { sound.fx('fire.hit', { gain: 1.6, pitch: 0.5 }); sound.music(null); sound.air({}); },
  morle: () => { sound.fx('ward'); sound.fx('missile.cast', { delay: 200 }); sound.air({ magic: 0.7 }); }, fade: () => { sound.fx('vanish'); sound.air({}); }, crowd: () => { sound.music('ending'); sound.air({ crowd: 1, birds: 0.6, bells: 0.5 }); }, fanfare: () => { sound.sting('promotion'); sound.air({ crowd: 1, bells: 1 }); },
  night: () => { sound.music('vision'); sound.air({ night: 0.8, owls: 0.6, wind: 0.3 }); }, omen: () => { sound.music(null); sound.fx('curse', { gain: 1.5, pitch: 0.7 }); sound.fx('fire.cast', { delay: 600, pitch: 0.6 }); sound.air({ magic: 0.8, wind: 0.6 }); }, end: () => { sound.music('title'); sound.air({ wind: 0.3 }); },
  raise: () => { sound.fx('ward'); sound.fx('sonic', { delay: 1500, pitch: 0.7, gain: 0.5 }); },
  legend: () => { sound.music('title'); sound.air({ wind: 0.6 }); sound.fx('sonic', { pitch: 0.45, gain: 0.7 }); }, undying: () => { sound.fx('curse', { delay: 1600, pitch: 0.5, gain: 0.45 }); sound.air({ wind: 0.25, magic: 0.5 }); },
  void: () => { sound.music('vision'); sound.air({ magic: 0.7 }); sound.fx('vanish', { pitch: 0.7 }); }, six: () => { sound.fx('curse', { pitch: 0.6 }); sound.fx('fire.cast', { delay: 900, pitch: 0.6, gain: 0.8 }); sound.air({ magic: 1, wind: 0.3 }); }, rewind: () => { sound.fx('time.stop', { gain: 1.4 }); sound.fx('sonic', { delay: 700, pitch: 0.6 }); sound.fx('vanish', { delay: 1900 }); sound.air({ magic: 0.7 }); },
  shed: () => { sound.fx('coins', { delay: 900, gain: 0.5, pitch: 0.7 }); }, younger: () => { sound.fx('ward'); sound.fx('missile.cast', { delay: 1300, gain: 0.7 }); },
  dawn: () => { sound.fx('vanish'); sound.music('landor'); sound.air({ sea: 0.7, gulls: 0.8, wind: 0.3 }); }, ashore: () => { sound.fx('ward', { gain: 0.7 }); sound.air({ sea: 0.5, birds: 0.4 }); },
};
/** Mesron has raised your rank: src/rising.ts, once he has finished speaking. */
let risen: { to: number; gains: string } | null = null;
function raising() {
  const r = risen!, over = () => { finale = null; draw(); view.focus({ preventScroll: true }); }; risen = null; stop(); draw(); if (finale) return;
  try { finale = rise(r.to, R.RANKS[r.to], r.gains, { name: game.s.hero.name, calm, cue: (c) => (c === 'fanfare' ? sound.sting('promotion') : TOLL[c]()), done: over, pics: { hero: cutout('mesron', 9, art.hero), mesron: cutout('mesron', 82) } }); draw(); } catch { over(); }
}
/** The game wakes behind the last pictures of its opening: `waking` while it is seen through them, `landfall` when it is handed over, and how far the picture has to slide as the panels take their place beside it. */
let landfall = -1e9, waking = false, slide = { x: 0, z: 0, near: 1 };
const PITCH = 0.68, CLOSE = { near: 0.56, pitch: -0.27, yaw: 0.32 };
/** Where the hero stands in the window, in parts of it, and the height of the figure's picture. */
function heroAt() {
  const v = view.getBoundingClientRect(), W = innerWidth, H = innerHeight, tile = solid() ? (v.width / (reach3d() * (calm ? 1 : CLOSE.near))) : (px / vw) * v.width; if (!solid()) return { x: (v.left + v.width / 2) / W, y: (v.top + v.height / 2 + tile / 2) / H, h: tile / H };
  const [x, foot] = land3d!.spot(cam.x + 0.5, cam.y + 0.9); return { x: (v.left + x * v.width) / W, y: (v.top + foot * v.height) / H, h: (tile * HERO3D) / H };
}
/** The start of a new game: src/prologue.ts. The four tips wait until it is over. */
function opening() {
  const over = () => {
    const was = waking && solid() && !calm ? heroAt() : null, before = view.getBoundingClientRect(), reach = reach3d(); finale = null; waking = false; delete document.body.dataset.opening; size(); const v = view.getBoundingClientRect(); slide = { x: 0, z: 0, near: 1 };
    if (was) { const near = (v.width * reach) / (before.width * reach3d()), tile = before.width / (reach * CLOSE.near); slide = { near, x: -(before.left + before.width / 2 - v.left - v.width / 2) / tile, z: -(before.top + before.height / 2 - v.top - v.height / 2) / tile / Math.sin(PITCH + CLOSE.pitch) }; }
    landfall = performance.now(); curtain = -1e9; newest = ''; draw(); view.focus({ preventScroll: true }); if (!prefs.taught) teach(coach, true);
  };
  const play = (shown?: () => void, how?: 'seen' | 'skip' | 'all') => { try { finale = new Prologue({ name: game.s.hero.name, calm, cue: (c) => TOLL[c](), done: over, record: [], pics: { hero: cutout('mesron', 9, art.hero, '', true) }, wake: () => { waking = true; curtain = -1e9; document.body.dataset.opening = 'true'; size(); }, ready: () => waking && !unbuilt && (!solid() || land3d!.ready > 0.98), spot: () => (waking ? heroAt() : null), shown, how }); draw(); } catch { finale = null; shown?.(); over(); } };
  stop(); if (finale) return; const tall = innerWidth / innerHeight < 0.9, disk = crate.open((shown, how) => { finale = null; play(shown, how); }, `art/prologue-1-${tall ? 'tall' : 'wide'}.webp`, tall);
  if (disk) { finale = { close: () => disk.skip() } as unknown as Finale; sound.music(null); sound.air({}); draw(); } else play();
}
/** A character's figure cut out on its own, tinted if there is no picture of them yet. */
function cutout(who: Who | null, tile: number, img = art.town, tint = '', plain = false, pose = '') { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d')!, f = who && figure(who, pose); g.imageSmoothingEnabled = false; if (f && img !== art.hero) { g.drawImage(castSheet(96), (f.t % 16) * 96, (f.t >> 4) * 96, 96, 96, 0, 0, 96, 96); return c; } const s = img === art.hero && !plain ? clad(96) : sheet(img, 96), n = img.naturalWidth / 16; g.drawImage(s, (tile % n) * 96, ((tile / n) | 0) * 96, 96, 96, 0, 0, 96, 96); if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, 96, 96); } return c; }
function ending() {
  stop(); held = -1; if (finale) return; menu.hide(); stopTeaching(); const s = game.s, q = s.quest;
  const over = (k: 'walk' | 'title') => { finale = null; if (k === 'title') { saved = visiting ? load() : structuredClone(s); visiting = null; started = false; covered = 'title'; } draw(); if (k === 'walk') $('view').focus(); };
  try { finale = new Finale({ name: s.hero.name, calm, cue: (c) => TOLL[c](), done: over, record: [['Days on the road', String(s.hero.day)], ['Victories', String(s.hero.wins)], ['Gold', String(s.hero.gold + s.hero.bank)], ['Castle chests opened', String(q.chests.length)]],
    pics: { hero: cutout('mesron', 9, art.hero), back: cutout('mesron', 14, art.hero), mantor: cutout('mantor', 82, art.town, '#c0101866'), sorcerer: cutout('sorcerer', 82, art.town, '#08101c99'), morle: cutout('morle', 82), child: cutout('child', 83), ...Object.fromEntries((['step', 'pass', 'other', 'kneel'] as const).map((p) => [`child.${p}`, cutout('child', 83, art.town, '', false, p)])) } }); draw(); } catch { act(() => { game.say('Mantor flickers and vanishes. Mesron names you Count of Questron and Baron of Landor!', 'gold'); }); }
}

// ---- below ground ----------------------------------------------------------------------------
const den: DungeonPage = new DungeonPage({ game: () => game, act, draw, book: consult, calm, pen, size: () => [vw, vh], h, button });

// ---- input ---------------------------------------------------------------------------------
/** On a phone the newest lines lie over the picture, just above the buttons, and fade once they have been read. */
let newest = '', fades = 0;
function freshen() { const l = $('log'), t = l.firstChild?.textContent ?? ''; if (t === newest) return; newest = t; $('last').dataset.read = 'no'; clearTimeout(fades); const long = 5000 + t.length * 30, old = () => { if (innerWidth <= 820 && !$('last').offsetParent) fades = window.setTimeout(old, long); /* nobody can have read it yet */ else $('last').dataset.read = 'yes'; }; fades = window.setTimeout(old, long); }
for (const id of ['deeds', 'bar']) new ResizeObserver(() => document.body.style.setProperty('--' + id, `${$(id).offsetHeight}px`)).observe($(id));
const lean = (d: number) => { if (d >= 0) { path = []; after = null; pending = null; journey = null; } if (game.s.delve) { if (d >= 0) den.key(['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'][d], d, false); else den.lift(undefined); } else held = d; };
thumb(view, { may: () => prefs.stick && started && !covered && !talk && !fading && !voyage && !game.s.fight && !finale, hold: lean, tap });
function tap(e: PointerEvent) {
  view.focus({ preventScroll: true }); if (!started || covered || finale) return; if (talk) { hearOn(); return; } const s = game.s;
  if (voyage) { voyage.hasten(performance.now()); return; } if (fading) { stage?.hurry(); return; }
  const r = view.getBoundingClientRect();
  if (s.fight && !small()) { if (!s.fight.stranger && !s.fight.offer) { const i = stage?.fight === s.fight ? stage.touch((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) : -1; if (i >= 0) target = i; blow(() => game.attack(target)); } return; }
  if (s.delve) { den.tap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); return; }
  const k = vw / r.width, solid = deep() && (s.town ? touched : trodden)((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height), x = Math.floor(solid ? solid[0] : ((e.clientX - r.left) * k - (vw / 2 - px / 2 - cam.x * px)) / px), y = Math.floor(solid ? solid[1] : ((e.clientY - r.top) * k - (vh / 2 - px / 2 - lift - cam.y * px)) / px);
  if (s.fight) { const i = s.fight.stranger || s.fight.offer ? -1 : brush?.at(x, y) ?? -1; if (i >= 0) { target = i; if (auto) pause(); blow(() => game.attack(i)); } return; }
  pending = null; held = -1; journey = null; if (x === s.x && y === s.y) { stop(); return; }
  if (s.town) {
    const m = game.townDef!.map;
    if (!inside(m, x, y)) { walkOut(); return; }
    const p = game.personAt(x, y);
    if (p) {
      if ((s.town.hostile || p.kind === 'beast') && game.targets().some((t) => t.p === p)) { act(() => game.townStrike(p)); return; }
      const q = game.townDef!.shops.find((a) => a.kx === x && a.ky === y); if (q && !s.town.hostile) { walkToShop(q); return; }
      walkTo(x, y); return;
    }
  }
  walkTo(x, y);
}
const KEYS: Record<string, number> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 };
/** The gold button: what stands in front of the hero, or the plain thing to do in a fight. Space and Enter press it. */
const gold = () => document.querySelector<HTMLElement>('#deeds .main:not(:disabled)') ?? (game.s.fight ? document.querySelector<HTMLElement>('#panel .main:not(:disabled)') : document.querySelector<HTMLElement>('#panel [data-k="counter"]'));
/** To the first or the last row of the list the keyboard is in, or of the first list on the page. */
function rowEnd(last: boolean) { const list = document.activeElement?.closest('.racks') ?? menu.el.querySelector('.racks'), all = list ? [...list.querySelectorAll<HTMLElement>('button:not(:disabled)')] : [], to = all.at(last ? -1 : 0); to?.focus(); return !!to; }
/** Keys that open a page of the menu, and close it again. */
const PAGE: Record<string, Leaf> = { m: 'map', q: 'journal', i: 'satchel', v: 'settings', '?': 'help' };
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || finale) return; if (menu.open) { const to = PAGE[e.key.toLowerCase()], m = !!to; if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) menu.back1(); } else if ((e.key === 'Home' || e.key === 'End') && menu.page === 'satchel' && rowEnd(e.key === 'End')) e.preventDefault(); else if (m && menu.page === to) { e.preventDefault(); if (!e.repeat) menu.hide(); } else if (m && !e.repeat && started) { e.preventDefault(); menu.show(to); } else if (e.key.startsWith('Arrow') && !e.defaultPrevented && !['CANVAS', 'INPUT'].includes((document.activeElement as HTMLElement | null)?.tagName ?? '')) { e.preventDefault(); const lit = (document.activeElement as HTMLElement | null)?.getAttribute('role') === 'tab', d = KEYS[e.key]; if (lit && e.key === 'ArrowUp' && menu.page === 'satchel') rowEnd(true); else if (lit && d & 1) menu.turn(d === 1 ? 1 : -1); else pad.nudge(menu.el, d); } return; } if (parlour.open) { if (e.key.startsWith('Arrow')) { pad.nudge(parlour.el, KEYS[e.key]); e.preventDefault(); } else if (parlour.key(e)) e.preventDefault(); return; } if (!started || ((e.target as HTMLElement).tagName === 'INPUT' && !(booth.open && ['Escape', 'ArrowUp', 'ArrowDown'].includes(e.key)))) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, s = game.s;
  if (talk) { if (k === ' ' || k === 'Enter' || k === 'Escape') { e.preventDefault(); if (!e.repeat) hearOn(); } return; }
  if (covered) return; if (voyage) { if (k === ' ' || k === 'Enter' || k === 'Escape') { e.preventDefault(); if (!e.repeat) voyage.hasten(performance.now()); } return; }
  if (booth.open) { if (k === 'Escape') { e.preventDefault(); booth.hide(); } else if (k.startsWith('Arrow')) { e.preventDefault(); pad.nudge(booth.el, KEYS[k]); } else if (e.repeat && (k === 'Enter' || k === ' ')) e.preventDefault(); /* a key held down buys once */ return; }
  if (reading && s.fight && !fading) { if (k === 'Escape') { e.preventDefault(); if (!e.repeat) leaf(); return; } if ((k === ' ' || k === 'Enter') && performance.now() - readAt < 400) { e.preventDefault(); return; } if (k.startsWith('Arrow')) { e.preventDefault(); pad.nudge($('panel'), KEYS[k]); return; } }
  if (asking && (k === ' ' || k === 'Enter') && !$('panel').contains(document.activeElement)) { e.preventDefault(); $('panel').querySelector<HTMLElement>('[data-k="no"]')?.focus({ preventScroll: true }); return; } // a question is answered, never walked past
  if (k === 'Escape') { e.preventDefault(); if (asking) { asking = null; draw(); } else if (tab !== 'map') { tab = 'map'; draw(); } else openMenu('menu'); return; }
  if (k in PAGE && !fading) { e.preventDefault(); if (!e.repeat) openMenu(PAGE[k]); return; }
  if (k === 'n') { sound.set({ on: !sound.settings.on }); return; }
  if (fading) { stage?.hurry(); if (k === ' ') e.preventDefault(); if (stage?.fight) return; }
  const onButton = (document.activeElement as HTMLElement | null)?.tagName === 'BUTTON';
  if (s.delve && !s.fight && !((k === ' ' || k === 'Enter') && (onButton || gold())) && den.key(k, KEYS[k], e.repeat)) { e.preventDefault(); return; }
  if (asking && k in KEYS) { e.preventDefault(); if (k.startsWith('Arrow')) pad.nudge($('panel'), KEYS[k]); return; }
  if (k in KEYS) { e.preventDefault(); if (s.fight || s.delve) return; held = KEYS[k]; if (!e.repeat) tapped = held; path = []; after = null; pending = null; journey = null; return; }
  if ((k === ' ' || k === 'Enter') && onButton) return;
  if ((k === ' ' || k === 'Enter') && !fading && gold()) { e.preventDefault(); if (!e.repeat) gold()!.click(); return; }
  if (s.fight) {
    const f = s.fight; if (f.offer) return;
    if (k === 'f') { if (auto) pause(); blow(() => game.attack(target)); } else if (k === 'g' && !f.stranger) { if (!e.repeat) (auto ? pause() : press()); } else if (k === 'r') blow(() => game.flee()); else if (k === 'c' && !f.stranger && dreadKnown(s, f.monster) && s.hero.weapons[DATA.monsters.weak[f.monster]]) borrow(DATA.monsters.weak[f.monster]); else if (k === 't') blow(() => game.talk()); else if (k === 'z' && !f.stranger && Q.holds(s.quest, Q.WAND) && s.quest.wand) blow(() => game.waveWand()); else if ('1234'.includes(k) && !f.stranger) blow(() => game.cast(+k - 1, target)); else if (k === 'b' && !f.stranger && Q.holds(s.quest, Q.BOOK)) { if (!e.repeat) leaf(); } else return; e.preventDefault(); return;
  }
  if (k === 'f' && s.town) strike(); else if (k === 't' && game.company) act(() => game.chat()); else if (k === 'l' && game.shop) loot(); else if (k === 'o' && game.ahead) reach(); else if (k === 'o' && game.horizon) sail(); else if (k === ' ') act(() => game.wait()); else if (k === 'e') { if (!s.town || game.mount) act(() => game.alight()); else if (!e.repeat) walkOut(); } else if (k === 'p' && game.spare >= 0) act(() => game.equip('armor', game.spare)); else if (k === 'j' && journey) travel(journey); else if (k === 'b') consult(); else if ('1234'.includes(k) && s.town?.hostile) act(() => game.cast(+k - 1)); else if (k > '0' && k <= '9' && k.length === 1 && s.town && !s.town.hostile && directory()[+k - 1]) walkToShop(directory()[+k - 1]); else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEYS[k] === held) held = -1; if (k in KEYS) den.lift(KEYS[k]); });
addEventListener('blur', () => { held = -1; den.lift(undefined); });

const mazeWalls = (id: number, l: number) => (DUNGEON.mazes as any)[id][l].walls;
// ---- the menu, the controller and the introduction ---------------------------------------------
const paintKeep = (g: CanvasRenderingContext2D, x: number, y: number, X: number, Y: number, z: number) => {
  const d = game.townDef!, t = game.cell(x, y); if (d.kind === 'tomb') { const v = sightOf(game); if (!v?.seen[y * d.map.w + x]) return; g.fillStyle = t === 94 || t === 97 ? '#8a4f22' : t === 92 || t === 93 ? '#2c5d94' : t >= 74 && t <= 77 ? '#b8860b' : t >= 29 && t <= 32 ? '#a8662c' : t === 85 ? '#2f7d4a' : t >= d.map.walk ? '#f0ddb0' : '#5a3d2c'; g.fillRect(X, Y, z + 0.6, z + 0.6); return; }
  const img = once('plan' + nameOf(ground()), () => (tiled() ? calmed(triple(ground())) : triple(ground()))); g.drawImage(img, (t % 16) * A, (t >> 4) * A, A, A, X, Y, z + 0.6, z + 0.6);
  const lock = game.lockAt(x, y); if (lock >= 0) { g.fillStyle = LOCKS[d.doors![lock].key] ?? '#ffd257'; g.fillRect(X, Y, z + 0.6, z + 0.6); }
};
const menu: Menu = new Menu({
  h, button, state: () => game.s, playing: () => started, calm, route: () => path, travel, town: () => game.townDef, tile: paintKeep, dungeon: (c) => den.chart(c), goal: () => game.goal, satchel, floor: () => den.goal(), sound: soundControls, sounds: tryOut, look: lookParts, help: helpPage, title: toTitle, teach: () => teach(coach),
  turned: (open) => { opened = false; if (open) { stop(); pause(); path = []; if (started) snapshot(true); covered = 'menu'; } else covered = started ? (game.s.over ? 'dead' : null) : 'title'; $('game').inert = open; draw(); if (!open && started) { view.focus({ preventScroll: true }); watch(); } },
  canTravel: (p) => { const s = game.s; return s.town ? 'Leave this place first.' : s.delve ? 'Climb out first.' : s.fight ? 'Not in the middle of a fight.' : way(p) ? null : 'You haven’t found a way there yet.'; },
  rooms: () => { const d = game.townDef!; return [...d.shops.map((q) => ({ x: q.kx, y: q.ky, name: TRADE[q.type], main: q === game.shop })), ...(d.rooms ? (Object.entries(d.rooms) as [keyof typeof ROOM, readonly number[]][]).map(([k, [a, b, c, e]]) => ({ x: (a + c) / 2, y: (b + e) / 2, name: { visions: 'Hall of Visions', elfron: 'Elfron', maps: 'Hall of Maps' }[k] })) : [])]; },
  card: () => ({ place: whereNow(), pic: snapshot() || undefined }), load: (s, k) => (k === 'auto' && visiting ? goHome() : begin(structuredClone(s), k)), visit, visiting: () => visiting, home: goHome,
  pad: () => (pad.blocked ? 'This browser isn’t allowing controller access on this page.' : pad.on ? `Connected: ${pad.name.replace(/\s*\(.*$/, '') || 'a controller'}.` : 'Plug in or pair a controller and press any button.'),
});
$('panel').addEventListener('click', (e) => { if (!menu.open && (e.target as HTMLElement).tagName === 'CANVAS') openMenu('map'); });
const booth: Counter = new Counter({
  h, button, game: () => game, act, blows: blowsOf, softer, tap: () => { sound.fx('open'); $('game').inert = true; }, closed: () => { $('game').inert = false; sound.fx('close'); view.focus({ preventScroll: true }); },
  keeper: (q) => (game.keeper ? bust(keeperOf(q), 'The shopkeeper') : null),
  ride: (i) => { const c = h('canvas', { width: 96, height: 96 }) as HTMLCanvasElement, t = RIDE[i].side[0]; c.getContext('2d')!.drawImage(sheet(art.isle, 96), (t % 16) * 96, (t >> 4) * 96, 96, 96, 0, 0, 96, 96); return c; },
});
const coach: Coach = { state: () => game.s, menu: () => menu.mapped, page: () => menu.page, busy: () => !!covered || menu.open || booth.open || parlour.open || !!talk || !!voyage || !!finale || !!asking || (innerWidth <= 820 && !!game.shop), button };
$('last').addEventListener('click', () => { openMenu('journal'); const all = document.getElementById('lately') as HTMLDetailsElement | null; if (all) { all.open = true; all.scrollIntoView(); } });
let picking = false;
/** Where a controller chooses from: the menu, a cover, someone speaking, a fight, or a panel or row of buttons the player has stepped into. */
function choosing(): HTMLElement | null {
  if (finale) return document.querySelector<HTMLElement>('#finale, .finale') ?? document.body; if (menu.open) return menu.el; if (parlour.open) return parlour.el; if (covered) return $('cover'); if (talk) return $('talk'); if (booth.open) return booth.el; if (game.s.fight || (fading && stage?.fight) || asking || tab !== 'map') return $('panel');
  if (!picking) return null; const f = document.activeElement; return $('game').contains(f) && f !== view && f?.tagName === 'BUTTON' ? $('game') : ((picking = false), null); // the stick goes from the bar to the panel and back
}
const enterPanel = () => { if (!$('panel').querySelector('button:not(:disabled)')) return false; if (quiet) { peek = true; draw(); } picking = true; pad.first($('panel')); return true; };
let wasShop: Shop | null = null, wasScope: HTMLElement | null = null;
const pad: Pad = new Pad({
  scope: choosing, hold: lean, found: (on) => { if (on) setHands('pad'); if (menu.open) menu.draw(); }, used: () => setHands('pad'), steer: (dx, dy, z) => menu.open && menu.steer(dx, dy, z),
  tick: () => { if (handsNow() !== 'pad') return; const now = game.shop ?? null; if (now !== wasShop) { wasShop = now; if (now && !path.length) enterPanel(); else picking = false; } const c = choosing(); if (c && (c !== wasScope || !c.contains(document.activeElement))) pad.first(c); if (!c && wasScope) view.focus({ preventScroll: true }); wasScope = c; hints(c); },
  act: (w) => {
    if (finale) { if (w === 'main') dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })); return; } if (menu.open) { if (w === 'back') menu.back1(); else if (w === 'menu' || w === 'map') menu.hide(); else if (w === 'prev') menu.turn(-1); else if (w === 'next') menu.turn(1); return; } if (parlour.open) { if (w === 'back') parlour.leave(); else if (w === 'prev' || w === 'next') parlour.turn(w === 'next' ? 1 : -1); return; } if (covered) { if (w === 'back' && naming) { naming = false; draw(); } else if (w === 'menu' && covered === 'title') openMenu('settings'); return; } if (talk) { if (w === 'back') hearOn(); return; } if (booth.open) { if (w === 'back') booth.hide(); return; }
    const s = game.s, foes = s.fight && !s.fight.stranger && !s.fight.offer ? s.fight.foes.map((q, i) => (q.hp > 0 ? i : -1)).filter((i) => i >= 0) : [];
    if (!s.fight && !fading && tab === 'map' && !picking) { const t = teaching(); if ((t === 'ask' && (w === 'main' || w === 'back')) || (t === 'tip' && w === 'more')) { answer(w !== 'back'); view.focus({ preventScroll: true }); return; } }
    if (voyage) { voyage.hasten(performance.now()); return; }
    if (w === 'menu') openMenu('menu'); else if (w === 'map') openMenu('map'); else if (w === 'more') { if (foes.length) (auto ? pause() : press()); else if (s.delve) den.key('g', undefined, false); else if (s.town && game.targets()[0]) strike(); }
    else if (foes.length && (w === 'prev' || w === 'next')) { target = foes[(foes.indexOf(target) + (w === 'next' ? 1 : -1) + foes.length) % foes.length]; sound.fx('tap'); draw(); }
    else if (s.fight && reading && !fading && w === 'back') leaf(); else if (s.fight || fading) return; else if (w === 'back') { if (asking) asking = null; else if (tab !== 'map') tab = 'map'; else if (picking) { picking = false; peek = false; view.focus({ preventScroll: true }); } else { if (s.delve) den.key(' ', undefined, false); else act(() => game.wait()); return; } draw(); }
    else if (w === 'prev') openMenu('satchel'); else if (w === 'next') { picking = true; pad.first($('deeds').querySelector('button:not(:disabled)') ? $('deeds') : $('bar')); }
    else if (w === 'main') { const b = document.querySelector<HTMLElement>('#deeds .main:not(:disabled)'); if (b) b.click(); else enterPanel(); }
  },
});
/** What the controller's buttons do just now. */
function hints(c: HTMLElement | null) {
  const s = game.s, main = document.querySelector('#deeds .main')?.firstChild?.textContent, all: [string, string][] = menu.open ? [['A', 'Choose'], ['B', 'Back'], ['LB RB', 'Pages'], ...(menu.page === 'map' ? [['LT RT', 'Zoom']] as [string, string][] : [])] : parlour.open ? parlour.hints() : covered || talk ? [['A', 'Choose']] : s.fight ? [['A', 'Choose'], ...(reading ? [['B', 'Back']] as [string, string][] : []), ...(s.fight.stranger || s.fight.offer ? [] : [['X', auto ? 'Stop' : 'Fight it out']] as [string, string][]), ...(s.fight.foes.length > 1 ? [['LB RB', 'Aim']] as [string, string][] : [])]
    : c ? [['A', 'Choose'], ['B', 'Back']] : teaching() === 'ask' ? [['A', 'Show me'], ['B', 'I know my way']] : [...(teaching() ? [['X', 'Got it']] as [string, string][] : []), ...(main ? [['A', main]] as [string, string][] : $('panel').querySelector('button') ? [['A', 'Look closer']] as [string, string][] : []), ['B', 'Wait'], ['Y', 'Map'], ['LB', 'Satchel'], ['RB', 'Actions'], ['Start', 'Menu']];
  const key = JSON.stringify(all); let bar = document.getElementById('pads'); if (!bar) { bar = h('div', { id: 'pads', 'aria-hidden': 'true' }); document.body.append(bar); } if (bar.dataset.on === key) return; bar.dataset.on = key; bar.replaceChildren(...all.map(([b, t]) => h('span', {}, h('b', { cls: 'p' + b[0] }, b), t)));
}
onHands(() => draw());
onSaves(() => { if (!started) { saved = load(); $('cover').dataset.on = ''; draw(); } });

// ---- start ----------------------------------------------------------------------------------
function start(hot: any) {
  saved = load(); void connect(() => !started);
  if (hot?.state) { game = new Game(R.systemRand, hot.state); started = !!hot.started; covered = started ? null : 'title'; }
  new ResizeObserver(() => { size(); if (started && covered !== 'title') render(performance.now()); }).observe(view); size(); snap(); draw(); requestAnimationFrame(tick);
}
const hot = (window as any).claude?.hot;
hot?.snapshot?.(() => ({ state: game.s, started }));
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
(window as any).questron = { get game() { return game; }, get finale() { return finale; }, crate, ending, opening, rise: (to: number, gains = 'Strength +10') => { risen = { to, gains }; raising(); }, den, walls: (id: number, l: number) => mazeWalls(id, l), act, walkToShop, walkOut }; // for play-testing
(window as any).questron3d = () => land3d; (window as any).questronSky = climate
; (window as any).questronSound = sound;
