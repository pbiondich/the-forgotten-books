// Saved games. The autosave keeps the place and shape it has always had; beside it are six places to save by hand,
// and one that quietly keeps the game you were playing before you began or loaded another.
// Where the page offers it, everything is also kept with the account (on claude.ai) or on the server it came from (tools/home.mjs), so that a game can go on from another device.
import type { State } from './game.ts';
import { journal } from './rumours.ts';

export const SAVE = 'questron2-landor';
export type Key = 'auto' | 'before' | `slot${number}`;
export const SLOTS: Key[] = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'];
export interface Card { at: number; place: string; pic?: string; gone?: boolean }
export interface Saved extends Card { state: State }
const where = (k: Key) => (k === 'auto' ? SAVE : `${SAVE}-${k}`), note = (k: Key) => `${SAVE}-${k}-card`;
const read = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { return null; } };
const write = (k: string, v: unknown) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const sound = (s: any): s is State => s?.v === 1 && !!s.hero && typeof s.seen === 'string';

const listeners = new Set<() => void>(); export const onSaves = (f: () => void) => listeners.add(f);
export function saved(k: Key): Saved | null { const s = read(where(k)); if (!sound(s)) return null; const c = read(note(k)) ?? {}; return { at: c.at ?? 0, place: c.place ?? '', pic: c.pic, state: s }; }
/** Keep a game. Returns false if the browser would not. */
export function keep(k: Key, s: State, card: Card, tell = true) { const ok = write(where(k), s) && write(note(k), card); if (tell && ok) send(k, k === 'auto' ? 20000 : 0); return ok; }
export function drop(k: Key) { write(where(k), null); write(note(k), { at: Date.now(), place: '', gone: true }); send(k, 0); }
/** Before a different game takes over, put the present one aside. */
export function setAside() { const s = saved('auto'); if (s && !s.state.over) keep('before', s.state, { at: s.at || Date.now(), place: s.place, pic: s.pic }); }

/** One line on how far a game has come. */
export const chapter = (s: State) => { try { return journal(s).title; } catch { return 'On the road'; } };
export function ago(at: number) {
  if (!at) return 'Earlier'; const m = Math.round((Date.now() - at) / 60000); if (m < 1) return 'Just now'; if (m < 60) return `${m} minute${m > 1 ? 's' : ''} ago`; const d = new Date(at), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? `Today, ${t}` : `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })}, ${t}`;
}

// ---- kept with the account --------------------------------------------------------------------------
type Doc = { get(): Promise<any>; set(v: any): Promise<any> };
let shelf: ((k: Key) => Doc) | null = null, cloud: 'waiting' | 'on' | 'home' | 'off' = 'waiting'; export const cloudState = () => cloud;
const queue = new Map<Key, number>(), busy = new Set<Key>();
async function push(k: Key) {
  const t = queue.get(k); if (t) clearTimeout(t); queue.delete(k); if (!shelf) return; if (busy.has(k)) { send(k, 2000); return; } busy.add(k); const s = saved(k), c = read(note(k)) as Card | null;
  try { if (s) await shelf(k).set({ at: s.at, place: s.place, pic: s.pic ?? '', state: JSON.stringify(s.state), gone: false }); else if (c?.gone) await shelf(k).set({ at: c.at, place: '', pic: '', state: '', gone: true }); } catch { /* the copy in this browser is enough; the next save tries again */ } busy.delete(k);
}
function send(k: Key, wait: number) { if (!shelf) return; const t = queue.get(k); if (t && wait) return; if (t) clearTimeout(t); queue.set(k, window.setTimeout(() => void push(k), wait)); }
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const k of [...queue.keys()]) void push(k); });
/** The shelf of a home server: one small file a game, read and written over the web. Only a page built by tools/home.mjs names one. */
const home = (at: string) => (k: Key): Doc => ({
  async get() { const r = await fetch(`${at}${k}.json`, { cache: 'no-store' }); if (r.status === 404) return { exists: false }; if (!r.ok) throw new Error(`saves: ${r.status}`); const v = await r.json(); return { exists: true, data: () => v }; },
  async set(v) { const r = await fetch(`${at}${k}.json`, { method: 'PUT', body: JSON.stringify(v), headers: { 'Content-Type': 'application/json' } }); if (!r.ok) throw new Error(`saves: ${r.status}`); },
});
/** `mayReplace` says whether the autosave may still be swapped for a newer one from another device. */
export async function connect(mayReplace: () => boolean) {
  const claude = (window as any).claude, own = document.querySelector<HTMLMetaElement>('meta[name="landor-saves"]')?.content; if (!own && !claude?.use) { cloud = 'off'; return; }
  try {
    let at: (k: Key) => Doc; if (own) at = home(own); else { const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user ? await user.id() : null; if (!id) { cloud = 'off'; tell(); return; } at = (k) => db.doc(`data/users/${id}/${k}`); }
    const all: Key[] = ['auto', 'before', ...SLOTS];
    await Promise.all(all.map(async (k) => {
      const snap = await at(k).get(), far = snap.exists ? snap.data() : null, near = saved(k), mine = near?.at ?? (read(note(k)) as Card | null)?.at ?? 0;
      if (far && far.at > mine) {
        if (far.gone) { write(where(k), null); write(note(k), { at: far.at, place: '', gone: true }); return; } let s: unknown = null; try { s = JSON.parse(far.state); } catch { return; } if (!sound(s)) return;
        const card = { at: far.at, place: String(far.place ?? ''), pic: /^data:image\/jpeg;base64,/.test(far.pic) ? far.pic : undefined };
        if (k === 'auto' && !mayReplace()) keep('before', s, card, false); else { if (k === 'auto' && near) keep('before', near.state, near, false); keep(k, s, card, false); }
      }
    }));
    tell(); shelf = at; cloud = own ? 'home' : 'on'; for (const k of all) { const n = saved(k); if (n) { const snap = await at(k).get(); if (!snap.exists || snap.data().at < n.at || !n.at) { if (!n.at) write(note(k), { at: Date.now(), place: n.place, pic: n.pic }); void push(k); } } }
  } catch { cloud = 'off'; } tell();
}
const tell = () => { for (const f of listeners) f(); };
addEventListener('storage', (e) => { if (e.key === SAVE) tell(); }); // the same game went on in another tab
