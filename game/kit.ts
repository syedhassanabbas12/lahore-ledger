import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type XZ = [number, number];
type Opt = { at?: [number, number, number]; rot?: [number, number, number]; scale?: [number, number, number] };
/** Paint a geometry one colour and place it, so many can be merged into a single draw call. */
export function part(g: THREE.BufferGeometry, color: string, o: Opt = {}) {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...(o.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot ?? [0, 0, 0]))), new THREE.Vector3(...(o.scale ?? [1, 1, 1])));
  n.applyMatrix4(m);
  const c = new THREE.Color(color), k = n.attributes.position.count, a = new Float32Array(k * 3);
  for (let i = 0; i < k; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}
export const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0, ry = 0) => part(new THREE.BoxGeometry(w, h, d), c, { at: [x, y, z], rot: [0, ry, 0] });
export const cyl = (a: number, b: number, h: number, c: string, x = 0, y = 0, z = 0, n = 12, rot: [number, number, number] = [0, 0, 0]) => part(new THREE.CylinderGeometry(a, b, h, n), c, { at: [x, y, z], rot });
export const ball = (r: number, c: string, x = 0, y = 0, z = 0, sy = 1) => part(new THREE.SphereGeometry(r, 12, 9), c, { at: [x, y, z], scale: [1, sy, 1] });
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;
export const paint = () => new THREE.MeshLambertMaterial({ vertexColors: true });
export const solid = (l: THREE.BufferGeometry[]) => new THREE.Mesh(merge(l), paint());

export function rand(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A path you can measure along. */
export class Path {
  at: number[] = [0];
  constructor(public p: XZ[]) { for (let i = 1; i < p.length; i++) this.at.push(this.at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); }
  get length() { return this.at[this.at.length - 1]; }
  point(s: number) {
    let i = 1; while (i < this.at.length - 1 && this.at[i] < s) i++;
    const a = this.p[i - 1], b = this.p[i], l = this.at[i] - this.at[i - 1], t = Math.min(1, Math.max(0, (s - this.at[i - 1]) / l));
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / l, tz: (b[1] - a[1]) / l };
  }
  near(x: number, z: number) {
    let best = { d: 1e9, s: 0, x: 0, z: 0, tx: 0, tz: 0, side: 1 };
    for (let i = 1; i < this.p.length; i++) {
      const a = this.p[i - 1], b = this.p[i], l = this.at[i] - this.at[i - 1], tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      const t = Math.min(l, Math.max(0, (x - a[0]) * tx + (z - a[1]) * tz)), px = a[0] + tx * t, pz = a[1] + tz * t, d = Math.hypot(x - px, z - pz);
      if (d < best.d) best = { d, s: this.at[i - 1] + t, x: px, z: pz, tx, tz, side: (x - px) * -tz + (z - pz) * tx >= 0 ? 1 : -1 };
    }
    return best;
  }
  /** The same path moved sideways. Positive is to the right of travel. */
  shift(o: number): XZ[] {
    return this.p.map((_, i) => {
      const a = this.p[Math.max(0, i - 1)], b = this.p[Math.min(this.p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [this.p[i][0] - ((b[1] - a[1]) / l) * o, this.p[i][1] + ((b[0] - a[0]) / l) * o];
    });
  }
}
/** A flat strip of road. */
export function strip(p: XZ[], from: number, to: number, y: number) {
  const path = new Path(p), a = path.shift(from), b = path.shift(to), v: number[] = [], n: number[] = [];
  for (let i = 1; i < p.length; i++) {
    const q = [a[i - 1], b[i - 1], b[i], a[i - 1], b[i], a[i]];
    const up = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) < 0;
    for (const j of up ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4]) { v.push(q[j][0], y, q[j][1]); n.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((v.length / 3) * 2).fill(0), 2));
  return g;
}
export function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** A person in shalwar kameez. Limbs are separate so they can swing. */
export function person(kameez: string, woman = false) {
  const g = new THREE.Group(), skin = '#b98055', white = '#efe9dd';
  const cloth = new THREE.MeshLambertMaterial({ color: kameez });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.31, 0.92, 12), cloth); torso.position.y = 1.02; torso.scale.z = 0.72;
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 8), cloth); shoulders.position.y = 1.44; shoulders.scale.set(1.05, 0.5, 0.75);
  const head = solid([ball(0.14, skin, 0, 1.7, 0, 1.15), cyl(0.06, 0.07, 0.12, skin, 0, 1.55, 0), ball(0.152, '#1d1512', 0, 1.75, -0.025, 1), ball(0.022, skin, 0, 1.69, 0.145),
    ...(woman ? [ball(0.17, '#1d1512', 0, 1.62, -0.07, 1.5)] : [])]);
  const leg = () => { const m = solid([cyl(0.11, 0.075, 0.62, white, 0, -0.31, 0), box(0.11, 0.07, 0.26, '#4a2c18', 0, -0.64, 0.05)]); m.position.y = 0.68; return m; };
  const arm = () => { const p = new THREE.Group(), s = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.52, 8), cloth); s.position.y = -0.24; p.add(s, solid([ball(0.06, skin, 0, -0.54, 0)])); p.position.y = 1.44; return p; };
  const l = leg(), r = leg(), la = arm(), ra = arm();
  l.position.x = -0.12; r.position.x = 0.12; la.position.x = -0.27; ra.position.x = 0.27; la.rotation.z = -0.12; ra.rotation.z = 0.12;
  g.add(torso, shoulders, head, l, r, la, ra);
  g.traverse((o) => { o.castShadow = true; });
  return { group: g, cloth, walk(t: number, k: number) { const s = Math.sin(t) * 0.62 * k; l.rotation.x = s; r.rotation.x = -s; la.rotation.x = -s * 0.8; ra.rotation.x = s * 0.8; torso.position.y = 1.02 + Math.abs(Math.cos(t)) * 0.025 * k; } };
}
/** A cheaper still figure, merged so a whole crowd is one draw call. */
export const figure = () => merge([
  cyl(0.19, 0.3, 0.95, '#ffffff', 0, 1.0, 0, 9), ball(0.22, '#ffffff', 0, 1.43, 0, 0.5), ball(0.14, '#b98055', 0, 1.68, 0, 1.15), ball(0.15, '#1d1512', 0, 1.74, -0.03),
  cyl(0.1, 0.075, 0.62, '#efe9dd', -0.11, 0.33, 0.07, 7), cyl(0.1, 0.075, 0.62, '#efe9dd', 0.11, 0.33, -0.07, 7), cyl(0.06, 0.07, 0.55, '#ffffff', -0.27, 1.18, 0, 6), cyl(0.06, 0.07, 0.55, '#ffffff', 0.27, 1.18, 0, 6),
]);
const wheel = (x: number, z: number, r: number, w = 0.2) => cyl(r, r, w, '#17181a', x, r, z, 12, [0, 0, Math.PI / 2]);
export const vehicles = {
  car: () => merge([box(1.72, 0.62, 4.1, '#ffffff', 0, 0.66, 0), box(1.5, 0.56, 2.1, '#26323c', 0, 1.22, -0.15), box(1.44, 0.07, 1.9, '#ffffff', 0, 1.53, -0.15),
    ...[-0.8, 0.8].flatMap((x) => [wheel(x, 1.3, 0.33), wheel(x, -1.3, 0.33)]), ...[-0.6, 0.6].flatMap((x) => [box(0.32, 0.16, 0.06, '#fff6cf', x, 0.72, 2.06), box(0.32, 0.16, 0.06, '#d2281e', x, 0.72, -2.06)])]),
  rickshaw: () => merge([box(1.24, 0.6, 1.7, '#1d7a45', 0, 0.68, -0.35), box(1.3, 0.1, 2.3, '#f0c02c', 0, 1.78, -0.15), box(1.24, 0.95, 0.07, '#f0c02c', 0, 1.3, -1.2), box(0.95, 0.75, 0.5, '#f0c02c', 0, 0.75, 0.95), box(0.9, 0.5, 0.05, '#7f9fae', 0, 1.42, 0.98),
    ...[-0.58, 0.58].flatMap((x) => [box(0.06, 0.85, 0.06, '#2a2a2a', x, 1.35, 0.92), box(0.06, 0.85, 0.06, '#2a2a2a', x, 1.35, -0.3)]), box(1, 0.35, 0.5, '#7a1f1f', 0, 1.05, -0.8), ball(0.13, '#fff6cf', 0, 0.85, 1.24), wheel(0, 1, 0.26, 0.12), wheel(-0.58, -0.8, 0.26, 0.14), wheel(0.58, -0.8, 0.26, 0.14),
    cyl(0.19, 0.24, 0.6, '#8a6a4a', 0, 1.2, 0.35, 8), ball(0.13, '#b98055', 0, 1.6, 0.35)]),
  bike: () => merge([wheel(0, 0.62, 0.3, 0.09), wheel(0, -0.62, 0.3, 0.09), box(0.2, 0.26, 1, '#b3261e', 0, 0.72, 0), box(0.24, 0.1, 0.7, '#17181a', 0, 0.9, -0.3), box(0.6, 0.05, 0.05, '#c9c9c9', 0, 1.05, 0.5), ball(0.1, '#fff6cf', 0, 0.86, 0.72),
    cyl(0.18, 0.24, 0.66, '#ffffff', 0, 1.26, -0.15, 8), ball(0.16, '#2a2f36', 0, 1.73, -0.12), cyl(0.05, 0.06, 0.6, '#ffffff', -0.24, 1.2, 0.16, 6, [1, 0, 0]), cyl(0.05, 0.06, 0.6, '#ffffff', 0.24, 1.2, 0.16, 6, [1, 0, 0]), cyl(0.08, 0.07, 0.62, '#efe9dd', -0.17, 0.72, 0.05, 6, [0.5, 0, 0]), cyl(0.08, 0.07, 0.62, '#efe9dd', 0.17, 0.72, 0.05, 6, [0.5, 0, 0])]),
};
