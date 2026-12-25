// The name of a place, in large letters across the view, when you reach it. It never gets in the way of a key or a tap.
let card: HTMLElement | null = null, timer = 0;
export function placard(name: string, under: string, long: number, still: boolean) {
  if (!card) { card = document.createElement('div'); card.id = 'card'; card.setAttribute('aria-hidden', 'true'); document.getElementById('stage')!.append(card); }
  clearTimeout(timer); const b = document.createElement('b'), i = document.createElement('i'), s = document.createElement('small'); b.textContent = name; s.textContent = under; card.replaceChildren(b, i, ...(under ? [s] : []));
  card.className = ''; void card.offsetWidth; card.style.setProperty('--long', long + 'ms'); card.className = still ? 'on still' : 'on'; timer = window.setTimeout(clearCard, long);
}
export function clearCard() { clearTimeout(timer); if (card) card.className = ''; }
