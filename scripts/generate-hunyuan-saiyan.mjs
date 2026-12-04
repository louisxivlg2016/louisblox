import common from 'tencentcloud-sdk-nodejs-common';
import { mkdir } from 'node:fs/promises';

const { CommonClient } = common;
if (!process.env.AI3D_SECRET_ID || !process.env.AI3D_SECRET_KEY) throw new Error('AI3D_SECRET_ID et AI3D_SECRET_KEY sont requis dans .env');
const client = new CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 180 } },
});
const directory = process.env.SAIYAN_DIRECTORY ?? '.tmp/hunyuan-saiyan';
const pro = process.env.SAIYAN_PRO === '1';
const statePath = `${directory}/jobs.json`;
await mkdir(directory, { recursive: true });
await mkdir('assets/models', { recursive: true });
const state = await Bun.file(statePath).exists() ? await Bun.file(statePath).json() : {};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const save = () => Bun.write(statePath, JSON.stringify(state, null, 2));

async function submitWithRetry(action, params) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      return await client.request(action, params);
    } catch (error) {
      if (error.code !== 'RequestLimitExceeded.JobNumExceed' || attempt === 59) throw error;
      console.log('Un autre job Hunyuan est actif, nouvelle tentative dans 10 secondes.');
      await sleep(10000);
    }
  }
  throw new Error('Impossible de créer le job Hunyuan');
}

if (!state.generation?.jobId) {
  const imageBase64 = Buffer.from(await Bun.file('assets/character-references/saiyan.png').arrayBuffer()).toString('base64');
  const result = await submitWithRetry(pro ? 'SubmitHunyuanTo3DProJob' : 'SubmitHunyuanTo3DRapidJob', pro ? {
    Model: '3.0',
    GenerateType: 'LowPoly',
    ImageBase64: imageBase64,
    FaceCount: 12000,
    EnablePBR: false,
  } : { ImageBase64: imageBase64, ResultFormat: 'GLB', EnablePBR: false });
  state.generation = { jobId: result.JobId, status: 'SUBMITTED' };
  await save();
}
console.log(`Guerrier doré: génération ${state.generation.jobId}`);
if (state.generation.status !== 'DONE') {
  for (let attempt = 0; attempt < 180; attempt += 1) {
    const result = await client.request(pro ? 'QueryHunyuanTo3DProJob' : 'QueryHunyuanTo3DRapidJob', { JobId: state.generation.jobId });
    if (result.Status === 'DONE') {
      const file = result.ResultFile3Ds?.find((entry) => (entry.Type || '').toUpperCase() === 'GLB') || result.ResultFile3Ds?.[0];
      if (!file?.Url) throw new Error('Aucun GLB généré');
      const response = await fetch(file.Url);
      if (!response.ok) throw new Error(`Téléchargement ${response.status}`);
      await Bun.write(`${directory}/saiyan-static.glb`, await response.arrayBuffer());
      state.generation = { ...state.generation, status: 'DONE' };
      await save();
      break;
    }
    if (result.Status === 'FAIL') throw new Error(result.ErrorMessage || 'La génération a échoué');
    if (attempt % 6 === 0) console.log(`Génération: ${result.Status}`);
    await sleep(5000);
  }
  if (state.generation.status !== 'DONE') throw new Error('Délai de génération dépassé');
}
const output = 'assets/models/full-saiyan.glb';
const optimized = Bun.spawnSync({
  cmd: ['bunx', '@gltf-transform/cli', 'optimize', `${directory}/saiyan-static.glb`, output, '--texture-compress', 'webp', '--texture-size', '512', '--simplify', 'false', '--no-compress'],
  stdout: 'inherit',
  stderr: 'inherit',
});
if (optimized.exitCode !== 0) throw new Error('Optimisation échouée');
state.generation.output = output;
await save();
console.log(`Guerrier doré prêt: ${output}`);
