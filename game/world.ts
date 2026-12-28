import * as THREE from 'three';
import street from '@/data/mm-alam.json';
import { Path, ball, box, canvas, cyl, figure, merge, paint, part, person, rand, solid, strip, vehicles, type XZ } from './kit';
import { places, signs, streets, type Place } from './places';
import { room, type Room } from './rooms';

type House = { x: number; z: number; w: number; d: number; a: number; h: number; tone: number; place?: Place; door: { x: number; z: number; nx: number; nz: number; w: number } };
export type Door = { place: Place; x: number; z: number; nx: number; nz: number };
export type Hooks = {
  near(p: Place | null): void; inside(p: Place | null): void; spot(on: boolean): void; street(name: string): void;
  pose(x: number, z: number, yaw: number): void; pad(n: number): void;
};
const CHOWK: XZ = [1, 65];
const ROAD = 9.5; // half the carriageway, in metres
const KERB = 14;
export const road = new Path(street.main as XZ[]);

function lay(): { houses: House[]; doors: Door[] } {
  const r = rand(47), houses: House[] = [];
  const add = (x: number, z: number, w: number, d: number, deg: number) => {
    const a = (deg * Math.PI) / 180, n = road.near(x, z);
    // Door goes on whichever wall looks at the road.
    const dirs: [number, number, number, number][] = [[Math.cos(a), Math.sin(a), w / 2, d], [-Math.cos(a), -Math.sin(a), w / 2, d], [-Math.sin(a), Math.cos(a), d / 2, w], [Math.sin(a), -Math.cos(a), d / 2, w]];
    const [nx, nz, half, face] = dirs.reduce((m, q) => ((n.x - x) * q[0] + (n.z - z) * q[1] > (n.x - x) * m[0] + (n.z - z) * m[1] ? q : m));
    // Keep the footpath clear where a traced outline runs over it.
    const gap = n.d - half - KERB, push = gap < 0.5 ? 0.5 - gap : 0;
    x -= nx * push; z -= nz * push;
    if (Math.hypot(x - CHOWK[0], z - CHOWK[1]) < 40 + Math.max(w, d) / 2) return;
    if (houses.some((q) => Math.hypot(q.x - x, q.z - z) < (Math.min(q.w, q.d) + Math.min(w, d)) * 0.42)) return;
    const big = w * d > 500;
    houses.push({ x, z, w, d, a, h: 3.8 + 3.3 * Math.floor((big ? 2 : 1) + r() * (n.d < 45 ? 4 : 2)), tone: r(), door: { x: x + nx * half, z: z + nz * half, nx, nz, w: face } });
  };
  for (const [x, z, w, d, a] of street.buildings as number[][]) add(x, z, w, d, a);
  // The map has few outlines south of Hussain Chowk, so that stretch is filled with invented buildings.
  for (const side of [-1, 1]) for (let s = road.near(...CHOWK).s + 70; s < road.length - 25;) {
    const w = 15 + r() * 12, d = 15 + r() * 10, p = road.point(s + w / 2), o = side * (KERB + 2.5 + d / 2);
    const x = p.x - p.tz * o, z = p.z + p.tx * o;
    if (!streets.some((q) => new Path(q.pts).near(x, z).d < q.w / 2 + w / 2)) add(x, z, w, d, (Math.atan2(p.tz, p.tx) * 180) / Math.PI);
    s += w + 3 + r() * 4;
  }
  const doors: Door[] = [];
  for (const p of places) {
    const best = houses.filter((q) => !q.place).map((q) => ({ q, n: road.near(q.x, q.z) }))
      .filter(({ q, n }) => n.side === p.side && q.door.w > 9 && road.near(q.door.x, q.door.z).d < 32)
      .sort((a, b) => Math.abs(a.n.s - p.near) - Math.abs(b.n.s - p.near))[0];
    if (!best) continue;
    best.q.place = p; best.q.h = Math.max(best.q.h, p.id === 'roof' ? 10.4 : 7.1);
    doors.push({ place: p, x: best.q.door.x, z: best.q.door.z, nx: best.q.door.nx, nz: best.q.door.nz });
  }
  return { houses, doors };
}
export const plan = lay();

export function start(el: HTMLCanvasElement, hooks: Hooks, opts: { kameez: string; night: boolean; aqi: number | null }) {
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: window.devicePixelRatio < 2, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.2, 900);
  const { houses, doors } = plan, r = rand(11);

  // Light and air. Haze thickens with the real reading.
  const hemi = new THREE.HemisphereLight(), sunLight = new THREE.DirectionalLight();
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(1024, 1024); sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.05;
  Object.assign(sunLight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 190 });
  scene.add(hemi, sunLight, sunLight.target);
  const nightOnly: THREE.Object3D[] = [], glowing: THREE.MeshLambertMaterial[] = [];
  let night = opts.night;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 12), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -1; scene.add(sky);
  function mood() {
    const [top, low] = night ? ['#0a1322', '#3a4654'] : ['#5d9bc4', '#e9d9bd'];
    const m = sky.material as THREE.MeshBasicMaterial; m.map?.dispose();
    m.map = canvas(16, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, top); g.addColorStop(0.38, top); g.addColorStop(0.52, low); g.addColorStop(1, low); c.fillStyle = g; c.fillRect(0, 0, 16, 256); if (night) { c.fillStyle = '#fff8'; } }); m.needsUpdate = true;
    const dirty = Math.min(1, (opts.aqi ?? 90) / 320);
    scene.fog = new THREE.Fog(low, 30 - dirty * 15, 430 - dirty * 210);
    hemi.color.set(night ? '#b9c6d2' : '#dcecf5'); hemi.groundColor.set(night ? '#86694c' : '#b89c7c'); hemi.intensity = night ? 2.5 : 2.1;
    sunLight.color.set(night ? '#c4d4e6' : '#ffe6bd'); sunLight.intensity = night ? 0.8 : 2.7;
    nightOnly.forEach((o) => { o.visible = night; }); glowing.forEach((g) => { g.emissiveIntensity = night ? 0.95 : 0; });
  }

  // Ground, roads, footpaths.
  const flat = (g: THREE.BufferGeometry, c: string) => part(g, c);
  const main = road.p, ground: THREE.BufferGeometry[] = [];
  const base = new THREE.PlaneGeometry(1700, 2900); base.rotateX(-Math.PI / 2); base.translate(20, -0.03, -430); ground.push(flat(base, '#b5a48c'));
  streets.forEach((s) => ground.push(flat(strip(s.pts, -s.w / 2 - 1.6, s.w / 2 + 1.6, 0), '#c4b7a3'), flat(strip(s.pts, -s.w / 2, s.w / 2, 0.03), '#55565b')));
  ground.push(flat(strip(main, -KERB, KERB, 0.05), '#cdbfa9'), flat(strip(main, -KERB, -KERB + 0.5, 0.07), '#a8543f'), flat(strip(main, KERB - 0.5, KERB, 0.07), '#a8543f'), flat(strip(main, -ROAD, ROAD, 0.09), '#4a4b51'));
  streets.forEach((s) => ground.push(flat(strip(cross(s.pts), -s.w / 2, s.w / 2, 0.1), '#4d4e54')));
  function cross(pts: XZ[]): XZ[] { // the piece of a side street that cuts through the footpath
    const p = new Path(pts), out: XZ[] = []; for (let s = 0; s <= p.length; s += 2) { const q = p.point(s), d = road.near(q.x, q.z).d; if (d < KERB + 2) out.push([q.x, q.z]); }
    return out.length > 1 ? out : [pts[0], [pts[0][0] + 0.1, pts[0][1]]];
  }
  const disc = (rad: number, y: number, c: string, at: XZ) => { const g = new THREE.CircleGeometry(rad, 48); g.rotateX(-Math.PI / 2); g.translate(at[0], y, at[1]); return flat(g, c); };
  ground.push(disc(38, 0.11, '#cdbfa9', CHOWK), disc(33, 0.13, '#4a4b51', CHOWK));
  const park = new THREE.Shape(([[178, -1330], [285, -1372], [352, -1442], [362, -1300], [300, -1245], [196, -1216]] as XZ[]).map(([x, z]) => new THREE.Vector2(x, -z)));
  const pk = new THREE.ShapeGeometry(park); pk.rotateX(-Math.PI / 2); pk.translate(0, 0.02, 0); ground.push(flat(pk, '#6f9a55'));
  for (let s = 10; s < road.length - 10; s += 9) { const p = road.point(s); if (Math.hypot(p.x - CHOWK[0], p.z - CHOWK[1]) < 34) continue; for (const o of [-5.1, 5.1]) ground.push(box(0.16, 0.012, 3, '#e8e4d8', p.x - p.tz * o, 0.105, p.z + p.tx * o, Math.atan2(p.tx, p.tz))); }
  // Paving joints, so the footpath has a sense of speed underfoot.
  for (let s = 4; s < road.length - 4; s += 2.4) { const p = road.point(s); if (Math.hypot(p.x - CHOWK[0], p.z - CHOWK[1]) < 36) continue; for (const o of [-1, 1]) ground.push(box(4, 0.006, 0.05, '#b3a48e', p.x - p.tz * o * 11.6, 0.062, p.z + p.tx * o * 11.6, Math.atan2(p.tx, p.tz))); }
  const gm = solid(ground); gm.receiveShadow = true; scene.add(gm);

  // Divider, trees, lamps, benches.
  const furniture: THREE.BufferGeometry[] = [], heads: THREE.BufferGeometry[] = [], pools: THREE.BufferGeometry[] = [], tree: THREE.Matrix4[] = [];
  const clearOf = (x: number, z: number, m: number) => Math.hypot(x - CHOWK[0], z - CHOWK[1]) > 36 && !streets.some((s) => new Path(s.pts).near(x, z).d < s.w / 2 + m) && !doors.some((d) => Math.hypot(x - d.x, z - d.z) < 8);
  const put = (x: number, z: number, k: number) => tree.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.05, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), new THREE.Vector3(k, k * (0.9 + r() * 0.3), k)));
  for (let s = 6; s < road.length - 6; s += 3) { const p = road.point(s); if (clearOf(p.x, p.z, 4)) { furniture.push(box(1.1, 0.34, 3.02, '#d6cbb8', p.x, 0.2, p.z, Math.atan2(p.tx, p.tz)), box(0.8, 0.1, 3.02, '#5f8a4a', p.x, 0.4, p.z, Math.atan2(p.tx, p.tz))); if (s % 18 === 6) put(p.x, p.z, 0.66); } }
  for (let s = 14; s < road.length - 8; s += 24) for (const o of [-1, 1]) {
    const p = road.point(s + (o > 0 ? 12 : 0)), x = p.x - p.tz * o * 10.3, z = p.z + p.tx * o * 10.3, ix = p.tz * o, iz = -p.tx * o;
    if (!clearOf(x, z, 1.5)) continue;
    furniture.push(cyl(0.07, 0.1, 6.4, '#2f3338', x, 3.2, z, 8), box(1.9, 0.08, 0.1, '#2f3338', x + ix * 0.9, 6.35, z + iz * 0.9, Math.atan2(-iz, ix)));
    heads.push(ball(0.2, '#ffe0a0', x + ix * 1.8, 6.25, z + iz * 1.8, 0.6));
    const g = new THREE.PlaneGeometry(15, 15); g.rotateX(-Math.PI / 2); g.translate(x + ix * 1.2, 0.16, z + iz * 1.2); pools.push(g);
    const q = road.point(s + 7), tx = q.x - q.tz * o * 10.5, tz = q.z + q.tx * o * 10.5; if (clearOf(tx, tz, 3)) { put(tx, tz, 0.85 + r() * 0.3); furniture.push(cyl(0.75, 0.75, 0.12, '#a8543f', tx, 0.12, tz, 14), cyl(0.62, 0.62, 0.05, '#5a4432', tx, 0.18, tz, 14)); };
  }
  // Life on the footpath: carts under umbrellas, parked motorbikes, benches.
  const cart = (x: number, z: number, a: number, c: string, goods: string[]) => {
    const g = [box(2, 0.12, 1.05, '#7a4f2c', 0, 0.95, 0), box(1.96, 0.5, 0.05, c, 0, 0.66, 0.5), box(1.96, 0.5, 0.05, c, 0, 0.66, -0.5), ...[-0.7, 0.7].flatMap((q) => [cyl(0.36, 0.36, 0.07, '#2b2320', q, 0.36, 0.56, 14, [Math.PI / 2, 0, 0]), cyl(0.36, 0.36, 0.07, '#2b2320', q, 0.36, -0.56, 14, [Math.PI / 2, 0, 0])]), cyl(0.03, 0.03, 2, '#c9ccd0', 0, 1.95, 0, 6), cyl(0.05, 1.5, 0.55, c, 0, 2.95, 0, 10), cyl(0.05, 1.02, 0.4, '#fff4dc', 0, 3.08, 0, 10)];
    for (let i = 0; i < 26; i++) g.push(ball(0.12, goods[i % goods.length], -0.85 + (i % 9) * 0.21, 1.09 + (i > 17 ? 0.12 : 0), -0.3 + (Math.floor(i / 9) % 3) * 0.28));
    const m = merge(g); m.rotateY(a); m.translate(x, 0.05, z); furniture.push(m);
  };
  const stock = [['#e58a2b', '#f2a33c'], ['#c0284f', '#8f1f2b', '#e7c23c'], ['#f0d24a', '#d9b93a', '#86a545'], ['#8a5a34', '#caa06a']], shade = ['#b3261e', '#1f6d5b', '#2f4f8f', '#c2571f'];
  for (let s = 40, i = 0; s < road.length - 30; s += 46, i++) for (const o of [-1, 1]) {
    const p = road.point(s + (o > 0 ? 21 : 0)), x = p.x - p.tz * o * 11, z = p.z + p.tx * o * 11, a = Math.atan2(p.tx, p.tz); if (!clearOf(x, z, 4)) continue;
    if ((i + (o > 0 ? 1 : 0)) % 3 === 0) cart(x, z, a + Math.PI / 2, shade[i % 4], stock[(i + (o > 0 ? 2 : 0)) % 4]);
    else if (i % 2) for (let k = 0; k < 4; k++) { const g = merge([cyl(0.3, 0.3, 0.09, '#17181a', 0, 0.3, 0.62, 12, [0, 0, Math.PI / 2]), cyl(0.3, 0.3, 0.09, '#17181a', 0, 0.3, -0.62, 12, [0, 0, Math.PI / 2]), box(0.2, 0.28, 1, ['#b3261e', '#22262e', '#1f3f7a', '#b3261e'][k], 0, 0.72, 0), box(0.24, 0.1, 0.7, '#17181a', 0, 0.9, -0.3), box(0.6, 0.05, 0.05, '#c9c9c9', 0, 1.05, 0.5)]); g.rotateZ(0.12); g.rotateY(a + Math.PI / 2); g.translate(x + p.tx * k * 0.95, 0.05, z + p.tz * k * 0.95); furniture.push(g); }
    else furniture.push(box(0.55, 0.09, 2.1, '#8a5a34', x, 0.5, z, a), box(0.45, 0.45, 0.12, '#55565b', x + p.tx * 0.8, 0.25, z + p.tz * 0.8, a), box(0.45, 0.45, 0.12, '#55565b', x - p.tx * 0.8, 0.25, z - p.tz * 0.8, a));
  }
  for (let i = 0; i < 26; i++) put(200 + r() * 130, -1245 - r() * 110, 1 + r() * 0.5);
  const fm = solid(furniture); fm.receiveShadow = fm.castShadow = true; scene.add(fm);
  const headM = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffd08a' }); glowing.push(headM); scene.add(new THREE.Mesh(merge(heads), headM));
  const glow = canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,196,110,.62)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const poolM = new THREE.Mesh(merge(pools), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); poolM.renderOrder = 2; nightOnly.push(poolM); scene.add(poolM);
  const crowd = (g: THREE.BufferGeometry, n: number, shadow = true) => { const m = new THREE.InstancedMesh(g, paint(), n); m.castShadow = shadow; m.frustumCulled = false; scene.add(m); return m; };
  const tm = crowd(merge([cyl(0.11, 0.2, 4.4, '#6d5138', 0, 2.2, 0, 7), ball(1.5, '#4d7a3d', 0, 5.5, 0, 0.8), ball(1.1, '#5f8f49', 1, 5.1, 0.5, 0.75), ball(1.1, '#42703a', -1, 5.2, -0.5, 0.75), ball(1, '#6a9a50', 0.1, 6.3, 0.2, 0.8), ball(0.9, '#558445', -0.4, 5.2, 1, 0.7)]), tree.length);
  tree.forEach((m, i) => tm.setMatrixAt(i, m));

  // Hussain Chowk: a planted island with the flag.
  const isle = [cyl(17, 17, 0.4, '#d6cbb8', ...at(0.3), 48), cyl(16.2, 16.2, 0.2, '#5f8f4a', ...at(0.48), 48), cyl(5, 5.6, 0.7, '#a8543f', ...at(0.9), 32), cyl(4.4, 4.4, 0.1, '#7fb4c4', ...at(1.24), 32), cyl(0.09, 0.14, 15, '#d9dde2', ...at(8), 8)];
  function at(y: number): [number, number, number] { return [CHOWK[0], y, CHOWK[1]]; }
  for (let i = 0; i < 28; i++) { const q = (i / 28) * Math.PI * 2; isle.push(ball(0.7, ['#d6455f', '#f0b429', '#f7efe6'][i % 3], CHOWK[0] + Math.cos(q) * 11, 0.7, CHOWK[1] + Math.sin(q) * 11, 0.7)); }
  const im = solid(isle); im.receiveShadow = true; scene.add(im);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.8, 14, 1), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: canvas(240, 160, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 60, 160); c.fillStyle = '#01411c'; c.fillRect(60, 0, 180, 160); c.fillStyle = '#fff'; c.beginPath(); c.arc(146, 82, 44, 0, 7); c.fill(); c.fillStyle = '#01411c'; c.beginPath(); c.arc(158, 71, 40, 0, 7); c.fill(); c.fillStyle = '#fff'; c.save(); c.translate(176, 54); c.rotate(0.35); c.beginPath(); for (let i = 0; i < 10; i++) { const R = i % 2 ? 6 : 15, q = (i * Math.PI) / 5 - Math.PI / 2; c.lineTo(Math.cos(q) * R, Math.sin(q) * R); } c.fill(); c.restore(); }) }));
  flag.position.set(CHOWK[0] + 2.1, 13.9, CHOWK[1]); scene.add(flag);

  // Buildings, in three facade styles, with shopfronts and signs facing the road.
  const skins = [0, 1, 2].map((k) => {
    const draw = (lit: boolean) => canvas(256, 256, (c) => { const q = rand(k * 7 + 3); c.fillStyle = lit ? '#000' : '#fff'; c.fillRect(0, 0, 256, 256);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64, y = j * 64, on = q() > 0.45, w = [34, 52, 26][k], h = [38, 34, 44][k]; if (lit) { if (on) { c.fillStyle = q() > 0.3 ? '#ffcf83' : '#cfe3ff'; c.fillRect(x + 32 - w / 2, y + 12, w, h); } continue; }
        c.fillStyle = '#0002'; c.fillRect(x, y + 58, 64, 6); c.fillStyle = '#0003'; c.fillRect(x + 30 - w / 2, y + 10, w + 4, h + 4); c.fillStyle = ['#3f5361', '#51707f', '#4a4a50'][k]; c.fillRect(x + 32 - w / 2, y + 12, w, h); c.fillStyle = '#fff3'; c.beginPath(); c.moveTo(x + 32 - w / 2, y + 12 + h); c.lineTo(x + 32 - w / 2, y + 12); c.lineTo(x + 32, y + 12); c.fill(); c.fillStyle = '#fff8'; c.fillRect(x + 31, y + 12, 2, h); } });
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: draw(false), emissive: '#fff', emissiveMap: draw(true) }); [m.map!, m.emissiveMap!].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; }); glowing.push(m); return m;
  });
  const front = canvas(1024, 256, (c) => {
    // Four shop windows: warm light at the back, shelves or a mannequin, hanging lamps, glass on top.
    c.fillStyle = '#211d1b'; c.fillRect(0, 0, 1024, 256); const q = rand(8);
    for (let i = 0; i < 4; i++) {
      const x = i * 256 + 10, w = 236, y = 34, h = 206, g = c.createRadialGradient(x + w / 2, y + 40, 10, x + w / 2, y + 70, 210);
      g.addColorStop(0, '#f7d69a'); g.addColorStop(0.55, '#b98852'); g.addColorStop(1, '#4b3425'); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = '#6b4a31'; c.fillRect(x, y + h - 22, w, 22);
      if (i % 2) for (const m of [58, 128, 190]) { c.fillStyle = ['#7d2338', '#e6d9c3', '#27495a'][(m + i) % 3]; c.beginPath(); c.moveTo(x + m - 13, y + 92); c.lineTo(x + m + 13, y + 92); c.lineTo(x + m + 24, y + 178); c.lineTo(x + m - 24, y + 178); c.fill(); c.fillStyle = '#d8b48e'; c.beginPath(); c.arc(x + m, y + 78, 9, 0, 7); c.fill(); c.fillStyle = '#efe6d6'; c.fillRect(x + m - 11, y + 178, 8, 18); c.fillRect(x + m + 3, y + 178, 8, 18); }
      else for (let r2 = 0; r2 < 3; r2++) { c.fillStyle = '#5a3d28'; c.fillRect(x + 16, y + 86 + r2 * 40, w - 32, 5); for (let k = 0; k < 13; k++) { c.fillStyle = ['#8d4a34', '#d9c39a', '#4d6a5c', '#a87c46', '#6e3a3a'][Math.floor(q() * 5)]; const hh = 12 + q() * 16; c.fillRect(x + 22 + k * 15, y + 86 + r2 * 40 - hh, 10, hh); } }
      for (const l of [60, 128, 196]) { c.strokeStyle = '#211d1b'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + l, y); c.lineTo(x + l, y + 24); c.stroke(); c.fillStyle = '#fff1cf'; c.beginPath(); c.arc(x + l, y + 30, 7, 0, 7); c.fill(); }
      const s2 = c.createLinearGradient(x, y, x + w, y + h); s2.addColorStop(0, '#ffffff30'); s2.addColorStop(0.3, '#ffffff08'); s2.addColorStop(0.31, '#ffffff1c'); s2.addColorStop(0.42, '#ffffff00'); c.fillStyle = s2; c.fillRect(x, y, w, h); c.fillStyle = '#211d1b'; c.fillRect(x + w / 2 - 2, y, 4, h);
    }
  });
  const frontM = new THREE.MeshLambertMaterial({ map: front, emissive: '#fff', emissiveMap: front }); front.wrapS = THREE.RepeatWrapping; glowing.push(frontM);
  const names = [...places.map((p) => [p.name, p.color, '#fff'] as const), ...signs];
  const atlas = canvas(1024, 2048, (c) => names.forEach(([t, bg, fg], i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; c.fillStyle = bg; c.fillRect(x, y, 512, 128); c.strokeStyle = fg; c.globalAlpha = 0.45; c.lineWidth = 4; c.strokeRect(x + 9, y + 9, 494, 110); c.globalAlpha = 1; c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; const u = places[i]?.ur; c.font = `650 ${u ? 44 : t.length > 11 ? 56 : 64}px 'Archivo Variable', sans-serif`; if (u) { c.textAlign = 'left'; c.fillText(t, x + 26, y + 68, 272); c.textAlign = 'right'; c.font = `400 38px 'Noto Nastaliq Urdu', serif`; c.fillText(u, x + 486, y + 60, 176); } else c.fillText(t, x + 256, y + 68, 470); }));
  const signM = new THREE.MeshLambertMaterial({ map: atlas, emissive: '#fff', emissiveMap: atlas }); glowing.push(signM);

  const V: { p: number[]; n: number[]; u: number[]; c: number[] }[] = [0, 1, 2, 3, 4, 5].map(() => ({ p: [], n: [], u: [], c: [] })); // skins, roofs, shopfronts, signs
  const quad = (k: number, a: XZ, b: XZ, y0: number, y1: number, nx: number, nz: number, uv: [number, number, number, number], col: THREE.Color) => {
    if (-(b[1] - a[1]) * nx + (b[0] - a[0]) * nz < 0) { [a, b] = [b, a]; }
    const o = V[k]; for (const [q, y, u, v] of [[a, y0, 0, 1], [b, y0, 2, 1], [b, y1, 2, 3], [a, y0, 0, 1], [b, y1, 2, 3], [a, y1, 0, 3]] as [XZ, number, number, number][]) { o.p.push(q[0], y, q[1]); o.n.push(nx, 0, nz); o.u.push(uv[u], uv[v]); o.c.push(col.r, col.g, col.b); }
  };
  const tones = ['#efe3d2', '#e2cbb2', '#d8b79d', '#f4efe6', '#c99c84', '#cfd3cf', '#e9d6a9', '#b98672'], trim: THREE.BufferGeometry[] = [];
  let sign = 0;
  for (const q of houses) {
    const ca = Math.cos(q.a), sa = Math.sin(q.a), P = (u: number, v: number): XZ => [q.x + u * ca - v * sa, q.z + u * sa + v * ca], col = new THREE.Color(q.place ? '#f1e6d6' : tones[Math.floor(q.tone * tones.length)]), k = Math.floor(q.tone * 31) % 3;
    const W = q.w / 2, D = q.d / 2, c = [P(-W, -D), P(W, -D), P(W, D), P(-W, D)], dn: XZ[] = [[sa, -ca], [ca, sa], [-sa, ca], [-ca, -sa]];
    for (let i = 0; i < 4; i++) { const len = i % 2 ? q.d : q.w; quad(k, c[i], c[(i + 1) % 4], 0, q.h, dn[i][0], dn[i][1], [0, 0, Math.max(1, Math.round(len / 3.4)) / 4, q.h / 3.3 / 4], col); }
    const o = V[3], rc = col.clone().multiplyScalar(0.72); for (const j of [0, 2, 1, 0, 3, 2]) { o.p.push(c[j][0], q.h, c[j][1]); o.n.push(0, 1, 0); o.u.push(0, 0); o.c.push(rc.r, rc.g, rc.b); }
    trim.push(box(q.w + 0.3, 0.7, q.d + 0.3, '#' + col.clone().multiplyScalar(0.86).getHexString(), q.x, q.h + 0.2, q.z, -q.a));
    if (r() > 0.4) trim.push(cyl(0.9, 0.9, 1.6, '#7d8790', q.x + 2 * ca, q.h + 1.3, q.z + 2 * sa, 10));
    const n = road.near(q.door.x, q.door.z); if (n.d > 50) continue;
    const { nx, nz } = q.door, tx = -nz, tz = nx, half = (q.door.w * 0.94) / 2, e = 0.09, X = q.door.x + nx * e, Z = q.door.z + nz * e, white = new THREE.Color('#fff');
    quad(4, [X - tx * half, Z - tz * half], [X + tx * half, Z + tz * half], 0.1, 3.1, nx, nz, [0, 0, q.door.w / 14, 1], white);
    const i = q.place ? places.indexOf(q.place) : 8 + (sign++ % signs.length), sw = Math.min(half, q.place ? 4 : 3.2), e2 = 0.3, uv: [number, number, number, number] = [(i % 2) / 2, 1 - (Math.floor(i / 2) + 1) / 16, (i % 2) / 2 + 0.5, 1 - Math.floor(i / 2) / 16];
    quad(5, [q.door.x + nx * e2 - tx * sw, q.door.z + nz * e2 - tz * sw], [q.door.x + nx * e2 + tx * sw, q.door.z + nz * e2 + tz * sw], 3.3, 3.3 + sw * 0.5, nx, nz, uv, white);
    trim.push(box(q.door.w * 0.96, 0.12, 1.3, q.place ? q.place.color : ['#a8543f', '#2f6f63', '#3a4a63', '#8a6a2a'][i % 4], q.door.x + nx * 0.65, 3.18, q.door.z + nz * 0.65, Math.atan2(nx, nz)));
    if (q.place) trim.push(box(1.9, 2.75, 0.16, q.place.color, q.door.x + nx * 0.1, 1.4, q.door.z + nz * 0.1, Math.atan2(nx, nz)), box(1.5, 2.4, 0.18, '#f7d99a', q.door.x + nx * 0.12, 1.25, q.door.z + nz * 0.12, Math.atan2(nx, nz)), box(0.06, 0.5, 0.24, '#3a2a1c', q.door.x + nx * 0.14, 1.25, q.door.z + nz * 0.14, Math.atan2(nx, nz)));
  }
  V.forEach((o, i) => { const g = new THREE.BufferGeometry(); (['position', 'normal', 'uv', 'color'] as const).forEach((n, j) => g.setAttribute(n, new THREE.Float32BufferAttribute([o.p, o.n, o.u, o.c][j], n === 'uv' ? 2 : 3))); const m = new THREE.Mesh(g, i < 3 ? skins[i] : i === 3 ? paint() : i === 4 ? frontM : signM); m.castShadow = i < 4; m.receiveShadow = i < 4; scene.add(m); });
  const trimM = solid(trim); trimM.castShadow = true; scene.add(trimM);
  const rings = doors.map((d) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 40), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.95, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(d.x + d.nx * 2, 0.14, d.z + d.nz * 2); scene.add(m); return m; });

  // Traffic keeps left, and goes round Hussain Chowk clockwise.
  const lane = (o: number, back: boolean) => { const p = road.shift(o).filter(([x, z]) => Math.hypot(x - CHOWK[0], z - CHOWK[1]) > 30), i = p.findIndex(([, z]) => z > CHOWK[1]), s = Math.sign(o); const arc: XZ[] = [-60, -30, 0, 30, 60].map((d) => { const q = (d * Math.PI) / 180; return [CHOWK[0] - s * Math.cos(q) * 25, CHOWK[1] + Math.sin(q) * 25]; }); p.splice(i, 0, ...arc); return new Path(back ? p.reverse() : p); };
  const lanes = [lane(-7, false), lane(-3.2, false), lane(7, true), lane(3.2, true)];
  const paints = ['#f4f4f2', '#c9ccd1', '#2f3a46', '#9a1f2b', '#e7e0d0', '#3c5a7a', '#f4f4f2'], dummy = new THREE.Object3D(), tint = new THREE.Color();
  const cars = lanes.flatMap((l, k) => Array.from({ length: 15 }, (_, i) => ({ l, k, s: ((i + r() * 0.6) / 15) * l.length, v: 5 + r() * 2.5, now: 5, kind: k % 2 ? 'car' : (['bike', 'rickshaw', 'car'] as const)[i % 3], i: 0 })));
  const fleet = (['car', 'rickshaw', 'bike'] as const).map((kind) => { const mine = cars.filter((c) => c.kind === kind), m = crowd(vehicles[kind](), mine.length); mine.forEach((c, i) => { c.i = i; m.setColorAt(i, tint.set(kind === 'rickshaw' ? '#fff' : paints[Math.floor(r() * 7)])); }); return { mine, m }; });
  const clothes = ['#f1ece1', '#7a8f6a', '#40566e', '#a8553f', '#c98a9a', '#5a4a7a', '#d9b35a', '#2f7f74', '#222a33', '#c0284f'];
  const walkers = Array.from({ length: 74 }, (_, i) => ({ o: (i % 2 ? 1 : -1) * (12 + r() * 1.5), s: r() * road.length, v: (r() > 0.5 ? 1 : -1) * (0.8 + r() * 0.6), k: 0.92 + r() * 0.14 })), people = crowd(figure(), walkers.length);
  walkers.forEach((_, i) => people.setColorAt(i, tint.set(clothes[Math.floor(r() * 10)])));

  // You.
  const me = person(opts.kameez), first = road.point(Math.max(0, places[0].near - 26));
  scene.add(me.group);
  const pos = { x: first.x - first.tz * 12, z: first.z + first.tx * 12 }; let face = Math.atan2(first.tx, first.tz), yaw = face, tilt = 0.24, stride = 0, speed = 0;
  let inside: { room: Room; door: Door } | null = null, ip = { x: 0, z: 3.4 }, iface = Math.PI;
  const stick = { x: 0, y: 0, run: false }, keys = new Set<string>();
  let nearId: string | null = null, onSpot = false, label = '';
  const block = (x: number, z: number, m: number): XZ => {
    for (const q of houses) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > 90) continue; const ca = Math.cos(q.a), sa = Math.sin(q.a), u = dx * ca + dz * sa, v = -dx * sa + dz * ca, W = q.w / 2 + m, D = q.d / 2 + m; if (Math.abs(u) < W && Math.abs(v) < D) { let U = u, Y = v; if (W - Math.abs(u) < D - Math.abs(v)) U = Math.sign(u || 1) * W; else Y = Math.sign(v || 1) * D; x = q.x + U * ca - Y * sa; z = q.z + U * sa + Y * ca; } }
    return [x, z];
  };
  const hidden = (x: number, y: number, z: number) => houses.some((q) => { if (y > q.h + 0.6) return false; const dx = x - q.x, dz = z - q.z, ca = Math.cos(q.a), sa = Math.sin(q.a); return Math.abs(dx * ca + dz * sa) < q.w / 2 + 0.5 && Math.abs(-dx * sa + dz * ca) < q.d / 2 + 0.5; });

  // Drag to look around, tap a pad to play it.
  const ray = new THREE.Raycaster(); let drag: { id: number; x: number; y: number; moved: number } | null = null;
  const down = (e: PointerEvent) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 }; };
  const move = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (!inside) { yaw -= dx * 0.0058; tilt = Math.min(0.9, Math.max(0.04, tilt + dy * 0.004)); } };
  const up = (e: PointerEvent) => {
    if (drag && drag.moved < 8 && inside?.room.pads) { const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), cam); const h = ray.intersectObjects(inside.room.pads)[0]; if (h) { ((h.object as THREE.Mesh).material as THREE.MeshLambertMaterial).emissiveIntensity = 1.6; hooks.pad(h.object.userData.note); } }
    drag = null;
  };
  const typing = (e: KeyboardEvent) => (e.target as HTMLElement).tagName === 'INPUT';
  const kd = (e: KeyboardEvent) => { if (typing(e)) return; if (e.key.startsWith('Arrow')) e.preventDefault(); keys.add(e.key.toLowerCase()); }, ku = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase()), blur = () => keys.clear();
  el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
  const size = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 72 : 56; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(el); size(); mood();

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let snap = true;
  function step(dt: number, t: number) {
    let mx = stick.x, my = stick.y;
    if (keys.has('w') || keys.has('arrowup')) my = 1; if (keys.has('s') || keys.has('arrowdown')) my = -1; if (keys.has('a') || keys.has('arrowleft')) mx = -1; if (keys.has('d') || keys.has('arrowright')) mx = 1;
    const amt = Math.min(1, Math.hypot(mx, my)), run = stick.run || keys.has('shift'), top = inside ? 3.4 : run ? 9 : 4.6;
    speed += (amt * top - speed) * Math.min(1, dt * 9);
    const turn = (from: number, to: number) => { let d = to - from; d = Math.atan2(Math.sin(d), Math.cos(d)); return from + d * Math.min(1, dt * 11); };
    stride += speed * dt * 2.5; me.walk(stride, Math.min(1, speed / 3.4));

    if (inside) {
      if (amt > 0.08) iface = turn(iface, Math.atan2(mx, -my));
      if (amt > 0.08) { ip.x += Math.sin(iface) * speed * dt; ip.z += Math.cos(iface) * speed * dt; }
      ip.x = Math.max(-6.5, Math.min(6.5, ip.x)); ip.z = Math.max(-4.6, Math.min(4.6, ip.z));
      for (const [x, z, w, d] of inside.room.blocks) { const W = w + 0.3, D = d + 0.3, u = ip.x - x, v = ip.z - z; if (Math.abs(u) < W && Math.abs(v) < D) { if (W - Math.abs(u) < D - Math.abs(v)) ip.x = x + Math.sign(u || 1) * W; else ip.z = z + Math.sign(v || 1) * D; } }
      me.group.position.set(ip.x, 0, ip.z); me.group.rotation.y = iface;
      const s = Math.hypot(ip.x - inside.room.spot[0], ip.z - inside.room.spot[1]) < 1.15; if (s !== onSpot) { onSpot = s; hooks.spot(s); }
      inside.room.tick?.(t);
      const tall = cam.aspect < 1, back = tall ? 9.4 : 10.2, follow = tall ? 0.86 : 0.35;
      eye.set(ip.x * follow, tall ? 5.6 : 6, ip.z * 0.5 + back - 1.5); aim.set(ip.x * follow, tall ? 1.5 : 1.2, ip.z * 0.5 - 1.8);
    } else {
      if (amt > 0.08) { const a = yaw + Math.atan2(-mx, my); face = turn(face, a); pos.x += Math.sin(face) * speed * dt; pos.z += Math.cos(face) * speed * dt; if (!drag) yaw = turnSlow(yaw, face, dt * 0.9 * Math.abs(mx)); }
      const n = road.near(pos.x, pos.z); if (n.d > 62) { const k = 62 / n.d; pos.x = n.x + (pos.x - n.x) * k; pos.z = n.z + (pos.z - n.z) * k; }
      const e = road.near(pos.x, pos.z), s = Math.max(6, Math.min(road.length - 6, e.s)); if (s !== e.s) { const p = road.point(s); pos.x += (p.x - e.x); pos.z += (p.z - e.z); }
      [pos.x, pos.z] = block(pos.x, pos.z, 0.45);
      me.group.position.set(pos.x, 0.06, pos.z); me.group.rotation.y = face;
      const d = doors.find((q) => Math.hypot(pos.x - q.x - q.nx * 2, pos.z - q.z - q.nz * 2) < 2.4) ?? null; if ((d?.place.id ?? null) !== nearId) { nearId = d?.place.id ?? null; hooks.near(d?.place ?? null); }
      const cr = streets.map((q) => ({ q, d: new Path(q.pts).near(pos.x, pos.z).d })).sort((a, b) => a.d - b.d)[0], nm = Math.hypot(pos.x - CHOWK[0], pos.z - CHOWK[1]) < 46 ? 'Hussain Chowk' : cr.d < 24 ? `MM Alam Road at ${cr.q.name}` : 'MM Alam Road'; if (nm !== label) { label = nm; hooks.street(nm); }
      hooks.pose(pos.x, pos.z, yaw);
      let dist = 6.2; for (let k = 1.2; k <= 6.2; k += 0.5) { const x = pos.x - Math.sin(yaw) * k * Math.cos(tilt), z = pos.z - Math.cos(yaw) * k * Math.cos(tilt); if (hidden(x, 1.7 + k * Math.sin(tilt), z)) { dist = Math.max(1.1, k - 0.7); break; } }
      eye.set(pos.x - Math.sin(yaw) * dist * Math.cos(tilt), 1.75 + dist * Math.sin(tilt), pos.z - Math.cos(yaw) * dist * Math.cos(tilt)); aim.set(pos.x + Math.sin(yaw) * 2.5, 1.75, pos.z + Math.cos(yaw) * 2.5);
      sunLight.target.position.set(pos.x + Math.sin(yaw) * 18, 0, pos.z + Math.cos(yaw) * 18); sunLight.position.set(sunLight.target.position.x - 45, 70, sunLight.target.position.z + 38); sky.position.set(pos.x, 0, pos.z);
    }
    if (snap) { cam.position.copy(eye); snap = false; } else cam.position.lerp(eye, Math.min(1, dt * 10));
    cam.lookAt(aim);
    if (inside) return;

    for (const { mine, m } of fleet) {
      for (const c of mine) {
        const p = c.l.point(c.s), fx = pos.x - p.x, fz = pos.z - p.z, ahead = fx * p.tx + fz * p.tz, across = Math.abs(fx * -p.tz + fz * p.tx);
        let want = c.v; if (ahead > -1 && ahead < 11 && across < 2.1) want = 0; // everyone stops for you
        for (const o of cars) if (o !== c && o.l === c.l) { let g = o.s - c.s; if (g < 0) g += c.l.length; if (g < 7.5) want = Math.min(want, o.now * 0.85); }
        c.now += (want - c.now) * Math.min(1, dt * 3.5); c.s = (c.s + c.now * dt) % c.l.length;
        const f = c.l.point(Math.min(c.l.length, c.s + 3)); dummy.position.set(p.x, 0.1, p.z); dummy.rotation.set(0, Math.atan2(f.x - p.x || p.tx, f.z - p.z || p.tz), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); m.setMatrixAt(c.i, dummy.matrix);
      } m.instanceMatrix.needsUpdate = true;
    }
    walkers.forEach((w, i) => { w.s += w.v * dt; if (w.s < 5 || w.s > road.length - 5) w.v *= -1; const p = road.point(w.s); let x = p.x - p.tz * w.o, z = p.z + p.tx * w.o; const cx = x - CHOWK[0], cz = z - CHOWK[1], cd = Math.hypot(cx, cz); if (cd < 36) { const a = Math.sign(-p.tz * w.o) * Math.sqrt(Math.max(0, 1296 - cz * cz)); x = CHOWK[0] + a; } dummy.position.set(x, 0.06 + Math.abs(Math.sin(t * 5 * Math.abs(w.v) + i)) * 0.035, z); dummy.rotation.set(0, Math.atan2(p.tx * w.v, p.tz * w.v), Math.sin(t * 5 * Math.abs(w.v) + i) * 0.03); dummy.scale.setScalar(w.k); dummy.updateMatrix(); people.setMatrixAt(i, dummy.matrix); }); people.instanceMatrix.needsUpdate = true;
    rings.forEach((q, i) => q.scale.setScalar(1 + Math.sin(t * 3 + i) * 0.07));
    const fp = flag.geometry.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i) + 2.1; fp.setZ(i, Math.sin(x * 1.7 - t * 4) * 0.09 * x); } fp.needsUpdate = true;
  }
  const turnSlow = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  let raf = 0, last = performance.now(), time = 0, dead = false;
  const frame = (n: number) => { if (dead) return; raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (n - last) / 1000); last = n; time += dt; step(dt, time); renderer.render(inside ? inside.room.scene : scene, cam); };
  raf = requestAnimationFrame(frame);

  return {
    stick,
    enter(id: string) { const door = doors.find((d) => d.place.id === id); if (!door || inside) return; inside = { room: room(door.place, night), door }; inside.room.scene.add(me.group); ip = { x: 0, z: 3.6 }; iface = Math.PI; onSpot = false; snap = true; speed = 0; hooks.inside(door.place); },
    leave() { if (!inside) return; const d = inside.door; scene.add(me.group); inside.room.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); inside = null; pos.x = d.x + d.nx * 3.2; pos.z = d.z + d.nz * 3.2; face = yaw = Math.atan2(d.nx, d.nz); nearId = null; snap = true; hooks.inside(null); hooks.spot(false); },
    ride(id: string) { const d = doors.find((q) => q.place.id === id); if (!d) return; if (inside) this.leave(); pos.x = d.x + d.nx * 6; pos.z = d.z + d.nz * 6; face = yaw = Math.atan2(-d.nx, -d.nz); snap = true; },
    wear(c: string) { me.cloth.color.set(c); },
    setNight(v: boolean) { night = v; mood(); },
    glide() { inside?.room.pads?.forEach((p, i) => setTimeout(() => { (p.material as THREE.MeshLambertMaterial).emissiveIntensity = 1.6; hooks.pad(i); }, i * 170)); },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
export type Game = ReturnType<typeof start>;
