// The Conclave of Sorcerers, and the end of the quest. Read from the original (docs/original-endgame.md) unless a line says it is invented.
// Nobody ever beats Mantor. You reach the circle, read Destruct from the Book of Magic, and lose 120 hit points for it.
import * as R from './rules.ts';
import * as Q from './story.ts';
import { DIRS, type Game, type Person } from './game.ts';
import { scent, type Choice, type Here, type PlaceRules } from './places.ts';
import { setLand } from './world.ts';
import { part, terms } from './ease.ts';

const CIRCLE = [34, 9, 41, 17] as const, CALL = [23, 28] as const, WOKEN = { x: 28, y1: 7, y2: 10 };
const flags = (g: Game) => (g.s.town!.flags ??= {});
export const inCircle = (g: Game) => g.s.x >= CIRCLE[0] && g.s.x <= CIRCLE[2] && g.s.y >= CIRCLE[1] && g.s.y <= CIRCLE[3];
/** Hit points a spell costs when it is read from the Book of Magic. */
const PRICE = { missile: 35, fireball: 70, destruct: 120 };
/** INVENTED, in the Story setting: his demons strike like the worst things in the Dungeon of Despair, and his Mind Zap falls less often (`zap` in ease.ts).
 *  In the original they hit no harder than the Realm's guards, but the Mind Zap falls on every turn: about 5,700 hit points between the gate and the circle. */
const FURY = 3200;
const hard = (g: Game) => !terms(g.s).meal;
const blow = (g: Game, p: Person) => (hard(g) ? R.guardAttack(g.r, g.s.hero, 211) : part(R.beastAttack(g.r, g.s.hero, p.cast === 'demon' ? FURY : FURY * 1.4), fury(g)));

/** INVENTED: the share of a blow that lands. In the Story setting each fall takes a third off, down to a fifth. */
const fury = (g: Game) => terms(g.s).blow * (terms(g.s).meal ? Math.max(0.2, 0.65 ** (g.s.falls ?? 0)) : 1);
const strong = (hp: number) => ({ hp, max: hp });
function wake(g: Game) {
  const f = flags(g); if (f.awake) return; f.awake = 1; for (const p of g.s.town!.people) p.still = false;
  g.say('The chanting stops. Six hooded heads turn, and Mantor looks up from the book.', 'bad'); g.events.push({ e: 'meet' });
}
/** Read a spell from the Book, paying for it in blood. */
function read(g: Game, spell: 0 | 1) {
  const h = g.s.hero, cost = spell ? PRICE.fireball : PRICE.missile; if (h.hp <= cost) { g.say('You have not enough blood left to pay for that.', 'dim'); return; }
  if (!g.targets(6).length) { g.say('No one is in line with your spell.', 'dim'); return; } g.hurt(cost); h.spells[spell]++; g.cast(spell);
}
/** The only way the quest ends. */
export function destruct(g: Game) {
  const s = g.s, h = s.hero, q = s.quest; if (s.over || s.town?.id !== 31 || !Q.holds(q, Q.BOOK)) return;
  if (h.hp < PRICE.destruct) { g.say('Destruct asks for 120 hit points, and you have not got them.', 'bad'); return; }
  if (!inCircle(g)) { g.say('You read the words of Destruct. Nothing happens. They must be spoken inside the circle.', 'dim'); g.events.push({ e: 'fizzle' }); return; }
  Q.loses(q, Q.BOOK); q.won = true; q.stage = Math.max(q.stage, 7); delete s.brink; h.hp = Math.max(h.hp - PRICE.destruct, 500);
  Object.assign(s, { town: null, fight: null, delve: null, riding: 0, wanted: null, land: 0, x: Q.CASTLE_AT.x, y: Q.CASTLE_AT.y + 1, dir: 2 }); setLand(0); s.back = { x: s.x, y: s.y }; g.look();
  g.events = [{ e: 'finale' }]; g.say('Mantor is destroyed, and the Evil Book with him. You are Count of Questron and Baron of Landor.', 'gold');
}
export const conclave: PlaceRules = {
  guards: { hp: (r) => 90 + (r() & 15), extra: 211 },
  enter(g) {
    const s = g.s, t = s.town!; s.brink = JSON.stringify({ hero: s.hero, quest: s.quest, back: s.back }); t.hostile = true;
    t.people = t.people.map((p): Person => (p.tile === 80 ? { ...p, cast: 'demon' } : { ...p, kind: 'guard', cast: 'sorcerer', still: true, ...strong(90 + (g.r() & 15)) }));
    t.people.push({ id: 642, kind: 'guard', tile: 82, x: 42, y: 6, hp: 999, max: 999, under: 0, cast: 'mantor', still: true });
    if (!s.falls) g.events.push({ e: 'scene', who: 'mantor', title: 'The Conclave of Sorcerers', text: 'The pit lets you out onto a road of black stone, hung over nothing at all.\nSomething leans on the inside of your skull. Mantor knows that you are here.' });
  },
  cell: (_g, _x, _y, t) => (t === 69 ? 94 : t),
  hush(g, spell) { if (spell !== 3) return false; g.say('Time keeps to Mantor\'s pace here. The spell does nothing.', 'dim'); return true; },
  struck(g, p) {
    if (p.cast !== 'mantor') return false; g.events.push({ e: 'hitPerson', id: p.id, amount: 0, x: p.x, y: p.y }); wake(g);
    if (!flags(g).scorned) { flags(g).scorned = 1; g.events.push({ e: 'scene', who: 'mantor', title: 'Mantor', text: 'You weakling! You will never outfight me!' }); } else g.say('Your blow goes through Mantor as if he were smoke.', 'dim'); return true;
  },
  step(g) {
    const s = g.s, f = flags(g); if (s.x === WOKEN.x && s.y >= WOKEN.y1 && s.y <= WOKEN.y2 && !f.awake) { wake(g); return true; }
    if (s.x === CALL[0] && s.y === CALL[1] && !f.morle) { f.morle = 1; if (s.falls) return false; g.events.push({ e: 'scene', who: 'morle', title: 'Morle the Magician', text: 'Behind the bars of light an old man in blue struggles to his feet.\nQuickly! In moments the evil book will be born!' }); return true; }
    if (inCircle(g) && !f.inside) { f.inside = 1; g.say('You are inside the circle. Read Destruct from the Book of Magic!', 'gold'); return true; }
    return s.town!.people.some((p) => p.cast === 'demon' && Math.abs(p.x - s.x) + Math.abs(p.y - s.y) === 1);
  },
  turn(g) {
    const s = g.s, t = s.town!, f = flags(g); f.turns = (f.turns ?? 0) + 1; if (t.people.filter((p) => p.cast === 'sorcerer').length < 6) wake(g);
    if (f.turns % terms(g.s).zap[f.awake ? 1 : 0] === 0) { const d = part(20 + (g.r() % 32), fury(g)); g.events.push({ e: 'zap' }); g.hurt(d); g.say(`Mantor's Mind Zap burns you for ${d}.`, 'bad'); if (g.checkDeath()) return true; }
    const trail = scent(g, 22), far = (x: number, y: number) => trail.get(y * 256 + x) ?? 99;
    for (const p of [...t.people]) {
      if (p.still) continue; const dx = s.x - p.x, dy = s.y - p.y, beside = () => Math.abs(s.x - p.x) + Math.abs(s.y - p.y) === 1, was = beside();
      if (!was && Math.abs(dx) <= 13 && Math.abs(dy) <= 9 && !(p.cast !== 'demon' && f.turns % 2)) {
        const here = far(p.x, p.y), ways = DIRS.map(([i, j]) => [p.x + i, p.y + j]).filter(([x, y]) => far(x, y) < here && g.free(x, y)); if (ways.length) [p.x, p.y] = ways[g.r() % ways.length];
      }
      if (beside() && (was || terms(s).swift)) {
        const d = blow(g, p); if (d) { g.hurt(d, p.id); g.say(`${p.cast === 'mantor' ? 'Mantor' : p.cast === 'demon' ? 'A demon' : 'A sorcerer'} hits you for ${d}.`, 'bad'); if (g.checkDeath()) return true; } else g.events.push({ e: 'foeMiss', by: p.id });
      }
    }
    return true;
  },
  here(g): Here {
    const f = flags(g), hp = g.s.hero.hp, aim = g.targets(6).some(({ p }) => p.cast !== 'mantor'), more: Choice[] = aim ? [{ label: 'Read Magic Missile', note: `${PRICE.missile} HP`, off: hp <= PRICE.missile, go: (x) => read(x, 0) }, { label: 'Read Fireball', note: `${PRICE.fireball} HP`, off: hp <= PRICE.fireball, go: (x) => read(x, 1) }] : [];
    const doom: Choice = { label: 'Read Destruct', note: `${PRICE.destruct} HP`, main: inCircle(g), off: hp < PRICE.destruct, go: destruct }, on: Choice = { label: 'Make for the circle', walk: [36, 13], main: true };
    if (inCircle(g)) return { title: 'Inside the circle', text: 'The runes blaze under your feet and the Evil Book turns its own pages. The Book of Magic is open in your hands. Read Destruct, and end this.', choices: [doom, ...more], brave: true };
    if (f.awake) return { title: 'They have seen you', text: 'Mantor cannot be beaten by any weapon. Get inside the circle, and read Destruct.', choices: [on, ...more], brave: true };
    return { title: 'The Conclave of Sorcerers', text: `Mantor's mind finds yours ${hard(g) ? 'at every step' : 'every few steps'}, wherever you stand, so do not linger. ${f.morle ? 'The book is almost born.' : 'Somewhere ahead they are writing a new Evil Book.'} The circle is at the far end of the road. Destruct must be read inside it.`, choices: [on, doom, ...more], brave: true };
  },
};
