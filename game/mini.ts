import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Path, rand, type XZ } from './kit';
import { shops, type Shop } from './mini-places';

type Door = { id: string; door: XZ; n: XZ; spot: XZ; box: XZ[] };
type Street = { cars: [number, number, number, string][]; trees: XZ3[]; walls: [number, number, number, number][]; doors: Door[]; lamps: XZ3[]; roads: [string, number, XZ[]][]; foot: [string, XZ[], number][]; ground: XZ3; paths: XZ[][] };
type XZ3 = [number, number, number];
export type News = { air: { aqi: number | null; temp: number | null; word: string }; lines: string[] };
export type Hooks = { near(s: Shop | null): void; inside(s: Shop | null): void; spot(on: boolean): void; street(n: string): void; pose(x: number, z: number, yaw: number): void; progress(p: number): void };
export type Opts = { kameez: string; night: boolean; aqi: number | null; news: News };

const DIR = '/mm/', V = '?v=1';
const SCALE: Record<string, number> = { asphalt: 4, paver: 2, slab: 2.4, plaster: 4, concrete: 4, brick: 1.8, stone: 2.4, grass: 3, dust: 5, marble: 2.4, wood: 1.6, cloth: 0.5 };

export async function load(on: (p: number) => void) {
  const m = new THREE.LoadingManager(); let max = 0;
  m.onProgress = (_, a, b) => { max = Math.max(max, a / b); on(max); };
  const gl = new GLTFLoader(m).setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(m);
  const tex = (n: string, srgb = false, repeat = true) => tl.loadAsync(DIR + n + V).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  const kinds = Object.keys(SCALE);
  const [street, cars, people, trees, info, bakeA, bakeB, leaf, bark, ...maps] = await Promise.all([
    ...['street', 'cars', 'people', 'trees'].map((n) => gl.loadAsync(DIR + n + '.glb' + V)),
    fetch(DIR + 'street.json' + V).then((r) => { if (!r.ok) throw new Error('street'); return r.json() as Promise<Street>; }),
    tex('light-ground.jpg', false, false), tex('light-walls.jpg', false, false), tex('leaf.webp', true, false), tex('bark.webp', true),
    ...kinds.flatMap((k) => [tex(k + '_c.webp', true), tex(k + '_n.webp'), tex(k + '_r.webp')]),
  ] as const) as never as [GL, GL, GL, GL, Street, ...THREE.Texture[]];
  for (const t of [bakeA, bakeB]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.flipY = false; }
  return { street, cars, people, trees, info, bakeA, bakeB, leaf, bark, maps: Object.fromEntries(kinds.map((k, i) => [k, maps.slice(i * 3, i * 3 + 3)])) };
}
type GL = { scene: THREE.Group };
export type Kit = Awaited<ReturnType<typeof load>>;

export function start(el: HTMLCanvasElement, kit: Kit, hooks: Hooks, opts: Opts) {
  const { info } = kit, touch = matchMedia('(pointer: coarse)').matches, r = rand(5);
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, touch ? 1.6 : 1.5);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.12, 700);
  let night = opts.night, yaw = 2.62;

  // ---- light. Every still surface carries baked sky, shop and street-lamp light; the sun is live.
  const U = { uSky: { value: 1 }, uShop: { value: new THREE.Color() }, uLamp: { value: new THREE.Color() }, uGround: { value: kit.bakeA }, uG: { value: new THREE.Vector3(...info.ground) }, uWet: { value: 0 } };
  const sun = new THREE.DirectionalLight(); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1536 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 190 }); scene.add(sun, sun.target);
  const skyU = { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(-0.55, 0.62, 0.5).normalize() }, uGlow: { value: new THREE.Color() }, uN: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uTop, uLow, uGlow, uSun; uniform float uN;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5); } float n(vec2 p){ vec2 i=floor(p), f=fract(p); f*=f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
      float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 q = normalize(d); float y = max(q.y, 0.); vec3 c = mix(uLow, uTop, pow(smoothstep(0., .75, y), .62)); float s = max(dot(q, uSun), 0.);
        c += uGlow * (pow(s, 7.)*.28 + pow(s, 90.)*.55 + smoothstep(.9994,.9998,s)*9.);
        vec2 p = q.xz/(q.y+.16)*1.25; float k = smoothstep(.50,.80,fb(p))*smoothstep(.03,.28,q.y); c = mix(c, mix(uLow*1.12 + uGlow*.10, uLow*.28, uN), k*mix(.55,.35,uN));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);

  const bake = (m: THREE.Material, mode: 'A' | 'B' | 'live') => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uBake: { value: mode === 'B' ? kit.bakeB : kit.bakeA } });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${mode === 'live' ? 'varying vec3 vW; uniform vec3 uG;' : 'attribute vec2 uv1; varying vec2 vL;'}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${mode === 'live' ? 'vec4 lw = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlw = instanceMatrix * lw;\n#endif\nvW = (modelMatrix * lw).xyz;' : 'vL = uv1;'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uBake, uGround; uniform float uSky; uniform vec3 uShop, uLamp, uG; ${mode === 'live' ? 'varying vec3 vW;' : 'varying vec2 vL;'}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          vec3 bk = ${mode === 'live' ? 'texture2D(uGround, vec2((vW.x-uG.x)/uG.z, (vW.z-uG.y)/uG.z)).rgb' : 'texture2D(uBake, vL).rgb'}; bk *= bk; ${mode === 'A' ? 'bk.g *= 2.6;' : ''}
          ${mode === 'live' ? 'if (bk.r < .02) bk = vec3(.10,.55,0.); bk.g *= 1.6;' : ''}
          irradiance *= bk.r; radiance *= mix(.12, 1., bk.r);
          bk.g += .05 * smoothstep(.35, .0, bk.r);
          irradiance += bk.g * uShop + bk.b * uLamp;`);
    };
    m.customProgramCacheKey = () => 'bake' + mode; return m;
  };
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  const glow: { m: THREE.MeshStandardMaterial; day: number; night: number }[] = [], glass: THREE.MeshStandardMaterial[] = [];
  const make = (n: string, mode: 'A' | 'B') => {
    if (SCALE[n]) { const [c, nm, ro] = kit.maps[n]; const m = std({ map: c, normalMap: nm, roughnessMap: ro, normalScale: new THREE.Vector2(1, 1).multiplyScalar(n === 'asphalt' ? 1.3 : 0.9) }); if (n === 'marble') m.envMapIntensity = 0.9; if (n === 'wood') m.color.setScalar(1.9); return bake(m, mode); }
    if (n === 'metal') return bake(std({ metalness: 0.75, roughness: 0.38 }), mode);
    if (n === 'acp') return bake(std({ metalness: 0.25, roughness: 0.34 }), mode);
    if (n === 'paint' || n === 'mark') return bake(std({ roughness: n === 'mark' ? 0.8 : 0.5 }), mode);
    if (n === 'glassup' || n === 'glasslit') { const m = std({ color: '#2b3a42', vertexColors: false, roughness: 0.05, metalness: 0.55, envMapIntensity: 1.25 }); if (n === 'glasslit') { m.vertexColors = true; m.emissive.set('#ffd9a2'); glow.push({ m, day: 0, night: 0.55 }); } glass.push(m); return m; }
    if (n === 'glass') { const m = std({ color: '#c9dade', vertexColors: false, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }); glass.push(m); return m; }
    if (n === 'lit' || n === 'lamp' || n === 'letters') { const m = std({ roughness: 0.4 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; m.emissive.set('#ffffff'); glow.push({ m, day: n === 'lit' ? 1.5 : n === 'letters' ? 0.12 : 0, night: n === 'lamp' ? 9 : n === 'lit' ? 2.6 : 1.15 }); return m; }
    if (n === 'water') return std({ color: '#35606a', vertexColors: false, roughness: 0.06, metalness: 0.1 });
    if (n === 'wire') return new THREE.MeshBasicMaterial({ color: '#101010' });
    if (n === 'leaf') return bake(std({ roughness: 0.75, side: THREE.DoubleSide }), 'live');
    return bake(std({ roughness: 0.8 }), mode);
  };
  // Texture coordinates are worked out here from real metres, which keeps the download small.
  const world = (g: THREE.BufferGeometry, sc: number) => { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(ny) > 0.7) { u[i * 2] = x / sc; u[i * 2 + 1] = -z / sc; } else { const l = Math.hypot(nx, nz) || 1; u[i * 2] = (x * nz - z * nx) / l / sc; u[i * 2 + 1] = y / sc; } } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); };
  const linear = (g: THREE.BufferGeometry) => { const c = g.attributes.color; if (!c) return; const a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = c.getX(i) ** 2; a[i * 3 + 1] = c.getY(i) ** 2; a[i * 3 + 2] = c.getZ(i) ** 2; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
  /** Undo the file's packing so each piece sits in plain metres. */
  const plain = (o: THREE.Mesh) => { o.updateWorldMatrix(true, false); const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (k === 'color') continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } g.applyMatrix4(o.matrixWorld); linear(g); return g; };

  const mats: Record<string, THREE.Material> = {}, bills: THREE.MeshBasicMaterial[] = [];
  const quiet = new Set(['letters', 'glass', 'wire', 'lamp', 'lit', 'mark', 'water', 'menu', 'asphalt', 'slab', 'paver', 'dust', 'grass', 'marble']);
  kit.street.scene.traverse((o) => {
    const q = o as THREE.Mesh; if (!q.isMesh) return;
    const n = (q.material as THREE.Material).name.split('.')[0], g = plain(q), a = g.attributes.uv1 ?? (/^(bill|menu)/.test(n) ? null : g.attributes.uv);
    // With no texture coordinates of its own, a piece's only set is the light map.
    if (a) g.setAttribute('uv1', a);
    const name = q.name || q.parent?.name || '', mode = /_A_/.test(name) || /_A_/.test(q.parent?.name ?? '') ? 'A' : 'B';
    if (SCALE[n]) world(g, SCALE[n]);
    let m: THREE.Material;
    if (n.startsWith('bill')) { const b = new THREE.MeshBasicMaterial({ map: poster(+n[4]) }); b.map!.flipY = false; bills.push(b); m = b; }
    else if (n === 'menu') m = mats.menu ??= new THREE.MeshBasicMaterial({ map: upright(menu()) });
    else m = mats[n + mode] ??= make(n, mode);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = !quiet.has(n) && !(n === 'cloth' || n.startsWith('bill')); mesh.receiveShadow = !['glass', 'wire', 'lit', 'lamp'].includes(n); if (n === 'glass') mesh.renderOrder = 5; scene.add(mesh); mesh.matrixAutoUpdate = false;
  });

  // ---- billboards show the live city, not adverts
  function sheet(w: number, h: number, f: (c: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function upright(t: THREE.Texture) { t.flipY = false; return t; }
  function lines(c: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, lh: number, max: number) { let l = ''; const out: string[] = []; for (const q of t.split(' ')) { if (c.measureText(l + ' ' + q).width > w && l) { out.push(l); l = q; } else l = l ? l + ' ' + q : q; } out.push(l); out.slice(0, max).forEach((s, i) => c.fillText(i === max - 1 && out.length > max ? s.replace(/\s\S*$/, '…') : s, x, y + i * lh)); }
  function poster(i: number) {
    const { air, lines: L } = opts.news, F = "'Archivo Variable', sans-serif";
    return sheet(1024, 500, (c) => {
      c.textBaseline = 'alphabetic';
      if (i === 0) { const q = air.aqi, col = q == null ? '#4b5a63' : q <= 50 ? '#1f7a4a' : q <= 100 ? '#a77a00' : q <= 150 ? '#c25e10' : q <= 200 ? '#b3261e' : q <= 300 ? '#6a2f86' : '#6b1226'; c.fillStyle = col; c.fillRect(0, 0, 1024, 500); c.fillStyle = '#fff'; c.font = `600 50px ${F}`; c.fillText('Lahore air right now', 56, 92); c.font = `750 260px ${F}`; c.fillText(q == null ? '—' : String(q), 46, 345); c.font = `600 64px ${F}`; c.fillText(q == null ? 'No reading' : air.word, 56, 446); if (air.temp != null) { c.textAlign = 'right'; c.font = `600 150px ${F}`; c.fillText(`${Math.round(air.temp)}°`, 970, 446); } }
      else if (i === 3) { c.fillStyle = '#00653a'; c.fillRect(0, 0, 1024, 500); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(24, 24, 976, 452); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `700 118px ${F}`; c.fillText('MM Alam Road', 512, 200); c.font = "400 104px 'Noto Nastaliq Urdu', serif"; c.fillText('ایم ایم عالم روڈ', 512, 370); }
      else { const t = L[i - 1] ?? 'Lahore Lahore aye'; c.fillStyle = i === 1 ? '#f3efe6' : '#14202b'; c.fillRect(0, 0, 1024, 500); c.fillStyle = i === 1 ? '#00653a' : '#e9b824'; c.fillRect(0, 0, 1024, 84); c.fillStyle = i === 1 ? '#fff' : '#14202b'; c.font = `700 44px ${F}`; c.fillText('Lahore news', 48, 58); c.fillStyle = i === 1 ? '#1b1b1b' : '#fff'; c.font = `680 74px ${F}`; lines(c, t, 48, 190, 930, 88, 4); }
    });
  }
  function menu() { return sheet(512, 384, (c) => { const q = rand(3); for (let i = 0; i < 3; i++) { c.fillStyle = ['#2a1512', '#fff4dc', '#7a1f1c'][i]; c.fillRect(0, i * 128, 512, 128); for (let k = 0; k < 4; k++) { const x = 14 + k * 126, g = c.createRadialGradient(x + 50, i * 128 + 42, 4, x + 50, i * 128 + 42, 36); g.addColorStop(0, ['#f0b14a', '#d9562b', '#c98a3c', '#7f9a45'][(k + i) % 4]); g.addColorStop(1, '#5a2d18'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x + 50, i * 128 + 44, 44, 32, 0, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.ellipse(x + 50, i * 128 + 42, 35, 24, 0, 0, 7); c.fill(); c.fillStyle = i === 1 ? '#5a2d18' : '#ffe9c4'; for (let l = 0; l < 3; l++) c.fillRect(x + 4, i * 128 + 86 + l * 12, 50 + q() * 40, 4); } } }); }

  // ---- trees
  const treeG: Record<string, THREE.BufferGeometry> = {}; kit.trees.scene.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { const g = plain(q); g.deleteAttribute('color'); treeG[q.name || q.parent!.name] = g; } });
  const barkM = bake(new THREE.MeshStandardMaterial({ map: kit.bark, roughness: 0.95, color: '#b7a894' }), 'live'), leafM = bake(new THREE.MeshStandardMaterial({ map: kit.leaf, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.75, color: '#c3cf9a' }), 'live') as THREE.MeshStandardMaterial;
  const D = new THREE.Object3D();
  /** Things drawn many times: only the ones ahead of the camera and near enough to see are sent to the phone. */
  const flocks: { at: XZ[]; mats: THREE.Matrix4[]; tones?: THREE.Color[]; meshes: THREE.InstancedMesh[]; lead: number; far: number }[] = [];
  const cull = () => { const fx = Math.sin(yaw), fz = Math.cos(yaw), cx = cam.position.x, cz = cam.position.z; for (const f of flocks) { let n = f.lead; f.at.forEach(([x, z], i) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), a = dx * fx + dz * fz; if (d > f.far || (d > 16 && a < d * 0.45)) return; for (const I of f.meshes) { I.setMatrixAt(n, f.mats[i]); if (I.instanceColor && f.tones) I.setColorAt(n, f.tones[i]); } n++; }); for (const I of f.meshes) { I.count = n; I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; } } };
  for (const k of [0, 1]) {
    const mine = info.trees.filter((_, i) => i % 2 === k), mats2 = mine.map(([x, z, s], i) => { D.position.set(x, -0.35, z); D.rotation.set(0, i * 2.4, 0); D.scale.set(s * 0.1, s * 0.122, s * 0.1); D.updateMatrix(); return D.matrix.clone(); });
    const meshes = ([['bark', barkM], ['leaf', leafM]] as const).filter(([n]) => treeG[`tree${k}_${n}`]).map(([n, m]) => { const I = new THREE.InstancedMesh(treeG[`tree${k}_${n}`], m, mine.length); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I; });
    flocks.push({ at: mine.map(([x, z]) => [x, z]), mats: mats2, meshes, lead: 0, far: 190 });
  }

  // ---- vehicles
  const paintM = bake(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.04 }), 'live') as THREE.MeshPhysicalMaterial, trimM = bake(std({ roughness: 0.55, metalness: 0.1 }), 'live'), chromeM = bake(std({ roughness: 0.25, metalness: 0.9 }), 'live');
  const cgM = std({ vertexColors: false, color: '#0c1114', roughness: 0.03, metalness: 0.4, envMapIntensity: 1.2 }), headM = std({ vertexColors: false, color: '#e8eef2', roughness: 0.08, emissive: '#fff2d6' }), tailM = std({ vertexColors: false, color: '#8e0f0c', roughness: 0.15, emissive: '#ff2a16' }), shieldM = std({ vertexColors: false, color: '#aebfc4', transparent: true, opacity: 0.25, roughness: 0.03, side: THREE.DoubleSide });
  glow.push({ m: headM, day: 0.05, night: 5 }, { m: tailM, day: 0.05, night: 1.6 }); glass.push(cgM);
  const slot = (n: string) => n === 'carpaint' ? 'paint' : n === 'carglass' ? 'glass' : n === 'headlight' ? 'head' : n === 'taillight' ? 'tail' : n === 'windscreen' ? 'shield' : n === 'metal' ? 'chrome' : 'trim';
  const slotM: Record<string, THREE.Material> = { paint: paintM, glass: cgM, head: headM, tail: tailM, shield: shieldM, chrome: chromeM, trim: trimM };
  const parts: Record<string, Record<string, THREE.BufferGeometry[]>> = {};
  kit.cars.scene.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; let k = ''; for (let p: THREE.Object3D | null = q; p; p = p.parent) { const w = p.name.match(/^(car|hatch|bike|rickshaw)/); if (w) k = w[1]; } const s = slot((q.material as THREE.Material).name.split('.')[0]), g = plain(q); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(a)) g.deleteAttribute(a); ((parts[k] ??= {})[s] ??= []).push(g); });
  const TONES = ['#f4f4f1', '#f4f4f1', '#e9eaea', '#b9bdc1', '#7d8388', '#15171a', '#1b2a44', '#6d1518', '#d8d2c4', '#2c3a34'];
  /** One set of instanced meshes per vehicle type: parked ones first, then moving. */
  const parked = info.cars, kinds = ['car', 'hatch', 'bike', 'rickshaw'] as const, moving = touch ? 26 : 34;
  const routes = lanes(info.roads);
  const fleet = Array.from({ length: moving }, (_, i) => { const kind = (['car', 'bike', 'hatch', 'bike', 'rickshaw', 'car', 'bike'] as const)[i % 7], l = routes[Math.floor(r() * routes.length)]; return { kind, l, s: r() * l.length * 0.95, v: 6.5 + r() * 2.5, now: 5, x: 0, z: 0, hx: 0, hz: 1, id: 0, wait: 0, lean: 0 }; });
  const inst: Record<string, THREE.InstancedMesh[]> = {};
  for (const k of kinds) {
    const P = parked.filter((c) => c[3] === k), M = fleet.filter((c) => c.kind === k), n = P.length + M.length; if (!n || !parts[k]) continue;
    inst[k] = Object.entries(parts[k]).map(([s, g]) => { const I = new THREE.InstancedMesh(mergeGeometries(g)!, slotM[s], n); I.castShadow = s === 'paint' || s === 'glass' || (s === 'trim' && k !== 'car' && k !== 'hatch'); I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I; });
    const tone = () => new THREE.Color(k === 'bike' ? ['#a3141a', '#111316', '#a3141a', '#173a7a'][Math.floor(r() * 4)] : TONES[Math.floor(r() * TONES.length)]);
    M.forEach((c, i) => { c.id = i; const q = tone(); inst[k].forEach((I) => { if (I.material === paintM) I.setColorAt(i, q); }); });
    const tones = P.map(tone); inst[k].forEach((I) => { if (I.material === paintM && P.length) I.setColorAt(M.length, tones[0]); });
    flocks.push({ at: P.map(([x, z]) => [x, z]), tones, meshes: inst[k], lead: M.length, far: 130, mats: P.map(([x, z, a]) => { D.position.set(x, 0.15, z); D.rotation.set(0, a + (r() - 0.5) * 0.05, k === 'bike' ? 0.12 : 0); D.scale.setScalar(1); D.updateMatrix(); return D.matrix.clone(); }) });
  }

  // ---- people
  const personM = bake(std({ roughness: 0.86, side: THREE.DoubleSide, shadowSide: THREE.BackSide }), 'live'), rigs: Record<string, THREE.Object3D> = {};
  kit.people.scene.updateMatrixWorld(true);
  for (const c of [...kit.people.scene.children]) { const n = c.name.replace(/_rig$/, ''); rigs[n] = c; c.traverse((o) => { const q = o as THREE.SkinnedMesh; if (q.isMesh && !q.userData.done) { q.userData.done = 1; linear(q.geometry); q.material = personM; q.castShadow = true; q.receiveShadow = true; q.frustumCulled = false; } }); }
  type Body = { g: THREE.Group; b: Record<string, THREE.Bone>; hip: number };
  const body = (n: string): Body => { const g = new THREE.Group(), c = clone(rigs[n]); g.add(c); const b: Record<string, THREE.Bone> = {}; c.traverse((o) => { if ((o as THREE.Bone).isBone) b[o.name.replace(/_\d+$/, '')] = o as THREE.Bone; }); scene.add(g); return { g, b, hip: b.hips.position.y }; };
  /** One stride. `t` is the phase, `k` how much of a walk it is, `run` how much of a run. */
  const pose = ({ b, hip }: Body, t: number, k: number, run = 0, idle = 0) => {
    const s = Math.sin(t), A = 0.46 + run * 0.3;
    for (const [d, q] of [['L', s], ['R', -s]] as const) {
      const swing = Math.max(0, Math.cos(t) * (d === 'L' ? 1 : -1));
      b['thigh' + d].rotation.x = (-q * A - 0.06) * k; b['shin' + d].rotation.x = (0.10 + swing * (0.85 + run * 0.6) + Math.max(0, -q) * 0.12) * k; b['foot' + d].rotation.x = (q * 0.22 - swing * 0.15) * k;
      b['arm' + d].rotation.x = q * (0.42 + run * 0.35) * k; b['arm' + d].rotation.z = (d === 'L' ? 1 : -1) * (0.05 + run * 0.06); b['fore' + d].rotation.x = -(0.16 + (0.22 + run * 1.1) * k + Math.max(0, -q) * 0.22 * k);
    }
    b.hips.position.y = hip + (Math.abs(Math.cos(t)) - 0.7) * 0.035 * k; b.hips.rotation.y = -s * 0.09 * k; b.hips.rotation.z = Math.cos(t) * 0.03 * k; b.spine.rotation.y = s * 0.11 * k; b.spine.rotation.x = 0.03 + run * 0.12; b.chest.rotation.x = Math.sin(idle * 1.6) * 0.012; b.head.rotation.y = Math.sin(idle * 0.43) * 0.22 * (1 - k); b.neck.rotation.x = -run * 0.08;
  };
  const me = body('me'), top = findTop();
  function findTop() { let g: THREE.BufferGeometry | null = null; me.g.traverse((o) => { const q = o as THREE.SkinnedMesh; if (q.isMesh) { q.geometry = q.geometry.clone(); g = q.geometry; } }); const c = (g! as THREE.BufferGeometry).attributes.color as THREE.BufferAttribute, base = c.array.slice() as Float32Array, ids: number[] = []; const p = (g! as THREE.BufferGeometry).attributes.position; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); } for (let i = 0; i < c.count; i++) { const a = base[i * 3], q = base[i * 3 + 2], y = (p.getY(i) - y0) / (y1 - y0); if (a > 0.32 && q / a > 0.62 && y > 0.27 && y < 0.87) ids.push(i); } return { c, base, ids }; }
  const wear = (h: string) => { const k = new THREE.Color(h), { c, base, ids } = top; for (const i of ids) for (let j = 0; j < 3; j++) c.array[i * 3 + j] = Math.min(1, base[i * 3 + j] / 0.86) * [k.r, k.g, k.b][j]; c.needsUpdate = true; };
  wear(opts.kameez);
  const cast = ['p1', 'w1', 'p4', 'p2', 'w2', 'p5', 'p3', 'w3', 'm2'], tracks = info.paths.map((p) => new Path(p)).filter((p) => p.length > 30), near = tracks.map((t) => ({ t, d: Math.min(...t.p.map(([x, z]) => Math.hypot(x - 0, z - 25))) })).sort((a, b) => a.d - b.d).slice(0, 10).map((q) => q.t);
  const walkers = Array.from({ length: touch ? 18 : 24 }, (_, i) => { const t = near[i % near.length]; return { b: body(cast[i % cast.length]), t, s: r() * t.length, v: (r() > 0.5 ? 1 : -1) * (1.05 + r() * 0.4), ph: r() * 6, o: (r() - 0.5) * 0.7, a: 0, stop: 0 }; });
  const staff = info.doors.map((d, i) => { const b = body(['w1', 'p2', 'p5', 'p4', 'm2'][i]); const o = [d.spot[0] - d.n[0] * 2.75, d.spot[1] - d.n[1] * 2.75]; b.g.position.set(o[0], 0.15, o[1]); b.g.rotation.y = Math.atan2(d.n[0], d.n[1]); return b; });
  // Diners and browsers standing about inside.
  info.doors.forEach((d, i) => { const b = body(cast[(i * 2 + 3) % 9]), t = [-d.n[1], d.n[0]]; b.g.position.set(d.spot[0] + t[0] * 1.35 + d.n[0] * 0.55, 0.155, d.spot[1] + t[1] * 1.35 + d.n[1] * 0.55); b.g.rotation.y = Math.atan2(-d.n[0], -d.n[1]) + 0.5; staff.push(b); });
  const dot = sheet(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 1 + walkers.length + staff.length + moving); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);
  const blob = (i: number, x: number, y: number, z: number, w: number, l: number, a: number) => { D.position.set(x, y + 0.012, z); D.rotation.set(0, a, 0); D.scale.set(w, 1, l); D.updateMatrix(); blobs.setMatrixAt(i, D.matrix); };

  // Halos round the lamps at night, the way haze carries light.
  const haloT = sheet(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 1, 64, 64, 64); g.addColorStop(0, 'rgba(255,238,205,.95)'); g.addColorStop(0.12, 'rgba(255,214,150,.42)'); g.addColorStop(0.45, 'rgba(255,190,110,.10)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const halos = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(info.lamps.flat(), 3)), new THREE.PointsMaterial({ map: haloT, size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); scene.add(halos);
  const beams = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(moving * 6), 3)), new THREE.PointsMaterial({ map: haloT, size: 1.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })); beams.frustumCulled = false; scene.add(beams);

  // ---- day and night
  const pm = new THREE.PMREMGenerator(renderer); let envs: THREE.WebGLRenderTarget[] = [];
  function mood() {
    const dirty = Math.min(1, (opts.aqi ?? 120) / 330);
    skyU.uN.value = night ? 1 : 0;
    if (night) { skyU.uTop.value.set('#070b14'); skyU.uLow.value.set('#2a2926'); skyU.uGlow.value.set('#000000'); } else { skyU.uTop.value.set('#5f93c4').lerp(new THREE.Color('#9db0b8'), dirty * 0.7); skyU.uLow.value.set('#d5dbdb').lerp(new THREE.Color('#d3c6ae'), dirty); skyU.uGlow.value.set('#ffe0ae'); }
    const fog = skyU.uLow.value.clone().multiplyScalar(night ? 0.75 : 0.93); scene.fog = new THREE.FogExp2(fog.getHex(), (night ? 0.0042 : 0.0036) + dirty * 0.0042);
    sun.color.set(night ? '#8fa6c9' : '#ffe2b8'); sun.intensity = night ? 0.10 : 4.1 - dirty * 1.1; sun.castShadow = !night;
    U.uShop.value.set('#ffe0b4').multiplyScalar(night ? 3.6 : 3.7); U.uLamp.value.set('#ffd29a').multiplyScalar(night ? 11 : 0);
    renderer.toneMappingExposure = night ? 0.98 : 0.92; glow.forEach((g) => { g.m.emissiveIntensity = night ? g.night : g.day; }); halos.visible = beams.visible = night;
    bills.forEach((b) => b.color.setScalar(night ? 0.95 : 0.85)); if (mats.menu) (mats.menu as THREE.MeshBasicMaterial).color.setScalar(night ? 1 : 0.95);
    envs.forEach((e) => e.dispose());
    // First the open sky, for light; then the street itself, so glass and car paint reflect the real surroundings.
    const only = new THREE.Scene(), s2 = sky.clone(); only.add(s2); const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: night ? '#0c0b0a' : '#6f6a62' })); floor.position.y = -2; only.add(floor);
    const e0 = pm.fromScene(only, 0, 0.1, 900); scene.environment = e0.texture; scene.environmentIntensity = night ? 0.55 : 0.95;
    glass.forEach((m) => { m.envMap = e0.texture; }); sun.target.position.set(0, 0, 0); sun.position.set(-55, 62, 50); const hide = [halos, beams, blobs, ...walkers.map((w) => w.b.g), me.g]; const was = hide.map((h) => h.visible); hide.forEach((h) => { h.visible = false; }); sky.position.set(0, 0, 0);
    const e1 = pm.fromScene(scene, 0, 0.2, 700, { size: 256, position: new THREE.Vector3(3, 2.6, 24) }); hide.forEach((h, i) => { h.visible = was[i]; });
    for (const m of [...glass, paintM]) { m.envMap = e1.texture; m.envMapIntensity = m.transparent ? 1.3 : 1.15; m.needsUpdate = true; } envs = [e0, e1];
  }

  // ---- you
  const pos = { x: -16, z: 24.5 }; let face = yaw, tilt = 0.10, stride = 0, speed = 0, room: Door | null = null, nearId: string | null = null, onSpot = false, label = '';
  const stick = { x: 0, y: 0, run: false }, keys = new Set<string>();
  const inBox = (d: Door, x: number, z: number, m = 0) => { const [a, b, , c] = d.box, U2 = Math.hypot(b[0] - a[0], b[1] - a[1]), W2 = Math.hypot(c[0] - a[0], c[1] - a[1]), u = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / U2, w = ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / W2; return u > -m && u < U2 + m && w > -m && w < W2 + m; };
  const cells = new Map<string, number[]>(); info.walls.forEach(([a, b, c, d], i) => { for (let x = Math.floor((Math.min(a, c) - 1) / 8); x <= Math.floor((Math.max(a, c) + 1) / 8); x++) for (let z = Math.floor((Math.min(b, d) - 1) / 8); z <= Math.floor((Math.max(b, d) + 1) / 8); z++) { const k = x + ',' + z; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); } });
  const solids: XZ3[] = [...parked.flatMap(([x, z, a, k]): XZ3[] => k === 'bike' ? [[x, z, 0.42]] : [-1.25, 0, 1.25].map((o): XZ3 => [x + Math.sin(a) * o, z + Math.cos(a) * o, 0.98])), ...info.trees.map(([x, z]): XZ3 => [x, z, 0.24])];
  const push = (x: number, z: number, R: number, cars = true): XZ => {
    for (let k = 0; k < 2; k++) { for (const i of cells.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)) ?? []) { const [a, b, c, d] = info.walls[i], ex = c - a, ez = d - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1))), px = x - a - ex * t, pz = z - b - ez * t, l = Math.hypot(px, pz); if (l < R && l > 1e-5) { x += (px / l) * (R - l); z += (pz / l) * (R - l); } } }
    if (cars) for (const [a, b, c] of solids) { const dx = x - a, dz = z - b, l = Math.hypot(dx, dz), q = c + R * 0.8; if (l < q && l > 1e-5) { x = a + (dx / l) * q; z = b + (dz / l) * q; } }
    return [x, z];
  };
  /** How far the camera can sit back before it meets a wall. */
  const reach = (x: number, z: number, dx: number, dz: number, max: number) => { let best = max; for (const [a, b, c, d] of info.walls) { if (Math.abs(a - x) > 14 || Math.abs(b - z) > 40) continue; const ex = c - a, ez = d - b, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const t = ((a - x) * ez - (b - z) * ex) / den, s = ((a - x) * dz - (b - z) * dx) / den; if (t > 0 && t < best + 0.25 && s >= 0 && s <= 1 && Math.hypot(ex, ez) > 0.6) best = Math.max(0.35, t - 0.25); } return best; };
  const names = info.roads.filter(([n]) => !n.startsWith('Side')).map(([n, , p]) => ({ n, p: new Path(p) }));

  let drag: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  const move = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; yaw -= (e.clientX - drag.x) * 0.0055; tilt = Math.min(0.75, Math.max(-0.22, tilt + (e.clientY - drag.y) * 0.0035)); drag.x = e.clientX; drag.y = e.clientY; };
  const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) drag = null; };
  const kd = (e: KeyboardEvent) => { if (e.key.startsWith('Arrow')) e.preventDefault(); keys.add(e.key.toLowerCase()); }, ku = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); }, blur = () => keys.clear();
  el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const size = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 52; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(el); size(); mood();

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let snap = true, back = 3.6, tick = 0, snap0 = true;
  const ease = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  const floorAt = (x: number, z: number) => { for (const { p } of names) { const n = p.near(x, z); if (n.d < 4) return 0; } const q = Math.hypot(x, z); return q > 14.6 && q < 23.2 ? 0 : 0.15; };
  let ground = 0.15;
  function step(dt: number, t: number) {
    let mx = stick.x, my = stick.y;
    if (keys.has('w') || keys.has('arrowup')) my = 1; if (keys.has('s') || keys.has('arrowdown')) my = -1; if (keys.has('a') || keys.has('arrowleft')) mx = -1; if (keys.has('d') || keys.has('arrowright')) mx = 1;
    const amt = Math.min(1, Math.hypot(mx, my)), run = (stick.run || keys.has('shift')) && !room;
    speed += (amt * (run ? 5.6 : room ? 1.9 : 2.5) - speed) * Math.min(1, dt * 8);
    if (amt > 0.08) { face = ease(face, yaw + Math.atan2(-mx, my), dt * 10); if (!drag) yaw = ease(yaw, face, dt * 0.8 * Math.abs(mx)); }
    if (speed > 0.02) { const n = Math.ceil((speed * dt) / 0.2); for (let i = 0; i < n; i++) { [pos.x, pos.z] = push(pos.x + (Math.sin(face) * speed * dt) / n, pos.z + (Math.cos(face) * speed * dt) / n, 0.3); } }
    pos.x = Math.max(-124, Math.min(106, pos.x)); pos.z = Math.max(-94, Math.min(214, pos.z));
    stride += speed * dt * (run ? 2.45 : 3.5); const k = Math.min(1, speed / 1.6); pose(me, stride, k, Math.max(0, Math.min(1, (speed - 2.8) / 2.6)), t);
    ground += ((room ? 0.155 : floorAt(pos.x, pos.z)) - ground) * Math.min(1, dt * 12); me.g.position.set(pos.x, ground, pos.z); me.g.rotation.y = face;

    const now = info.doors.find((d) => inBox(d, pos.x, pos.z)) ?? null;
    if (now !== room) { room = now; hooks.inside(now ? shops.find((s) => s.id === now.id) ?? null : null); if (!now) { onSpot = false; hooks.spot(false); } }
    const nd = room ? null : info.doors.find((d) => Math.hypot(pos.x - d.door[0], pos.z - d.door[1]) < 4) ?? null; if ((nd?.id ?? null) !== nearId) { nearId = nd?.id ?? null; hooks.near(shops.find((s) => s.id === nearId) ?? null); }
    const sp = !!room && Math.hypot(pos.x - room.spot[0], pos.z - room.spot[1]) < 3; if (sp !== onSpot) { onSpot = sp; hooks.spot(sp); }
    const c0 = Math.hypot(pos.x, pos.z); let nm = 'Mini Market'; if (c0 > 34) { let b = 1e9; for (const q of names) { const d = q.p.near(pos.x, pos.z).d; if (d < b) { b = d; nm = q.n; } } } if (nm !== label) { label = nm; hooks.street(nm); }
    hooks.pose(pos.x, pos.z, yaw);

    const want = room ? 2.6 : run ? 4.6 : 3.9, side = room ? 0.35 : cam.aspect < 1 ? 0.3 : 0.7, hx = pos.x - Math.cos(yaw) * side, hz = pos.z + Math.sin(yaw) * side, free = reach(pos.x, pos.z, -Math.sin(yaw), -Math.cos(yaw), want);
    back += (free - back) * Math.min(1, dt * (free < back ? 18 : 4)); if (snap) back = free; const ct = Math.cos(tilt), hgt = ground + 1.58;
    eye.set(hx - Math.sin(yaw) * back * ct, Math.min(room ? 3.3 : 60, Math.max(0.35, hgt + back * Math.sin(tilt))), hz - Math.cos(yaw) * back * ct); aim.set(hx + Math.sin(yaw) * 4, hgt - Math.sin(tilt) * 1.2 + 0.05, hz + Math.cos(yaw) * 4);
    if (snap) { cam.position.copy(eye); snap = false; } else cam.position.lerp(eye, Math.min(1, dt * 14)); cam.lookAt(aim); me.g.visible = back > 0.75;
    if (!night) { const q = 3, sx = Math.round((pos.x + Math.sin(yaw) * 15) / q) * q, sz = Math.round((pos.z + Math.cos(yaw) * 15) / q) * q; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 55, 62, sz + 50); }
    sky.position.set(cam.position.x, 0, cam.position.z);
    // Eyes adjust when you step indoors.
    const ex = (night ? 1.02 : 0.95) * (room ? 1.3 : 1); renderer.toneMappingExposure += (ex - renderer.toneMappingExposure) * (snap0 ? 1 : Math.min(1, dt * 1.8));
    if (snap0 || ++tick % 6 === 0) { cull(); snap0 = false; }
    blob(0, pos.x, ground, pos.z, 0.95, 0.95, 0);

    // traffic: keep left, clockwise round the garden, stop for people
    const bp = beams.geometry.attributes.position as THREE.BufferAttribute;
    fleet.forEach((c, i) => { const p = c.l.point(c.s), f = c.l.point(Math.min(c.l.length, c.s + 1.6)), b = c.l.point(Math.max(0, c.s - 1.2)), l = Math.hypot(f.x - b.x, f.z - b.z) || 1; c.x = p.x; c.z = p.z; c.hx = (f.x - b.x) / l; c.hz = (f.z - b.z) / l; void i; });
    fleet.forEach((c, i) => {
      let want2 = c.v; const ring = Math.hypot(c.x, c.z) < 30; if (ring) want2 = Math.min(want2, 5.2);
      const ax = pos.x - c.x, az = pos.z - c.z, ah = ax * c.hx + az * c.hz, ac = Math.abs(ax * -c.hz + az * c.hx); if (ah > 0 && ah < 9 && ac < 1.7) want2 = ah < 4.2 ? 0 : want2 * 0.35;
      for (const o of fleet) { if (o === c) continue; const dx = o.x - c.x, dz = o.z - c.z, a = dx * c.hx + dz * c.hz, q = Math.abs(dx * -c.hz + dz * c.hx), same = o.hx * c.hx + o.hz * c.hz; if (a > 0 && a < 8.5 && q < (c.kind === 'bike' || o.kind === 'bike' ? 0.95 : 1.7) && (same > 0.2 || i > fleet.indexOf(o))) want2 = Math.min(want2, a < 4.9 ? 0 : o.now * 0.8 + 0.4); }
      if (want2 < 0.2) { c.wait += dt; if (c.wait > 5 && !(ah > 0 && ah < 9 && ac < 1.7)) want2 = 1.6; if (c.wait > 8) c.wait = 0; } else if (c.now > 2) c.wait = 0;
      c.now += (want2 - c.now) * Math.min(1, dt * (want2 < c.now ? 3.4 : 1.1)); c.s += c.now * dt; if (c.s > c.l.length - 1) { c.l = routes[Math.floor(r() * routes.length)]; c.s = 0; if (fleet.some((o) => o !== c && o.l.p[0] === c.l.p[0] && o.s < 9)) c.s = 0; }
      const a2 = Math.atan2(c.hx, c.hz); const turn = Math.atan2(Math.sin(a2 - c.lean), Math.cos(a2 - c.lean)); c.lean = a2; D.position.set(c.x, 0.005, c.z); D.rotation.set(0, a2, c.kind === 'bike' ? Math.max(-0.3, Math.min(0.3, -turn / Math.max(dt, 0.008) * 0.25)) : 0); D.scale.setScalar(1); D.updateMatrix(); inst[c.kind]?.forEach((I) => I.setMatrixAt(c.id, D.matrix));
      const w = c.kind === 'bike' ? 0 : c.kind === 'rickshaw' ? 0 : 0.6, L = c.kind === 'car' ? 2.2 : c.kind === 'hatch' ? 1.9 : 1.05; for (const q of [0, 1]) bp.setXYZ(i * 2 + q, c.x + c.hx * L - c.hz * w * (q ? 1 : -1), 0.72, c.z + c.hz * L + c.hx * w * (q ? 1 : -1));
      blob(1 + walkers.length + staff.length + i, c.x, 0, c.z, c.kind === 'bike' ? 0.9 : 2.5, c.kind === 'bike' ? 2.4 : 5.3, a2);
    });
    for (const k2 of kinds) inst[k2]?.forEach((I) => { I.instanceMatrix.needsUpdate = true; }); bp.needsUpdate = true;
    walkers.forEach((w, i) => {
      const p = w.t.point(w.s), x = p.x - p.tz * w.o, z = p.z + p.tx * w.o, dx = pos.x - x, dz = pos.z - z, sgn = Math.sign(w.v), ah = (dx * p.tx + dz * p.tz) * sgn, stop = ah > 0 && ah < 1.2 && Math.hypot(dx, dz) < 1.2; w.stop += ((stop ? 0 : 1) - w.stop) * Math.min(1, dt * 5);
      w.s += w.v * w.stop * dt; if (w.s < 0.5 || w.s > w.t.length - 0.5) { w.v *= -1; w.s = Math.max(0.5, Math.min(w.t.length - 0.5, w.s)); }
      const far = Math.hypot(x - cam.position.x, z - cam.position.z) > 75; w.b.g.visible = !far; w.a = ease(w.a, Math.atan2(p.tx * sgn, p.tz * sgn), dt * 5); w.b.g.position.set(x, 0.15, z); w.b.g.rotation.y = w.a; w.ph += Math.abs(w.v) * w.stop * dt * 3.7; if (!far) pose(w.b, w.ph, w.stop * 0.9, 0, t + i); blob(1 + i, x, 0.15, z, 0.9, 0.9, 0);
    });
    staff.forEach((b, i) => { const p = b.g.position; b.g.visible = Math.hypot(p.x - pos.x, p.z - pos.z) < 30; if (b.g.visible) pose(b, 0, 0, 0, t + i * 7); blob(1 + walkers.length + i, p.x, p.y, p.z, 0.9, 0.9, 0); });
    blobs.instanceMatrix.needsUpdate = true;
  }
  let beat = 0; renderer.shadowMap.autoUpdate = !touch; renderer.shadowMap.needsUpdate = true;
  let raf = 0, last = performance.now(), time = 0, dead = false, slow = 0, count = 0, held = false;
  const frame = (n: number) => {
    if (dead) return; raf = requestAnimationFrame(frame); if (held) return; const ms = n - last, dt = Math.min(0.05, ms / 1000); last = n; time += dt; step(dt, time); if (touch) renderer.shadowMap.needsUpdate = ++beat % 2 === 0; renderer.render(scene, cam);
    // Trade sharpness for smoothness on slower phones.
    if (time > 2 && ms < 250) { slow += ms; if (++count === 45) { const a = slow / 45; if (a > 30 && ratio > 0.75) { ratio = Math.max(0.75, ratio * 0.86); size(); } else if (a > 34 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.setScalar(1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } slow = count = 0; } }
  };
  raf = requestAnimationFrame(frame);
  return {
    stick, wear, doors: info.doors, roads: info.roads,
    ride(id: string) { const d = info.doors.find((q) => q.id === id); if (!d) return; pos.x = d.door[0] + d.n[0] * 4; pos.z = d.door[1] + d.n[1] * 4; [pos.x, pos.z] = push(pos.x, pos.z, 0.4); face = yaw = Math.atan2(-d.n[0], -d.n[1]); tilt = 0.08; snap = true; },
    setNight(v: boolean) { night = v; mood(); },
    /** Used by the tests: put the camera somewhere and draw a single frame. */
    still(x: number, z: number, a: number, k = 0.1, secs = 0.03) { held = true; pos.x = x; pos.z = z; face = yaw = a; tilt = k; snap = snap0 = true; for (let i = 0; i < Math.max(1, Math.round(secs / 0.05)); i++) { step(0.05, (time += 0.05)); } snap = snap0 = true; step(0.001, time); renderer.render(scene, cam); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, x: pos.x, z: pos.z, room: room?.id ?? null }; },
    /** Vehicles touching, and vehicles standing still: a health check on the traffic. */
    traffic() { let hit = 0; fleet.forEach((a, i) => fleet.forEach((b, j) => { if (j > i && Math.hypot(a.x - b.x, a.z - b.z) < 1.5) hit++; })); return { hit, still: fleet.filter((c) => c.now < 0.3).length, ring: fleet.filter((c) => Math.hypot(c.x, c.z) < 30).length, of: fleet.length }; },
    walk(x: number, y: number, secs: number) { held = true; stick.x = x; stick.y = y; for (let i = 0; i < secs / 0.05; i++) step(0.05, (time += 0.05)); stick.x = stick.y = 0; renderer.render(scene, cam); return { x: pos.x, z: pos.z, room: room?.id ?? null, spot: onSpot }; },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); envs.forEach((e) => e.dispose()); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
export type Mini = ReturnType<typeof start>;

/** Ways through the junction: in on one road, round to the left, out on another. */
function lanes(roads: Street['roads']) {
  const P = roads.map(([, , p]) => p), rev = (p: XZ[]) => [...p].reverse(), far = (p: XZ[]) => p.filter(([x, z]) => Math.hypot(x, z) > 27), side = (p: XZ[], o: number) => new Path(p).shift(o);
  const inn = [rev(P[2]), P[1], P[4], rev(P[7])], out = [rev(P[0]), P[3], rev(P[5]), P[6]], R: Path[] = [];
  const dense = (p: XZ[]) => { const q = new Path(p), o: XZ[] = []; for (let s = 0; s < q.length; s += 3) { const a = q.point(s); o.push([a.x, a.z]); } o.push(p[p.length - 1]); return o; };
  for (const a of inn) for (const b of out) for (const lane of [-1.8, 1.8]) {
    const A = far(dense(side(a, lane))), B = far(dense(side(b, lane))); if (A.length < 2 || B.length < 2) continue;
    const e = A[A.length - 1], f = B[0], rad = lane < 0 ? 20.6 : 17.4; let a0 = Math.atan2(e[1], e[0]), a1 = Math.atan2(f[1], f[0]); while (a1 < a0 + 0.35) a1 += Math.PI * 2; a0 += 0.3; a1 -= 0.3; if (a1 - a0 < 0.05) a1 = a0 + 0.05;
    const arc: XZ[] = []; const n = Math.max(1, Math.ceil((a1 - a0) / 0.14)); for (let i = 0; i <= n; i++) { const q = a0 + ((a1 - a0) * i) / n; arc.push([Math.cos(q) * rad, Math.sin(q) * rad]); }
    // round off the joins
    let pts: XZ[] = dense([...A, ...arc, ...B]); for (let k = 0; k < 3; k++) pts = pts.map((p, i) => i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + p[0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + p[1] * 2 + pts[i + 1][1]) / 4]);
    R.push(new Path(pts));
  }
  return R;
}
