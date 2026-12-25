// The volume and mute controls, and the small speaker on the title.
import { sound } from '../sound.ts';

function slider(name: string, key: 'music' | 'fx') {
  const l = document.createElement('label'), i = document.createElement('input'), t = document.createElement('span'); l.className = 'volume'; t.textContent = name; i.type = 'range'; i.min = '0'; i.max = '100'; i.step = '5'; i.value = String(Math.round(sound.settings[key] * 100)); i.dataset.k = 'vol' + key;
  i.addEventListener('input', () => sound.set({ [key]: +i.value / 100 })); i.addEventListener('change', () => { if (key === 'fx') sound.fx('coin'); }); i.addEventListener('keydown', (e) => e.stopPropagation()); l.append(t, i); return l;
}
/** Sound on or off, and a slider each for the music and everything else. */
export function soundControls(): HTMLElement {
  const box = document.createElement('div'), b = document.createElement('button'); box.className = 'sound'; b.type = 'button'; b.className = 'btn'; b.dataset.k = 'mute';
  const show = () => { b.textContent = sound.settings.on ? 'Turn sound off' : 'Turn sound on'; }; show(); b.addEventListener('click', () => { sound.set({ on: !sound.settings.on }); show(); }); box.append(slider('Music', 'music'), slider('Sounds', 'fx'), b); return box;
}
const speaker = document.createElement('button'); speaker.type = 'button'; speaker.className = 'speaker btn';
const say = () => { speaker.textContent = !sound.settings.on ? 'Sound is off' : sound.awake ? 'Sound is on' : '♪ Play the theme'; speaker.setAttribute('aria-pressed', String(sound.settings.on && sound.awake)); };
speaker.addEventListener('click', () => { if (performance.now() - sound.wokeAt > 900) sound.set({ on: !sound.settings.on }); say(); /* the tap that wakes the engine must not switch it off again */ }); sound.onChange(say); say();
export const titleSpeaker = speaker;
// a light tick under every button, and the turn of a page when someone speaks
addEventListener('click', (e) => { const b = (e.target as HTMLElement | null)?.closest?.('button'); if (b) sound.fx(b.dataset.k === 'hear' ? 'page' : 'tap'); }, { capture: true });
