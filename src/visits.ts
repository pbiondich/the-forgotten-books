// Visits: see any place at once, as a seasoned hero with every key, without playing up to it. The game being
// played is saved before a visit begins and is not touched until it ends. None of this is in the original.
import { Game, type State } from './game.ts';
import { TOWNS, whereIs } from './world.ts';
import { destruct } from './conclave.ts';
import * as Q from './story.ts';

export interface Visit { name: string; go: (g: Game) => void }
/** The hero who goes on visits: a Knight who has done everything but the last thing. */
export function guest(): State {
  const s = Game.fresh('Visitor'), h = s.hero, q = s.quest; Object.assign(h, { hp: 3500, food: 900, gold: 6000, charisma: 60, strength: 70, agility: 60, stamina: 60, intelligence: 60, rank: 4, weapon: 12, armor: 6, weapons: h.weapons.map(() => 1), armors: h.armors.map(() => 1), spells: [25, 25, 25, 25], rope: true });
  Object.assign(q, { stage: 7, lessons: 2, maps: true, bread: 5, worthy: [13, 14, 15, 25], clock: Q.SAVED, alms: true, clever: true }); q.has = []; Q.gives(q, Q.GOLD, Q.SILVER, Q.OPAL, Q.EMERALD, Q.ONYX, Q.BLACK, Q.WAND, Q.FLAME, Q.BOOK, Q.AMULET, Q.ORB, Q.SCROLL, Q.ROPE);
  s.seen = '1'.repeat(s.seen.length); s.far = '1'.repeat(s.far.length); s.tour = true; return s;
}
const near = (g: Game, id: number) => { const w = whereIs(id)!; g.arrive(w.land, w.x, w.y + (id === 16 || id === 25 || (id >= 13 && id <= 15) ? 2 : 1)); g.s.dir = 0; g.events.length = 0; };
const into = (id: number): Visit => ({ name: TOWNS[id].name, go: (g) => { near(g, id); g.enterPlace(id); } });
const under = (id: number, above: number): Visit => ({ name: TOWNS[id].name, go: (g) => { near(g, above); g.enterPlace(above); g.events.length = 0; g.goBelow(id, g.s.x, g.s.y); } });
const outside = (name: string, land: number, x: number, y: number, dir: 0 | 1 | 2 | 3 = 2): Visit => ({ name, go: (g) => { g.arrive(land, x, y); g.s.dir = dir; } });
const pit = (name: string, id: number): Visit => ({ name, go: (g) => { near(g, id); g.enterPlace(id); } });
export const VISITS: { group: string; list: Visit[] }[] = [
  { group: 'The story in Landor', list: [into(16), into(13), into(14), under(29, 14), into(15),
    { name: 'Seacrest under attack', go: (g) => { Object.assign(g.s.quest, { stage: 5, clock: 6 }); near(g, 10); g.enterPlace(10); } }, { name: 'The ruins of Cramford', go: into(12).go }] },
  { group: 'The Realm of Sorcerers', list: [outside('The heath by Big Oak', 1, 56, 24, 0), outside('Before the Great Fortress', 1, 6, 59, 0), into(25), under(30, 25), pit('The Nameless Dungeon', 26)] },
  { group: 'The last act', list: [into(28), pit('The Dungeon of Despair', 27), { name: 'The Conclave', go: (g) => { near(g, 27); g.enterPlace(31); } }, { name: 'The ending', go: (g) => { near(g, 27); g.enterPlace(31); Object.assign(g.s, { x: 37, y: 13 }); /* inside the circle */ g.events.length = 0; destruct(g); } }] },
  { group: 'Towns of Landor', list: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(into) },
  { group: 'Towns of the Realm', list: [17, 18, 19, 20, 21, 22, 23, 24].map(into) },
];
