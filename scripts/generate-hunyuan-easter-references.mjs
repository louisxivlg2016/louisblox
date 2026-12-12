// bun scripts/generate-hunyuan-easter-references.mjs <rabbit.png> <egg.png> <work-directory>
// Submit the supplied images unchanged. Persist jobs so restarting never spends
// another generation credit for an already submitted reference.
import common from 'tencentcloud-sdk-nodejs-common';
import { mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const [bunny, egg, folder] = process.argv.slice(2);
if (!bunny || !egg || !folder) throw Error('Usage: bun scripts/generate-hunyuan-easter-references.mjs <rabbit.png> <egg.png> <work-directory>');
if (!process.env.AI3D_SECRET_ID || !process.env.AI3D_SECRET_KEY) throw Error('Hunyuan credentials missing from .env');
await mkdir(folder, { recursive: true });
const statePath = `${folder}/jobs.json`;
const state = await Bun.file(statePath).exists() ? await Bun.file(statePath).json() : {};
const save = () => Bun.write(statePath, JSON.stringify(state, null, 2));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const client = new common.CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 60 } },
});

for (const [name, image] of [['bunny', bunny], ['egg-costume', egg]]) {
  const bytes = Buffer.from(await Bun.file(image).arrayBuffer());
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (state[name] && state[name].sha256 !== sha256) throw Error(`${name}: different reference; use a new work directory`);
  if (state[name]?.complete) { console.log(`${name}: already complete`); continue; }
  if (!state[name]?.jobId) {
    await Bun.write(`${folder}/${name}-reference.png`, bytes);
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        const result = await client.request('SubmitHunyuanTo3DRapidJob', { ImageBase64: bytes.toString('base64'), ResultFormat: 'GLB', EnablePBR: true });
        if (!result.JobId) throw Error('Missing job ID');
        state[name] = { jobId: result.JobId, reference: image, sha256, submittedAt: new Date().toISOString() };
        await save();
        console.log(`${name}: submitted ${result.JobId}`);
        break;
      } catch (error) {
        if (error.code !== 'RequestLimitExceeded.JobNumExceed' || attempt === 59) throw error;
        console.log(`${name}: waiting for the current Hunyuan job`);
        await sleep(10000);
      }
    }
  }
  const raw = `${folder}/${name}-raw.glb`, output = `${folder}/${name}.glb`;
  if (!await Bun.file(raw).exists()) {
    for (let attempt = 0; attempt < 180; attempt++) {
      const result = await client.request('QueryHunyuanTo3DRapidJob', { JobId: state[name].jobId });
      if (result.Status === 'FAIL') throw Error(`${name}: ${result.ErrorMessage}`);
      if (result.Status === 'DONE') {
        const url = result.ResultFile3Ds?.find(file => file.Type?.toUpperCase() === 'GLB')?.Url;
        if (!url) throw Error(`${name}: missing GLB`);
        const response = await fetch(url);
        if (!response.ok) throw Error(`${name}: download failed (${response.status})`);
        await Bun.write(raw, await response.arrayBuffer());
        break;
      }
      if (attempt % 6 === 0) console.log(`${name}: ${result.Status}`);
      await sleep(5000);
    }
  }
  if (!await Bun.file(raw).exists()) throw Error(`${name}: still pending; resume this command`);
  execFileSync('bunx', ['@gltf-transform/cli', 'optimize', raw, output, '--texture-compress', 'webp', '--texture-size', '1024', '--simplify-error', '0.004', '--no-compress'], { stdio: 'inherit' });
  state[name] = { ...state[name], output, complete: true, completedAt: new Date().toISOString() };
  await save();
  console.log(`${name}: generated and optimized`);
}
