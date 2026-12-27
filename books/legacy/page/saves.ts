// Saved games. After Landor's src/saves.ts, with this book's key: the game going on, six places to save by hand, and one that quietly keeps the game you were
// playing before you began or loaded another. src/save.ts turns a game into text and back. Beside each lies a card with a picture and what has been said.
// Not taken over from Landor: the copy kept with the account or the home server. That comes with the move to shared/.
import type { Game } from '../src/game.ts';
import { load, save, type Saved } from '../src/save.ts';
import type { Kept } from './memory.ts';
import { W } from './words.ts';
import book from '../book.json' with { type: 'json' };

export const KEY = book.save_key;
export type Key = 'auto' | 'before' | `slot${number}`;
export const SLOTS: Key[] = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'];
export interface Line { t: string; day: number; n?: number }
export interface Card { at: number; place: string; name: string; level: number; day: number; pic?: string; over?: boolean; lines: Line[]; memory?: Kept }
const at = (k: Key) => (k === 'auto' ? KEY : `${KEY}-${k}`), note = (k: Key) => `${at(k)}-card`;
/** When the browser refuses to keep anything, games are kept here for as long as the page is open. */
const memory = new Map<string, string>(); let refused = false;
export const onlyMemory = () => refused;
const read = (k: string) => { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch { refused = true; } return memory.get(k) ?? null; };
function write(k: string, v: string | null): boolean { try { if (v === null) { localStorage.removeItem(k); memory.delete(k); } else { localStorage.setItem(k, v); memory.delete(k); } return true; } catch { refused = true; if (v === null) memory.delete(k); else memory.set(k, v); return false; } }
export function card(k: Key): Card | null { const text = read(at(k)); if (!text) return null; try { const c = JSON.parse(read(note(k)) ?? 'null'); if (c) return c; } catch { /* made anew below */ } try { const s = (JSON.parse(text) as Saved).state; return { at: 0, place: '', name: s.name, level: s.hero.level, day: Math.floor(s.days) + 1, lines: [] }; } catch { return null; } }
export function take(k: Key): { game: Game; card: Card } | null { const text = read(at(k)), c = card(k); if (!text || !c) return null; const game = load(text); return game && { game, card: c }; }
/** False if the browser would not. The game is then still kept while the page is open. */
export function keep(k: Key, g: Game, c: Card): boolean { const a = write(at(k), save(g)), b = write(note(k), JSON.stringify(c)); return a && b; }
export function drop(k: Key) { write(at(k), null); write(note(k), null); }
/** Before another game takes over, put the present one aside. */
export function setAside() { const text = read(at('auto')), c = card('auto'); if (!text || !c || c.over) return; write(at('before'), text); write(note('before'), JSON.stringify(c)); }
export function ago(t: number) {
  if (!t) return W.ago.earlier; const m = Math.round((Date.now() - t) / 60000); if (m < 1) return W.ago.now; if (m < 60) return W.ago.minutes(m); const d = new Date(t), clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? W.ago.today(clock) : W.ago.on(d.toLocaleDateString([], { day: 'numeric', month: 'short' }), clock);
}
