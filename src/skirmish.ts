// Blows and spells in the towns and the castle, where fights happen a step at a time among the people. Open fights are in src/spectacle.ts.
import type { Effects } from './fx3d.ts';
import type { Event } from './game.ts';

type RGB = [number, number, number];
interface Place { x: number; y: number }
interface Push { from: number; long: number; dx: number; dy: number; kind: 'lunge' | 'flinch' | 'dodge' }
export interface Nudge { dx: number; dy: number; sx: number; sy: number; lean: number }
const wide = (n: number) => (Math.random() - 0.5) * 2 * n, any = <T>(a: readonly T[]) => a[(Math.random() * a.length) | 0], arc = (q: number) => Math.sin(Math.min(1, Math.max(0, q)) * Math.PI);
const FIRE: RGB[] = [[1.5, 0.5, 0.1], [1.3, 0.8, 0.2], [1, 0.25, 0.06]], ICE: RGB[] = [[0.4, 0.7, 1.5], [0.7, 0.9, 1.3], [0.25, 0.4, 1.2]], STEEL: RGB[] = [[1.1, 0.85, 0.4], [1.2, 1, 0.7], [1, 0.5, 0.15]], BLOOD: RGB[] = [[0.42, 0.02, 0.02], [0.3, 0.01, 0.01]];

export class Skirmish {
  private pushes = new Map<number | 'hero', Push>();
  private fx: Effects; private floor: (x: number, z: number) => number; private calm: boolean; private heal: (g: { x: number; y: number; z: number }) => void;
  constructor(fx: Effects, floor: (x: number, z: number) => number, calm: boolean, heal: (g: { x: number; y: number; z: number }) => void) { this.fx = fx; this.floor = floor; this.calm = calm; this.heal = heal; }

  /** How far a person is out of place just now, or null. */
  nudge(id: number | 'hero', now: number): Nudge | null {
    const p = this.pushes.get(id); if (!p) return null; const q = (now - p.from) / p.long; if (q >= 1) { this.pushes.delete(id); return null; } if (q < 0) return null; const k = p.kind === 'lunge' ? (q < 0.35 ? (q / 0.35) ** 2 : 1 - (q - 0.35) / 0.65) : arc(Math.sqrt(q)), side = p.dx || 0.001;
    if (p.kind === 'lunge') return { dx: p.dx * 0.42 * k, dy: p.dy * 0.34 * k, sx: 1 + k * 0.06, sy: 1 - k * 0.05, lean: side * k * 0.14 };
    if (p.kind === 'dodge') return { dx: p.dx * 0.2 * k, dy: p.dy * 0.14 * k, sx: 1, sy: 1 - k * 0.04, lean: side * k * 0.2 };
    return { dx: p.dx * 0.24 * k, dy: p.dy * 0.18 * k, sx: 1 - k * 0.1, sy: 1 + k * 0.04, lean: side * k * 0.24 };
  }
  /** Whether someone should show white, as the blow lands. */
  hot(id: number | 'hero', now: number) { const p = this.pushes.get(id), t = p ? now - p.from : -1; return p?.kind === 'flinch' && t >= 0 && t < 90; }
  /** `hero` and `who(id)` give squares. A foe's answer waits until the hero's blow has landed. */
  show(events: readonly Event[], hero: Place, who: (id: number) => Place | undefined, now: number) {
    let wait = 0; const bolt = events.find((e) => e.e === 'bolt');
    for (const e of events) {
      if (e.e === 'aura') this.aura(hero, e.spell); else if (e.e === 'mend') this.heal(this.at(hero, 0.03));
      else if (e.e === 'bolt') { this.fly(hero, { x: e.tx, y: e.ty }, e.spell); if (!this.calm && e.spell < 0) this.push('hero', hero, { x: 2 * hero.x - e.tx, y: 2 * hero.y - e.ty }, 'dodge', now, 160); wait = 220; }
      else if (e.e === 'hitPerson') { if (!bolt) this.push('hero', hero, e, 'lunge', now, 260); const land = bolt ? 210 : 90; this.push(e.id, hero, e, e.amount ? 'flinch' : 'dodge', now + land, 260); this.fx.later(land, () => this.blow(hero, e, e.amount, bolt?.e === 'bolt' ? bolt.spell : -2)); wait = Math.max(wait, land + 110); }
      else if (e.e === 'hurt' || e.e === 'foeMiss') { const g = e.by === undefined ? undefined : who(e.by); if (!g) continue; this.push(e.by!, g, hero, 'lunge', now + wait, 260); const hurt = e.e === 'hurt'; this.fx.later(wait + 90, () => { if (hurt) this.wound(g, hero); }); if (hurt) this.push('hero', g, hero, 'flinch', now + wait + 90, 220); wait += 110; }
    }
  }
  clear() { this.pushes.clear(); }

  private push(id: number | 'hero', a: Place, b: Place, kind: Push['kind'], from: number, long: number) { if (this.calm) return; const d = Math.hypot(b.x - a.x, b.y - a.y) || 1; this.pushes.set(id, { from, long, dx: (b.x - a.x) / d, dy: (b.y - a.y) / d, kind }); }
  private at(p: Place, up: number) { const x = p.x + 0.5, z = p.y + 0.72; return { x, y: this.floor(x, z) + up, z }; }
  private spray(p: { x: number; y: number; z: number }, n: number, inks: RGB[], speed: number, solid = 0, g = 5) { if (this.calm) n = Math.ceil(n / 4); this.fx.sparks(n, () => { const c = any(inks); return { ...p, z: p.z + 0.05, vx: wide(speed), vy: wide(speed) * 0.8 + speed * 0.35, vz: wide(speed * 0.5), g, drag: 1.2, life: 0.25 + Math.random() * 0.35, c0: c, c1: [c[0] * 0.4, c[1] * 0.3, c[2] * 0.3], s0: 0.06, s1: 0.02, solid }; }); }
  private blow(from: Place, to: Place, amount: number, spell: number) {
    const p = this.at(to, 0.5), side = to.x < from.x ? -1 : 1;
    if (spell === -2 && !this.calm) this.fx.shape({ kind: 'slash', x: p.x - side * 0.12, y: p.y + 0.05, z: p.z + 0.12, size: 0.8, life: 200, color: [1.1, 1.05, 0.95], flip: side < 0 }); if (!amount) return;
    if (spell === 1) { this.fx.shape({ kind: 'star', ...p, z: p.z + 0.1, size: 0.9, life: 260, color: [1.3, 0.6, 0.15] }); this.fx.shape({ kind: 'ring', ...this.at(to, 0.03), size: 1.1, life: 420, color: [1.1, 0.5, 0.12], lie: 'ground' }); this.fx.shape({ kind: 'scorch', ...this.at(to, 0.02), size: 0.7, life: 2400, color: [0, 0, 0], lie: 'ground', solid: 0.7 }); this.fx.flare({ ...p, z: p.z + 0.4, color: [1, 0.55, 0.2], power: 8, reach: 7, life: 480 }); this.spray(p, 34, FIRE, 2.4, 0, 2); }
    else if (spell === 0) { this.fx.shape({ kind: 'star', ...p, z: p.z + 0.1, size: 0.7, life: 220, color: [0.5, 0.75, 1.4] }); this.fx.flare({ ...p, z: p.z + 0.4, color: [0.45, 0.65, 1], power: 5, reach: 6, life: 320 }); this.spray(p, 22, ICE, 2.2); }
    else { this.fx.shape({ kind: 'star', ...p, z: p.z + 0.1, size: 0.5, life: 170, color: [1.1, 0.85, 0.5] }); this.fx.flare({ ...p, z: p.z + 0.4, color: [1, 0.75, 0.4], power: 1.6, reach: 4, life: 200 }); this.spray(p, 10, STEEL, 1.9); }
    this.spray(p, 7, BLOOD, 1.4, 1, 7);
  }
  private wound(from: Place, hero: Place) { const p = this.at(hero, 0.5); this.fx.shape({ kind: 'gash', ...p, z: p.z + 0.1, size: 0.5, life: 230, color: [1.3, 0.5, 0.35], spin: from.x < hero.x ? 0.7 : -0.7 }); this.spray(p, 8, BLOOD, 1.5, 1, 7); }
  private fly(from: Place, to: Place, spell: number) {
    if (spell < 0 || this.calm) return; const a = this.at(from, 0.55), b = this.at(to, 0.5), inks = spell ? FIRE : ICE;
    for (let i = 0; i < 10; i++) this.fx.later(i * 21, () => { const q = i / 9, p = { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q + arc(q) * 0.12, z: a.z + (b.z - a.z) * q + 0.05 }; this.fx.sparks(spell ? 7 : 4, () => ({ x: p.x + wide(0.06), y: p.y + wide(0.06), z: p.z, vx: wide(0.3), vy: wide(0.3), drag: 2, life: 0.3 + Math.random() * 0.25, c0: any(inks), c1: [0.1, 0.05, 0.08], s0: spell ? 0.15 : 0.09, s1: 0.02, round: spell ? 1 : 0 })); if (i % 3 === 0) this.fx.flare({ ...p, z: p.z + 0.3, color: spell ? [1, 0.55, 0.2] : [0.45, 0.65, 1], power: 3, reach: 5, life: 170 }); });
  }
  private aura(hero: Place, spell: number) {
    const c: RGB = spell === 2 ? [0.62, 0.3, 1] : [0.4, 0.65, 1.1], g = this.at(hero, 0.03); this.fx.shape({ kind: spell === 2 ? 'circle' : 'clock', ...g, size: 1.7, life: 1300, color: c, lie: 'ground' }); this.fx.flare({ ...g, y: g.y + 0.8, color: c, power: 5, reach: 8, life: 900 }); if (this.calm) return;
    for (let k = 0; k < 3; k++) this.fx.later(k * 130, () => this.fx.shape({ kind: 'ring', ...g, size: 5.5, life: 700, color: [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5], lie: 'ground' }));
  }
}
