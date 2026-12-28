import http.server,threading,functools,base64,sys
from playwright.sync_api import sync_playwright
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory='/home/claude');H.log_message=lambda *a:None
s=http.server.ThreadingHTTPServer(('127.0.0.1',8077),H);threading.Thread(target=s.serve_forever,daemon=True).start()
PG='''<script type="importmap">{"imports":{"three":"/lahore-ledger/node_modules/three/build/three.module.js","three/":"/lahore-ledger/node_modules/three/"}}</script><script type="module">
import * as THREE from 'three';import {Tree} from '/assets/ez/package/build/ez-tree.es.js';import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
window.go=async()=>{const out=[];const sc=new THREE.Scene();
for(const [n,seed,pre,f] of [['tree0',11,'Ash Medium',1],['tree1',4021,'Oak Medium',1]]){const t=new Tree();t.loadPreset(pre);t.options.seed=seed;window.opt=JSON.parse(JSON.stringify(t.options));
 t.options.branch.sections[0]=6;t.options.branch.sections[1]=4;t.options.branch.sections[2]=2;t.options.branch.sections[3]=2;t.options.branch.segments[0]=7;t.options.branch.segments[1]=4;t.options.branch.segments[2]=3;t.options.branch.segments[3]=3;t.options.branch.start[1]=.5;t.options.leaves.count=Math.round(t.options.leaves.count*LF);t.options.leaves.size*=LS;
 t.generate();t.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(t);for(const m of[t.branchesMesh,t.leavesMesh]){const g=m.geometry.clone();g.computeBoundingBox();const q=new THREE.Mesh(g,new THREE.MeshStandardMaterial());q.name=n+(m===t.branchesMesh?'_bark':'_leaf');sc.add(q);out.push([q.name,g.index.count/3,b.min.y,b.max.y,b.max.x-b.min.x])}}
 const r=await new GLTFExporter().parseAsync(sc,{binary:true});let s='';const u=new Uint8Array(r);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return [out,btoa(s),window.opt.leaves]};window.ok=1</script>'''.replace('LF',sys.argv[1]).replace('LS',sys.argv[2])
open('/home/claude/mm/out/t.html','w').write(PG)
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']);g=b.new_page();g.on('console',lambda m:print(m.text[:200]));g.on('pageerror',lambda m:print(str(m)[:300]));g.goto('http://127.0.0.1:8077/mm/out/t.html');g.wait_for_function('window.ok',timeout=20000);r=g.evaluate('go()');print(r[0],r[2]);open('/home/claude/mm/out/trees_raw.glb','wb').write(base64.b64decode(r[1]));b.close()
