import common from 'tencentcloud-sdk-nodejs-common';
import {mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
const folder='.tmp/hunyuan-blue-city-car-20261211';await mkdir(folder,{recursive:true});
const path=folder+'/job.json';let state=await Bun.file(path).exists()?await Bun.file(path).json():{};
const client=new common.CommonClient('hunyuan.intl.tencentcloudapi.com','2023-09-01',{credential:{secretId:process.env.AI3D_SECRET_ID,secretKey:process.env.AI3D_SECRET_KEY},region:'ap-singapore',profile:{httpProfile:{endpoint:'hunyuan.intl.tencentcloudapi.com',reqTimeout:60}}});
const prompt='Complete cobalt-blue four-door city hatchback, chunky voxel style, black tires, silver rims, clear headlights, mirrors, tinted windows, interior seats, full vehicle, isolated, no base, no spoiler';
if(!state.jobId){const {JobId}=await client.request('SubmitHunyuanTo3DRapidJob',{Prompt:prompt,ResultFormat:'GLB',EnablePBR:true});state={jobId:JobId,prompt};await Bun.write(path,JSON.stringify(state,null,2));console.log('Blue city car submitted:',JobId);}
if(!state.complete)for(let i=0;i<180;i++){const r=await client.request('QueryHunyuanTo3DRapidJob',{JobId:state.jobId});if(r.Status==='FAIL')throw Error(r.ErrorMessage);if(r.Status==='DONE'){const url=r.ResultFile3Ds.find(f=>f.Type.toUpperCase()==='GLB').Url;const response=await fetch(url);if(!response.ok)throw Error('Download failed');await Bun.write(folder+'/blue-car-raw.glb',await response.arrayBuffer());execFileSync('bunx',['@gltf-transform/cli','optimize',folder+'/blue-car-raw.glb',folder+'/blue-car.glb','--texture-compress','webp','--texture-size','1024','--simplify-error','0.004','--no-compress'],{stdio:'inherit'});state.complete=true;await Bun.write(path,JSON.stringify(state,null,2));console.log('Blue city car ready');break;}if(i%6===0)console.log('Blue city car:',r.Status);await new Promise(r=>setTimeout(r,5000));}
if(!state.complete)throw Error('Still pending: resume this script');
