// Seacrest under Mantor's hand, as it is shown: the sky goes dark over the town, violet light climbs round the sorcerer,
// and both are gone the moment a blow reaches him. All of this is invented; the rules are in src/game.ts.
import type { Effects } from './fx3d.ts';
import type { Air } from './light.ts';

interface Place { x: number; y: number }
type Floor = (x: number, z: number) => number;
const wide = (n: number) => (Math.random() - 0.5) * 2 * n;
export class Siege {
  private dark = 0; private last = 0; private lit = 0; private bolt = 0; private struck = -9e9;
  /** How much of the light he has taken, 0 to 1. */
  get gloom() { return this.dark; }
  /** The air over the town. Call it once for every picture. `on` while he stands there. */
  sky(air: Air, on: boolean, now: number, calm: boolean): Air {
    const dt = Math.min(0.25, (now - this.last) / 1000); this.last = now; this.dark = calm ? +on : this.dark + (+on - this.dark) * (1 - Math.exp(-dt * (on ? 1.6 : 1.1))); if (this.dark < 0.004) { this.dark = 0; return air; }
    if (on && !calm) { if (!this.bolt) this.bolt = now + 900; if (now > this.bolt) { this.struck = now; this.bolt = now + 5200 + Math.random() * 6500; } } else this.bolt = 0;
    const k = this.dark, mix = (a: number, b: number) => a + (b - a) * k, since = (now - this.struck) / 1000; // one soft flash that fades, never a flicker
    return { ...air, amb: [mix(air.amb[0], 0.42), mix(air.amb[1], 0.27), mix(air.amb[2], 0.62)], night: mix(air.night, 0.82), fog: mix(air.fog, 0.34), flash: Math.max(air.flash, since < 0.9 ? 0.6 * k * Math.exp(-since * 5) : 0) };
  }
  /** While he holds the town: sparks that climb, and a circle turning on the stones. */
  smoulder(fx: Effects, floor: Floor, at: Place, now: number, calm: boolean) {
    if (now < this.lit) return; this.lit = now + (calm ? 1600 : 110); const x = at.x + 0.5, z = at.y + 0.72, y = floor(x, z);
    if (calm || Math.floor(now / 110) % 14 === 0) { fx.shape({ kind: 'circle', x, y: y + 0.03, z, size: 1.25, life: 1900, color: [0.55, 0.1, 0.85], lie: 'ground' }); fx.flare({ x, y: y + 0.7, z: z + 0.5, color: [0.65, 0.2, 1], power: 3.4, reach: 6, life: 1900 }); } if (calm) return;
    fx.sparks(3, () => { const a = Math.random() * 6.28, r = 0.35 + Math.random() * 0.5; return { x: x + Math.cos(a) * r, y: y + 0.05, z: z + Math.sin(a) * r * 0.6, vx: -Math.sin(a) * 0.45, vy: 0.7 + Math.random() * 0.7, vz: Math.cos(a) * 0.3, drag: 0.5, life: 0.9 + Math.random() * 0.6, c0: [0.75, 0.25, 1.2], c1: [0.7, 0.05, 0.25], s0: 0.07, s1: 0.02 }; });
  }
  /** The blow never lands: he is smoke, and then he is nowhere, and the daylight rolls back in. */
  vanish(fx: Effects, floor: Floor, at: Place, calm: boolean) {
    const x = at.x + 0.5, z = at.y + 0.72, y = floor(x, z); fx.flare({ x, y: y + 0.8, z: z + 0.6, color: [0.8, 0.45, 1], power: 9, reach: 11, life: 700 });
    fx.shape({ kind: 'star', x, y: y + 0.6, z: z + 0.1, size: 1.5, life: 420, color: [0.95, 0.5, 1.4] }); fx.shape({ kind: 'scorch', x, y: y + 0.02, z, size: 0.9, life: 6000, color: [0, 0, 0], lie: 'ground', solid: 0.7 }); if (calm) return;
    fx.sparks(46, () => { const a = Math.random() * 6.28, r = Math.random() * 0.3; return { x: x + Math.cos(a) * r, y: y + Math.random() * 1.1, z: z + 0.05 + Math.sin(a) * r * 0.5, vx: Math.cos(a) * 1.1 + wide(0.4), vy: 0.6 + Math.random() * 1.3, vz: Math.sin(a) * 0.6, drag: 1.3, life: 0.9 + Math.random() * 0.8, c0: [0.13, 0.07, 0.18], c1: [0.05, 0.03, 0.08], s0: 0.34, s1: 0.6, solid: 0.75, round: 1 }; });
    fx.sparks(40, () => ({ x: x + wide(0.2), y: y + 0.3 + Math.random() * 0.8, z: z + 0.1, vx: wide(3.2), vy: 0.6 + Math.random() * 2.6, vz: wide(1.4), g: 3.4, drag: 0.8, life: 0.6 + Math.random() * 0.7, c0: [0.95, 0.45, 1.4], c1: [0.6, 0.05, 0.3], s0: 0.08, s1: 0.01 }));
    for (let i = 0; i < 3; i++) fx.shape({ kind: 'ring', x, y: y + 0.03, z, size: 3 + i * 3.4, life: 900 + i * 260, delay: i * 150, color: i === 2 ? [0.95, 0.85, 0.5] : [0.6, 0.25, 1], lie: 'ground' });
    fx.shape({ kind: 'column', x, y: y + 1.5, z, size: 1.7, wide: 0.45, life: 900, color: [1, 0.85, 0.55], lie: 'stand', delay: 520 });
  }
}
