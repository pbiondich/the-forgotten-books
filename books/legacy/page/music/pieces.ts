// Every piece of music there is, by name. The theme belongs to the title and the ending; the others go round in their places.
import { land } from './land.ts';
import { museum } from './museum.ts';
import type { Tune } from './notes.ts';
import { theme } from './theme.ts';

export const PIECES: Record<string, () => Tune> = { theme, land, museum };
