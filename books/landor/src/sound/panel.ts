// The volume and mute controls, and the small speaker on the title.
import { sound, type Fx, type Ground } from '../sound.ts';

function slider(name: string, key: 'music' | 'fx') {
  const l = document.createElement('label'), i = document.createElement('input'), t = document.createElement('span'); l.className = 'volume'; t.textContent = name; i.type = 'range'; i.min = '0'; i.max = '100'; i.step = '5'; i.value = String(Math.round(sound.settings[key] * 100)); i.dataset.k = 'vol' + key;
  i.addEventListener('input', () => sound.set({ [key]: +i.value / 100 })); i.addEventListener('change', () => { if (key === 'fx') sound.fx('coin'); }); i.addEventListener('keydown', (e) => e.stopPropagation()); l.append(t, i); return l;
}
// ---- a list of every sound, to try one by one and mark those that are wrong --------------------------------------
const walk = (g: Ground) => () => { for (let i = 0; i < 6; i++) setTimeout(() => sound.step(g), i * 270); };
const play = (n: Fx, o: Parameters<typeof sound.fx>[1] = {}) => () => sound.fx(n, o), blow = (a: Fx, b: Fx, pitch = 1) => () => { sound.fx(a); sound.fx(b, { delay: 75, pitch }); };
const LIST: [string, [string, () => void][]][] = [
  ['Walking', [['Grass', walk('grass')], ['Forest', walk('forest')], ['Sand', walk('sand')], ['Snow', walk('snow')], ['Rock', walk('rock')], ['Swamp', walk('mud')], ['Stone', walk('stone')], ['Wood', walk('wood')], ['Hooves', walk('hoof')], ['Boat', () => sound.step('water')], ['Eagle', () => sound.step('wing')], ['Bump into a wall', play('bump')], ['Stairs', play('stairs')]]],
  ['Weapons', [['Dagger', blow('swing.thrust', 'hit.blade', 1.12)], ['Sword', blow('swing.heavy', 'hit.blade', 0.84)], ['Hammer', blow('swing.heavy', 'hit.blunt')], ['Staff', blow('swing', 'hit.blunt')], ['Bow', () => { sound.fx('bow'); sound.fx('hit.arrow', { delay: 130 }); }], ['Heavy blow', play('crit')], ['Miss', () => { sound.fx('swing'); sound.fx('miss', { delay: 75 }); }], ['Blocked', play('block')], ['You are hit', play('hurt')], ['Someone falls', play('fall')], ['Creature crumbles', play('dust')]]],
  ['Fights', [['Creature appears', play('meet')], ['Boss rumble', play('rumble')], ['Alarm', play('alarm')]]],
  ['Creatures', (['growl', 'roar', 'hiss', 'buzz', 'shriek', 'moan', 'squelch', 'click', 'shout', 'splash'] as const).map((c): [string, () => void] => [c[0].toUpperCase() + c.slice(1), play(`cry.${c}`)])],
  ['Spells', [['Magic Missile', play('missile.cast')], ['Missile lands', play('missile.hit')], ['Fireball', play('fire.cast')], ['Fireball lands', play('fire.hit')], ['Sonic Whine', play('sonic')], ['Time Sap', play('time.stop')], ['Time runs again', play('time.go')], ['Fizzle', play('fizzle')], ['Backfire', play('curse')], ['Lightning', play('spark')], ['Healing', play('heal')], ['Ward', play('ward')], ['Vanish', play('vanish')]]],
  ['Places and things', [['Enter a town', play('arrive')], ['Castle gate', play('gate')], ['Door', play('door')], ['Tomb slab', play('slab')], ['Locked', play('locked')], ['Chest', play('chest')], ['Trap', play('trap')], ['Prize', play('prize')], ['Coin', play('coin')], ['Coins', play('coins')], ['Buy goods', play('equip')], ['Drink', play('drink')], ['Card', play('card')], ['Card turned over', play('card.flip')], ['Shuffle', play('card.shuffle')], ['Chip', play('chip')], ['Stake lost', play('chips.lost')], ['Payout', play('payout')], ['Big payout', play('payout.big')], ['Wheel ball', play('ball')], ['Ball settles', play('ball.rest')], ['Refused', play('deny')], ['Page turn', play('page')], ['Thunder', play('thunder')]]],
];
const marked = new Set<string>(); let listOpen = false, marking = false;
/** On the hidden page (src/menu.ts), beside the visits. */
export function tryOut(): HTMLElement {
  const box = document.createElement('details'), top = document.createElement('summary'), mark = document.createElement('label'), tick = document.createElement('input'), told = document.createElement('p'); box.className = 'tryout'; box.open = listOpen; top.textContent = 'Try each sound'; box.addEventListener('toggle', () => { listOpen = box.open; });
  tick.type = 'checkbox'; tick.checked = marking; tick.addEventListener('change', () => { marking = tick.checked; }); mark.append(tick, ' Mark the ones I press as wrong'); told.setAttribute('aria-live', 'polite');
  const say = () => { told.textContent = marked.size ? 'Wrong so far: ' + [...marked].join(', ') + '.' : 'Turn on marking, then press a sound that is wrong. Its name is listed here for you to pass on.'; }; say(); box.append(top, mark, told);
  for (const [title, all] of LIST) { const h = document.createElement('h4'), row = document.createElement('div'); h.textContent = title; for (const [name, go] of all) { const b = document.createElement('button'), id = `${name} (${title.toLowerCase()})`; b.type = 'button'; b.className = 'btn'; b.dataset.k = 'try'; b.textContent = name; b.classList.toggle('wrong', marked.has(id)); b.addEventListener('click', () => { go(); if (!marking) return; if (!marked.delete(id)) marked.add(id); b.classList.toggle('wrong', marked.has(id)); say(); }); row.append(b); } box.append(h, row); }
  return box;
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
addEventListener('click', (e) => { const b = (e.target as HTMLElement | null)?.closest?.('button'); if (b && b.dataset.k !== 'try') sound.fx(b.dataset.k === 'hear' ? 'page' : 'tap'); }, { capture: true });
