// Copied from Landor (books/landor/src/pad.ts) but for one line: this book's compiler wants its constructor's field written out. To move to shared/.
// Game controllers. The left stick or the cross walks; when there is something to choose, they move between the buttons instead.
export type Want = 'walk' | 'choose';
export interface Hooks {
  /** Where the buttons to choose from are, nearest matter first; null when the hero is free to walk. */ scope(): HTMLElement | null;
  hold(dir: number): void; act(what: 'main' | 'back' | 'more' | 'map' | 'menu' | 'satchel' | 'actions' | 'prev' | 'next'): void; steer(dx: number, dy: number, zoom: number): boolean; tick(): void; found(on: boolean): void; used(): void;
}
const OK = 'button:not(:disabled), summary, input, a[href], [tabindex="0"]:not(canvas)';
const reach = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>(OK)].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden');
export class Pad {
  private was: boolean[] = []; private dir = -1; private since = 0; private last = 0; private walking = -1; private seen = false; name = ''; blocked = false; private o: Hooks;
  constructor(o: Hooks) { this.o = o;
    addEventListener('gamepadconnected', (e) => { this.name = (e as GamepadEvent).gamepad.id; if (!this.seen) { this.seen = true; o.found(true); } }); addEventListener('gamepaddisconnected', () => { if (!this.get()) { this.seen = false; this.name = ''; this.release(); o.found(false); } });
  }
  get on() { return this.seen; }
  private get(): Gamepad | null { try { let best: Gamepad | null = null; for (const g of navigator.getGamepads?.() ?? []) if (g?.connected && (!best || g.timestamp > best.timestamp)) best = g; return best; } catch { this.blocked = true; return null; } }
  private release() { if (this.walking >= 0) { this.walking = -1; this.o.hold(-1); } this.dir = -1; }
  buzz(strong: number, ms: number) { const g = this.get() as any; try { g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: strong * 0.6 })?.catch?.(() => {}); } catch { /* no motors */ } }
  /** Call once a picture. */
  poll(now: number) {
    if (this.blocked) return; const g = this.get(); if (!g) return; if (!this.seen) { this.seen = true; this.name = g.id; this.o.found(true); }
    const down = (i: number) => !!g.buttons[i]?.pressed || (g.buttons[i]?.value ?? 0) > 0.5, hit = (i: number) => down(i) && !this.was[i], ax = (i: number) => (Math.abs(g.axes[i] ?? 0) > 0.18 ? g.axes[i] : 0), scope = this.o.scope(), dt = Math.min(50, now - this.last); this.last = now;
    let d = down(12) ? 0 : down(15) ? 1 : down(13) ? 2 : down(14) ? 3 : -1; const x = ax(0), y = ax(1); if (d < 0 && Math.hypot(x, y) > 0.5) { d = Math.abs(x) > Math.abs(y) * (this.dir === 1 || this.dir === 3 ? 0.8 : 1.25) ? (x > 0 ? 1 : 3) : y > 0 ? 2 : 0; }
    if (d >= 0 || g.buttons.some((_, i) => hit(i)) || Math.hypot(ax(2), ax(3)) > 0) this.o.used();
    const rx = ax(2), ry = ax(3), z = (g.buttons[7]?.value ?? 0) - (g.buttons[6]?.value ?? 0), panned = this.o.steer(rx * dt * 0.9, ry * dt * 0.9, z * dt * 0.0022);
    if (ry && !panned) this.scroller(scope)?.scrollBy(0, ry * dt * 0.9);
    if (scope) { if (this.walking >= 0) { this.walking = -1; this.o.hold(-1); } if (d >= 0 && (d !== this.dir || now - this.since > 0)) { if (d !== this.dir) this.since = now + 380; else this.since = now + 120; this.move(scope, d); } }
    else if (d !== this.walking) { this.walking = d; this.o.hold(d); }
    this.dir = d;
    if (hit(0)) { const f = document.activeElement as HTMLElement | null; if (scope) { if (f && scope.contains(f) && (f.tagName === 'BUTTON' || f.tagName === 'SUMMARY')) f.click(); else if (reach(scope).length) this.first(scope); else this.o.act('main'); } else this.o.act('main'); }
    for (const [i, w] of [[1, 'back'], [2, 'more'], [3, 'map'], [4, 'prev'], [5, 'next'], [8, 'map'], [9, 'menu']] as const) if (hit(i)) this.o.act(w);
    this.was = g.buttons.map((_, i) => down(i)); this.o.tick();
  }
  private scroller(scope: HTMLElement | null) { for (const e of [scope?.querySelector<HTMLElement>('.leaf') ?? null, scope, document.getElementById('panel'), document.getElementById('side')]) if (e && e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null; }
  /** Put the marker somewhere sensible: the gold button, or the first. */
  first(scope: HTMLElement) { const all = reach(scope), f = document.activeElement as HTMLElement | null; if (f && all.includes(f)) return; (all.find((e) => e.classList.contains('main')) ?? all[0])?.focus({ preventScroll: true }); }
  /** The arrow keys move the marker the same way in a window that wants them to. */
  nudge(scope: HTMLElement, d: number) { this.move(scope, d); }
  private move(scope: HTMLElement, d: number) {
    const all = reach(scope), f = document.activeElement as HTMLElement | null; if (!f || !all.includes(f)) { this.first(scope); return; }
    const over = d === 0 ? f.closest<HTMLElement>('[data-up]')?.dataset.up : undefined, goal = over ? scope.querySelector<HTMLElement>(over) : null; if (goal) { goal.focus({ preventScroll: true }); return; } // a row of buttons can name what lies above it
    if (f.tagName === 'INPUT' && (f as HTMLInputElement).type === 'range' && d & 1) { const i = f as HTMLInputElement; if (d === 1) i.stepUp(); else i.stepDown(); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const a = f.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, near = Infinity;
    for (const e of all) { if (e === f) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, along = d === 0 ? a.top - b.bottom : d === 2 ? b.top - a.bottom : d === 1 ? b.left - a.right : a.left - b.right; if (along < -Math.min(8, (d & 1 ? b.width : b.height) / 2)) continue; if (d === 0 ? y >= ay : d === 2 ? y <= ay : d === 1 ? x <= ax : x >= ax) continue; const across = d & 1 ? Math.max(0, Math.abs(y - ay) - (a.height + b.height) / 2 + 2) : Math.max(0, b.left - a.right, a.left - b.right), off = d & 1 ? Math.abs(y - ay) : Math.abs(x - ax), v = Math.max(0, along) + across * 2.5 + off * 0.12; if (d & 1 && across > 0) continue; if (v < near) { near = v; best = e; } }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }
}
