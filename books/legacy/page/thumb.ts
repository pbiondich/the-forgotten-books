// Copied from Landor (books/landor/src/thumb.ts) as it stands; to move to shared/.
// Walking with one thumb: put it down anywhere on the picture and lean the way you want to go. A tap without leaning is still a tap.
export interface Thumb { may(): boolean; hold(dir: number): void; tap(e: PointerEvent): void }
export function thumb(view: HTMLElement, o: Thumb) {
  const ring = document.createElement('div'), nub = document.createElement('i'); ring.id = 'stick'; ring.hidden = true; ring.append(nub); view.parentElement!.append(ring);
  let id = -1, x0 = 0, y0 = 0, dir = -1, leaning = false, start: PointerEvent | null = null;
  const end = (e: PointerEvent, tapped: boolean) => { if (e.pointerId !== id) return; id = -1; ring.hidden = true; if (leaning) { leaning = false; dir = -1; o.hold(-1); } else if (tapped && start) o.tap(start); start = null; };
  view.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || !o.may()) { if (e.button <= 0) o.tap(e); return; } if (id >= 0) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; start = e; leaning = false; dir = -1; try { view.setPointerCapture(id); } catch { /* gone already */ } });
  view.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; if (!o.may()) { end(e, false); return; } let dx = e.clientX - x0, dy = e.clientY - y0, far = Math.hypot(dx, dy); if (!leaning && far < 14) return;
    if (!leaning) { leaning = true; const r = view.parentElement!.getBoundingClientRect(); ring.style.left = `${x0 - r.left}px`; ring.style.top = `${y0 - r.top}px`; ring.hidden = false; }
    const max = 46; if (far > max + 26) { x0 += dx * (1 - (max + 26) / far); y0 += dy * (1 - (max + 26) / far); const r = view.parentElement!.getBoundingClientRect(); ring.style.left = `${x0 - r.left}px`; ring.style.top = `${y0 - r.top}px`; dx = e.clientX - x0; dy = e.clientY - y0; far = max + 26; } // the ring follows a long reach
    const k = Math.min(1, max / far); nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`; if (far < 14) return;
    const flat = Math.abs(dx) > Math.abs(dy) * (dir === 1 || dir === 3 ? 0.75 : dir < 0 ? 1 : 1.33), d = flat ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0; if (d !== dir) { dir = d; ring.dataset.dir = String(d); o.hold(d); }
  });
  view.addEventListener('pointerup', (e) => end(e, true)); view.addEventListener('pointercancel', (e) => end(e, false)); view.addEventListener('lostpointercapture', (e) => end(e, false));
}
