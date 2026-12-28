import * as THREE from 'three';
import type { Place } from './places';
import { ball, box, canvas, cyl, merge, paint, person, rand, solid } from './kit';

// Rooms are 14 m wide and 10 m deep, open at the front like a doll's house so they read well on a phone.
export type Room = { scene: THREE.Scene; spot: [number, number]; blocks: [number, number, number, number][]; tick?: (t: number) => void; pads?: THREE.Mesh[] };
const table = (x: number, z: number, top: string) => [cyl(0.55, 0.55, 0.07, top, x, 0.78, z, 20), cyl(0.06, 0.06, 0.75, '#2b2320', x, 0.4, z), cyl(0.32, 0.36, 0.05, '#2b2320', x, 0.03, z)];
const chair = (x: number, z: number, ry: number, c: string) => { const g = merge([box(0.46, 0.07, 0.46, c, 0, 0.46, 0), box(0.46, 0.55, 0.06, c, 0, 0.78, -0.21), ...[-0.19, 0.19].flatMap((a) => [box(0.05, 0.45, 0.05, '#2b2320', a, 0.22, -0.19), box(0.05, 0.45, 0.05, '#2b2320', a, 0.22, 0.19)])]); g.rotateY(ry); g.translate(x, 0, z); return g; };
const cup = (x: number, y: number, z: number, c = '#fff') => [cyl(0.06, 0.045, 0.09, c, x, y + 0.045, z, 10), cyl(0.1, 0.1, 0.012, c, x, y, z, 12)];
const lamp = (x: number, z: number, c: string) => [cyl(0.015, 0.015, 3.4, '#222', x, 4.5, z, 5), cyl(0.09, 0.3, 0.26, c, x, 2.75, z, 14), ball(0.09, '#fff3c4', x, 2.62, z)];
const plant = (x: number, z: number) => [cyl(0.24, 0.18, 0.4, '#a5512f', x, 0.2, z), ...[0, 1, 2, 3, 4, 5].map((i) => ball(0.2, i % 2 ? '#3f7a45' : '#56934f', x + Math.cos(i) * 0.2, 0.62 + (i % 3) * 0.24, z + Math.sin(i * 1.7) * 0.2, 1.4))];

export function room(p: Place, night: boolean): Room {
  const scene = new THREE.Scene(), r = rand(p.near), L: THREE.BufferGeometry[] = [], blocks: Room['blocks'] = [];
  const roof = p.id === 'roof';
  const looks: Record<string, [string, string, string]> = {
    chai: ['#d8c7a6', '#2f7f74', '#8d5a3a'], books: ['#e3d3b4', '#7a4a32', '#6e4a31'], cloth: ['#f3e5e4', '#c98aa0', '#c9a98c'], art: ['#f4f4f1', '#f4f4f1', '#b9b2a6'],
    kulfi: ['#fbe7d2', '#e58a4d', '#e9e2d8'], music: ['#4a3560', '#6b4a86', '#7a3f35'], cinema: ['#5a1620', '#7d1f2c', '#3a1a1e'], roof: ['#a8553f', '#a8553f', '#b98a6d'],
  };
  const [wall, band, floor] = looks[p.id];
  scene.background = new THREE.Color(roof ? (night ? '#1b2348' : '#9fc3d6') : wall).multiplyScalar(roof ? 1 : 0.55);
  scene.add(new THREE.HemisphereLight('#fff4e2', '#7a6048', p.id === 'cinema' ? 1.3 : 2.1));
  const key = new THREE.DirectionalLight('#ffe9c9', 1.7); key.position.set(4, 9, 7); scene.add(key);

  // Shell: chequered floor, back and side walls.
  const a = new THREE.Color(floor), b = a.clone().offsetHSL(0, 0, -0.055);
  const tiles = canvas(256, 256, (c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = `#${((i + j) % 2 ? a : b).getHexString()}`; c.fillRect(i * 64, j * 64, 64, 64); } });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(3.5, 5);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 20), new THREE.MeshLambertMaterial({ map: tiles })); fl.rotation.x = -Math.PI / 2; fl.position.z = 5; scene.add(fl);
  const h = roof ? 1.1 : 6.2;
  L.push(box(14.4, h, 0.2, wall, 0, h / 2, -5.1), box(0.2, h, 20, wall, -7.1, h / 2, 5), box(0.2, h, 20, wall, 7.1, h / 2, 5));
  if (!roof) L.push(box(14, 0.16, 0.12, band, 0, 4.3, -4.95), box(14, 1.1, 0.06, band, 0, 0.55, -4.97), box(0.06, 1.1, 10, band, -6.97, 0.55, 0), box(0.06, 1.1, 10, band, 6.97, 0.55, 0));
  L.push(box(3, 0.04, 1, '#7d2b22', 0, 0.02, 4.4));
  let spot: [number, number] = [0, -2.2], tick: Room['tick'], pads: THREE.Mesh[] | undefined;
  const sitters: [number, number, number, string, boolean?][] = [];

  if (p.id === 'chai') {
    L.push(box(6, 1.05, 0.9, '#6b3f26', -1.5, 0.52, -3.5), box(6.2, 0.08, 1.1, '#d9cdb8', -1.5, 1.08, -3.5)); blocks.push([-1.5, -3.5, 3.1, 0.6]);
    for (let i = 0; i < 3; i++) L.push(cyl(0.2, 0.24, 0.3, '#c9ccd0', -3.4 + i * 0.8, 1.27, -3.6), cyl(0.03, 0.05, 0.28, '#c9ccd0', -3.15 + i * 0.8, 1.35, -3.45, 6, [0.4, 0, -0.9]), ball(0.05, '#222', -3.4 + i * 0.8, 1.46, -3.6));
    for (let i = 0; i < 6; i++) L.push(...cup(-0.7 + i * 0.26, 1.13, -3.35, i % 2 ? '#fff' : '#2f7f74'));
    for (let s = 0; s < 2; s++) { L.push(box(5.6, 0.06, 0.3, '#6b3f26', -1.5, 2.2 + s * 0.7, -4.8)); for (let i = 0; i < 12; i++) L.push(cyl(0.12, 0.12, 0.3, ['#c2571f', '#1f6d5b', '#e7b53c', '#a02f3d'][Math.floor(r() * 4)], -4 + i * 0.45, 2.38 + s * 0.7, -4.8, 10)); }
    for (const [x, z] of [[-4.4, 0.6], [3.9, -0.6], [4.4, 2.6]] as const) { L.push(...table(x, z, '#d9cdb8'), chair(x - 0.95, z, Math.PI / 2, '#2f7f74'), chair(x + 0.95, z, -Math.PI / 2, '#2f7f74'), ...cup(x + 0.2, 0.82, z)); blocks.push([x, z, 0.9, 0.6]); }
    L.push(...lamp(-3, -2.4, '#e7b53c'), ...lamp(0, -2.4, '#e7b53c'), ...plant(6.2, -4.2)); sitters.push([-5.35, 0.6, Math.PI / 2, '#7f8f6a'], [4.85, -0.6, -Math.PI / 2, '#b9774a'], [2.95, -0.6, Math.PI / 2, '#40566e'], [-1.5, -4.3, 0, '#efe9dd']); spot = [-1, -2.3];
  }
  if (p.id === 'books') {
    for (const [x, w] of [[-3.7, 6], [3.7, 6]] as const) { L.push(box(w, 3.3, 0.5, '#4d2f1f', x, 1.65, -4.7)); for (let s = 0; s < 5; s++) for (let i = 0; i < 26; i++) { const t = 0.32 + r() * 0.18; L.push(box(0.14, t, 0.3, ['#8f2f2a', '#2f5d7a', '#c79a3c', '#3f6b48', '#6b4a7a', '#d8cdb8'][Math.floor(r() * 6)], x - w / 2 + 0.3 + i * 0.215, 0.25 + s * 0.63 + t / 2, -4.4)); } }
    for (const x of [-4.6, 4.6]) { L.push(box(2.4, 0.8, 1.2, '#6e4a31', x, 0.4, 0.2)); blocks.push([x, 0.2, 1.3, 0.75]); for (let i = 0; i < 9; i++) L.push(box(0.34, 0.06 + r() * 0.12, 0.46, ['#8f2f2a', '#2f5d7a', '#c79a3c', '#3f6b48'][i % 4], x - 0.95 + (i % 5) * 0.46, 0.86, -0.12 + Math.floor(i / 5) * 0.55, r() * 0.4)); }
    L.push(box(1, 1.1, 0.7, '#4d2f1f', 0, 0.55, -3.1), box(0.8, 0.05, 0.55, '#f6efdc', 0, 1.14, -3.1), box(0.02, 0.06, 0.55, '#8f2f2a', 0, 1.15, -3.1)); blocks.push([0, -3.1, 0.6, 0.45]);
    L.push(...lamp(0, -2.8, '#3f6b48'), ...plant(-6.2, 3)); sitters.push([5.8, 2.9, -2.4, '#7a4a62', true]); spot = [0, -2];
  }
  if (p.id === 'cloth') {
    const hue = ['#c0284f', '#e58a2b', '#f0c53c', '#3f8f5b', '#2a7f9e', '#5a4fa0', '#b8549a', '#efe3cf', '#28394a', '#d6603f'];
    for (let s = 0; s < 3; s++) for (let i = 0; i < 24; i++) L.push(cyl(0.13, 0.13, 0.8, hue[Math.floor(r() * 10)], -6.2 + i * 0.54, 0.9 + s * 0.95, -4.55, 10, [Math.PI / 2, 0, 0]));
    for (let s = 0; s < 4; s++) L.push(box(13.4, 0.06, 0.9, '#8a6a4f', 0, 0.62 + s * 0.95, -4.55));
    for (const x of [-4.4, 4.4]) { L.push(cyl(0.04, 0.04, 3, '#b9975a', x, 1.65, 0.4, 8, [0, 0, Math.PI / 2]), cyl(0.04, 0.04, 1.65, '#b9975a', x - 1.4, 0.82, 0.4), cyl(0.04, 0.04, 1.65, '#b9975a', x + 1.4, 0.82, 0.4)); blocks.push([x, 0.4, 1.6, 0.4]); for (let i = 0; i < 9; i++) L.push(part2(hue[(i + (x > 0 ? 4 : 0)) % 10], x - 1.2 + i * 0.3, 0.4)); }
    L.push(box(2.6, 0.95, 1, '#f7efe6', 0, 0.47, -2.9), ...hue.slice(0, 5).map((c, i) => box(0.42, 0.1 + i * 0.02, 0.7, c, -0.95 + i * 0.47, 1.0, -2.9))); blocks.push([0, -2.9, 1.4, 0.6]); sitters.push([2.4, -2.6, -0.5, '#28394a', true]); spot = [0, -1.8];
  }
  if (p.id === 'art') {
    const art = (seed: number) => canvas(256, 200, (c) => { const q = rand(seed), sk = c.createLinearGradient(0, 0, 0, 200); sk.addColorStop(0, ['#23366b', '#e98f4e', '#5aa0bd', '#8c3557'][seed % 4]); sk.addColorStop(1, ['#e9a35d', '#f7dc8a', '#f3ead0', '#f0a15d'][seed % 4]); c.fillStyle = sk; c.fillRect(0, 0, 256, 200);
      for (let i = 0; i < 16; i++) { c.fillStyle = `hsl(${10 + q() * 24} ${35 + q() * 30}% ${18 + q() * 26}%)`; const w = 20 + q() * 40, hh = 20 + q() * 70; c.fillRect(i * 17 - 8, 200 - hh, w, hh); }
      for (let i = 0; i < 9; i++) { const x = q() * 240, y = q() * 110, s = 8 + q() * 12; c.fillStyle = `hsl(${q() * 360} 80% 58%)`; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.fill(); c.strokeStyle = '#fff9'; c.beginPath(); c.moveTo(x, y + s); c.quadraticCurveTo(x + 20, y + 50, x - 10, 190); c.stroke(); } });
    [[-5, -4.95, 0], [-1.7, -4.95, 0], [1.7, -4.95, 0], [5, -4.95, 0], [-6.95, -1.5, 1], [6.95, -1.5, -1]].forEach(([x, z, s], i) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.95), new THREE.MeshLambertMaterial({ map: art(i + 3) })); m.position.z = 0.05; g.add(solid([box(2.7, 2.15, 0.07, '#2a211b')]), m); g.position.set(x, 2.15, z); g.rotation.y = (s * Math.PI) / 2; scene.add(g); });
    L.push(box(2.4, 0.45, 0.7, '#caa77e', -3, 0.22, 0.4), box(2.4, 0.45, 0.7, '#caa77e', 3, 0.22, 0.4), box(0.8, 1, 0.8, '#fff', 5.4, 0.5, 2.4), ball(0.32, '#c2571f', 5.4, 1.3, 2.4, 1.3)); blocks.push([-3, 0.4, 1.3, 0.45], [3, 0.4, 1.3, 0.45]); sitters.push([-4.6, -2.8, Math.PI, '#28394a'], [4.3, -2.8, Math.PI, '#a8553f', true]); spot = [0, -3.1];
  }
  if (p.id === 'kulfi') {
    L.push(box(7, 1.1, 1, '#fff', 0, 0.55, -3.4), box(7, 0.5, 0.05, '#e58a4d', 0, 0.6, -2.88), box(7.2, 0.08, 1.15, '#e9e2d8', 0, 1.14, -3.4)); blocks.push([0, -3.4, 3.6, 0.65]);
    ['#f6a5b9', '#f4dfa8', '#a9d3a0', '#c98f5b', '#fff4e0', '#b9455f', '#e7b53c', '#8fc1c4'].forEach((c, i) => L.push(cyl(0.28, 0.28, 0.14, '#c9ccd0', -2.9 + i * 0.83, 1.22, -3.5, 14), ball(0.24, c, -2.9 + i * 0.83, 1.28, -3.5, 0.6)));
    for (let i = 0; i < 11; i++) L.push(cyl(0.02, 0.02, 0.9, '#caa77e', -3 + i * 0.6, 3.2, -4.6, 5), cyl(0.05, 0.13, 0.42, ['#f6a5b9', '#f4dfa8', '#a9d3a0'][i % 3], -3 + i * 0.6, 2.6, -4.6, 10));
    for (const x of [-4.6, 4.6]) { L.push(...table(x, 1.2, '#fff'), chair(x - 0.95, 1.2, Math.PI / 2, '#e58a4d'), chair(x + 0.95, 1.2, -Math.PI / 2, '#e58a4d'), cyl(0.09, 0.05, 0.24, '#f6a5b9', x + 0.15, 0.94, 1.2), ball(0.08, '#fff4e0', x + 0.15, 1.1, 1.2)); blocks.push([x, 1.2, 0.9, 0.6]); }
    sitters.push([-5.55, 1.2, Math.PI / 2, '#c0284f', true], [-3.65, 1.2, -Math.PI / 2, '#3f8f5b'], [3.65, 1.2, Math.PI / 2, '#5a4fa0', true], [0, -4.3, 0, '#fff']); spot = [0, -2.1];
  }
  if (p.id === 'music') {
    L.push(box(8.6, 0.25, 4.2, '#8f2f2a', 0, 0.12, -2.8), box(8, 0.03, 3.6, '#c79a3c', 0, 0.26, -2.8), box(7.6, 0.03, 3.2, '#7a2430', 0, 0.28, -2.8));
    L.push(cyl(0.3, 0.38, 0.5, '#8a5a34', -2.6, 0.54, -3.2), cyl(0.27, 0.27, 0.03, '#f0e3c8', -2.6, 0.8, -3.2), cyl(0.38, 0.3, 0.42, '#b9bcc2', -1.85, 0.5, -3.1), cyl(0.35, 0.35, 0.03, '#f0e3c8', -1.85, 0.72, -3.1), ball(0.36, '#c98f4b', 2.6, 0.6, -3.4), box(0.13, 1.7, 0.09, '#7a4a28', 2.6, 1.5, -3.5), box(1.1, 0.42, 0.55, '#6b3f26', 0.3, 0.5, -3.7), box(1, 0.04, 0.24, '#fff', 0.3, 0.73, -3.55));
    blocks.push([-2.2, -3.2, 0.8, 0.5], [0.3, -3.7, 0.7, 0.4], [2.6, -3.4, 0.45, 0.4]);
    for (const x of [-5.6, 5.6]) L.push(...lamp(x, -1, '#c79a3c'), box(1.5, 0.35, 1, '#c79a3c', x, 0.18, 1.6), box(1.5, 0.35, 0.25, '#7a2430', x, 0.5, 2));
    pads = ['#e0563f', '#f0a43a', '#f0d24a', '#6cc070', '#4aa3d6', '#9a6fd0'].map((c, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 24), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25 })); m.position.set(-2.75 + i * 1.1, 0.36, -1.35); m.userData.note = i; scene.add(m); return m; });
    sitters.push([5.6, 1.2, Math.PI, '#efe9dd']); spot = [0, -0.4];
  }
  if (p.id === 'cinema') {
    const c = document.createElement('canvas'); c.width = 320; c.height = 160; const x = c.getContext('2d')!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.2), new THREE.MeshBasicMaterial({ map: tex })); s.position.set(0, 2.25, -4.9); scene.add(s);
    tick = (t) => { const g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#31407f'); g.addColorStop(1, '#f2a15f'); x.fillStyle = g; x.fillRect(0, 0, 320, 160); x.fillStyle = '#fbe6b0'; x.beginPath(); x.arc(250, 48, 16, 0, 7); x.fill(); const q = rand(9); x.fillStyle = '#3a2033'; for (let i = 0; i < 26; i++) { const w = 14 + q() * 24, hh = 18 + q() * 44, px = ((i * 26 - t * 26) % 676 + 676) % 676 - 40; x.fillRect(px, 160 - hh, w, hh); }
      const kx = 150 + Math.sin(t) * 60, ky = 60 + Math.sin(t * 1.7) * 22; x.fillStyle = '#e5333f'; x.beginPath(); x.moveTo(kx, ky - 14); x.lineTo(kx + 12, ky); x.lineTo(kx, ky + 14); x.lineTo(kx - 12, ky); x.fill(); x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(kx, ky + 14); x.quadraticCurveTo(kx - 30, ky + 50, 90, 132); x.stroke(); x.fillStyle = '#120c14'; x.beginPath(); x.arc(90, 122 + Math.abs(Math.sin(t * 8)) * -4, 5, 0, 7); x.fill(); x.fillRect(86, 127, 8, 14); tex.needsUpdate = true; };
    for (let q = 0; q < 3; q++) for (let i = 0; i < 9; i++) { if (i === 4) continue; const X = -5.6 + i * 1.4, Z = -1.6 + q * 1.8; L.push(box(0.95, 0.45, 0.6, '#b3303a', X, 0.32, Z), box(0.95, 0.8, 0.18, '#c93b45', X, 0.75, Z + 0.34)); }
    for (let q = 0; q < 3; q++) for (const X of [-3.5, 3.5]) blocks.push([X, -1.5 + q * 1.8, 2.7, 0.5]);
    sitters.push([-4.2, -1.75, Math.PI, '#40566e'], [2.8, 0.05, Math.PI, '#7a4a62', true], [4.2, 0.05, Math.PI, '#7f8f6a']); spot = [0, -2.9];
  }
  if (roof) {
    const q = rand(4), win: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 90; i++) { const X = -48 + q() * 96, Z = -14 - q() * 70, hh = 4 + q() * 13; L.push(box(6, hh, 6, night ? '#2b3050' : ['#d9b79c', '#c69a80', '#e6d3bf'][i % 3], X, hh / 2 - 13, Z)); if (night) for (let k = 0; k < 4; k++) win.push(box(0.6, 0.7, 0.1, '#ffd98a', X - 2 + k * 1.2, hh - 14.5 - q() * 3, Z + 3.05)); }
    if (win.length) scene.add(new THREE.Mesh(merge(win), new THREE.MeshBasicMaterial({ vertexColors: true })));
    for (const [X, Z] of [[-4.4, -1.2], [0, -3], [4.4, -1.2], [-3.6, 2.4], [3.6, 2.4]] as const) { L.push(...table(X, Z, '#7a4a28'), chair(X - 0.95, Z, Math.PI / 2, '#c79a3c'), chair(X + 0.95, Z, -Math.PI / 2, '#c79a3c'), cyl(0.26, 0.18, 0.1, '#22201f', X, 0.87, Z, 14), ball(0.2, '#b5482a', X, 0.9, Z, 0.35)); blocks.push([X, Z, 0.95, 0.6]); }
    const bulbs: THREE.BufferGeometry[] = []; for (let w = 0; w < 3; w++) for (let i = 0; i <= 20; i++) bulbs.push(ball(0.06, '#ffe2a0', -7 + i * 0.7, 3.4 - Math.sin((i / 20) * Math.PI) * 0.7, -4.5 + w * 3.6)); scene.add(new THREE.Mesh(merge(bulbs), new THREE.MeshBasicMaterial({ vertexColors: true })));
    for (const X of [-7, 7]) for (const Z of [-4.5, -0.9, 2.7]) L.push(cyl(0.04, 0.04, 3.4, '#3a2a22', X, 1.7, Z, 6));
    sitters.push([-5.35, -1.2, Math.PI / 2, '#a02f5d', true], [-3.45, -1.2, -Math.PI / 2, '#28394a'], [5.35, -1.2, -Math.PI / 2, '#3f8f5b'], [-2.65, 2.4, -Math.PI / 2, '#efe9dd']); spot = [0, -1.6];
  }
  scene.add(new THREE.Mesh(merge(L), paint()));
  for (const [x, z, ry, c, w] of sitters) { const m = person(c, w).group; const seated = p.id !== 'art' && !(z < -4) && p.id !== 'cloth'; m.position.set(x, seated ? -0.28 : 0, z); m.rotation.y = ry; scene.add(m); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0.9 })); ring.rotation.x = -Math.PI / 2; ring.position.set(spot[0], p.id === 'music' ? 0.32 : 0.05, spot[1]); scene.add(ring);
  const old = tick; tick = (t) => { old?.(t); ring.scale.setScalar(1 + Math.sin(t * 3) * 0.08); pads?.forEach((m) => { const e = m.material as THREE.MeshLambertMaterial; e.emissiveIntensity += (0.25 - e.emissiveIntensity) * 0.08; }); };
  tick(0);
  return { scene, spot, blocks, tick, pads };
}
const part2 = (c: string, x: number, z: number) => box(0.06, 1.15, 0.55, c, x, 1.05, z);
