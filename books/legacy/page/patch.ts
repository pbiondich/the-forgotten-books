// Copied from Landor (books/landor/src/patch.ts) as it stands; to move to shared/.
// Bring a part of the page up to date without building it anew. Everything here is described afresh after each event, and only what
// differs is changed: a button that is still there stays the same button, so a press, the keyboard's place and a screen reader's keep theirs.
type Acting = HTMLElement & { act?: (e: Event) => void };
/** Give an element something to do when pressed, in a way that `patch` can carry over. */
export function press(el: HTMLElement, fn: (e: Event) => void) { (el as Acting).act = fn; el.addEventListener('click', (e) => (el as Acting).act?.(e)); }
const keyOf = (n: Node) => (n instanceof HTMLElement ? n.dataset.k || n.id || '' : '');
/** Pictures that are drawn or loaded rather than described are taken as they come. The small map is drawn again after every event anyway. */
const drawn = (n: Node) => n instanceof HTMLCanvasElement && n.id !== 'chart';
const alike = (a: Node, b: Node) => a.nodeName === b.nodeName && keyOf(a) === keyOf(b) && !drawn(b) && !(a instanceof HTMLImageElement && a.getAttribute('src') !== (b as HTMLImageElement).getAttribute('src')) && !(a instanceof HTMLInputElement) && !!(a as Acting).act === !!(b as Acting).act;
export function patch(into: Element, kids: readonly Node[]) {
  const old = [...into.childNodes], used = new Set<Node>(), take = (b: Node) => { const a = old.find((o) => !used.has(o) && alike(o, b)); if (a) used.add(a); return a; };
  const now = kids.map((b) => { const a = take(b); if (!a) return b; if (a !== b) same(a, b); return a; });
  for (const o of old) if (!now.includes(o)) o.remove();
  now.forEach((n, i) => { if (into.childNodes[i] !== n) into.insertBefore(n, into.childNodes[i] ?? null); });
}
function same(a: Node, b: Node) {
  if (!(a instanceof Element) || !(b instanceof Element)) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if ((b as Acting).act) (a as Acting).act = (b as Acting).act; patch(a, [...b.childNodes]);
}
