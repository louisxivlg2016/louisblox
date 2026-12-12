// Hand-built meshes from the user's Easter references. No generative service.
// Run: bun scripts/generate-easter-voxel-costumes.mjs
import { Box3, BoxGeometry, Color, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';

globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) { blob.arrayBuffer().then(result => { this.result = result; this.onloadend?.(); }); }
  readAsDataURL(blob) { blob.arrayBuffer().then(result => { this.result = `data:${blob.type};base64,${Buffer.from(result).toString('base64')}`; this.onloadend?.(); }); }
};

const palette = {
  cream: '#eee9d9', white: '#fff8e9', pink: '#e9a6b8', pinkDark: '#ce879d',
  blue: '#8ebdce', blueDark: '#6998ad', mint: '#9bc8be', lavender: '#bba8d4',
  yellow: '#f4e39a', skin: '#edbd98', hair: '#68432c', purple: '#8981b0',
};
const material = new MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0 });
const geometryBuckets = new WeakMap();
let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

function part(parent, name, x = 0, y = 0, z = 0) {
  const group = new Group(); group.name = name; group.position.set(x, y, z); parent.add(group);
  geometryBuckets.set(group, []); return group;
}

function box(parent, position, size, color, { texture = .035, pixel = .065, rotation = 0 } = {}) {
  const segments = size.map(v => Math.max(1, Math.round(v / pixel)));
  const geometry = new BoxGeometry(...size, ...segments).toNonIndexed();
  const base = new Color(palette[color] ?? color), colors = [];
  // Each pair of triangles gets one flat pastel texel, with subtle cloth/fur variation.
  for (let vertex = 0; vertex < geometry.attributes.position.count; vertex += 6) {
    const tint = base.clone().multiplyScalar(1 + (random() - .5) * texture * 2);
    for (let i = 0; i < 6; i++) colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.rotateZ(rotation); geometry.translate(...position);
  geometryBuckets.get(parent).push(geometry);
}

function bow(parent, x, y, z, scale = 1) {
  box(parent, [x - .09 * scale, y, z], [.13 * scale, .15 * scale, .07 * scale], 'pink', { rotation: -.12 });
  box(parent, [x + .09 * scale, y, z], [.13 * scale, .15 * scale, .07 * scale], 'pink', { rotation: .12 });
  box(parent, [x - .075 * scale, y, z + .04 * scale], [.07 * scale, .07 * scale, .018 * scale], 'pinkDark');
  box(parent, [x + .075 * scale, y, z + .04 * scale], [.07 * scale, .07 * scale, .018 * scale], 'pinkDark');
  box(parent, [x, y, z + .032 * scale], [.085 * scale, .09 * scale, .085 * scale], 'pink');
}

function legs(root, kind, hip, knee, spread) {
  for (const side of [-1, 1]) {
    const name = side < 0 ? 'left' : 'right';
    const upper = part(root, `${name}-leg`, side * spread, hip);
    const lower = part(upper, `${name}-knee`, 0, knee - hip);
    const trouser = kind === 'bunny' ? 'mint' : 'purple';
    box(upper, [0, -(hip - knee) / 2, 0], [.205, hip - knee + .025, .235], trouser);
    box(lower, [0, (.15 - knee) / 2, 0], [.205, knee - .15 + .025, .235], trouser);
    box(lower, [0, .16 - knee, .006], [.224, .065, .25], kind === 'bunny' ? '#acd3cd' : '#afa6ca');
    if (kind === 'bunny') {
      box(lower, [0, .035 - knee, .065], [.265, .07, .36], '#b68d59');
      box(lower, [0, .10 - knee, .08], [.232, .10, .29], 'cream');
      for (const toe of [-1, 1]) box(lower, [toe * .058, .079 - knee, .228], [.038, .044, .012], '#edb9bc');
      box(lower, [0, .153 - knee, .026], [.24, .025, .055], '#c9a873');
    } else {
      box(lower, [0, .03 - knee, .055], [.245, .06, .33], '#eee9df');
      box(lower, [0, .10 - knee, .045], [.23, .08, .30], '#977257');
      box(lower, [0, .09 - knee, .174], [.23, .07, .055], '#f0e8dc');
      box(lower, [0, .145 - knee, .07], [.11, .018, .035], '#eee9df');
    }
  }
}

function rabbit() {
  const root = new Group();
  const body = part(root, 'body');
  legs(root, 'bunny', .80, .43, .135);
  box(body, [0, 1.055, 0], [.46, .51, .29], 'blue');
  box(body, [0, 1.15, .151], [.18, .28, .022], 'white');
  // Stepped V-shaped waistcoat opening and raised lapels.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) box(body, [side * (.115 - i * .019), 1.26 - i * .055, .175], [.055, .06, .025], i % 2 ? 'blue' : '#a4cddd');
    box(body, [side * .125, .85, .16], [.20, .12, .045], 'blue');
    box(body, [side * .153, .95, .17], [.105, .018, .015], 'blueDark');
  }
  for (let i = 0; i < 3; i++) box(body, [0, 1.035 - i * .072, .183], [.035, .038, .018], '#e3c66f', { texture: .01 });
  box(body, [0, 1.31, 0], [.19, .12, .19], 'cream');
  bow(body, 0, 1.235, .22, 1.05);
  // Tail is a small stepped pompom, visible from behind.
  box(body, [0, .87, -.19], [.17, .17, .13], 'white');
  box(body, [0, .87, -.26], [.12, .12, .05], 'cream');
  for (const side of [-1, 1]) {
    const arm = part(root, `${side < 0 ? 'left' : 'right'}-arm`, side * .29, 1.25);
    box(arm, [side * .025, -.19, 0], [.175, .40, .20], 'cream', { rotation: side * .12 });
    box(arm, [side * .05, -.375, .003], [.19, .06, .215], 'white', { rotation: side * .12 });
    box(arm, [side * .06, -.46, .003], [.17, .12, .195], 'cream', { rotation: side * .12 });
    box(arm, [side * .06, -.48, .105], [.04, .035, .012], '#e6c5c1');
  }
  const head = part(root, 'head', 0, 1.32);
  box(head, [0, .285, 0], [.61, .55, .48], 'cream');
  for (const side of [-1, 1]) {
    box(head, [side * .148, .305, .245], [.132, .17, .016], '#d4c7b7');
    box(head, [side * .148, .303, .257], [.11, .145, .015], 'white');
    box(head, [side * .133, .293, .269], [.074, .12, .015], '#996c72');
    box(head, [side * .128, .31, .28], [.038, .073, .008], '#73545a');
    box(head, [side * .117, .332, .287], [.025, .028, .009], '#fff9ec', { texture: 0 });
    box(head, [side * .148, .425, .254], [.145, .035, .035], 'white', { rotation: side * -.08 });
    box(head, [side * .263, .16, .25], [.16, .12, .08], 'cream');
    box(head, [side * .091, .155, .305], [.17, .13, .13], 'white');
    for (const dy of [-1, 1]) box(head, [side * .214, .165 + dy * .025, .298], [.08, .012, .012], '#bc9e91', { rotation: side * dy * .16, texture: 0 });
    box(head, [side * .028, .058, .29], [.052, .07, .05], 'white');
    const ear = part(head, `ear-${side}`, side * .185, .52, -.025);
    box(ear, [side * .045, .30, 0], [.15, .60, .11], 'cream', { rotation: -side * .14 });
    box(ear, [side * .045, .30, .061], [.087, .49, .018], 'pink', { rotation: -side * .14 });
    box(ear, [side * .083, .55, .07], [.07, .07, .022], '#d998a5', { rotation: -side * .14 });
  }
  box(head, [0, .217, .388], [.092, .055, .04], 'pink', { texture: .015 });
  box(head, [0, .16, .375], [.016, .06, .012], 'pinkDark');
  return root;
}

function shellColor(x, y, z) {
  // Continuous bands wrap all the way around the egg; a stair-step wave makes
  // the yellow and lavender borders match the reference's woven pixel motifs.
  const around = Math.round(Math.atan2(z, x) * 12 / Math.PI);
  const zig = Math.abs(((around % 6) + 6) % 6 - 3);
  const row = Math.round((y - .62) / .04);
  if (row < 3) return 'pink';
  if (row < 5) return 'yellow';
  if (row < 8) return 'mint';
  if (row < 10) return 'lavender';
  if (row < 15) return row >= 12 + zig ? 'yellow' : 'pink';
  if (row < 19) return 'mint';
  if (row < 21) return 'lavender';
  if (row < 25) return row < 22 + zig ? 'pink' : 'yellow';
  if (row < 28) return 'lavender';
  if (row < 31) return row < 28 + zig ? 'mint' : 'yellow';
  return 'pink';
}

function eggShell(body) {
  const unit = .04, cells = new Map();
  for (let iy = 0; iy < 35; iy++) {
    const y = .62 + (iy + .5) * unit, t = (y - 1.30) / .70;
    const radius = .54 * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - .18 * t);
    for (let ix = -15; ix < 15; ix++) for (let iz = -12; iz < 12; iz++) {
      const x = (ix + .5) * unit, z = (iz + .5) * unit;
      const r = Math.hypot(x, z / .79);
      if (r > radius || (r < radius - .075 && iy > 1 && iy < 33)) continue;
      // Face opening: stepped arch, large enough for a separate turning head.
      const archWidth = y > 1.66 ? .20 : y > 1.58 ? .28 : .32;
      if (z > .10 && y > 1.16 && y < 1.74 && Math.abs(x) < archWidth) continue;
      cells.set(`${ix},${iy},${iz}`, { ix, iy, iz, x, y, z });
    }
  }
  // Emit only exposed voxel faces, including the inside of the face opening.
  const positions = [], normals = [], colors = [];
  const faces = [
    [[1,0,0], [[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]],
    [[-1,0,0], [[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]]],
    [[0,1,0], [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]]],
    [[0,-1,0], [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],
    [[0,0,1], [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]],
    [[0,0,-1], [[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]]],
  ];
  for (const { ix, iy, iz, x, y, z } of cells.values()) {
    const color = new Color(palette[shellColor(x, y, z)]).multiplyScalar(.97 + random() * .06);
    for (const [normal, corners] of faces) {
      if (cells.has(`${ix + normal[0]},${iy + normal[1]},${iz + normal[2]}`)) continue;
      for (const index of [0,1,2,0,2,3]) {
        positions.push(x + corners[index][0] * unit / 2, y + corners[index][1] * unit / 2, z + corners[index][2] * unit / 2);
        normals.push(...normal); colors.push(color.r, color.g, color.b);
      }
    }
  }
  const geometry = new BoxGeometry(); geometry.deleteAttribute('uv'); geometry.setIndex(null);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.clearGroups(); geometryBuckets.get(body).push(geometry);
  // Pastel dots on the broad front band.
  for (const x of [-.30, -.10, .10, .30]) {
    const y = .89, t = (y - 1.30) / .70;
    const radius = .54 * Math.sqrt(1 - t * t) * (1 - .18 * t);
    const z = Math.sqrt(Math.max(0, radius ** 2 - x * x)) * .79;
    box(body, [x, y, z + .008], [.038, .045, .035], 'yellow', { texture: 0 });
  }
}

function egg() {
  const root = new Group(), body = part(root, 'body');
  legs(root, 'egg-costume', .70, .36, .14);
  eggShell(body);
  bow(body, 0, 1.13, .435, 1.35);
  // A block ribbon, with open loops rather than a solid lump on the crown.
  for (const side of [-1, 1]) {
    const points = [[0, 2.01], [side * .08, 2.06], [side * .17, 2.15], [side * .25, 2.15], [side * .29, 2.08], [side * .25, 2.02], [side * .15, 2.01]];
    for (let i = 0; i < points.length - 1; i++) {
      const [x1,y1] = points[i], [x2,y2] = points[i+1];
      box(body, [(x1+x2)/2, (y1+y2)/2, 0], [Math.hypot(x2-x1,y2-y1)+.018, .04, .065], ['pink','mint','yellow','lavender'][i%4], { rotation: Math.atan2(y2-y1,x2-x1) });
    }
    box(body, [side * .21, 1.985, .10], [.26, .025, .055], side < 0 ? 'mint' : 'pink', { rotation: side * -.13 });
  }
  box(body, [0, 2.02, .02], [.10, .09, .09], 'pink');
  for (const side of [-1, 1]) {
    const arm = part(root, `${side < 0 ? 'left' : 'right'}-arm`, side * .50, 1.14);
    box(arm, [side * .035, -.18, 0], [.18, .37, .22], '#d7afd0', { rotation: side * .24, texture: .07 });
    box(arm, [side * .075, -.34, 0], [.20, .055, .24], 'lavender', { rotation: side * .24 });
    box(arm, [side * .10, -.425, .01], [.18, .14, .205], 'skin', { rotation: side * .24 });
    box(arm, [side * .03, -.405, .08], [.065, .085, .10], 'skin');
  }
  const head = part(root, 'head', 0, 1.29, .04);
  box(head, [0, .17, .01], [.47, .46, .37], 'skin', { texture: .025 });
  box(head, [0, .415, -.015], [.49, .12, .40], 'hair', { texture: .11 });
  box(head, [0, .23, -.19], [.49, .36, .07], 'hair', { texture: .09 });
  for (const side of [-1, 1]) {
    box(head, [side * .225, .325, -.005], [.07, .16, .39], 'hair', { texture: .09 });
    box(head, [side * .14, .37, .21], [.12, .13, .06], 'hair');
    box(head, [side * .112, .21, .202], [.112, .13, .019], '#fff9e8', { texture: 0 });
    box(head, [side * .09, .205, .216], [.056, .113, .018], '#4484a0', { texture: 0 });
    box(head, [side * .085, .232, .228], [.023, .026, .009], '#f8fff5', { texture: 0 });
    box(head, [side * .12, .305, .21], [.12, .025, .028], 'hair', { rotation: -side * .08 });
    box(head, [side * .175, .104, .203], [.06, .035, .012], '#e9aa98');
  }
  box(head, [0, .355, .205], [.08, .16, .055], '#785035');
  box(head, [0, .13, .235], [.065, .04, .05], '#d99c7d');
  box(head, [0, .05, .207], [.164, .057, .018], '#602f27', { texture: 0 });
  box(head, [0, .025, .207], [.12, .034, .018], '#602f27', { texture: 0 });
  box(head, [0, .069, .221], [.14, .018, .008], '#fff8e8', { texture: 0 });
  box(head, [0, .019, .221], [.07, .016, .008], '#c67d7e', { texture: 0 });
  return root;
}

async function save(kind, root) {
  root.name = 'authored-voxel-character';
  root.userData = { authoredVoxelRig: 1, authoring: 'hand-built', outfit: kind };
  root.traverse(object => {
    const geometries = geometryBuckets.get(object);
    if (!geometries?.length) return;
    for (const geometry of geometries) geometry.deleteAttribute('uv');
    const merged = mergeGeometries(geometries);
    const mesh = new Mesh(mergeVertices(merged), material);
    merged.dispose();
    mesh.name = `${object.name}-surface`; object.add(mesh);
    for (const geometry of geometries) geometry.dispose();
  });
  const bounds = new Box3().setFromObject(root);
  const factor = 2.05 / (bounds.max.y - bounds.min.y);
  root.traverse(object => {
    object.position.multiplyScalar(factor);
    if (object instanceof Mesh) object.geometry.applyMatrix4(new Matrix4().makeScale(factor, factor, factor));
  });
  const result = await new GLTFExporter().parseAsync(root, { binary: true });
  const destination = `assets/models/full-${kind}.glb`;
  await Bun.write(destination, result);
  let triangles = 0, meshes = 0;
  root.traverse(object => { if (object instanceof Mesh) { meshes++; triangles += (object.geometry.index?.count ?? object.geometry.attributes.position.count) / 3; } });
  console.log(`${destination}: ${result.byteLength} bytes, ${meshes} meshes, ${triangles} triangles, height 2.05`);
}

await save('bunny', rabbit());
await save('egg-costume', egg());
