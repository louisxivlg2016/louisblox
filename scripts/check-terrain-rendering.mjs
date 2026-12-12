// Start an isolated Chromium with --mute-audio --remote-debugging-port=9223.
// Usage: bun scripts/check-terrain-rendering.mjs .tmp/terrain-fix-build
const dir=process.argv[2]||'.tmp/terrain-fix-build';
const server=Bun.serve({hostname:'127.0.0.1',port:5185,async fetch(req){const p=decodeURIComponent(new URL(req.url).pathname);if(p.split('/').includes('..'))return new Response('',{status:400});const file=Bun.file(dir+(p==='/'?'/index.html':p));return await file.exists()?new Response(file):new Response('',{status:404})}});
const page=await(await fetch('http://127.0.0.1:9223/json/new?http://127.0.0.1:5185/',{method:'PUT'})).json();
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const queue=new Map(),errors=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error'&&/shader|WebGLProgram/i.test(JSON.stringify(m.params.args)))errors.push(m.params.args);const q=queue.get(m.id);if(q){clearTimeout(q.timer);queue.delete(m.id);m.error?q.reject(m.error):q.resolve(m.result)}};
const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{queue.delete(key);reject(Error('CDP timeout: '+method))},60000);queue.set(key,{resolve,reject,timer});ws.send(JSON.stringify({id:key,method,params}))});
const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
const wait=async(s)=>{for(let i=0;i<600;i++){if(await ev(s).catch(()=>false))return;await Bun.sleep(100)}throw Error('Timeout '+s)};

const shot=async(name)=>{const r=await send('Page.captureScreenshot',{format:'png'});await Bun.write('.tmp/'+name+'.png',Buffer.from(r.data,'base64'))};
try {
await send('Runtime.enable');await send('Log.enable');
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await wait("typeof window.louisbloxDebug==='function'&&!!document.querySelector('[data-solo-world-mode=creative]')");
await ev("localStorage.setItem('louisblox-language','fr')");await send('Page.reload');await Bun.sleep(700);await wait("!!document.querySelector('.city-card-cropped')");
await ev("document.querySelector('.city-card-cropped').scrollIntoView({block:'center'})");await Bun.sleep(250);await shot('city-cards-filled');
console.log('City cards',await ev("[...document.querySelectorAll('.city-card-cropped')].map(b=>({svg:!!b.querySelector('svg'),width:b.clientWidth,artWidth:b.querySelector('svg').getBoundingClientRect().width,label:b.querySelector('.world-card-label').textContent}))"));
await ev("document.querySelector('[data-solo-world-mode=creative]').click()");await wait("!!document.querySelector('[data-start-mode=creative]')");await ev("document.querySelector('[data-start-mode=creative]').click()");
await wait("window.louisbloxDebug().then(d=>d.store.getState().mode==='play'&&!!d.world.queryFirst(d.Player)?.get(d.PlayerBody)?.value)");
await ev("window.louisbloxDebug().then(d=>{window.d=d;document.exitPointerLock();d.store.setState({cameraMode:'third'});})");
await Bun.sleep(1500);
console.log('Grass render',await ev(`(()=>{
  const T=d.Three, renderer=new T.WebGLRenderer({antialias:false});renderer.setSize(256,256);
  const target=new T.WebGLRenderTarget(256,256),scene=new T.Scene();scene.add(new T.AmbientLight(0xffffff,2));
  const b={x:0,y:0,z:0,kind:d.BlockKind.Grass}, geo=d.buildChunkGeometry([b],new Map([[d.voxelKey(0,0,0),b]]));
  for(const part of geo)scene.add(new T.Mesh(part.geometry,part.material));
  const camera=new T.OrthographicCamera(-.6,.6,.6,-.6,.1,10),results=[];
  for(const [x,z] of [[3,0],[-3,0],[0,3],[0,-3]]) {
    camera.position.set(x,0,z);camera.lookAt(0,0,0);renderer.setRenderTarget(target);renderer.render(scene,camera);
    const pixel=new Uint8Array(4),sample=y=>{renderer.readRenderTargetPixels(target,128,y,1,1,pixel);return [...pixel]};
    const top=sample(220),bottom=sample(35);results.push({top,bottom});
    if(top[1]<=top[0]||bottom[1]>=bottom[0])throw Error('Grass UV inverted '+JSON.stringify(results));
  }
  for(const part of geo)part.geometry.dispose();target.dispose();renderer.dispose();return results;
})()`));
console.log('Sky translation',await ev(`(()=>{
  const T=d.Three, original=d.r3f.scene.getObjectByName('natural-sky'),material=original.material.clone();
  material.uniforms.skyTime.value=42;material.uniforms.wetness.value=0;material.uniforms.sunDirection.value.set(0,-1,-.5).normalize();
  const renderer=new T.WebGLRenderer(), target=new T.WebGLRenderTarget(256,256),scene=new T.Scene(),mesh=new T.Mesh(original.geometry,material);
  mesh.frustumCulled=false;scene.add(mesh);renderer.setSize(256,256);renderer.setRenderTarget(target);
  const camera=new T.PerspectiveCamera(65,1,.1,10000),a=new Uint8Array(256*256*4),b=new Uint8Array(a.length);
  camera.position.set(0,0,0);camera.lookAt(.4,.5,-1);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,256,256,a);
  camera.position.set(1342,61,-1146);camera.lookAt(1342.4,61.5,-1147);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,256,256,b);
  let max=0,differences=0;for(let i=0;i<a.length;i++){max=Math.max(max,Math.abs(a[i]-b[i]));if(Math.abs(a[i]-b[i])>1)differences++;}
  if(differences>0)throw Error('Sky moves with camera translation '+differences+' '+max);
  target.dispose();renderer.dispose();material.dispose();return {differentChannels:differences,maxDifference:max};
})()`));
for(const night of [false,true]) {
  const preview=await ev(`(()=>{
    const T=d.Three, original=d.r3f.scene.getObjectByName('natural-sky'),material=original.material.clone();
    material.uniforms.skyTime.value=42;material.uniforms.wetness.value=0;
    material.uniforms.sunDirection.value.set(.3,${night?-0.6:0.6},${night?0.5:-0.5}).normalize();
    const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});renderer.setSize(960,640);
    const scene=new T.Scene(),mesh=new T.Mesh(original.geometry,material);mesh.frustumCulled=false;scene.add(mesh);
    const camera=new T.PerspectiveCamera(65,1.5,.1,10000);camera.lookAt(${night?-.3:.3},.5,-.8);renderer.render(scene,camera);
    const url=renderer.domElement.toDataURL('image/png');renderer.dispose();material.dispose();return url;
  })()`);
  await Bun.write('.tmp/sky-'+(night?'night':'afternoon')+'.png',Buffer.from(preview.split(',')[1],'base64'));
}
await ev(`(()=>{
  const save={version:5,generation:0,seed:73421,gameplayMode:'creative',template:'nature',player:{x:1349,y:42,z:-1116,yaw:0,pitch:0,flying:true},selected:'hand',apples:0,elapsed:0,edits:[]};
  d.loadLevel(d.world,0,save);d.store.setState({mode:'play',cameraMode:'first'});
})()`);
await wait("!!d.world.queryFirst(d.Player)?.get(d.PlayerBody)?.value");
await ev("(()=>{const p=d.world.queryFirst(d.Player);p.set(d.PlayerState,{flying:true,yaw:0,pitch:-.45});p.get(d.PlayerBody).value.setTranslation({x:1349,y:42,z:-1116},true);p.get(d.PlayerPosition).set(1349,42,-1116);for(let x=82;x<=86;x++)for(let z=-74;z<=-70;z++)d.loadChunk(d.world,x,z)})()");
await Bun.sleep(1500);await shot('fortress-terrain-closed');
console.log('Browser crater',await ev(`(()=>{
  for(let depth=0;depth<9;depth+=2)d.explodeVoxels(d.world,1344,12-depth,-1142,1.35);
  const blocks=d.getBlockIndex(d.world),p={x:1344,y:13,z:-1142};
  for(let t=0;t<180;t++)d.moveVoxelCharacter(blocks,p,{x:0,y:-.2,z:0},false);
  if(p.y<1)throw Error('Fell through fortress '+p.y);return {feetY:p.y,blocks:blocks.size};
})()`));
console.log('Runtime errors',errors);if(errors.length)throw Error('Browser exceptions');
} finally {ws.close();await fetch('http://127.0.0.1:9223/json/close/'+page.id);server.stop(true)}
