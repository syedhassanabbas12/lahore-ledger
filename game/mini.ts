import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { Path, rand, type XZ } from './kit';
import { shops, type Shop } from './mini-places';
import { assign, board, type Named, type Slot } from './signs';
import type { Place } from '@/lib/places';
import map from '@/data/mini-map.json';

type Door = { id: string; door: XZ; n: XZ; spot: XZ; box: XZ[] };
type Street = { cars: [number, number, number, string][]; trees: XZ3[]; walls: [number, number, number, number][]; doors: Door[]; lamps: XZ3[]; roads: [string, number, XZ[]][]; foot: [string, XZ[], number][]; ground: XZ3; paths: XZ[][]; rd: XZ[][]; sunk: { p: XZ[]; d: number; w: number }; signs?: Slot[] };
type XZ3 = [number, number, number];
export type News = { air: { aqi: number | null; temp: number | null; word: string }; lines: string[] };
export type Hooks = { near(s: Shop | null): void; inside(s: Shop | null): void; spot(on: boolean): void; street(n: string): void; pose(x: number, z: number, yaw: number): void; progress(p: number): void; busy(on: boolean): void };
export type Opts = { kameez: string; night: boolean; aqi: number | null; news: News; places: Place[] };

const DIR = '/mm/', V = '?v=7';
/** The road, in stretches. Only the ones near you are kept in memory. */
const PARTS = [{ f: 'street', a: 'light-ground', b: 'light-walls', z0: -120, z1: 262 }, ...[262, 692, 1118, 1572].map((z0, i) => ({ f: `s${i + 1}`, a: `s${i + 1}-ground`, b: `s${i + 1}-walls`, z0, z1: [692, 1118, 1572, 2062][i] }))];
const WAY = new Path(map.way as XZ[]), CHOWK: XZ = [-134.5, 1498], END = 1964;
const SIDES: [string, XZ, XZ][] = [['Umar Saeed Road', [-117, 745], [150, 766]], ['Ghalib Road', [-170, 866], [127, 891]], ['Tariq Road', [-220, 1149], [-85, 1173]], ['Riaz Ali Shah Road', [-98, 1342], [22, 1367]], ['Noor Jahan Road', [-300, 1481], [-180, 1497]], ['Mian Mehmood Ali Kasuri Road', [-92, 1502], [30, 1509]], ['Ali Zaib Road', [-330, 1955], [-110, 2026]]];
const SCALE: Record<string, number> = { asphalt: 4, paver: 2, slab: 2.4, plaster: 4, concrete: 4, brick: 1.8, lane: 4, stone: 2.4, grass: 3, dust: 5, marble: 2.4, wood: 1.6, cloth: 0.5 };

export async function load(on: (p: number) => void) {
  const m = new THREE.LoadingManager(); let max = 0;
  m.onProgress = (_, a, b) => { max = Math.max(max, a / b); on(max); };
  const gl = new GLTFLoader(m).setMeshoptDecoder(MeshoptDecoder), tl = new THREE.TextureLoader(m);
  const tex = (n: string, srgb = false, repeat = true) => tl.loadAsync(DIR + n + V).then((t) => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  const kinds = Object.keys(SCALE).filter((k) => k !== 'lane');
  const [first, people, trees, infos, leaf, bark, ...maps] = await Promise.all([
    loadPart(0, m), gl.loadAsync(DIR + 'people.glb' + V), gl.loadAsync(DIR + 'trees.glb' + V),
    Promise.all(PARTS.map((p) => fetch(DIR + p.f + '.json' + V).then((r) => { if (!r.ok) throw new Error(p.f); return r.json() as Promise<Street>; }))),
    tex('leaf.webp', true, false), tex('bark.webp', true),
    ...kinds.flatMap((k) => [tex(k + '_c.webp', true), tex(k + '_n.webp'), tex(k + '_r.webp')]),
  ] as const) as never as [Part, GL, GL, Street[], ...THREE.Texture[]];
  return { first, people, trees, infos, leaf, bark, maps: Object.fromEntries(kinds.map((k, i) => [k, maps.slice(i * 3, i * 3 + 3)])) };
}
type Part = { scene: THREE.Group; bakeA: THREE.Texture; bakeB: THREE.Texture };
async function loadPart(k: number, m?: THREE.LoadingManager): Promise<Part> {
  const p = PARTS[k], tl = new THREE.TextureLoader(m);
  const [g, bakeA, bakeB] = await Promise.all([new GLTFLoader(m).setMeshoptDecoder(MeshoptDecoder).loadAsync(DIR + p.f + '.glb' + V), tl.loadAsync(DIR + p.a + '.jpg' + V), tl.loadAsync(DIR + p.b + '.jpg' + V)]);
  for (const t of [bakeA, bakeB]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; t.flipY = false; }
  return { scene: g.scene, bakeA, bakeB };
}
type GL = { scene: THREE.Group };
export type Kit = Awaited<ReturnType<typeof load>>;

export function start(el: HTMLCanvasElement, kit: Kit, hooks: Hooks, opts: Opts) {
  const { infos } = kit, doors = infos[0].doors, sunk = infos[0].sunk, touch = matchMedia('(pointer: coarse)').matches, r = rand(5);
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let ratio = Math.min(devicePixelRatio, touch ? 1.6 : 1.5);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.12, 700);
  let night = opts.night, yaw = 2.8;

  // ---- light. Every still surface carries baked sky, shop and street-lamp light; the sun is live.
  const U = { uSky: { value: 1 }, uShop: { value: new THREE.Color() }, uLamp: { value: new THREE.Color() }, uGround: { value: kit.first.bakeA }, uG: { value: new THREE.Vector3(...infos[0].ground) }, uWet: { value: 0 } };
  type Sec = { k: number; part: Part; group: THREE.Group; mats: Record<string, THREE.Material>; glow: typeof glow; glass: THREE.MeshStandardMaterial[]; bills: THREE.MeshBasicMaterial[]; halos: THREE.Points; signs: THREE.Mesh[] };
  const live = new Map<number, Sec>();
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

  const bake = (m: THREE.Material, mode: 'A' | 'B' | 'live', sec?: Sec) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, sec ? { uGround: { value: sec.part.bakeA }, uG: { value: new THREE.Vector3(...infos[sec.k].ground) }, uBake: { value: mode === 'B' ? sec.part.bakeB : sec.part.bakeA } } : { uBake: U.uGround });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${mode === 'live' ? 'varying vec3 vW; uniform vec3 uG;' : 'attribute vec2 uv1; varying vec2 vL;'}`)
        .replace('#include <project_vertex>', `#include <project_vertex>\n${mode === 'live' ? 'vec4 lw = vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlw = instanceMatrix * lw;\n#endif\nvW = (modelMatrix * lw).xyz;' : 'vL = uv1;'}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uBake, uGround; uniform float uSky; uniform vec3 uShop, uLamp, uG; ${mode === 'live' ? 'varying vec3 vW;' : 'varying vec2 vL;'}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          ${mode === 'live' ? 'vec2 gu = vec2((vW.x-uG.x)/uG.z, (vW.z-uG.y)/uG.z); vec3 bk = gu.x < 0. || gu.y < 0. || gu.x > 1. || gu.y > 1. ? vec3(.9,0.,0.) : texture2D(uGround, gu).rgb' : 'vec3 bk = texture2D(uBake, vL).rgb'}; bk *= bk; ${mode === 'A' ? 'bk.g *= 2.6;' : ''}
          ${mode === 'live' ? 'if (bk.r < .02) bk = vec3(.10,.55,0.); bk.g *= 1.6;' : ''}
          irradiance *= bk.r; radiance *= mix(.12, 1., bk.r);
          bk.g += .05 * smoothstep(.35, .0, bk.r);
          irradiance += bk.g * uShop + bk.b * uLamp;`);
    };
    m.customProgramCacheKey = () => 'bake' + mode; return m;
  };
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...p });
  const glow: { m: THREE.MeshStandardMaterial; day: number; night: number }[] = [];
  const make = (n: string, mode: 'A' | 'B', sec: Sec) => {
    const { glow, glass } = sec;
    if (SCALE[n]) { const [c, nm, ro] = kit.maps[n === 'lane' ? 'asphalt' : n]; const m = std({ map: c, normalMap: nm, roughnessMap: ro, normalScale: new THREE.Vector2(1, 1).multiplyScalar(n === 'asphalt' ? 1.3 : 0.9) }); if (n === 'lane') m.color.set('#ffe6cf').multiplyScalar(2.1); if (n === 'dust') m.color.set('#d5dcea').multiplyScalar(1.12); if (n === 'asphalt') m.color.set('#fff0e2').multiplyScalar(1.25); if (n === 'marble') m.envMapIntensity = 0.9; if (n === 'wood') m.color.setScalar(1.9); return bake(m, mode, sec); }
    if (n === 'metal') return bake(std({ metalness: 0.75, roughness: 0.38 }), mode, sec);
    if (n === 'acp') return bake(std({ metalness: 0.25, roughness: 0.34 }), mode, sec);
    if (n === 'paint' || n === 'mark') return bake(std({ roughness: n === 'mark' ? 0.8 : 0.5 }), mode, sec);
    if (n === 'glassup' || n === 'glasslit') { const m = std({ color: '#2b3a42', vertexColors: false, roughness: 0.05, metalness: 0.55, envMapIntensity: 1.25 }); if (n === 'glasslit') { m.vertexColors = true; m.emissive.set('#ffd9a2'); glow.push({ m, day: 0, night: 0.55 }); } glass.push(m); return m; }
    if (n === 'glass') { const m = std({ color: '#c9dade', vertexColors: false, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6 }); glass.push(m); return m; }
    if (n === 'lit' || n === 'lamp' || n === 'letters') { const m = std({ roughness: 0.4 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'); }; m.emissive.set('#ffffff'); glow.push({ m, day: n === 'lit' ? 1.5 : n === 'letters' ? 0.12 : 0, night: n === 'lamp' ? 9 : n === 'lit' ? 2.6 : 1.15 }); return m; }
    if (n === 'solar') return bake(new THREE.MeshStandardMaterial({ map: panel(), roughness: 0.18, metalness: 0.35 }), mode, sec);
    if (n === 'water') return std({ color: '#1a2a26', vertexColors: false, roughness: 0.05, metalness: 0.15 });
    if (n === 'wire') return new THREE.MeshBasicMaterial({ color: '#101010' });
    if (n === 'leaf') return bake(std({ roughness: 0.75, side: THREE.DoubleSide }), 'live', sec);
    return bake(std({ roughness: 0.8 }), mode, sec);
  };
  // Texture coordinates are worked out here from real metres, which keeps the download small.
  const world = (g: THREE.BufferGeometry, sc: number) => { const p = g.attributes.position, n = g.attributes.normal, u = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.abs(ny) > 0.7) { u[i * 2] = x / sc; u[i * 2 + 1] = -z / sc; } else { const l = Math.hypot(nx, nz) || 1; u[i * 2] = (x * nz - z * nx) / l / sc; u[i * 2 + 1] = y / sc; } } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); };
  const linear = (g: THREE.BufferGeometry) => { const c = g.attributes.color; if (!c) return; const a = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { a[i * 3] = c.getX(i) ** 2; a[i * 3 + 1] = c.getY(i) ** 2; a[i * 3 + 2] = c.getZ(i) ** 2; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); };
  /** Undo the file's packing so each piece sits in plain metres. */
  const plain = (o: THREE.Mesh) => { o.updateWorldMatrix(true, false); const g = o.geometry.clone(); for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; if (k === 'color') continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) f[i * a.itemSize + j] = a.getComponent(i, j); g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } g.applyMatrix4(o.matrixWorld); linear(g); return g; };

  let menuM: THREE.MeshBasicMaterial | null = null;
  let named: Named[] = assign(opts.places, infos.map((q) => q.signs ?? [])), envs: THREE.WebGLRenderTarget[] = [];
  const quiet = new Set(['letters', 'glass', 'wire', 'lamp', 'lit', 'mark', 'water', 'menu', 'asphalt', 'slab', 'paver', 'dust', 'grass', 'marble']);
  /** Turn a downloaded stretch into scene objects, one piece at a time so it can be spread over many frames. */
  function* build(k: number, part: Part): Generator<void, Sec> {
    const sec: Sec = { k, part, group: new THREE.Group(), mats: {}, glow: [], glass: [], bills: [], signs: [], halos: halo(infos[k].lamps) }, { mats, bills } = sec; sec.group.add(sec.halos);
    const todo: THREE.Mesh[] = []; part.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) todo.push(o as THREE.Mesh); });
    for (const q of todo) {
    const n = (q.material as THREE.Material).name.split('.')[0], g = plain(q), a = g.attributes.uv1 ?? (/^(bill|menu|solar)/.test(n) ? null : g.attributes.uv);
    // With no texture coordinates of its own, a piece's only set is the light map.
    if (a) g.setAttribute('uv1', a);
    const name = q.name || q.parent?.name || '', mode = /_A_/.test(name) || /_A_/.test(q.parent?.name ?? '') ? 'A' : 'B';
    if (SCALE[n]) world(g, SCALE[n]);
    let m: THREE.Material;
    if (n.startsWith('bill')) { const b = new THREE.MeshBasicMaterial({ map: poster(+n[4]) }); b.map!.flipY = false; bills.push(b); m = b; }
    else if (n === 'menu') m = menuM ??= new THREE.MeshBasicMaterial({ map: upright(menu()) });
    else m = mats[n + mode] ??= make(n, mode, sec);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = !quiet.has(n) && !(n === 'cloth' || n.startsWith('bill')); mesh.receiveShadow = !['glass', 'wire', 'lit', 'lamp'].includes(n); if (n === 'glass') mesh.renderOrder = 5; sec.group.add(mesh); mesh.matrixAutoUpdate = false; q.geometry.dispose();
      yield;
    }
    hang(sec); part.scene = new THREE.Group(); return sec;
  }
  /** Boards over the shopfronts, with whatever names OpenStreetMap has today. */
  function hang(sec: Sec) {
    for (const m of sec.signs) { sec.group.remove(m); m.geometry.dispose(); const q = m.material as THREE.MeshBasicMaterial; q.map?.dispose(); q.dispose(); }
    sec.signs = named.filter((p) => p.sec === sec.k).map((p) => {
      const [x, y, z, nx, nz, w] = infos[sec.k].signs![p.slot], t = new THREE.CanvasTexture(board(p.n, w, 0.96)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.96), new THREE.MeshBasicMaterial({ map: t })); (m.material as THREE.MeshBasicMaterial).color.setScalar(night ? 0.95 : 0.8);
      m.position.set(x, y, z); m.rotation.y = Math.atan2(nx, nz); sec.group.add(m); return m;
    });
  }
  /** Lights, reflections and lamps for the time of day. */
  function dress(sec: Sec) {
    for (const g of sec.glow) g.m.emissiveIntensity = night ? g.night : g.day;
    for (const b of sec.bills) b.color.setScalar(night ? 0.95 : 0.85);
    for (const m of sec.signs) (m.material as THREE.MeshBasicMaterial).color.setScalar(night ? 0.95 : 0.8);
    if (envs[1]) for (const m of sec.glass) { m.envMap = envs[1].texture; m.envMapIntensity = m.transparent ? 1.3 : 1.15; m.needsUpdate = true; }
    sec.halos.visible = night;
  }


  // Halos round the lamps at night, the way haze carries light.
  let haloM: THREE.PointsMaterial | null = null;
  function halo(lamps: XZ3[]) { haloM ??= new THREE.PointsMaterial({ map: glowDot(), size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); return new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3)), haloM); }
  function glowDot() { return sheet(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 1, 64, 64, 64); g.addColorStop(0, 'rgba(255,238,205,.95)'); g.addColorStop(0.12, 'rgba(255,214,150,.42)'); g.addColorStop(0.45, 'rgba(255,190,110,.10)'); g.addColorStop(1, 'rgba(255,180,90,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }); }

  // ---- billboards show the live city, not adverts
  function sheet(w: number, h: number, f: (c: CanvasRenderingContext2D) => void) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function panel() { return sheet(128, 192, (c) => { c.fillStyle = '#c9ced2'; c.fillRect(0, 0, 128, 192); for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#17202f'; c.fillRect(5 + x * 30, 5 + y * 30.6, 28, 28.6); } }); }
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
  /** A cheaper copy of a tree: every nth leaf card, made bigger; or only the lower trunk. */
  function thin(g: THREE.BufferGeometry, n: number, grow: number, below = 1) {
    const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, out: Record<string, number[]> = {}, step = grow > 1 ? 6 : 3; let top = 0; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i));
    for (let f = 0, k = 0; f + step <= P.count; f += step, k++) { if (grow > 1 ? k % n : P.getY(f) > top * below) continue; let cx = 0, cy = 0, cz = 0; for (let j = 0; j < step; j++) { cx += P.getX(f + j) / step; cy += P.getY(f + j) / step; cz += P.getZ(f + j) / step; } for (let j = 0; j < step; j++) for (const a of Object.keys(q.attributes)) { const A = q.attributes[a], v = [A.getX(f + j), A.getY(f + j), A.itemSize > 2 ? A.getZ(f + j) : 0].slice(0, A.itemSize); (out[a] ??= []).push(...(a === 'position' ? [cx + (v[0] - cx) * grow, cy + (v[1] - cy) * grow, cz + (v[2] - cz) * grow] : v)); } }
    const r2 = new THREE.BufferGeometry(); for (const a of Object.keys(out)) r2.setAttribute(a, new THREE.Float32BufferAttribute(out[a], q.attributes[a].itemSize)); return r2;
  }
  /** Things drawn many times: only the ones ahead of the camera and near enough to see are sent to the phone. */
  const flocks: { at: XZ[]; sec: number[]; mats: THREE.Matrix4[]; tones?: THREE.Color[]; meshes: THREE.InstancedMesh[]; lead: number; near: number; far: number }[] = [];
  const cull = () => { const fx = Math.sin(yaw), fz = Math.cos(yaw), cx = cam.position.x, cz = cam.position.z; for (const f of flocks) { let n = f.lead; f.at.forEach(([x, z], i) => { if (!live.has(f.sec[i])) return; const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), a = dx * fx + dz * fz; if (d > f.far || d <= f.near || (d > 16 && a < d * 0.45)) return; for (const I of f.meshes) { I.setMatrixAt(n, f.mats[i]); if (I.instanceColor && f.tones) I.setColorAt(n, f.tones[i]); } n++; }); for (const I of f.meshes) { I.count = n; I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; } } };
  for (const k of [0, 1]) {
    const mine = infos.flatMap((q, sec) => q.trees.map((t) => [...t, sec] as [number, number, number, number])).filter((_, i) => i % 2 === k), mats2 = mine.map(([x, z, s], i) => { D.position.set(x, -0.35, z); D.rotation.set(0, i * 2.4, 0); D.scale.set(s * 0.1, s * 0.122, s * 0.1); D.updateMatrix(); return D.matrix.clone(); });
    const add = (parts: [THREE.BufferGeometry, THREE.Material][], near: number, far: number) => flocks.push({ at: mine.map(([x, z]) => [x, z]), sec: mine.map((t) => t[3]), mats: mats2, lead: 0, near, far, meshes: parts.map(([g, m]) => { const I = new THREE.InstancedMesh(g, m, mine.length); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I; }) });
    const leaf = treeG[`tree${k}_leaf`], bark = treeG[`tree${k}_bark`];
    add([[bark, barkM], [leaf, leafM]], 0, 34); add([[thin(bark, 3, 1, 0.3), barkM], [thin(leaf, 7, 2.35), leafM]], 34, 260);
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
  const dot = sheet(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 1); blobs.frustumCulled = false; blobs.renderOrder = 1; scene.add(blobs);
  const blob = (i: number, x: number, y: number, z: number, w: number, l: number, a: number) => { D.position.set(x, y + 0.012, z); D.rotation.set(0, a, 0); D.scale.set(w, 1, l); D.updateMatrix(); blobs.setMatrixAt(i, D.matrix); };


  // ---- day and night
  const pm = new THREE.PMREMGenerator(renderer);
  function mood() {
    const dirty = Math.min(1, (opts.aqi ?? 120) / 330);
    skyU.uN.value = night ? 1 : 0;
    if (night) { skyU.uTop.value.set('#121c33'); skyU.uLow.value.set('#3b3a3a'); skyU.uGlow.value.set('#000000'); } else { skyU.uTop.value.set('#5f93c4').lerp(new THREE.Color('#9db0b8'), dirty * 0.7); skyU.uLow.value.set('#d5dbdb').lerp(new THREE.Color('#d3c6ae'), dirty); skyU.uGlow.value.set('#ffe0ae'); }
    const fog = skyU.uLow.value.clone().multiplyScalar(night ? 0.75 : 0.93); scene.fog = new THREE.FogExp2(fog.getHex(), (night ? 0.0042 : 0.0036) + dirty * 0.0042);
    sun.color.set(night ? '#8fa6c9' : '#ffe2b8'); sun.intensity = night ? 0.32 : 4.1 - dirty * 1.1; sun.castShadow = !night;
    U.uShop.value.set('#ffe0b4').multiplyScalar(night ? 3.6 : 3.7); U.uLamp.value.set('#ffd29a').multiplyScalar(night ? 11 : 0);
    renderer.toneMappingExposure = night ? 0.98 : 0.92; glow.forEach((g) => { g.m.emissiveIntensity = night ? g.night : g.day; }); live.forEach(dress);
    menuM?.color.setScalar(night ? 1 : 0.95);
    const old = envs, eyeAt = pos.z < 262 ? new THREE.Vector3(3, 2.6, 24) : new THREE.Vector3(pos.x, 2.6, pos.z), glass = [...live.values()].flatMap((q) => q.glass);
    // First the open sky, for light; then the street itself, so glass and car paint reflect the real surroundings.
    const only = new THREE.Scene(), s2 = sky.clone(); s2.position.set(0, 0, 0); only.add(s2); const floor = new THREE.Mesh(new THREE.CircleGeometry(400, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: night ? '#1c1b1c' : '#6f6a62' })); floor.position.y = -2; only.add(floor);
    const e0 = pm.fromScene(only, 0, 0.1, 900); scene.environment = e0.texture; scene.environmentIntensity = night ? 3.2 : 0.95;
    glass.forEach((m) => { m.envMap = e0.texture; }); sun.target.position.set(eyeAt.x, 0, eyeAt.z); sun.position.set(eyeAt.x - 55, 62, eyeAt.z + 50); const hide = [...[...live.values()].map((q) => q.halos), blobs, me.g]; const was = hide.map((h) => h.visible); hide.forEach((h) => { h.visible = false; }); sky.position.set(eyeAt.x, 0, eyeAt.z);
    const e1 = pm.fromScene(scene, 0, 0.2, 700, { size: 256, position: eyeAt }); hide.forEach((h, i) => { h.visible = was[i]; });
    for (const m of glass) { m.envMap = e1.texture; m.envMapIntensity = m.transparent ? 1.3 : 1.15; m.needsUpdate = true; } envs = [e0, e1]; old.forEach((e) => e.dispose());
  }

  // ---- you
  const pos = { x: -10, z: 29 }; let face = yaw, tilt = 0.10, stride = 0, speed = 0, room: Door | null = null, nearId: string | null = null, onSpot = false, label = '';
  const stick = { x: 0, y: 0, run: false }, keys = new Set<string>();
  const inBox = (d: Door, x: number, z: number, m = 0) => { const [a, b, , c] = d.box, U2 = Math.hypot(b[0] - a[0], b[1] - a[1]), W2 = Math.hypot(c[0] - a[0], c[1] - a[1]), u = ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / U2, w = ((x - a[0]) * (c[0] - a[0]) + (z - a[1]) * (c[1] - a[1])) / W2; return u > -m && u < U2 + m && w > -m && w < W2 + m; };
  const walls = infos.flatMap((q) => q.walls), rings = infos.map((q) => q.rd);
  const cells = new Map<string, number[]>(); walls.forEach(([a, b, c, d], i) => { for (let x = Math.floor((Math.min(a, c) - 1) / 8); x <= Math.floor((Math.max(a, c) + 1) / 8); x++) for (let z = Math.floor((Math.min(b, d) - 1) / 8); z <= Math.floor((Math.max(b, d) + 1) / 8); z++) { const k = x + ',' + z; (cells.get(k) ?? cells.set(k, []).get(k)!).push(i); } });
  const solids: XZ3[] = infos.flatMap((q) => q.trees.map(([x, z]): XZ3 => [x, z, 0.24]));
  const push = (x: number, z: number, R: number, cars = true): XZ => {
    for (let k = 0; k < 2; k++) { for (const i of cells.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)) ?? []) { const [a, b, c, d] = walls[i], ex = c - a, ez = d - b, t = Math.max(0, Math.min(1, ((x - a) * ex + (z - b) * ez) / (ex * ex + ez * ez || 1))), px = x - a - ex * t, pz = z - b - ez * t, l = Math.hypot(px, pz); if (l < R && l > 1e-5) { x += (px / l) * (R - l); z += (pz / l) * (R - l); } } }
    if (cars) for (const [a, b, c] of solids) { if (Math.abs(b - z) > 3) continue; const dx = x - a, dz = z - b, l = Math.hypot(dx, dz), q = c + R * 0.8; if (l < q && l > 1e-5) { x = a + (dx / l) * q; z = b + (dz / l) * q; } }
    return [x, z];
  };
  /** How far the camera can sit back before it meets a wall. */
  const reach = (x: number, z: number, dx: number, dz: number, max: number) => { let best = max; for (const [a, b, c, d] of walls) { if (Math.abs(a - x) > 14 || Math.abs(b - z) > 40) continue; const ex = c - a, ez = d - b, den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue; const t = ((a - x) * ez - (b - z) * ex) / den, s = ((a - x) * dz - (b - z) * dx) / den; if (t > 0 && t < best + 0.25 && s >= 0 && s <= 1 && Math.hypot(ex, ez) > 0.6) best = Math.max(0.35, t - 0.25); } return best; };
  const names = infos[0].roads.filter(([n]) => !n.startsWith('Side')).map(([n, , p]) => ({ n, p: new Path(p) }));

  let drag: { id: number; x: number; y: number } | null = null;
  const down = (e: PointerEvent) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; };
  const move = (e: PointerEvent) => { if (!drag || e.pointerId !== drag.id) return; yaw -= (e.clientX - drag.x) * 0.0055; tilt = Math.min(0.75, Math.max(-0.22, tilt + (e.clientY - drag.y) * 0.0035)); drag.x = e.clientX; drag.y = e.clientY; };
  const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) drag = null; };
  const kd = (e: KeyboardEvent) => { if (e.key.startsWith('Arrow')) e.preventDefault(); keys.add(e.key.toLowerCase()); }, ku = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); }, blur = () => keys.clear();
  el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const size = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 66 : 52; cam.updateProjectionMatrix(); };
  const at = (z: number) => { const k = PARTS.findIndex((p) => z < p.z1); return k < 0 ? PARTS.length - 1 : k; };
  // ---- the road loads ahead of you and is let go behind you
  let gone = false; const coming = new Map<number, Promise<void>>(), retry = new Map<number, number>();
  const need = (k: number): Promise<void> => {
    if (live.has(k)) return Promise.resolve();
    const was = coming.get(k); if (was) return was;
    const p = loadPart(k).then(async (part) => {
      const b = build(k, part); let r = b.next(), t = performance.now();
      while (!r.done) { if (gone) return; r = b.next(); if (performance.now() - t > 7) { await new Promise((f) => setTimeout(f, 12)); t = performance.now(); } }
      if (gone) return;
      renderer.initTexture(part.bakeA); await new Promise((f) => setTimeout(f, 30)); if (gone) return; renderer.initTexture(part.bakeB);
      dress(r.value); live.set(k, r.value); scene.add(r.value.group);
    }).finally(() => coming.delete(k));
    coming.set(k, p); return p;
  };
  const drop = (k: number) => {
    const q = live.get(k); if (!q) return; live.delete(k); scene.remove(q.group);
    q.group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); }); for (const m of q.signs) { const a = m.material as THREE.MeshBasicMaterial; a.map?.dispose(); a.dispose(); }
    for (const b of q.bills) { b.map?.dispose(); b.dispose(); } Object.values(q.mats).forEach((m) => m.dispose()); q.part.bakeA.dispose(); q.part.bakeB.dispose();
  };
  const stream = (z: number) => PARTS.forEach((p, k) => {
    const d = Math.max(p.z0 - z, z - p.z1, 0);
    if (d < 230) { if (!live.has(k) && !coming.has(k) && performance.now() > (retry.get(k) ?? 0)) need(k).catch(() => retry.set(k, performance.now() + 6000)); }
    else if (d > 330) drop(k);
  });
  /** Where you may stand: all of Mini Market, then within 58 m of the road, and only on ground that has loaded. */
  const open = (x: number, z: number) => live.has(at(z)) && z <= END && (z < 246 ? x >= -138 && x <= 226 && z >= -104 : WAY.near(x, z).d < 58);
  { const b = build(0, kit.first); let r = b.next(); while (!r.done) r = b.next(); live.set(0, r.value); scene.add(r.value.group); }
  const ro = new ResizeObserver(size); ro.observe(el); size(); cam.position.set(-10, 1.6, 29); cull(); mood();

  let waiting = false;
  const eye = new THREE.Vector3(), aim = new THREE.Vector3(); let snap = true, back = 3.6, tick = 0, snap0 = true;
  const ease = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);
  const within = (rings: XZ[][], x: number, z: number) => { let on = false; for (const g of rings) for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const [a, b] = g[i], [c, d] = g[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on; } return on; };
  /** Road level, pavement level, or down the bank into the sunken ball ground. */
  const floorAt = (x: number, z: number) => {
    if (within(rings[at(z)], x, z)) return 0;
    if (z > 262) return 0.15;
    const { p, d, w } = sunk;
    if (within([p], x, z)) { let e = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const ax = p[j][0], az = p[j][1], ex = p[i][0] - ax, ez = p[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); e = Math.min(e, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return 0.15 - d * Math.min(1, e / w); }
    return 0.15;
  };
  let ground = 0.15;
  function step(dt: number, t: number) {
    let mx = stick.x, my = stick.y;
    if (keys.has('w') || keys.has('arrowup')) my = 1; if (keys.has('s') || keys.has('arrowdown')) my = -1; if (keys.has('a') || keys.has('arrowleft')) mx = -1; if (keys.has('d') || keys.has('arrowright')) mx = 1;
    const amt = Math.min(1, Math.hypot(mx, my)), run = (stick.run || keys.has('shift')) && !room;
    speed += (amt * (run ? 5.6 : room ? 1.9 : 2.5) - speed) * Math.min(1, dt * 8);
    if (amt > 0.08) { face = ease(face, yaw + Math.atan2(-mx, my), dt * 10); if (!drag) yaw = ease(yaw, face, dt * 0.8 * Math.abs(mx)); }
    if (speed > 0.02) { const n = Math.ceil((speed * dt) / 0.2); for (let i = 0; i < n; i++) { const [x, z] = push(pos.x + (Math.sin(face) * speed * dt) / n, pos.z + (Math.cos(face) * speed * dt) / n, 0.3); if (open(x, z)) { pos.x = x; pos.z = z; } else if (open(pos.x, z)) pos.z = z; else if (open(x, pos.z)) pos.x = x; else break; } }
    { const w = !live.has(at(pos.z + Math.cos(face) * 3)) && pos.z < END - 4; if (w !== waiting) { waiting = w; hooks.busy(w); } }
    { const G = live.get(at(pos.z)); if (G && U.uGround.value !== G.part.bakeA) { U.uGround.value = G.part.bakeA; U.uG.value.set(...infos[G.k].ground); } }
    stride += speed * dt * (run ? 2.45 : 3.5); const k = Math.min(1, speed / 1.6); pose(me, stride, k, Math.max(0, Math.min(1, (speed - 2.8) / 2.6)), t);
    ground += ((room ? 0.155 : floorAt(pos.x, pos.z)) - ground) * Math.min(1, dt * 12); me.g.position.set(pos.x, ground, pos.z); me.g.rotation.y = face;

    const now = doors.find((d) => inBox(d, pos.x, pos.z)) ?? null;
    if (now !== room) { room = now; hooks.inside(now ? shops.find((s) => s.id === now.id) ?? null : null); if (!now) { onSpot = false; hooks.spot(false); } }
    const nd = room ? null : doors.find((d) => Math.hypot(pos.x - d.door[0], pos.z - d.door[1]) < 4) ?? null; if ((nd?.id ?? null) !== nearId) { nearId = nd?.id ?? null; hooks.near(shops.find((s) => s.id === nearId) ?? null); }
    const sp = !!room && Math.hypot(pos.x - room.spot[0], pos.z - room.spot[1]) < 3; if (sp !== onSpot) { onSpot = sp; hooks.spot(sp); }
    const c0 = Math.hypot(pos.x, pos.z); let nm = 'Mini Market';
    if (pos.z > 262) {
      const w = WAY.near(pos.x, pos.z).d; nm = 'MM Alam Road';
      if (Math.hypot(pos.x - CHOWK[0], pos.z - CHOWK[1]) < 48) nm = 'Hussain Chowk'; else if (pos.z > 1946) nm = 'Firdous Market';
      else if (w > 13) for (const [n, a, b] of SIDES) { const ex = b[0] - a[0], ez = b[1] - a[1], t = Math.max(0, Math.min(1, ((pos.x - a[0]) * ex + (pos.z - a[1]) * ez) / (ex * ex + ez * ez))); if (Math.hypot(pos.x - a[0] - ex * t, pos.z - a[1] - ez * t) < 9) nm = n; }
      let best = 9; for (const p of named) { const q = infos[p.sec].signs![p.slot], d = Math.hypot(pos.x - q[0], pos.z - q[2]); if (d < best) { best = d; nm = p.n; } }
    } else if (c0 > 34) { let b = 1e9; for (const q of names) { const d = q.p.near(pos.x, pos.z).d; if (d < b) { b = d; nm = q.n; } } } if (nm !== label) { label = nm; hooks.street(nm); }
    hooks.pose(pos.x, pos.z, yaw);

    const want = room ? 2.6 : run ? 4.6 : 3.9, side = room ? 0.35 : cam.aspect < 1 ? 0.3 : 0.7, hx = pos.x - Math.cos(yaw) * side, hz = pos.z + Math.sin(yaw) * side, free = reach(pos.x, pos.z, -Math.sin(yaw), -Math.cos(yaw), want);
    back += (free - back) * Math.min(1, dt * (free < back ? 18 : 4)); if (snap) back = free; const ct = Math.cos(tilt), hgt = ground + 1.58;
    eye.set(hx - Math.sin(yaw) * back * ct, Math.min(room ? 3.3 : 60, Math.max(ground + 0.3, hgt + back * Math.sin(tilt))), hz - Math.cos(yaw) * back * ct); aim.set(hx + Math.sin(yaw) * 4, hgt - Math.sin(tilt) * 1.2 + 0.05, hz + Math.cos(yaw) * 4);
    if (snap) { cam.position.copy(eye); snap = false; } else cam.position.lerp(eye, Math.min(1, dt * 14)); cam.lookAt(aim); me.g.visible = back > 0.75;
    if (!night) { const q = 3, sx = Math.round((pos.x + Math.sin(yaw) * 15) / q) * q, sz = Math.round((pos.z + Math.cos(yaw) * 15) / q) * q; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 55, 62, sz + 50); }
    sky.position.set(cam.position.x, 0, cam.position.z);
    // Eyes adjust when you step indoors.
    const ex = (night ? 1.02 : 0.95) * (room ? 1.3 : 1); renderer.toneMappingExposure += (ex - renderer.toneMappingExposure) * (snap0 ? 1 : Math.min(1, dt * 1.8));
    if (snap0 || ++tick % 6 === 0) { cull(); snap0 = false; } if (tick % 30 === 0 && !held) stream(pos.z);
    blob(0, pos.x, ground, pos.z, 0.95, 0.95, 0);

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
    stick, wear, doors, need,
    /** Shops with a board on the street, north to south. */
    shops: () => named,
    setPlaces(p: Place[]) { named = assign(p, infos.map((q) => q.signs ?? [])); live.forEach(hang); return named; },
    async goTo(x: number, z: number, look: number) {
      hooks.busy(true);
      try { await need(at(z)); } finally { hooks.busy(false); }
      if (gone) return; [pos.x, pos.z] = push(x, z, 0.4); face = yaw = look; tilt = 0.08; speed = 0; snap = snap0 = true; stream(z);
    },
    ride(id: string) { const d = doors.find((q) => q.id === id); return d ? this.goTo(d.door[0] + d.n[0] * 4, d.door[1] + d.n[1] * 4, Math.atan2(-d.n[0], -d.n[1])) : Promise.resolve(); },
    /** Stand in front of a named shop. */
    visit(p: Named) { const [x, , z, nx, nz] = infos[p.sec].signs![p.slot]; return this.goTo(x + nx * 7, z + nz * 7, Math.atan2(-nx, -nz)); },
    setNight(v: boolean) { night = v; mood(); },
    /** Used by the tests: put the camera somewhere and draw a single frame. */
    still(x: number, z: number, a: number, k = 0.1, secs = 0.03) { held = true; pos.x = x; pos.z = z; face = yaw = a; tilt = k; snap = snap0 = true; for (let i = 0; i < Math.max(1, Math.round(secs / 0.05)); i++) { step(0.05, (time += 0.05)); } snap = snap0 = true; step(0.001, time); renderer.render(scene, cam); return { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, x: pos.x, z: pos.z, room: room?.id ?? null }; },
    /** Look from any point, for checking the model against the satellite photo. */
    fly(x: number, y: number, z: number, tx: number, tz: number, fov = 50) { held = true; pos.x = x; pos.z = z + 1; me.g.visible = false; const F = scene.fog; scene.fog = null; for (const f of flocks) f.meshes.forEach((I) => { const near = f.near === 0; f.at.forEach((_, i) => I.setMatrixAt(i, f.mats[i])); I.count = near ? 0 : f.at.length; I.instanceMatrix.needsUpdate = true; }); const c = cam.clone(); c.fov = fov; c.far = 900; c.updateProjectionMatrix(); c.position.set(x, y, z); c.up.set(0, 0, -1); if (Math.hypot(tx - x, tz - z) > 1) c.up.set(0, 1, 0); c.lookAt(tx, 0, tz); Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 190, bottom: -190, far: 500 }); sun.shadow.camera.updateProjectionMatrix(); sun.target.position.set(tx, 0, tz); sun.position.set(tx + 60, 150, tz + 118); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, c); scene.fog = F; },
    turn(a: number) { face = yaw = a; },
    walk(x: number, y: number, secs: number) { held = true; stream(pos.z); stick.x = x; stick.y = y; for (let i = 0; i < secs / 0.05; i++) step(0.05, (time += 0.05)); stick.x = stick.y = 0; renderer.render(scene, cam); return { x: pos.x, z: pos.z, room: room?.id ?? null, spot: onSpot, live: [...live.keys()], label, waiting }; },
    stop() { dead = gone = true; cancelAnimationFrame(raf); ro.disconnect(); el.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); [...live.keys()].forEach(drop); envs.forEach((e) => e.dispose()); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
export type Mini = ReturnType<typeof start>;
