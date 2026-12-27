// Shows what a turn did. The rules have settled everything already; this takes the events one after another and lets each have its moment: a step slides, a blow
// lands, a line is said, a long speech is spelled out and waits to be read. It changes nothing in the game.
//
// Times are for game speed 1, the one a new player gets, and grow with a slower one. Paul found the first draft too slow (27 December 2026): a step out of doors
// takes 105 thousandths of a second, one in a corridor or a turn there 72, a blow 115.
import type { Event } from '../src/events.ts';
import type { Game } from '../src/game.ts';
import type { WordId } from '../src/words.ts';
import journeys from '../data/tables/journeys.json' with { type: 'json' };
import { STAGING, type Fight } from './fight.ts';
import type { Motion } from './look.ts';
import type { Noise } from './noise.ts';
import type { Seen } from './seen.ts';

export type Tone = '' | 'dim' | 'good' | 'bad' | 'gold' | 'page';
/** What a fight's own scene may play: its beginning, the hero's blow, the creature's. */
export type Staged = { what: 'open' } | { what: 'blow'; hit: boolean; with: number; spell: boolean; /** Which of the guards. */ at?: number; /** It is the last he needs. */ kills?: boolean } | { what: 'lunge'; hit: boolean; at?: number };
/** How one gets from one level to another, or into a dungeon and out of it. */
export type Passage = 'in' | 'out' | 'up' | 'down' | 'fall';
export interface Stage {
  seen: Seen; motion: Motion; noise: Noise; slower(): number; calm(): boolean;
  /** Put a line where the words are. `spell` spells it out; it comes back once that is done. */ say(text: string, o: { tone: Tone; step: boolean; spell: boolean; /** The picture shows it too, so the journal does without it. */ told: boolean }): Promise<void>;
  /** Wait until the player has read this far. */ ask(): Promise<void>;
  /** Lines that a press is still to clear. */ full(): boolean;
  /** The creature before you, for the scene of a fight. */ fight(): Fight | null;
  /** A look that stages a fight itself says so here, and how long it takes; null when it does not. */ staged?(s: Staged): Promise<void> | null;
  /** Its camera goes to a fight and back by itself, so the picture need not go dark in between. */ sweeps?(): boolean;
  /** One goes into the picture of a display and comes out in what it shows, without a moment of darkness; null when the look has no way of its own for that. */ through?(display: number): Promise<void> | null;
  /** To another level through what lies between; `swap` is called when nothing can be seen but black. Null when the look has no way of its own for that. */ travels?(how: Passage, swap: () => void): Promise<void> | null;
  /** A chest or a box goes open. How long that is worth seeing, in milliseconds. */ opened?(e: { what: number; holds: string; kind: number }): number;
  /** The hero goes down: dead, or out of his senses. Null when the look only goes dark. */ falls?(how: 'died' | 'unconscious'): Promise<void> | null;
  /** Words large on the black, or none. */ curtain?(lines: readonly string[] | null): void;
  /** The light comes back to him, as it did from the Ancients or from a cell's lamp. */ wakes?(where: 'here' | 'museum' | 'jail'): void;
  /** A ball of Flip-Flop falls the way it went. */ ball(way: number[]): Promise<void>;
  /** The numbers beside the picture. */ numbers(): void;
  /** The light at the picture's edge: hurt, healed, or the museum's. */ glow(kind: 'hurt' | 'good' | 'museum'): void;
  /** Take the picture away, or give it back. */ dark(on: boolean, ms?: number): Promise<void>;
  /** A letter of a speech, or a game's cards on the table: for what is drawn elsewhere. */ other(e: Event): void;
}
const STEP = 105, TURN = 130, BLOW = 115, ROOF = 220, HANG = 700, CELL = 60, /** A square of the fortress's tunnel, which carries you off for 199 of them. */ RUSH = 22;
/** What goes off about you in the castle and the fortress: a moment before the words. */
const SHOCKS = new Set(['gasTrap', 'trapRoom', 'explosion', 'warlordFights']);
/** A card is laid down [16D:1000]. */
const CARD = [99, 15, 1, 4] as const;
/** What the eight knocks before the ending's fourth picture wait for each other, reckoned from the original's loops [131:205]. */
const KNOCKS = [1120, 1120, 490, 130, 130, 130, 520, 520];
/** Who robs you stands there at once, in the north, and nothing says so [14E:12000]. No scene of a fight: there is none to be had. */
const BANDIT = { kind: 4, from: 0 as const };
/** Long texts, read out rather than told: they are spelled, and each page waits. */
const SPEECH = /^(museum\.message|museum\.doneWell|museum\.byMyPower|story\.(ending|opening))/;
/** What people say to you at the turns of the story: spelled out too, but a page waits only when the window is full. */
const VOICE = /^(story\.(welcome|devoted|fourJewels|rubyCoin|located|inFortress|beCareful|congratulations|takeToMuseum|safeAgain|notStrongEnough|lastHope|secretMark|markOnArm|passageways)|castle\.(youFool|helpless|allLife|alert|leaderKilled|blockDoors|destruction))$/;
/** Lines that only say what the picture shows as you walk; the journal does without them. */
const STEPS = new Set<string>(['overworld.move', 'museum.walk', 'museum.turn', 'museum.bump', 'dungeon.move', 'dungeon.moveTo', 'dungeon.turn', 'dungeon.turnTo', 'town.walk', 'town.nowhere', 'castle.walk', 'castle.nowhere', 'town.pass', 'castle.pass', 'town.speak', 'town.rob', 'town.xamine', 'town.way']);
const TONES: [Tone, RegExp][] = [
  ['bad', /\.(sick|died|hitBy|hitPointsLost|blow|ambush|fallThrough|ambushed|youLose|starv|discovered|rememberYou|overwhelmed|inJail|veryRough|raftSinks|stormAhead|unconscious|weaponBroken|armorEaten|enduranceDrain|backfires)/],
  ['gold', /\.(gold|findGold|hereIsGold|bagsOfGold|itCost|tookGold)/], ['good', /\.(resurrected|dies|guardKilled|find|bought|useWell|levelNow|hitPointsGained|stormBehind|dangerPast|strength|tingling|leaveDone)/],
];
export const toneOf = (id: WordId): Tone => (STEPS.has(id) ? 'dim' : (TONES.find(([, r]) => r.test('.' + id.split('.')[1]))?.[0] ?? ''));

/** Said on the black, before there is a picture again. */
const ON_BLACK = /\.(died|resurrected|overwhelmed|unconscious|ambushFall)$/;
/** How long the black stays at the least, for whoever has died and for whoever has only lost his senses. */
const BLACK = { died: 2300, unconscious: 1500 } as const;

export class Show {
  private o: Stage; private cut = 0; private ends = 0;
  constructor(o: Stage) { this.o = o; }
  /** What is being shown is not wanted any more: another game has begun. */
  stop() { this.cut++; }
  private wait(ms: number) { return new Promise<void>((ok) => setTimeout(ok, this.o.calm() ? Math.min(ms, 60) : ms)); }
  /** Time to read in, with less motion too. */ private hold(ms: number) { return new Promise<void>((ok) => setTimeout(ok, ms)); }
  /** Move something along from 0 to 1. */
  private run(ms: number, f: (q: number) => void) {
    if (this.o.calm()) { f(1); return this.wait(ms * 0.6); } const t0 = performance.now();
    return new Promise<void>((ok) => { const go = () => { const q = Math.min(1, (performance.now() - t0) / ms); f(q); if (q < 1) requestAnimationFrame(go); else ok(); }; go(); });
  }
  async play(events: Event[], g: Game) {
    const mine = this.cut, { seen, motion: m, noise } = this.o, slow = this.o.slower(); let said = 0, fallen = false, ending = false, knocks = 0, rides = false; /** While he lies there nothing beside the picture tells what has become of him. */ let early: Event | null = null; /* said before its turn */ let veil: { since: number; least: number; lines: string[] } | null = null;
    const flight = events.some((e) => e.e === 'scene' && e.id === 'pegasus');
    for (let i = 0; i < events.length; i++) {
      const e = events[i]; if (mine !== this.cut) return; if (early === e) continue;
      switch (e.e) {
        case 'say': {
          if (veil && ON_BLACK.test(e.id)) { veil.lines.push(e.text); this.o.curtain?.(veil.lines); await this.o.say(e.text, { tone: toneOf(e.id), step: false, spell: false, told: false }); said++; await this.hold(veil.lines.length > 1 ? 300 : 900); break; }
          if (flight && e.id === 'overworld.pegasus') { seen.flying = false; } const spell = SPEECH.test(e.id), step = STEPS.has(e.id); if (spell && said) { await this.o.ask(); said = 0; }
          else if (!spell && !e.told && !step && this.o.full()) { await this.o.ask(); } if (mine !== this.cut) return; await this.o.say(e.text, { tone: spell ? '' : toneOf(e.id), step, spell: spell || VOICE.test(e.id), told: !!e.told }); if (mine !== this.cut) return;
          if (spell) { await this.o.ask(); said = 0; } else said++; break;
        }
        case 'sound': {
          if (flight && e.id === 3) break; if (ending && (e.id === 11 || e.id === 12)) { noise.music(e.id === 11 ? 'title' : 'ending'); break; } const now = performance.now(); if (now < this.ends && e.id !== 1 && e.id !== 2) await this.wait(Math.min(this.ends - now, 170 * slow)); const long = noise.play(e.id, e.level); this.ends = performance.now() + Math.min(long, 900); break;
        }
        case 'tone': if (seen.ending) { if (!knocks++) noise.music(null); noise.tone(e.tone); await this.wait(KNOCKS[knocks - 1] ?? 300); break; } this.ends = performance.now() + noise.tone(e.tone); break;
        case 'change': seen.apply(e, g); if (veil) break; this.o.numbers(); if (e.what === 'hp' && (e.by < 0 || e.now > 0)) this.o.glow(e.by < 0 ? 'hurt' : 'good'); break; // from below nothing up to nothing is no healing
        case 'moved': {
          const from = { ...seen.you }, far = Math.abs(e.x - from.x) + Math.abs(e.y - from.y); seen.apply(e, g);
          if (rides && e.how === 'put' && far === 1) { Object.assign(m, { dx: e.x - from.x, dy: e.y - from.y }); await this.run(RUSH, (q) => { m.step = q; }); Object.assign(m, { dx: 0, dy: 0, step: 1 }); break; } if (e.how === 'put' || e.how === 'flight') { m.step = 1; break; } if (!seen.above) { m.since = 0; await this.wait(TURN * slow * 0.55); break; }
          if (far > 2) break; const guards = this.guards(events, i, seen, g); Object.assign(m, { dx: e.x - from.x, dy: e.y - from.y, guards }); await this.run(STEP * slow * Math.max(1, far), (q) => { m.step = q; }); Object.assign(m, { dx: 0, dy: 0, step: 1, guards: new Map() }); break;
        }
        case 'walks': { if (seen.place === 'dungeon') { seen.apply(e, g); break; } const guards = this.guards(events, i - 1, seen, g); if (guards.size) { m.guards = guards; await this.run(STEP * slow * 0.8, (q) => { m.step = q; }); m.guards = new Map(); m.step = 1; } break; }
        case 'turned': seen.apply(e, g); m.since = 0; await this.wait(TURN * slow * 0.55); break;
        case 'met': this.o.other(e); seen.apply(e, g); m.card = [0, 0]; m.fall = 0; await this.run((this.o.sweeps?.() ? 260 : 150) * slow, (q) => { m.fall = q; }); break;
        case 'struck': await this.near(slow); await (this.o.staged?.({ what: 'blow', hit: e.hit, with: e.with, spell: e.spell, at: e.at, kills: e.hit && e.left <= 0 }) ?? this.blow(e.hit, e.at < 0 && e.spell)); break;
        case 'attacked': if (e.by === 'trap' || e.by === 'gas') { this.o.glow('hurt'); await this.wait(BLOW * slow); } else { if (e.by === 'beast') await this.near(slow); await (this.o.staged?.({ what: 'lunge', hit: e.total > 0, at: e.by === 'guard' ? e.blows[0]?.at : undefined }) ?? this.lunge(e.total > 0)); } break;
        case 'slain': if (seen.place === 'overworld') { const last = g.s.road.meeting === null || events.slice(i).some((x) => x.e === 'parted'); await this.run((last ? 200 : 110) * slow, (q) => { m.fall = last ? 1 - q : Math.abs(1 - 2 * q); }); } else if (seen.place === 'dungeon') await this.run(240 * slow, (q) => { m.fall = 1 - q; }); else await this.wait(BLOW * slow); seen.apply(e, g); if (seen.place === 'dungeon') m.fall = 1; break;
        case 'parted': if (seen.fight) { await this.wait(STAGING.linger * slow); const sweeps = this.o.sweeps?.() ?? false; if (!sweeps) await this.o.dark(true, STAGING.close); seen.apply(e, g); m.fall = 1; m.card = [0, 0]; if (!sweeps) await this.o.dark(false, STAGING.close); break; } seen.apply(e, g); m.fall = 1; m.card = [0, 0]; break;
        case 'roof': seen.apply(e, g); await this.wait(ROOF * slow * 0.5); break;
        case 'fell': fallen = true; { const down = this.o.falls?.(e.how); if (down) { await down; seen.card = null; await this.o.dark(true, 420); seen.apply(e, g); veil = { since: performance.now(), least: BLACK[e.how], lines: [] }; this.o.curtain?.([]); break; } } if (e.how === 'unconscious') await this.wait(250 * slow); seen.apply(e, g); await this.wait(150 * slow); await this.o.dark(true); seen.card = null; break;
        case 'woke': fallen = false; if (veil) { const line = events.slice(i).find((x) => x.e === 'say' && x.id === 'overworld.resurrected'); if (line?.e === 'say') { early = line; veil.lines.push(line.text); this.o.curtain?.(veil.lines); await this.o.say(line.text, { tone: toneOf(line.id), step: false, spell: false, told: false }); veil.least += 1100; } await this.hold(Math.max(0, veil.least - (performance.now() - veil.since))); if (mine !== this.cut) return; seen.all(g.s); this.o.curtain?.(null); this.o.wakes?.(e.where); await this.o.dark(false, e.where === 'jail' ? 500 : 1000); veil = null; this.o.numbers(); break; } seen.all(g.s); this.o.numbers(); await this.wait(250 * slow); await this.o.dark(false); if (e.where === 'museum') this.o.glow('museum'); break;
        case 'left': if (seen.place === 'dungeon' && !fallen) { const out = this.o.travels?.('out', () => {}); if (out) { await out; await this.o.dark(true, 1); seen.apply(e, g); break; } } if (seen.place === 'museum' && seen.open && !this.o.calm() && !ending) { m.gate = 2; const into = this.o.through?.(seen.open.display); if (into) { await into; seen.apply(e, g); m.gate = 1; break; } for (const n of [2, 3]) { m.gate = n; await this.wait(110 * slow); } } seen.apply(e, g); await this.o.dark(true); m.gate = 1; break;
        case 'entered': seen.apply(e, g); if (!veil) this.o.numbers(); noise.hush(); if (flight || fallen) break; if (e.place === 'dungeon') { const down = this.o.travels?.('in', () => {}); if (down) { void this.o.dark(false, 1); await down; break; } } if (!events.slice(i).some((x) => x.e === 'fell' || x.e === 'left')) await this.o.dark(false); break;
        case 'floor': { const way = this.o.travels?.(e.how === 'fall' ? 'fall' : e.floor < seen.floor ? 'up' : 'down', () => { seen.apply(e, g); this.o.numbers(); }); if (way) { await way; break; } } await this.o.dark(true); seen.apply(e, g); await this.wait(80 * slow); await this.o.dark(false); break;
        case 'scene': if (e.id === 'ending') ending = true; if (e.id === 'tunnel') rides = true; if (SHOCKS.has(e.id)) for (let k = e.id === 'explosion' ? 3 : 1; k; k--) { this.o.glow('hurt'); await this.wait(280 * slow); } seen.apply(e, g); if (e.id === 'ambush') { seen.card = { ...BANDIT }; m.fall = 1; await this.wait(420 * slow); } if (e.id === 'pegasus') await this.fly(events, g); this.o.other(e); break;
        case 'packs': break;
        case 'opened': seen.apply(e, g); this.o.other(e); { const ms = this.o.opened?.(e) ?? 0; if (ms) await this.wait(ms * Math.min(1.5, slow)); } break;
        case 'alarm': seen.apply(e, g); this.o.other(e); if (e.on && seen.place === 'town') await this.wait(380 * slow); break; // it is seen before a word is said about it
        case 'ball': await this.o.ball(e.way); break;
        case 'card': seen.apply(e, g); noise.tone(CARD); await this.wait(180 * slow); break; // one at a time, each with its knock [16D:1000]
        case 'dice': seen.apply(e, g); await this.wait((e.dealer ? 420 : 180) * slow); break;
        case 'bid': seen.apply(e, g); await this.wait(180 * slow); break;
        case 'case': seen.apply(e, g); this.o.other(e); if (e.open && !this.o.calm()) { await this.run(420 * slow, (q) => { m.reveal = q; }); } m.reveal = 1; break; // the flecks draw together into the picture
        default: seen.apply(e, g); this.o.other(e); break;
      }
    }
    if (mine !== this.cut) return; if (veil) { this.o.curtain?.(null); void this.o.dark(false, 500); } seen.settle(g.s); m.fall = m.reveal = m.gate = 1; m.card = [0, 0]; this.o.numbers();
  }
  /** The guards who step in the same breath, from here to the next thing that is not a guard's step. */
  private guards(events: Event[], from: number, seen: Seen, g: Game) {
    const out = new Map<number, [number, number]>(); if (seen.place === 'overworld') return out;
    for (let i = from + 1; i < events.length; i++) { const e = events[i]; if (e.e === 'say' || e.e === 'sound') continue; if (e.e !== 'walks') break; const o = seen.guards[e.at]; if (!o) continue; const d: [number, number] = [e.x - o.x, e.y - o.y]; if (!d[0] && !d[1]) continue; seen.apply(e, g); out.set(e.at, d); } return out;
  }
  /** A fight begins: the picture goes for a moment and comes back close by. Only out of doors; below ground you are close enough. */
  private async near(slow: number) { const { seen } = this.o; if (seen.fight || seen.place !== 'overworld' || !seen.card) return; const f = this.o.fight(); if (!f) return; const sweeps = this.o.sweeps?.() ?? false; if (!sweeps) await this.o.dark(true, STAGING.open * slow); seen.fight = f; if (!sweeps) await this.o.dark(false, STAGING.open * slow); await this.o.staged?.({ what: 'open' }); }
  private async blow(hit: boolean, nobody: boolean) { const m = this.o.motion; if (nobody) return this.wait(BLOW * this.o.slower()); if (this.o.seen.fight) { m.hero = [14, -8]; await this.wait(50); m.hero = [0, 0]; } if (hit) { m.card = [4, 0]; await this.wait(60); m.card = [-2, 0]; await this.wait(50); m.card = [0, 0]; await this.wait(Math.max(0, BLOW * this.o.slower() - 110)); } else await this.wait(BLOW * this.o.slower()); }
  private async lunge(hit: boolean) { const m = this.o.motion, from = this.o.seen.card?.from ?? 3, [dx, dy] = this.o.seen.fight ? [-7, 5] : [[0, 5], [-5, 0], [0, -5], [5, 0]][from]; m.card = [dx, dy]; await this.wait(70); if (hit) this.o.glow('hurt'); m.card = [0, 0]; if (this.o.seen.fight && hit) { m.hero = [-5, 2]; await this.wait(60); m.hero = [0, 0]; } await this.wait(Math.max(0, BLOW * this.o.slower() - 70)); }
  /** Pegasus. Five legs, and between them he hangs in the air. Nothing can be done, and nothing is said until he sets you down [14E:3000-3450]. */
  private async fly(events: Event[], g: Game) {
    const { seen, motion: m, noise } = this.o, mine = this.cut, back = !events.some((e) => e.e === 'say' && e.id === 'overworld.pegasus'), legs = journeys.flight.legs, order = back ? [...legs].reverse() : legs, start = seen.land; seen.land = 2; seen.card = null; seen.flying = true; seen.aboard = true; this.o.numbers();
    await this.o.dark(false);
    for (const [n, l] of order.entries()) {
      const [a, b] = back ? [l.x[1], l.x[0]] : [l.x[0], l.x[1]], way = back ? -1 : 1; seen.water = l.water === 'storm' ? 'storm' : 'calm'; noise.play(3, l.water === 'storm' ? 3 : 2); seen.you = { x: a, y: l.y, face: back ? 3 : 1 };
      for (let x = a; x !== b; x += way) { if (mine !== this.cut) return; seen.you.x = x + way; Object.assign(m, { dx: way, dy: 0 }); await this.run(CELL, (q) => { m.step = q; }); } Object.assign(m, { dx: 0, step: 1 }); if (n < 4) await this.wait(HANG);
    }
    seen.flying = false; seen.aboard = false; if (back) seen.land = start; else void g; noise.hush();
  }
}
