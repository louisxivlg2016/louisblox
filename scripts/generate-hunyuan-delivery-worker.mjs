import common from 'tencentcloud-sdk-nodejs-common';
import { mkdir } from 'node:fs/promises';

const { CommonClient } = common;
if (!process.env.AI3D_SECRET_ID || !process.env.AI3D_SECRET_KEY) throw new Error('AI3D_SECRET_ID et AI3D_SECRET_KEY sont requis dans .env');
const client = new CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 60 } },
});
const directory = '.tmp/hunyuan-delivery-worker';
const statePath = `${directory}/job.json`;
await mkdir(directory, { recursive: true });
const state = await Bun.file(statePath).exists() ? await Bun.file(statePath).json() : {};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let jobId = process.env.RESUME || (process.env.NEW ? null : state.jobId);
const imageBase64 = process.env.DELIVERY_IMAGE_FILE ? Buffer.from(await Bun.file(process.env.DELIVERY_IMAGE_FILE).arrayBuffer()).toString('base64') : null;
const pro = Boolean(process.env.DELIVERY_PRO);
if (!jobId) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const submitted = await client.request(pro ? 'SubmitHunyuanTo3DProJob' : 'SubmitHunyuanTo3DRapidJob', pro ? {
        Model: '3.0',
        GenerateType: 'LowPoly',
        ...(imageBase64 ? { ImageBase64: imageBase64 } : { ImageUrl: process.env.DELIVERY_IMAGE_URL }),
        FaceCount: 8000,
        EnablePBR: false,
      } : {
        ...(imageBase64 ? { ImageBase64: imageBase64 } : process.env.DELIVERY_IMAGE_URL ? { ImageUrl: process.env.DELIVERY_IMAGE_URL } : { Prompt: 'Voxel delivery worker from the reference, red-yellow cap and uniform, dark delivery backpack, dark pants, full body head to toe, T-pose with arms straight out to the sides, one face.' }),
        ResultFormat: 'GLB',
        EnablePBR: false,
      });
      jobId = submitted.JobId;
      break;
    } catch (error) {
      if (error.code !== 'RequestLimitExceeded.JobNumExceed' || attempt === 59) throw error;
      await sleep(10000);
    }
  }
}
if (!jobId) throw new Error('Aucun job Hunyuan créé');
await Bun.write(statePath, JSON.stringify({ jobId }));
console.log(`Livreur: job ${jobId}`);
let files;
for (let attempt = 0; attempt < 120; attempt += 1) {
  const result = await client.request(pro ? 'QueryHunyuanTo3DProJob' : 'QueryHunyuanTo3DRapidJob', { JobId: jobId });
  if (result.Status === 'DONE') { files = result.ResultFile3Ds; break; }
  if (result.Status === 'FAIL') throw new Error(result.ErrorMessage || 'Génération refusée');
  if (attempt % 6 === 0) console.log(`Livreur: ${result.Status}`);
  await sleep(5000);
}
if (!files) throw new Error('Délai de génération dépassé');
const file = files.find((entry) => (entry.Type || '').toUpperCase() === 'GLB') || files[0];
if (!file?.Url) throw new Error('Aucun GLB généré');
const response = await fetch(file.Url);
if (!response.ok) throw new Error(`Téléchargement ${response.status}`);
const raw = `${directory}/delivery-worker-raw.glb`;
await Bun.write(raw, await response.arrayBuffer());
const output = 'assets/models/full-delivery.glb';
const optimized = Bun.spawnSync({ cmd: ['bunx', '@gltf-transform/cli', 'optimize', raw, output, '--texture-compress', 'webp', '--texture-size', '256', '--simplify-error', '0.005', '--no-compress'], stdout: 'inherit', stderr: 'inherit' });
if (optimized.exitCode !== 0) throw new Error('Optimisation échouée');
await Bun.write(statePath, JSON.stringify({ jobId, status: 'DONE', output }));
console.log(`Livreur prêt: ${output}`);
