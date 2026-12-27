// The open country's program, 14E, beside src/overworld.ts. The model for the other programs' classes: see beside.ts.
import * as L from '../../src/land.ts'; import { PACK } from '../../src/pack.ts'; import type { State } from '../../src/state.ts';
import type { Args, Basic } from './basic.ts'; import { Beside, caps, type Field } from './beside.ts';

const met = (s: State) => s.road.meeting;
const ROAD: Field[] = [
  ['TC', (s) => s.road.terrain], ['V0', (s) => +s.road.aboard], ['V6', (s) => s.road.armorValue], ['V7', (s) => s.road.weaponValue], ['V5', (s) => s.road.faintAt], ['VB', (s) => s.road.stormSteps], ['VA', (s) => s.road.mealSteps], ['VD', (s) => s.road.mealRisk],
  ['AF', (s) => { const m = met(s); return !m ? 0 : m.stage === 'coming' ? m.from! + 1 : m.stage === 'hostile' ? 11 : 12; }],
];
const MADE_OUT: Field[] = [['V%', (s) => met(s)!.kind], ['V1', (s) => met(s)!.met], ['V8', (s) => met(s)!.strength], ['V9', (s) => met(s)!.agility], ['V4', (s) => met(s)!.weakness], ['V2', (s) => met(s)!.blocked]];

export class RoadBeside extends Beside {
  readonly program = '14E'; constructor(seed: number) { super(seed, true); } protected override readonly ignore = { there: /SELECTABOVE|^RAFT/g, here: /CHOOSEABOVE|THATPLACEISNOTBUILTYET/g };
  private mode = 0; private terrain = 0; private map = 0; // what the machine code at $2C00 keeps for itself: afloat or not, the ground of the last step, the land it has loaded
  protected begin(b: Basic, s: State) {
    const r = s.road, m = met(s); this.mode = +r.aboard; this.terrain = r.terrain; this.map = Math.min(r.land, 2); for (const [k, get] of ROAD) b.set(k, get(s)); if (m) { b.set('V0%', m.count); for (const [k, get] of MADE_OUT) b.set(k, get(s)); m.hp.forEach((v, i) => b.put('AH%', i + 1, v)); }
    b.set('S2', r.stepped ? -9 : 0); b.set('S3', r.oddsOther); b.set('S4', r.oddsFriendly); b.set('S1', r.lastStep); b.set('S', 0.1); b.set('S7', (m?.from ?? 0) + 1);
    PACK.foes.forEach((f, i) => { b.put('MN$', i, caps([f.name])[0]); b.put('MA%', i, f.strength + 256 * Math.floor(f.agility)); b.put('MW%', i, f.hp + 256 * f.weakness); b.put('MF%', i, f.gold + 256 * Math.floor(f.food)); });
  }
  override sys(b: Basic, address: number, a: Args) {
    const r = this.s.road, put = (k: string, v: number) => b.set(k, v);
    switch (address) {
      case 11264: { const [x, y, mode, it, area] = [0, 1, 2, 3, 4].map((i) => a.n(i)), t = L.tryStep({ land: this.map as 0, aboard: !!mode, rafts: r.rafts, lastStep: r.lastStep }, x, y, it === 255 ? 'any' : it === 2 ? 'climb' : 'walk', area); this.mode = mode; this.terrain = t.terrain; r.lastStep = t.step; put('S0', t.terrain); put('S1', t.step); return; }
      case 11273: put('S0', L.costOf(this.map as 0, !!this.mode, this.terrain, b.num('XP'), b.num('YP'))); return;
      case 11270: return L.leaveRaft(r.rafts, a.n(0), a.n(1)); case 11276: r.rafts[a.n(0)] = null; return; case 11279: return L.takeRaft(r.rafts, a.n(0), a.n(1));
      case 11291: this.mode = a.n(0); return; case 11294: put('S0', L.townAt(a.n(0), a.n(1)) ?? 99); return; case 11303: put('S0', L.tileAt(this.map, a.n(0), a.n(1))); return;
      case 49185: { const f = a.n(0); if (f >= 79 && f <= 81) this.map = f - 79; return; }
      default: return super.sys(b, address, a);
    }
  }
  protected own(b: Basic, s: State, same: (what: string, there: number, here: number) => void) {
    const m = met(s); for (const [k, get] of ROAD) if (k !== 'VD' || s.road.mealSteps) same(k, b.num(k), get(s)); same('last step', this.s.road.lastStep, s.road.lastStep); same('S2', b.num('S2') === -9 ? 1 : 0, +s.road.stepped);
    if (m && b.num('AF')) { same('V0%', b.num('V0%'), m.count); if (m.stage !== 'coming') { for (const [k, get] of MADE_OUT) same(k, b.num(k), get(s)); m.hp.forEach((v, i) => same(`AH%(${i + 1})`, b.item('AH%', i + 1), v)); } }
  }
}
