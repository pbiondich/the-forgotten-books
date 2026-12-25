// A press that began before a redraw still counts.
// The buttons are built afresh whenever something happens, and while the hero walks that is many times a second. A browser drops a press
// whose button was replaced before the finger came up, so two presses in three were lost on the move. Here the press goes to the button
// that has taken its place.
interface Press { id: number; key: string; from: HTMLElement; x: number; y: number }
const keyOf = (b: HTMLElement) => b.dataset.k ?? b.textContent ?? '';
let press: Press | null = null, given: { t: number; x: number; y: number } | null = null;

addEventListener('pointerdown', (e) => {
  const b = (e.target as Element | null)?.closest?.('button'); press = b && e.isPrimary && e.button === 0 ? { id: e.pointerId, key: keyOf(b), from: b, x: e.clientX, y: e.clientY } : null;
}, { capture: true });
addEventListener('pointercancel', () => { press = null; }, { capture: true });
addEventListener('pointerup', (e) => {
  const p = press; press = null; if (!p || p.id !== e.pointerId || p.from.isConnected || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 24) return;
  const b = [...document.querySelectorAll<HTMLButtonElement>('button')].find((q) => keyOf(q) === p.key && q.offsetParent && !q.disabled && !q.closest('[inert]')); if (!b) return;
  given = { t: performance.now(), x: e.clientX, y: e.clientY }; b.click();
}, { capture: true });
// Some browsers still send a click of their own to whatever now lies under the finger. One press is one click.
addEventListener('click', (e) => {
  const g = given; if (!g || !e.isTrusted) return; if (performance.now() - g.t > 450) { given = null; return; }
  if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 30) { given = null; e.stopImmediatePropagation(); e.preventDefault(); }
}, { capture: true });
