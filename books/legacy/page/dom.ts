// Making the page's parts. The manner is Landor's (`h` and `button` in its src/ui.ts); to move to shared/ with patch.ts.
import { press } from './patch.ts';
export type Kid = Node | string | null | false | undefined;
export function h(tag: string, props: Record<string, any> = {}, ...kids: Kid[]): HTMLElement {
  const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k === 'on') press(e, v); else if (k === 'cls') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v === true ? '' : String(v)); }
  e.append(...(kids.filter((k) => k !== null && k !== undefined && k !== false) as (Node | string)[])); return e;
}
export interface Look { note?: string; key?: string; cls?: string; off?: boolean; k?: string; pressed?: boolean; chosen?: boolean; label?: string }
export function button(label: Kid, on: () => void, o: Look = {}): HTMLElement {
  return h('button', { type: 'button', cls: `btn ${o.cls ?? ''}`.trim(), on, disabled: o.off, 'data-k': o.k, 'aria-pressed': o.pressed === undefined ? undefined : String(o.pressed), role: o.chosen === undefined ? undefined : 'radio', 'aria-checked': o.chosen === undefined ? undefined : String(o.chosen), 'aria-label': o.label }, typeof label === 'string' ? h('span', {}, label) : label, o.note ? h('small', {}, o.note) : null, o.key ? h('kbd', {}, o.key) : null);
}
