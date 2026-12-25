// The moment Mesron raises the hero's rank, played after his words in the Hall of Visions. INVENTED: the original only says so.
// Each rank comes with the thing that earned it: the Gold Key, the Wand of Power, the Orb of Enchantment, and for a Knight a sword.
import * as T from 'three';
import { Finale, span, type FinaleCast, type Key } from './finale.ts';
import type { RGB } from './fx3d.ts';

const INK: Record<number, RGB> = { 1: [1.5, 0.85, 0.25], 2: [0.35, 1.3, 0.7], 3: [0.85, 0.45, 1.7], 4: [1.6, 1.25, 0.6] };
const tone = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
const AT = 3.1; // when the light strikes
let next: { rank: number; name: string; gains: string } = { rank: 1, name: '', gains: '' };
/** Begin the scene for a rank just won. */
export function rise(rank: number, name: string, gains: string, c: Omit<FinaleCast, 'record'>) { next = { rank, name, gains }; return new Rising({ ...c, record: [] }); }

class Rising extends Finale {
  protected override casting() {
    const { rank, name, gains } = next, ink = INK[rank] ?? INK[1], calm = this.c.calm; this.box.classList.add('dawn', 'rise'); let left = 0;
    this.set((s) => {
      const ring = this.hall(s), tint = new T.Color(0.62, 0.34, 0.42); s.traverse((o) => { const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) m.color.lerp(tint, 0.75); }); s.background = new T.Color(0x080412); s.fog = new T.FogExp2(0x0c0618, 0.04); ring.cold.value.set(ink[0] * 0.5, ink[1] * 0.5, ink[2] * 0.5); ring.warm.value.set(...ink); ring.lit.value = 0.25;
      const hero = this.actor(s, 'hero', 0, 1.2, 1.9, 0.4), mage = this.actor(s, 'mesron', 0, -4.2, 4.4, 0.7), beam = this.beam(s, ink, 2.6), relic = this.relic(rank, ink), glow = new T.PointLight(new T.Color(...ink), 0, 20, 1.3), blue = new T.PointLight(0x7f9dff, 16, 18, 1.4); blue.position.set(0, 4, -3); s.add(relic, glow, blue); mage.mesh.material.depthWrite = false;
      const keys: Key[] = [[0, [0, 2.6, 9.6], [0, 2.6, 0], 44], [AT, [0, 1.7, 7.6], [0, 1.35, 0], 44], [AT + 0.6, [0, 1.5, 8.4], [0, 1, 0], 46], [16, [0, 1.7, 9], [0, 1.05, 0], 45]], to = () => { this.began = performance.now() / 1000 - AT; }; this.skip = to; let wait = 0;
      return (t, dt) => {
        this.fly(keys, calm ? 16 : t); const came = span(t, 0.2, AT), lit = span(t, AT, AT + 0.25), ebb = 1 - span(t, AT + 0.3, AT + 2.4) * 0.65, y = calm ? 3.05 : 6.4 - came * 3.35 + Math.sin(t * 1.7) * 0.05; ring.time.value = calm ? 2 : t; ring.heat.value = lit * 0.35 * ebb; ring.lit.value = 0.25 + came * 0.35 + lit * 0.15 * ebb;
        relic.position.set(0, y, 1.1); relic.rotation.y = calm ? 0.4 : t * (2.6 - came * 1.7); glow.position.set(0, y - 0.6, 2); glow.intensity = came * 9 + lit * 16 * ebb; beam.u.time.value = calm ? 1 : t * 0.7; beam.u.power.value = came * 0.4 * (1 - lit * 0.55) + lit * (ebb - 0.35) * 0.5; beam.aim(new T.Vector3(0, 0, 1), new T.Vector3(0, 13, 1));
        mage.mesh.position.y = 0.7 + (calm ? 0 : Math.sin(t * 1.1) * 0.1); mage.u.ghost.value = 0.75 * span(t, 0, 1.2); mage.u.glow.value.set(0.12, 0.2, 0.55); this.face(mage); this.face(hero); hero.u.lift.value = 0.4 + lit * 0.45; hero.u.glow.value.set(...ink).multiplyScalar(came * 0.06 + lit * (0.4 * ebb - 0.1));
        if (!calm && (wait -= dt) < 0) { wait = 0.05; this.fx.sparks(2, () => { const a = Math.random() * 6.28, r = 0.5 + Math.random() * 1.6; return { x: Math.cos(a) * r, y: Math.random() * 0.4, z: 1 + Math.sin(a) * r, vx: -Math.sin(a) * 0.7, vy: 0.9 + Math.random() * 1.6, vz: Math.cos(a) * 0.7, life: 2.2, c0: tone(ink, 1.6), c1: tone(ink, 0.2), s0: 0.05, round: 1 }; }); }
        this.once(t, 0.05, 'a', () => this.c.cue('raise'));
        this.once(t, AT, 'b', () => { this.c.cue('fanfare'); if (!calm) { this.shake = 0.08; this.fx.shape({ kind: 'rays', x: 0, y: 3, z: -3, size: 3.2, life: 2600, color: tone(ink, 0.3) }); for (let i = 0; i < 3; i++) this.fx.shape({ kind: 'ring', x: 0, y: 0.08, z: 1, size: 7, life: 1600, delay: i * 220, color: tone(ink, 0.45), lie: 'ground' }); this.fx.sparks(150, () => { const a = Math.random() * 6.28, v = 1 + Math.random() * 3.6; return { x: 0, y: 2.9, z: 1.1, vx: Math.cos(a) * v, vy: Math.random() * 3.4, vz: Math.sin(a) * v * 0.6, g: -0.0, drag: 0.6, life: 2.4, c0: tone(ink, 2), c1: tone(ink, 0.2), s0: 0.06, round: 1 }; }); }
          this.say([name, ...(gains ? [gains] : [])], () => { left = performance.now() / 1000; this.say([], null); }, { big: true, label: 'Rise' }); });
        const go = left ? performance.now() / 1000 - left : 0; this.flash(left ? span(go, 0, 0.45) : t < AT ? 1 - span(t, 0, 0.9) : calm ? 0 : 0.7 * (1 - span(t, AT, AT + 0.7)), left || t < AT ? '#080412' : '#fff4dc'); if (left && go > 0.5) this.close('walk');
      };
    });
  }
  private relic(rank: number, ink: RGB) {
    const g = new T.Group(), gold = new T.MeshStandardMaterial({ color: 0xf0b848, roughness: 0.3, metalness: 0.5, emissive: 0xc07818, emissiveIntensity: 0.7 }), steel = new T.MeshStandardMaterial({ color: 0xe4ecff, roughness: 0.2, metalness: 0.5, emissive: 0x8fa4d8, emissiveIntensity: 0.6 }), light = new T.MeshBasicMaterial({ color: new T.Color(...ink).multiplyScalar(1.25) }), put = (q: T.BufferGeometry, m: T.Material, x: number, y: number, z = 0, rz = 0) => { const o = new T.Mesh(q, m); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); };
    if (rank === 1) { put(new T.TorusGeometry(0.2, 0.055, 6, 12), gold, 0, 0.42); put(new T.BoxGeometry(0.09, 0.75, 0.09), gold, 0, -0.12); put(new T.BoxGeometry(0.22, 0.09, 0.08), gold, 0.13, -0.42); put(new T.BoxGeometry(0.17, 0.08, 0.08), gold, 0.11, -0.26); }
    else if (rank === 2) { put(new T.CylinderGeometry(0.035, 0.055, 1.05, 7), new T.MeshStandardMaterial({ color: 0x6a4020, roughness: 0.7, emissive: 0x2a1608 }), 0, -0.15); put(new T.TorusGeometry(0.12, 0.03, 6, 12), gold, 0, 0.38); put(new T.IcosahedronGeometry(0.15, 0), light, 0, 0.55); }
    else if (rank === 3) { put(new T.IcosahedronGeometry(0.33, 2), new T.MeshStandardMaterial({ color: 0x9a6cff, roughness: 0.1, transparent: true, opacity: 0.55, emissive: 0x5a2cc0, emissiveIntensity: 0.6 }), 0, 0.1); put(new T.IcosahedronGeometry(0.15, 1), light, 0, 0.1); put(new T.TorusGeometry(0.36, 0.03, 6, 20), gold, 0, 0.1, 0, 0.4); put(new T.ConeGeometry(0.2, 0.22, 8), gold, 0, -0.33); }
    else { const blade = new T.CylinderGeometry(0.075, 0.075, 1.05, 4); blade.scale(1, 1, 0.35); put(blade, steel, 0, -0.18); const tip = new T.ConeGeometry(0.075, 0.2, 4); tip.scale(1, 1, 0.35); put(tip, steel, 0, -0.8, 0, Math.PI); put(new T.BoxGeometry(0.5, 0.08, 0.12), gold, 0, 0.38); put(new T.CylinderGeometry(0.04, 0.04, 0.26, 7), gold, 0, 0.53); put(new T.IcosahedronGeometry(0.08, 0), light, 0, 0.72); }
    g.scale.setScalar(1.15); return g;
  }
}
