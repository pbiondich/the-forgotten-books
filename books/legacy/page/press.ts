// Copied from Landor (books/landor/src/press.ts) as it stands; to move to shared/.
// One press is one press, on the button it began on, whatever the page does while the finger is down.
// Buttons come and go as the game moves. A browser drops a press whose button was replaced before the finger came up, and on a touch screen
// it gives the press to whatever has slid under the finger since: a slow Draw could become the Deal of a new hand, bet and all. Here the
// press goes to the button it began on, wherever that is now, or to the one that has taken its place, or to nothing.
interface Press { id: number; key: string; from: HTMLElement | null; x: number; y: number }
const keyOf = (b: HTMLElement) => b.dataset.k ?? b.textContent ?? '', near = (e: MouseEvent, p: { x: number; y: number }, by: number) => Math.hypot(e.clientX - p.x, e.clientY - p.y) < by;
const usable = (q: HTMLElement) => !!q.offsetParent && !(q as HTMLButtonElement).disabled && !q.closest('[inert]'), within = (q: HTMLElement, x: number, y: number) => { const r = q.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
let press: Press | null = null, given: { t: number; x: number; y: number } | null = null, up = 0;

addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button) { press = null; return; } const b = (e.target as Element | null)?.closest?.('button') ?? null; press = { id: e.pointerId, key: b ? keyOf(b) : '', from: b, x: e.clientX, y: e.clientY }; up = 0;
}, { capture: true });
addEventListener('pointercancel', () => { press = null; }, { capture: true });
addEventListener('pointerup', (e) => {
  const p = press; up = performance.now(); if (!p?.from || p.id !== e.pointerId || !near(e, p, 24) || (p.from.isConnected && within(p.from, p.x, p.y))) return; // it is still where it was: the browser's own click is right
  const b = p.from.isConnected ? p.from : [...document.querySelectorAll<HTMLElement>('button')].find((q) => keyOf(q) === p.key && usable(q)); given = { t: performance.now(), x: e.clientX, y: e.clientY }; if (b && usable(b)) b.click();
}, { capture: true });
addEventListener('click', (e) => {
  if (!e.isTrusted || !e.detail) return; const g = given, p = press, stop = () => { e.stopImmediatePropagation(); e.preventDefault(); }; given = null; press = null;
  if (g && performance.now() - g.t < 450 && near(e, g, 30)) { stop(); return; } // some browsers still send a click of their own
  const b = (e.target as Element | null)?.closest?.('button'); if (b && p && up && performance.now() - up < 450 && near(e, p, 24) && p.from !== b && (!p.from || p.key !== keyOf(b))) stop(); // the press began on something else
}, { capture: true });

// A key held down a little too long presses once. Without this a slow Enter on "New game" ran straight through the name, the choice of
// difficulty and the whole opening, and a slow 1 spent every Magic Missile. Walking, waiting, sliders, scrolling and typing do go on.
const GOES_ON = /^(Arrow.*|Page.*|Home|End|Tab|Backspace|Delete| |[wasd+=_-])$/i;
addEventListener('keydown', (e) => {
  if (!e.repeat || GOES_ON.test(e.key) || (e.key !== 'Enter' && e.key !== 'Escape' && (e.target as Element | null)?.tagName === 'INPUT')) return;
  e.preventDefault(); e.stopImmediatePropagation();
}, { capture: true });
