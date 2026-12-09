import common from 'tencentcloud-sdk-nodejs-common';
import { mkdir } from 'node:fs/promises';

const { CommonClient } = common;
if (!process.env.AI3D_SECRET_ID || !process.env.AI3D_SECRET_KEY) throw new Error('AI3D_SECRET_ID et AI3D_SECRET_KEY sont requis dans .env');
const client = new CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 60 } },
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const statePath = '.tmp/hunyuan-halloween/jobs.json';
await mkdir('.tmp/hunyuan-halloween', { recursive: true });
await mkdir('assets/models', { recursive: true });
const state = await Bun.file(statePath).exists() ? await Bun.file(statePath).json() : {};
const assets = [
  { name: 'pumpkin', prompt: 'Match reference: blocky scarecrow, glowing pumpkin head, torn dark clothes, orange belt. Full body T-pose, arms straight sideways, no background or base.' },
  { name: 'witch', prompt: 'Match reference: blocky witch, crooked black hat, purple hair and dress, striped leggings. Full body T-pose, arms straight sideways, no background or base.' },
  { name: 'vampire', prompt: 'Match reference: blocky vampire, pale face, red eyes, black suit, red shirt and cape. Full body T-pose, arms straight sideways, no background or base.' },
  { name: 'mummy', prompt: 'Match reference: blocky mummy, aged beige bandages, green eyes, loose strips. Full body T-pose, arms straight sideways, no background or base.' },
];

async function saveState() {
  await Bun.write(statePath, JSON.stringify(state, null, 2));
}

if (process.argv.includes('--retry')) {
  for (const asset of assets) {
    if (state[asset.name]?.status === 'FAIL') {
      const imageUrl = state[asset.name].imageUrl;
      state[asset.name] = imageUrl ? { imageUrl } : {};
    }
  }
  await saveState();
}

for (const asset of assets) {
  const output = `assets/models/full-${asset.name}.glb`;
  if (await Bun.file(output).exists()) {
    state[asset.name] = { ...state[asset.name], status: 'DONE' };
    await saveState();
    console.log(`${asset.name}: déjà prêt`);
    continue;
  }
  try {
    for (let attempt = 0; attempt < 30 && !state[asset.name]?.jobId; attempt += 1) {
      try {
        const result = await client.request('SubmitHunyuanTo3DRapidJob', { ImageBase64: Buffer.from(await Bun.file(`assets/character-references/${asset.name}.png`).arrayBuffer()).toString('base64'), ResultFormat: 'GLB', EnablePBR: false });
        state[asset.name] = { ...state[asset.name], jobId: result.JobId, status: 'SUBMITTED' };
        await saveState();
        console.log(`${asset.name}: job ${result.JobId}`);
      } catch (error) {
        if (error?.code !== 'RequestLimitExceeded.JobNumExceed' || attempt === 29) throw error;
        await sleep(5000);
      }
    }
    let files;
    for (let attempt = 0; attempt < 180; attempt += 1) {
      const result = await client.request('QueryHunyuanTo3DRapidJob', { JobId: state[asset.name].jobId });
      if (result.Status === 'DONE') {
        files = result.ResultFile3Ds;
        break;
      }
      if (result.Status === 'FAIL') throw new Error(result.ErrorMessage || 'La génération a échoué');
      if (attempt % 6 === 0) console.log(`${asset.name}: ${result.Status}`);
      await sleep(5000);
    }
    if (!files) throw new Error('Délai de génération dépassé');
    const file = files.find((entry) => (entry.Type || '').toUpperCase() === 'GLB') || files[0];
    if (!file?.Url) throw new Error('Aucun fichier GLB dans le résultat');
    const response = await fetch(file.Url);
    if (!response.ok) throw new Error(`Téléchargement ${response.status}`);
    const raw = `.tmp/hunyuan-halloween/${asset.name}-raw.glb`;
    await Bun.write(raw, await response.arrayBuffer());
    state[asset.name].status = 'DOWNLOADED';
    await saveState();
    const result = Bun.spawnSync({
      cmd: ['bunx', '@gltf-transform/cli', 'optimize', raw, output, '--texture-compress', 'webp', '--texture-size', '512', '--simplify-error', '0.004', '--no-compress'],
      stdout: 'inherit',
      stderr: 'inherit',
    });
    if (result.exitCode !== 0) throw new Error('Optimisation du GLB échouée');
    state[asset.name].status = 'DONE';
    await saveState();
    console.log(`${asset.name}: prêt`);
  } catch (error) {
    state[asset.name] = { ...state[asset.name], status: 'FAIL', error: String(error) };
    await saveState();
    console.error(`${asset.name}: ${error}`);
  }
}

const failed = assets.filter((asset) => state[asset.name]?.status !== 'DONE');
console.log(`${assets.length - failed.length}/${assets.length} costumes prêts`);
if (failed.length > 0) process.exitCode = 1;
