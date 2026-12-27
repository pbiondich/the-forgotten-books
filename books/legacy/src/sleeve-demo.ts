// The sleeve on a page of its own (web/sleeve.html), to be seen and judged before the game's page exists.
import { Sleeve } from './sleeve.ts';
const $ = <E extends HTMLElement>(q: string) => document.querySelector(q) as E, calm = matchMedia('(prefers-reduced-motion: reduce)');
const say = () => { $('#turn span').textContent = 'Turn over'; $('#open').textContent = sleeve.open ? 'Put them back' : 'Slide out the disk'; $('#near').textContent = sleeve.close ? 'Hold it back' : 'Look closer'; ($('#near') as HTMLButtonElement).disabled = sleeve.open; $('#near').hidden = $('#open').hidden = !sleeve.solid; };
const sleeve = new Sleeve({ get calm() { return calm.matches || forced; }, set calm(v) { forced = v; }, changed: () => say() }, $<HTMLImageElement>('#shelf .front')); var forced = false;
document.body.prepend(sleeve.air); $('#turn').onclick = () => sleeve.flip(); $('#open').onclick = () => sleeve.pull(); $('#near').onclick = () => sleeve.closer(); addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (sleeve.close) sleeve.closer(false); else if (sleeve.open) sleeve.pull(false); } }); sleeve.show(); say(); Object.assign(window, { sleeve });
