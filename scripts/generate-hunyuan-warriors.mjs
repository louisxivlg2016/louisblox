import common from 'tencentcloud-sdk-nodejs-common';
import { mkdir } from 'node:fs/promises';

const { CommonClient } = common;
if (!process.env.AI3D_SECRET_ID || !process.env.AI3D_SECRET_KEY) throw new Error('AI3D_SECRET_ID et AI3D_SECRET_KEY sont requis dans .env');
const client = new CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 180 } },
});
const directory = '.tmp/hunyuan-warriors';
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

for (const name of ['vegeta', 'goku', 'rose']) {
  state[name] ??= {};
  if (!state[name].jobId) {
    const imageBase64 = Buffer.from(await Bun.file(`assets/character-references/${name}.png`).arrayBuffer()).toString('base64');
    const result = await submitWithRetry('SubmitHunyuanTo3DRapidJob', { ImageBase64: imageBase64, ResultFormat: 'GLB', EnablePBR: false });
    state[name] = { jobId: result.JobId, status: 'SUBMITTED' };
    await save();
  }
  console.log(`${name}: génération ${state[name].jobId}`);
  if (state[name].status !== 'DONE') {
    for (let attempt = 0; attempt < 180; attempt += 1) {
      const result = await client.request('QueryHunyuanTo3DRapidJob', { JobId: state[name].jobId });
      if (result.Status === 'DONE') {
        const file = result.ResultFile3Ds?.find((entry) => (entry.Type || '').toUpperCase() === 'GLB') || result.ResultFile3Ds?.[0];
        if (!file?.Url) throw new Error(`Aucun GLB généré pour ${name}`);
        const response = await fetch(file.Url);
        if (!response.ok) throw new Error(`Téléchargement ${response.status}`);
        await Bun.write(`${directory}/${name}-static.glb`, await response.arrayBuffer());
        state[name].status = 'DONE';
        await save();
        break;
      }
      if (result.Status === 'FAIL') throw new Error(result.ErrorMessage || `La génération de ${name} a échoué`);
      if (attempt % 6 === 0) console.log(`${name}: ${result.Status}`);
      await sleep(5000);
    }
    if (state[name].status !== 'DONE') throw new Error(`Délai de génération dépassé pour ${name}`);
  }
  const output = `assets/models/full-${name}.glb`;
  const optimized = Bun.spawnSync({
    cmd: ['bunx', '@gltf-transform/cli', 'optimize', `${directory}/${name}-static.glb`, output, '--texture-compress', 'webp', '--texture-size', '512', '--simplify', 'false', '--no-compress'],
    stdout: 'inherit',
    stderr: 'inherit',
  });
  if (optimized.exitCode !== 0) throw new Error(`Optimisation échouée pour ${name}`);
  state[name].output = output;
  await save();
  console.log(`${name}: prêt ${output}`);
}
