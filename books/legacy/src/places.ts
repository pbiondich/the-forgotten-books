// Which module plays which place. All of them are here already, so that nobody who ports one has to change this file.
import { castle } from './castle.ts';
import { dungeon } from './dungeon.ts';
import type { PlaceModule } from './game.ts';
import { museum } from './museum.ts';
import { overworld } from './overworld.ts';
import type { Place } from './state.ts';
import { town } from './town.ts';

export const PLACES: Record<Place, PlaceModule> = { overworld, town, castle, fortress: castle /* one program plays both, as in the original; `g.s.place` says which */, dungeon, museum };
