// What the page asks of its sound. page/sound.ts answers it with the original's own effects.
export interface Noise {
  /** One of the original's effects by its number, with the level some are played at. Gives back how long it lasts in milliseconds, 0 if it goes on or is not known. */ play(id: number, level?: number): number;
  /** A note by the original's four numbers [SYS 50992]. */ tone(t: readonly number[]): number;
  /** Everything stops, also what goes on. */ hush(): void;
  /** The theme: the title's with its introduction, or the ending's. */ music(which: 'title' | 'ending' | null): void;
}
export const SILENT: Noise = { play: () => 0, tone: () => 0, hush() {}, music() {} };
