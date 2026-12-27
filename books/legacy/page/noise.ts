import type { Place } from '../src/state.ts';
import type { Pokes } from './sound/made.ts';
// What the page asks of its sound. page/sound.ts answers it with the original's own effects.
/** Where the hero is, as music would ask. */
export interface Where { place: Place; fight: boolean; alarm: boolean }
export interface Noise {
  /** What is about him now. Paul wants music in all these places, in new pieces after the original's theme (26 December 2026); page/sound.ts has the table they go into. */ where(w: Where | null): void;
  /** One of the original's effects by its number, with the level some are played at. Gives back how long it lasts in milliseconds, 0 if it goes on or is not known. */ play(id: number, level?: number): number;
  /** A note by the original's four numbers [SYS 50992]. */ tone(t: readonly number[]): number;
  /** A sound of the games played by hand (sound/made.ts). */ poke(list: Pokes): void;
  /** Everything stops, also what goes on. */ hush(): void;
  /** The theme: the title's with its introduction, or the ending's. */ music(which: 'title' | 'ending' | null): void;
}
export const SILENT: Noise = { play: () => 0, tone: () => 0, poke() {}, hush() {}, music() {}, where() {} };
