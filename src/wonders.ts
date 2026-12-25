// Three small marvels as the 3D world shows them, all invented: stepping out of the Orb's light into another land, the dark hall
// taking fire from the Eternal Flame, and the old man of Rivercrest Tomb going up in pale smoke with your gold.
import type { Effects } from './fx3d.ts';

export type Wonder = 'passage' | 'kindle' | 'smoke';
const wide = (n: number) => (Math.random() - 0.5) * 2 * n;
export function wonder(fx: Effects, floor: (x: number, z: number) => number, what: Wonder, at: { x: number; y: number }, calm: boolean) {
  const x = at.x + 0.5, z = at.y + 0.72, y = floor(x, z);
  if (what === 'smoke') {
    fx.flare({ x, y: y + 0.8, z: z + 0.6, color: [0.6, 0.85, 1], power: 4, reach: 6, life: 900 }); fx.shape({ kind: 'ring', x, y: y + 0.03, z, size: 1.8, life: 900, color: [0.4, 0.6, 0.75], lie: 'ground' }); if (calm) return;
    fx.sparks(44, () => { const a = Math.random() * 6.28, r = Math.random() * 0.22; return { x: x + Math.cos(a) * r, y: y + Math.random() * 1.1, z: z + 0.04 + Math.sin(a) * r * 0.5, vx: Math.cos(a) * 0.4 + wide(0.2), vy: 0.5 + Math.random() * 0.9, vz: Math.sin(a) * 0.25, drag: 0.9, life: 1.1 + Math.random() * 1, c0: [0.34, 0.4, 0.44], c1: [0.1, 0.13, 0.15], s0: 0.26, s1: 0.55, solid: 0.45, round: 1 }; }); return;
  }
  if (what === 'kindle') { // the flame runs down the hall from where you stand
    fx.flare({ x, y: y + 1.1, z: z + 0.4, color: [1, 0.62, 0.22], power: 12, reach: 13, life: 2600 }); if (calm) return;
    fx.shape({ kind: 'star', x, y: y + 1, z: z + 0.1, size: 1.3, life: 420, color: [1.3, 0.8, 0.3] });
    for (let k = 0; k < 9; k++) fx.later(k * 110, () => { const X = x - k; fx.flare({ x: X, y: y + 0.9, z: z + 0.4, color: [1, 0.55, 0.16], power: 6, reach: 5, life: 1500 }); fx.sparks(24, () => ({ x: X + wide(0.5), y: y + 0.05, z: z + wide(0.3), vx: -0.7 + wide(0.5), vy: 0.9 + Math.random() * 1.9, vz: wide(0.3), drag: 1, life: 0.5 + Math.random() * 0.8, c0: [1.5, 0.85, 0.25], c1: [0.9, 0.15, 0.03], s0: 0.13, s1: 0.02 })); }); return;
  }
  fx.flare({ x, y: y + 1.5, z: z + 0.5, color: [0.6, 0.8, 1], power: 5, reach: 10, life: 3200 }); fx.shape({ kind: 'circle', x, y: y + 0.03, z, size: 1.9, life: 3600, color: [0.24, 0.42, 0.7], lie: 'ground' }); if (calm) return;
  fx.shape({ kind: 'column', x, y: y + 2.4, z, size: 2.7, wide: 0.75, life: 2600, color: [0.17, 0.26, 0.4], lie: 'stand' });
  for (let i = 0; i < 4; i++) fx.shape({ kind: 'ring', x, y: y + 0.03, z, size: 2.6 + i * 2.4, life: 1300 + i * 350, delay: 250 + i * 260, color: i % 2 ? [0.5, 0.42, 0.24] : [0.2, 0.36, 0.62], lie: 'ground' });
  for (let k = 0; k < 6; k++) fx.later(k * 260, () => fx.sparks(22, () => { const a = Math.random() * 6.28, d = 0.4 + Math.random() * 1.3; return { x: x + Math.cos(a) * d, y: y + Math.random() * 0.4, z: z + Math.sin(a) * d * 0.6, vx: -Math.sin(a) * 0.7, vy: 0.9 + Math.random() * 1.8, vz: Math.cos(a) * 0.4, drag: 0.4, life: 1.2 + Math.random() * 1.2, c0: [0.45, 0.75, 1.3], c1: [0.9, 0.6, 0.25], s0: 0.085, s1: 0.015 }; }));
}
