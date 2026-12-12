import common from 'tencentcloud-sdk-nodejs-common';
import { execFileSync } from 'node:child_process';

const { CommonClient } = common;
const client = new CommonClient('hunyuan.intl.tencentcloudapi.com', '2023-09-01', {
  credential: { secretId: process.env.AI3D_SECRET_ID, secretKey: process.env.AI3D_SECRET_KEY },
  region: 'ap-singapore',
  profile: { httpProfile: { endpoint: 'hunyuan.intl.tencentcloudapi.com', reqTimeout: 60 } },
});
const assets = [
  ['christmas-gift', 'red voxel gift cube with golden ribbon and two large golden bow loops, pixel-art game prop, centered, no background'],
  ['easter-egg', 'pastel pixelated Easter egg with purple yellow cyan and pink square patterns, complete egg shape, game prop, no background'],
  ['full-bunny', 'full body blocky white rabbit wearing a light blue suit and pink bow tie, long ears, hands and feet visible, in T-pose, no background'],
  ['full-egg-costume', 'full body smiling boy wearing a pastel Easter egg costume with his face visible, purple trousers and pink bow tie, in T-pose, no background'],
];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
for (const [name, Prompt] of assets) {
  console.log(`Generating ${name}...`);
  const { JobId } = await client.request('SubmitHunyuanTo3DRapidJob', { Prompt, ResultFormat: 'GLB', EnablePBR: true });
  let files;
  for (;;) {
    const result = await client.request('QueryHunyuanTo3DRapidJob', { JobId });
    if (result.Status === 'DONE') {
      files = result.ResultFile3Ds;
      break;
    }
    if (result.Status === 'FAIL') throw new Error(result.ErrorMessage);
    await sleep(5000);
  }
  const url = (files.find((file) => (file.Type || '').toUpperCase() === 'GLB') || files[0]).Url;
  const raw = `.tmp/${name}-raw.glb`;
  await Bun.write(raw, await (await fetch(url)).arrayBuffer());
  execFileSync('bunx', ['@gltf-transform/cli', 'optimize', raw, `assets/models/${name}.glb`, '--texture-compress', 'webp', '--texture-size', '512', '--simplify-error', '0.006', '--no-compress'], { stdio: 'inherit' });
  console.log(`Saved assets/models/${name}.glb`);
}
