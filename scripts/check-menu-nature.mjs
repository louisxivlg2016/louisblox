// Run against an isolated Chromium started with --mute-audio and --remote-debugging-port=9222.
// Usage: bun scripts/check-menu-nature.mjs .tmp/menu-fix-build
import assert from 'node:assert/strict';
import { oakCrown } from '../src/game/oakTree.ts';
import { weatheredRuinTemplate } from '../src/game/ruins.ts';
import { BlockKind } from '../src/game/voxel.ts';
const debugPort = process.env.CDP_PORT ?? '9222';
const build = process.argv[2] ?? '.tmp/menu-fix-build';
const server = Bun.serve({ port: 5185, async fetch(req) {
  const path = new URL(req.url).pathname;
  const file = Bun.file(build + (path === '/' ? '/index.html' : path));
  return await file.exists() ? new Response(file) : new Response('', { status: 404 });
}});
const page = await (await fetch('http://127.0.0.1:'+debugPort+'/json/new?http://127.0.0.1:5185/', { method: 'PUT' })).json();
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let id = 0; const pending = new Map(), errors = [];
socket.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (m.method === 'Runtime.exceptionThrown' || m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && /shader|WebGL/i.test(m.params.entry.text)) errors.push(m.params);
  const p = pending.get(m.id);
  if (p) { clearTimeout(p.timer); pending.delete(m.id); m.error ? p.reject(Error(JSON.stringify(m.error))) : p.resolve(m.result); }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const key = ++id;
  pending.set(key, { resolve, reject, timer: setTimeout(() => reject(Error(method + ' timeout')), 60000) });
  socket.send(JSON.stringify({ id: key, method, params }));
});
const evaluate = async expression => {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const wait = async expression => { for (let i = 0; i < 300; i++) { if (await evaluate(expression).catch(() => false)) return; await sleep(100); } throw Error('Timed out: ' + expression); };
const click = async selector => {
  const p = await evaluate(`(() => { const b=document.querySelector(${JSON.stringify(selector)}); b.scrollIntoView({block:b.matches('[data-solo-world-mode]')?'center':'nearest'}); const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),target:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML.slice(0,250)}; })()`);
  assert(p.hit, 'Button is covered: ' + selector + ' ' + JSON.stringify(p));
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
};
const screenshot = async name => { const r = await send('Page.captureScreenshot', { format: 'png' }); await Bun.write('.tmp/' + name + '.png', Buffer.from(r.data, 'base64')); };
try {
  await send('Runtime.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await wait("!!document.querySelector('.menu-action-bar') && typeof window.louisbloxDebug === 'function'");
  assert(await evaluate(`(() => {const side=document.querySelector('.menu-sidebar').getBoundingClientRect(), main=document.querySelector('.world-browser').getBoundingClientRect(),actions=document.querySelector('.menu-action-bar').getBoundingClientRect();return side.width===300 && Math.abs(side.left)<1 && main.left>=side.right && actions.left>=side.right-1 && !!document.querySelector('.sidebar-shop');})()`), 'Desktop friends layout');
  assert(await evaluate("[...document.querySelectorAll('.world-card img')].every(i => getComputedStyle(i).objectFit==='cover')"), 'Cards must fill their bounds');
  await screenshot('menu-friends-desktop');
  await click('.menu-action-bar button:nth-child(2)'); await wait("!!document.querySelector('#world-name')");
  await click('.world-library-close'); await wait("!document.querySelector('#world-name')");
  await click('.menu-action-bar button:nth-child(2)'); await wait("!!document.querySelector('#world-name')");
  await evaluate("document.querySelector('#world-name').focus();document.querySelector('#world-name').select()");
  const name = 'Regression ' + Date.now(); await send('Input.insertText', { text: name });
  await click('input[name=world-sharing]');
  await click('.create-world-submit .primary-button');
  await wait("window.louisbloxDebug().then(d => d.store.getState().mode==='play' && !!d.world.queryFirst(d.Player)?.get(d.PlayerBody)?.value)");
  assert.equal(await evaluate('window.louisbloxDebug().then(d=>d.store.getState().worldName)'), name);
  await wait("window.louisbloxDebug().then(d=>[...d.getBlockIndex(d.world).values()].some(b=>b.kind===d.BlockKind.OakLog))");
  await evaluate("document.exitPointerLock();window.louisbloxDebug().then(d=>d.store.getState().setMode('menu'))");
  await wait("!!document.querySelector('.menu-action-bar')");
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  assert(await evaluate("getComputedStyle(document.querySelector('.menu-sidebar')).display==='none'"));
  await click('.friends-mobile-toggle');
  assert(await evaluate("document.querySelector('.menu-sidebar').getBoundingClientRect().left===0"));
  await screenshot('menu-friends-mobile'); await click('.friends-drawer-close');
  assert(await evaluate("document.querySelector('.world-browser').scrollWidth<=390"), 'Mobile overflow');
  await click('.menu-action-bar button:nth-child(2)'); await wait("!!document.querySelector('#world-name')");
  await screenshot('menu-create-mobile'); await click('.world-library-close');
  for (const [language, multiplayer, create, shop, collections] of [
    ['fr','MULTIJOUEUR','Créer un monde','Boutique','Collections'],
    ['en','MULTIPLAYER','Create a world','Shop','Collections'],
    ['es','MULTIJUGADOR','Crear un mundo','Tienda','Colecciones'],
  ]) {
    await evaluate(`localStorage.setItem('louisblox-language', '${language}')`);
    await send('Page.reload');
    await wait(`document.documentElement.lang==='${language}' && !!document.querySelector('.menu-action-localized')`);
    assert.equal(await evaluate("document.querySelector('.menu-action-localized').textContent"), multiplayer);
    assert.equal(await evaluate("document.querySelector('.menu-action-bar button:nth-child(2)').getAttribute('aria-label')"), create);
    assert.equal(await evaluate("document.querySelector('.world-entry-actions .royal-menu-link:not(.friends-mobile-toggle)').textContent"), shop);
    await click('.world-entry-actions .royal-menu-link:not(.friends-mobile-toggle)');
    await wait("!!document.querySelector('[data-shop-view=collections]')");
    assert.equal(await evaluate("document.querySelector('[data-shop-view=collections]').textContent"), collections);
    assert(await evaluate("!!document.querySelector('.category-localized').textContent"));
    await screenshot('shop-'+language);
    await click('.boutique-back');
    await screenshot('menu-'+language);
    await click('.menu-action-bar button:nth-child(2)');
    await wait("!!document.querySelector('#world-name')");
    const text = await evaluate("document.querySelector('.create-world-dialog').innerText");
    if (language==='es') assert(!text.includes('Game mode'), 'Spanish world creator still contains English');
    await click('.world-library-close');
  }
  await send('Emulation.setDeviceMetricsOverride', { width:1280, height:800, deviceScaleFactor:1, mobile:false });
  await click('[data-solo-world-mode=christmas]'); await wait("!!document.querySelector('[data-start-mode=christmas]')");
  await click('[data-start-mode=christmas]');
  await wait("!!document.querySelector('[data-christmas-continue]') && !document.querySelector('[data-world-loading]')");
  await sleep(500);
  assert(await evaluate("document.pointerLockElement===null"), 'Santa must release the pointer');
  await send('Runtime.evaluate', {expression:"document.querySelector('#game-canvas canvas').requestPointerLock().catch(()=>{})", userGesture:true, awaitPromise:true});
  await sleep(200);
  assert(await evaluate("document.pointerLockElement===null"), 'Late pointer lock during dialogue must be released');
  const arrival=await evaluate("window.louisbloxDebug().then(d=>({position:d.world.queryFirst(d.Player).get(d.PlayerPosition).toArray(),gifts:d.store.getState().itemCounts.christmas_gift,mission:d.christmasDelivery.useChristmasDeliveryStore.getState().status}))");
  assert.equal(arrival.gifts,10);assert.equal(arrival.mission,'ready');
  await screenshot('christmas-intro-final');
  await click('[data-christmas-continue]');await wait("!document.querySelector('[data-christmas-continue]')");
  const started=await evaluate("window.louisbloxDebug().then(d=>({position:d.world.queryFirst(d.Player).get(d.PlayerPosition).toArray(),mission:d.christmasDelivery.useChristmasDeliveryStore.getState().status,time:d.christmasDelivery.useChristmasDeliveryStore.getState().remainingSeconds}))");
  assert.equal(started.mission,'running');assert(started.time>=299);
  assert(Math.hypot(started.position[0]-arrival.position[0],started.position[2]-arrival.position[2])<.5 && started.position[1]>18, 'Continue teleported off hill');
  await screenshot('christmas-gifts-final');
  await evaluate("window.louisbloxDebug().then(d=>{const p=d.world.queryFirst(d.Player),position={x:-36,y:8.51,z:-20};p.get(d.PlayerBody).value.setTranslation(position,true);p.get(d.PlayerPosition).set(position.x,position.y,position.z);})");
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'e',code:'KeyE',windowsVirtualKeyCode:69});
  await sleep(150);await send('Input.dispatchKeyEvent',{type:'keyUp',key:'e',code:'KeyE',windowsVirtualKeyCode:69});
  await wait("window.louisbloxDebug().then(d=>d.store.getState().itemCounts.christmas_gift===9)");
  await evaluate("window.louisbloxDebug().then(d=>{d.christmasDelivery.useChristmasDeliveryStore.setState({deadline:Date.now()-1});d.christmasDelivery.tickChristmasDelivery();})");
  await wait("!!document.querySelector('.christmas-delivery-counter button')");
  assert.equal(await evaluate("document.querySelector('[data-christmas-timer]').textContent"),'0:00');
  await sleep(150);assert(await evaluate('document.pointerLockElement===null'));await click('.christmas-delivery-counter button');
  await wait("!!document.querySelector('[data-christmas-continue]')");
  assert.equal(await evaluate("window.louisbloxDebug().then(d=>d.store.getState().itemCounts.christmas_gift)"),10);
  // The actual sky shader is rendered at fixed times for visual review.
  await evaluate(`window.skyPreview=null;window.louisbloxDebug().then(d=>{const T=d.Three,source=d.r3f.scene.getObjectByName('natural-sky');const scene=new T.Scene(),mesh=new T.Mesh(source.geometry,source.material.clone());mesh.frustumCulled=false;scene.add(mesh);const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,600);const camera=new T.PerspectiveCamera(70,1000/600,.05,100);window.skyPreview={T,scene,mesh,renderer,camera};})`);
  for(const [label,height,rain] of [['day',.7,0],['sunset',.015,0],['night',-.7,0],['rain',.5,1]]) {
    await evaluate(`(()=>{const p=skyPreview;const sun=p.mesh.material.uniforms.sunDirection.value;sun.set(.8,${height},-.5).normalize();p.mesh.material.uniforms.wetness.value=${rain};p.mesh.material.uniforms.skyTime.value=30;p.camera.lookAt(${label==='night'?'-.8,.5,.5':'.8,.25,-.5'});p.renderer.render(p.scene,p.camera);})()`);
    const sky=await evaluate('skyPreview.renderer.domElement.toDataURL()');await Bun.write('.tmp/sky-'+label+'.png',Buffer.from(sky.split(',')[1],'base64'));
  }
  await click('[data-christmas-exit]');await wait("!!document.querySelector('.menu-action-bar')");
  // Render the actual chunk materials in a controlled scene, without extra game loading or audio.
  const blocks = [], put = (x,y,z,kind) => blocks.push({x,y,z,kind});
  for(let x=-9;x<=9;x++)for(let z=-8;z<=8;z++) {
    put(x,-1,z,BlockKind.Dirt);
    if(x>=1&&x<=6) {put(x,0,z,BlockKind.Sand);put(x,1,z,BlockKind.CalmWater);}
    else {put(x,0,z,BlockKind.Dirt);put(x,1,z,x===0||x===7?BlockKind.Sand:BlockKind.Grass);}
  }
  for(let y=2;y<=5;y++)put(-4,y,0,BlockKind.OakLog);
  oakCrown(-4,5,0,put);
  const setup = `(async()=>{window.preview = await (async()=>{const d=await window.louisbloxDebug(),T=d.Three;const scene=new T.Scene();scene.background=new T.Color('#9bd0e5');scene.add(new T.HemisphereLight('#ffffff','#758469',2));const sun=new T.DirectionalLight('#fff3dc',2.4);sun.position.set(-8,20,10);scene.add(sun);const cam=new T.PerspectiveCamera(45,1000/720,.1,300);cam.position.set(19,17,23);cam.lookAt(0,2,0);const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1000,720);const blocks=${JSON.stringify(blocks)};const index=new Map(blocks.map(b=>[d.voxelKey(b.x,b.y,b.z),b]));const groups=d.buildChunkGeometry(blocks,index);let waterShader;for(const g of groups){scene.add(new T.Mesh(g.geometry,g.material));if(g.material.customProgramCacheKey()==='contained-water-ripples-v1'){const original=g.material.onBeforeCompile;g.material.onBeforeCompile=(s,r)=>{original(s,r);waterShader=s;};}}renderer.render(scene,cam);return {d,T,scene,cam,renderer,groups,waterShader};})();})()`;
  await wait("typeof window.louisbloxDebug==='function'");
  await evaluate(setup);
  const image = await evaluate('preview.renderer.domElement.toDataURL()'); await Bun.write('.tmp/oak-water-preview.png',Buffer.from(image.split(',')[1],'base64'));
  const frames = await evaluate(`(()=>{const p=preview;const before=p.renderer.domElement.toDataURL();p.waterShader.uniforms.waterTime.value+=2;p.renderer.render(p.scene,p.cam);return {animated:before!==p.renderer.domElement.toDataURL(),calls:p.renderer.info.render.calls,triangles:p.renderer.info.render.triangles};})()`);
  assert(frames.animated, 'Water ripples must animate'); console.log('Water preview',frames);
  const ruin = weatheredRuinTemplate('fort',73421);
  await evaluate(`(()=>{const p=preview;for(const child of [...p.scene.children])if(child.isMesh){p.scene.remove(child);child.geometry.dispose();}const blocks=${JSON.stringify(ruin)},index=new Map(blocks.map(b=>[p.d.voxelKey(b.x,b.y,b.z),b]));for(const g of p.d.buildChunkGeometry(blocks,index))p.scene.add(new p.T.Mesh(g.geometry,g.material));const vineBlocks=blocks.filter(b=>b.kind===p.d.BlockKind.JungleVine);const geo=new p.T.BoxGeometry(.74,1,.08),mat=p.d.blockMaterials[p.d.BlockKind.JungleVine];const mesh=new p.T.InstancedMesh(geo,mat,vineBlocks.length),matrix=new p.T.Matrix4();vineBlocks.forEach((b,i)=>{matrix.makeTranslation(b.x,b.y,b.z);mesh.setMatrixAt(i,matrix);});p.scene.add(mesh);p.cam.position.set(68,55,80);p.cam.lookAt(0,17,0);p.renderer.render(p.scene,p.cam);})()`);
  const ruinImage=await evaluate('preview.renderer.domElement.toDataURL()');await Bun.write('.tmp/ruin-preview.png',Buffer.from(ruinImage.split(',')[1],'base64'));
  const concrete = [];
  for(let x=-10;x<=10;x++)for(let z=-10;z<=10;z++)concrete.push({x,y:0,z,kind:BlockKind.ConcreteLightGray});
  const concreteCheck = await evaluate(`(()=>{const p=preview,T=p.T,scene=new T.Scene();scene.background=new T.Color('#000');scene.add(new T.AmbientLight('#fff',1));const blocks=${JSON.stringify(concrete)},index=new Map(blocks.map(b=>[p.d.voxelKey(b.x,b.y,b.z),b]));for(const g of p.d.buildChunkGeometry(blocks,index))scene.add(new T.Mesh(g.geometry,g.material));const camera=new T.OrthographicCamera(-8,8,8,-8,.1,100);camera.position.set(0,20,0);camera.up.set(0,0,-1);camera.lookAt(0,0,0);p.renderer.setSize(512,512);p.renderer.render(scene,camera);const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.drawImage(p.renderer.domElement,0,0);const pixels=ctx.getImageData(32,32,448,448).data;let min=255,max=0;for(let i=0;i<pixels.length;i+=4){min=Math.min(min,pixels[i]);max=Math.max(max,pixels[i]);}return {min,max,image:p.renderer.domElement.toDataURL()};})()`);
  assert(concreteCheck.max-concreteCheck.min<=2, 'Concrete shows texture seams: '+JSON.stringify({min:concreteCheck.min,max:concreteCheck.max}));
  await Bun.write('.tmp/concrete-no-seams.png',Buffer.from(concreteCheck.image.split(',')[1],'base64'));
  assert.equal(errors.length,0,JSON.stringify(errors));
  console.log('PASS: left friends/sidebar, full-card artwork, real world creation, desktop/mobile layouts, FR/EN/ES buttons, Christmas pointer release and hill start, gifts, timer/restart, sky variants, water animation, ruins, seamless concrete; no runtime/shader errors');
} finally { socket.close(); await fetch('http://127.0.0.1:'+debugPort+'/json/close/'+page.id); server.stop(true); }
