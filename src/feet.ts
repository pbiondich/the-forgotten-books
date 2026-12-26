// The soft dark patch under each figure's feet, which is what makes it stand on the ground and not in front of it.
// All of them are drawn in one go.
import * as T from 'three';
const V = `varying vec2 p; varying float k; attribute float deep; void main() { p = position.xz * 2.; k = deep; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`;
const F = `varying vec2 p; varying float k; void main() { vec2 q = (floor(p * 14.) + .5) / 14.; float d = length(q); if (d > 1.) discard; gl_FragColor = vec4(vec3(.004, .006, .016), k * pow(1. - d, .7)); }`;
const MOST = 48, M = new T.Matrix4();
export class Feet {
  readonly mesh: T.InstancedMesh; private deep = new T.InstancedBufferAttribute(new Float32Array(MOST), 1); private n = 0;
  constructor() { const g = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('deep', this.deep); this.mesh = new T.InstancedMesh(g, new T.ShaderMaterial({ vertexShader: V, fragmentShader: F, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), MOST); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; }
  clear() { this.n = 0; this.mesh.count = 0; this.mesh.visible = false; }
  /** A patch `wide` across at a spot; `up` is how far off the ground the figure is. */
  put(x: number, y: number, z: number, wide: number, up: number) { if (this.n >= MOST) return; const s = wide * (1 + up * 0.5); M.makeScale(s, 1, s * 0.46).setPosition(x, y, z); this.mesh.setMatrixAt(this.n, M); this.deep.setX(this.n, 0.86 / (1 + up * 3)); this.mesh.count = ++this.n; this.mesh.visible = true; this.mesh.instanceMatrix.needsUpdate = this.deep.needsUpdate = true; }
}
