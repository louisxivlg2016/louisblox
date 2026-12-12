// Use only an isolated, muted Chromium test profile (see docs/performance.md).
import { mkdir } from 'node:fs/promises';
const dir=process.argv[2]||'.tmp/perf-build', label=process.argv[3]||'measurement', scenarioMode=process.argv[4]||'nature';
if(!/^[a-zA-Z0-9_-]+$/.test(label))throw Error('Invalid measurement label');
await mkdir('.tmp/performance',{recursive:true});
const server=Bun.serve({hostname:'127.0.0.1',port:5185,async fetch(req){const p=decodeURIComponent(new URL(req.url).pathname);if(p.split('/').includes('..'))return new Response('',{status:400});const file=Bun.file(dir+(p==='/'?'/index.html':p));return await file.exists()?new Response(file):new Response('',{status:404})}});
const page=await(await fetch('http://127.0.0.1:9222/json/new?http://127.0.0.1:5185/',{method:'PUT'})).json();
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const queue=new Map(),errors=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);const q=queue.get(m.id);if(q){clearTimeout(q.timer);queue.delete(m.id);m.error?q.reject(m.error):q.resolve(m.result)}};
const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;const timer=setTimeout(()=>{queue.delete(key);reject(Error('CDP timeout: '+method))},60000);queue.set(key,{resolve,reject,timer});ws.send(JSON.stringify({id:key,method,params}))});
const ev=async(expression)=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
const wait=async(s)=>{for(let i=0;i<600;i++){if(await ev(s).catch(()=>false))return;await Bun.sleep(100)}throw Error('Timeout '+s)};
try{
await send('Runtime.enable');await send('Page.addScriptToEvaluateOnNewDocument',{source: `crypto.randomUUID=()=> '11111111-1111-4111-8111-111111111111'; let randomSeed=12345;Math.random=()=>((randomSeed=Math.imul(randomSeed,1664525)+1013904223>>>0)/4294967296);`});await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await wait("typeof window.louisbloxDebug==='function'&&!!document.querySelector('[data-solo-world-mode=creative]')");
await ev("localStorage.clear()");await send('Page.reload');await Bun.sleep(1000);await wait("typeof window.louisbloxDebug==='function'&&!!document.querySelector('[data-solo-world-mode=creative]')");
const start=performance.now();await ev("document.querySelector('[data-solo-world-mode=creative]').click()");await wait("!!document.querySelector('[data-start-mode=creative]')");await ev("document.querySelector('[data-start-mode=creative]').click()");
await wait("window.louisbloxDebug().then(d=>d.store.getState().mode==='play'&&!!d.world.queryFirst(d.Player)?.get(d.PlayerBody)?.value)");
await ev("window.louisbloxDebug().then(d=>{window.d=d;d.store.setState({cameraMode:'third'});})");
if(scenarioMode==='city'){await ev("d.store.getState().regenerate('creative','perf-city','city-modern');d.store.setState({mode:'play',cameraMode:'third'})");await Bun.sleep(3000)}
console.log('Started',label,Math.round(performance.now()-start));const readyMs=performance.now()-start;await Bun.sleep(10000);
console.log('GPU',await ev("(()=>{const g=d.gl.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER)})()"));
const loading=await ev("performance.getEntriesByType('resource').filter(r=>r.initiatorType==='script').map(r=>({url:r.name.split('/').pop(),bytes:r.decodedBodySize,ms:r.duration}))");
const out={label,scenarioMode,readyMs,loading,scenarios:[],errors};
for(const scenario of ['idle','travel','look']){
if(scenario==='travel')await ev("(()=>{const p=d.world.queryFirst(d.Player);p.set(d.PlayerState,{flying:true});window.travel=setInterval(()=>{const p=d.world.queryFirst(d.Player),v=p.get(d.PlayerPosition);p.get(d.PlayerBody).value.setTranslation({x:v.x+1,y:32,z:v.z},true);p.get(d.PlayerPosition).set(v.x+1,32,v.z)},100)})()");
if(scenario==='look')await ev("window.look=setInterval(()=>{const p=d.world.queryFirst(d.Player),s=p.get(d.PlayerState);p.set(d.PlayerState,{yaw:s.yaw+.03,pitch:Math.sin(performance.now()/1000)*.4})},16)");
await send('Profiler.enable');await send('Profiler.setSamplingInterval',{interval:1000});await send('Profiler.start');
const metrics=await ev(`new Promise(resolve=>{const frames=[],calls=[],triangles=[];let last=performance.now(),start=last;function sample(now){frames.push(now-last);last=now;calls.push(d.gl.info.render.calls);triangles.push(d.gl.info.render.triangles);if(now-start<10000)return requestAnimationFrame(sample);frames.sort((a,b)=>a-b);let meshes=0,verts=0;const geoms=new Set();d.r3f.scene.traverse(o=>{if(o.isMesh){meshes++;if(!geoms.has(o.geometry)){geoms.add(o.geometry);verts+=o.geometry.attributes.position?.count||0}}});resolve({fps:frames.length*1000/(now-start),p50:frames[Math.floor(frames.length*.5)],p95:frames[Math.floor(frames.length*.95)],p99:frames[Math.floor(frames.length*.99)],over50:frames.filter(x=>x>50).length,calls:Math.round(calls.reduce((a,b)=>a+b)/calls.length),triangles:Math.round(triangles.reduce((a,b)=>a+b)/triangles.length),meshes,vertices:verts,heap:performance.memory?.usedJSHeapSize,renderer:d.gl.info.memory,dpr:d.gl.getPixelRatio(),seed:d.getWorldSeed(d.world),programs:d.gl.info.programs.length,lights:(()=>{let n=0;d.r3f.scene.traverseVisible(o=>{if(o.isLight)n++});return n})(),blocks:d.getBlockIndex(d.world).size,chunks:d.world.query(d.Chunk).length})}requestAnimationFrame(sample)})`);
const {profile}=await send('Profiler.stop');await Bun.write(`.tmp/performance/${label}-${scenario}.cpuprofile`,JSON.stringify(profile));
const times=new Map(),nodes=new Map(profile.nodes.map(n=>[n.id,n]));profile.samples.forEach((n,i)=>{const f=nodes.get(n).callFrame;const key=f.functionName||f.url.split('/').pop()+':'+f.lineNumber;times.set(key,(times.get(key)||0)+profile.timeDeltas[i]/1000)});
const top=[...times].sort((a,b)=>b[1]-a[1]).slice(0,30);out.scenarios.push({scenario,...metrics,top});console.log(scenario,JSON.stringify(metrics),JSON.stringify(top.slice(0,18)));
await ev("clearInterval(window.travel);clearInterval(window.look)");
}
await Bun.write(`.tmp/performance/${label}.json`,JSON.stringify(out,null,2));console.log('ERRORS',errors);if(errors.length)throw Error('Browser runtime exceptions');
}finally{ws.close();await fetch('http://127.0.0.1:9222/json/close/'+page.id);server.stop(true)}
