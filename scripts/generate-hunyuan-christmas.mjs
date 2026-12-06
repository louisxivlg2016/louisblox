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
const statePath = '.tmp/hunyuan-christmas/jobs.json';
await mkdir('.tmp/hunyuan-christmas', { recursive: true });
const state = await Bun.file(statePath).exists() ? await Bun.file(statePath).json() : {};
const assets = [
  { name: 'snowman', prompt: 'Full body low-poly voxel snowman game avatar, white cube head and body, black top hat, red scarf, orange carrot nose, black buttons, brown boots, complete humanoid character with two arms and two legs, upright T pose with arms straight out to the sides, clear blocky silhouette, no background, no stand, no text' },
  { name: 'elf', prompt: 'Full body small low-poly voxel Christmas elf game avatar, green tunic, red collar and cuffs, red and white striped leggings, red shoes, green pointed hat with red band and gold bell, pointed ears, complete human character with head, torso, two arms and two legs, upright T pose with arms straight out to the sides, clear blocky silhouette, no background, no stand, no text' },
  { name: 'reindeer', prompt: 'Full body low-poly voxel reindeer game avatar, brown fur, large dark branching antlers, red nose, cream chest and muzzle, red collar with gold bell, complete animal with four legs, clear blocky silhouette, no background, no stand, no text' },
  { name: 'santa', prompt: 'Full body low-poly voxel Santa Claus game avatar, red coat and pants with white trim, long white beard, red Santa hat with white pompom, black belt with gold buckle, black boots, complete human character with head, torso, two arms and two legs, upright T pose with arms straight out to the sides, clear blocky silhouette, no background, no stand, no text' },
  { name: 'sleigh', prompt: 'Low-poly voxel Santa sleigh with a brown reindeer pulling it, red sleigh body with ornate gold trim and curved gold runners, Santa Claus seated inside with red suit and long white beard, complete blocky sleigh and reindeer, no background, no stand, no text' },
];

async function saveState() {
  await Bun.write(statePath, JSON.stringify(state, null, 2));
}

for (const asset of assets) {
  const output = `assets/models/full-${asset.name}.glb`;
  if (await Bun.file(output).exists()) {
    console.log(`${asset.name}: déjà prêt`);
    continue;
  }
  try {
    if (!state[asset.name]?.jobId) {
      const result = await client.request('SubmitHunyuanTo3DRapidJob', { Prompt: asset.prompt, ResultFormat: 'GLB', EnablePBR: false });
      state[asset.name] = { jobId: result.JobId, status: 'SUBMITTED' };
      await saveState();
      console.log(`${asset.name}: job ${result.JobId}`);
    }
    let files;
    for (let attempt = 0; attempt < 120; attempt += 1) {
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
    const raw = `.tmp/hunyuan-christmas/${asset.name}-raw.glb`;
    await Bun.write(raw, await response.arrayBuffer());
    state[asset.name].status = 'DOWNLOADED';
    await saveState();
    const result = Bun.spawnSync({
      cmd: ['bunx', '@gltf-transform/cli', 'optimize', raw, output, '--texture-compress', 'webp', '--texture-size', '256', '--simplify-error', '0.005', '--no-compress'],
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
if (failed.length > 0) process.exitCode = 1;
