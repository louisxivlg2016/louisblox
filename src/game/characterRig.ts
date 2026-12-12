import { prepareHeadSkin } from './headSkin';
import { compactGeometry } from './compactGeometry';
import { Box3, BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import type { Material, Object3D } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import { animalMaterial } from './animalTextures';
import { colorCharacterMaterial } from './characterAppearance';
import type { CharacterAppearance } from './appearance';
import { appearanceHairColor, appearanceSkinColor } from './appearance';
import type { OutfitKind } from './outfits';

type Part = 'body' | 'head' | 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg' | 'leftLowerLeg' | 'rightLowerLeg';
type AppearancePiece = { geometry: BufferGeometry; material: Material; bounds: Box3; allowGrayHair: boolean; princessHair: boolean; outfit?: OutfitKind | 'classic-girl' | 'classic-boy'; meshNames: string[] };
type Rig = Partial<Record<Exclude<Part, 'body'>, Group>> & { hair?: Group };
const CENTER_PIECE_OUTFITS = new Set(['police', 'worker', 'thief', 'diver', 'miner', 'trader', 'king']);
const CAPPED_LEG_OUTFITS = new Set(['police', 'worker', 'miner']);
const HALLOWEEN_OUTFITS = new Set(['pumpkin', 'witch', 'vampire', 'mummy']);

type CutVertex = { position: Vector3; values: Record<string, number[]> };

function centerLegHalfWidth(width: number, outfit?: OutfitKind | 'classic-girl' | 'classic-boy') {
  return width * (outfit === 'diver' ? 0.02 : outfit === 'police' ? 0.012 : outfit === 'king' ? 0.01 : 0.015);
}

function legHipHeight(outfit?: OutfitKind | 'classic-girl' | 'classic-boy') {
  if (outfit === 'egg-costume') return 0.255;
  return outfit === 'trader' || outfit === 'king' ? 0.42 : 0.32;
}

function legKneeHeight(outfit?: OutfitKind | 'classic-girl' | 'classic-boy') {
  return outfit === 'egg-costume' ? 0.13 : 0.24;
}

function cutCenterPiece(geometry: BufferGeometry, width: number, height: number, floor: number, outfit?: OutfitKind | 'classic-girl' | 'classic-boy', capeZ?: number) {
  if (!CENTER_PIECE_OUTFITS.has(outfit ?? '')) return geometry;
  const halfWidth = centerLegHalfWidth(width, outfit);
  const legTop = floor + height * legHipHeight(outfit);
  const position = geometry.getAttribute('position');
  const index = geometry.index;
  const attributes = Object.fromEntries(Object.keys(geometry.attributes).map((name) => [name, geometry.getAttribute(name)]));
  const output = Object.fromEntries(Object.entries(attributes).map(([name, attribute]) => [name, { values: [] as number[], itemSize: attribute.itemSize }]));
  const outputIndices: number[] = [];
  const read = (vertexIndex: number): CutVertex => ({
    position: new Vector3().fromBufferAttribute(position, vertexIndex),
    values: Object.fromEntries(Object.entries(attributes).map(([name, attribute]) => {
      const values = [];
      for (let component = 0; component < attribute.itemSize; component += 1) values.push(attribute.getComponent(vertexIndex, component));
      return [name, values];
    })),
  });
  const interpolate = (a: CutVertex, b: CutVertex, amount: number): CutVertex => ({
    position: a.position.clone().lerp(b.position, amount),
    values: Object.fromEntries(Object.entries(a.values).map(([name, values]) => [name, values.map((value, component) => value + (b.values[name][component] - value) * amount)])),
  });
  const append = (vertex: CutVertex) => {
    const nextIndex = outputIndices.length;
    for (const [name, attribute] of Object.entries(output)) attribute.values.push(...vertex.values[name]);
    outputIndices.push(nextIndex);
  };
  const appendPolygon = (polygon: CutVertex[]) => {
    for (let corner = 1; corner < polygon.length - 1; corner += 1) {
      append(polygon[0]);
      append(polygon[corner]);
      append(polygon[corner + 1]);
    }
  };
  const clip = (polygon: CutVertex[], boundary: number, keepGreater: boolean) => {
    const result: CutVertex[] = [];
    for (let corner = 0; corner < polygon.length; corner += 1) {
      const current = polygon[corner];
      const next = polygon[(corner + 1) % polygon.length];
      const currentInside = keepGreater ? current.position.x >= boundary - 0.000001 : current.position.x <= boundary + 0.000001;
      const nextInside = keepGreater ? next.position.x >= boundary - 0.000001 : next.position.x <= boundary + 0.000001;
      if (currentInside) result.push(current);
      if (currentInside === nextInside || Math.abs(next.position.x - current.position.x) < 0.000001) continue;
      result.push(interpolate(current, next, (boundary - current.position.x) / (next.position.x - current.position.x)));
    }
    return result;
  };
  for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
    const vertices = [index?.getX(offset) ?? offset, index?.getX(offset + 1) ?? offset + 1, index?.getX(offset + 2) ?? offset + 2].map(read);
    const centerY = vertices.reduce((sum, vertex) => sum + vertex.position.y, 0) / 3;
    const centerZ = vertices.reduce((sum, vertex) => sum + vertex.position.z, 0) / 3;
    if (centerY >= legTop || capeZ !== undefined && centerZ < capeZ && centerY < floor + height * 0.82) appendPolygon(vertices);
    else {
      appendPolygon(clip(vertices, -halfWidth, false));
      appendPolygon(clip(vertices, halfWidth, true));
    }
  }
  const result = new BufferGeometry();
  for (const [name, attribute] of Object.entries(output)) result.setAttribute(name, new Float32BufferAttribute(attribute.values, attribute.itemSize));
  result.setIndex(outputIndices);
  return result;
}

type TexturePixels = { data: Uint8ClampedArray; width: number; height: number };
const texturePixels = new WeakMap<object, TexturePixels | null>();

function createHairSampler(material: Material, outfit: OutfitKind | 'classic-girl' | 'classic-boy' | undefined) {
  if (typeof document === 'undefined') return null;
  const map = (material as Material & { map?: { image?: CanvasImageSource & { width: number; height: number } } }).map;
  if (!map?.image) return null;
  let pixels = texturePixels.get(map);
  if (pixels === undefined) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = map.image.width;
      canvas.height = map.image.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return null;
      context.drawImage(map.image, 0, 0);
      pixels = { data: context.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
    } catch {
      pixels = null;
    }
    texturePixels.set(map, pixels);
  }
  if (!pixels) return null;
  const { data, width, height } = pixels;
  return (u: number, v: number) => {
    const x = Math.max(0, Math.min(width - 1, Math.floor((u - Math.floor(u)) * (width - 1))));
    const y = Math.max(0, Math.min(height - 1, Math.floor((1 - (v - Math.floor(v))) * (height - 1))));
    const offset = (y * width + x) * 4;
    const red = data[offset];
    const green = data[offset + 1];
    const blue = data[offset + 2];
    if (outfit === 'saiyan' || outfit === 'goku') return red > 160 && green > 125 && blue < 125 && red > green * 1.05 && green > blue * 1.35;
    if (outfit === 'rose') return red > 130 && blue > 85 && red > green * 1.18 && blue > green * 0.82;
    if (outfit === 'vegeta') return Math.max(red, green, blue) < 95 && blue < Math.max(red, green) * 1.35;
    return false;
  };
}

function splitGeometry(source: BufferGeometry, matrix: import('three').Matrix4, material: Material, width: number, height: number, floor: number, legs: boolean, bounds: Box3, appearance?: Pick<CharacterAppearance, 'skinColor' | 'hairColor' | 'eyeColor' | 'eyebrowColor' | 'clothingColor' | 'originalHairColor' | 'originalSkinColor'>, allowGrayHair = false, princessHair = false, outfit?: OutfitKind | 'classic-girl' | 'classic-boy', removeWig = false) {
  const geometry = cutCenterPiece(source.clone().applyMatrix4(matrix), width, height, floor, outfit, outfit === 'king' ? bounds.min.z + (bounds.max.z - bounds.min.z) * 0.45 : undefined);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const index = geometry.index;
  const warrior = outfit === 'saiyan' || outfit === 'vegeta' || outfit === 'goku' || outfit === 'rose';
  const sampleHair = warrior ? createHairSampler(material, outfit) : null;
  const indices: Record<Part, number[]> = { body: [], head: [], leftArm: [], rightArm: [], leftLeg: [], rightLeg: [], leftLowerLeg: [], rightLowerLeg: [] };
  const count = index?.count ?? position.count;
  for (let offset = 0; offset < count; offset += 3) {
    const a = index?.getX(offset) ?? offset;
    const b = index?.getX(offset + 1) ?? offset + 1;
    const c = index?.getX(offset + 2) ?? offset + 2;
    const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
    const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
    const z = (position.getZ(a) + position.getZ(b) + position.getZ(c)) / 3;
    const minX = Math.min(position.getX(a), position.getX(b), position.getX(c));
    const maxX = Math.max(position.getX(a), position.getX(b), position.getX(c));
    // The egg shell is wider than a human torso and reaches below the hips.
    // Its sides and hem stay on the body; only the protruding sleeves swing.
    const outsideTorso = outfit === 'egg-costume' ? Math.abs(x) > width * 0.375 && y < floor + height * 0.60 : outfit === 'saiyan' ? minX > width * 0.24 || maxX < -width * 0.24 : outfit === 'king' ? minX > width * 0.32 || maxX < -width * 0.32 : Math.abs(x) > width * 0.26;
    const side = x < 0 ? 'left' : 'right';
    let part: Part = 'body';
    const headWidth = 0.28;
    const headBottom = outfit === 'saiyan' ? 0.56 : 0.68;
    const upperHeadStart = outfit === 'classic-girl' || outfit === 'classic-boy' ? 0.9 : 0.82;
    const hipHeight = legHipHeight(outfit);
    const kneeHeight = legKneeHeight(outfit);
    const cape = (outfit === 'king' || outfit === 'louis14' || outfit === 'vampire') && z < bounds.min.z + (bounds.max.z - bounds.min.z) * 0.45 && y < floor + height * 0.82;
    const deliveryBackpack = outfit === 'delivery' && z < bounds.min.z + (bounds.max.z - bounds.min.z) * 0.65 && y > floor + height * 0.2 && y < floor + height * 0.86;
    const inwardHand = (outfit === 'diver' || outfit === 'delivery') && Math.abs(x) > width * 0.06 && y > floor + height * 0.28 && y < floor + height * 0.48 && z > bounds.min.z + (bounds.max.z - bounds.min.z) * (outfit === 'delivery' ? 0.64 : 0.54);
    const hair = warrior && y > floor + height * 0.52 && uv && sampleHair?.((uv.getX(a) + uv.getX(b) + uv.getX(c)) / 3, (uv.getY(a) + uv.getY(b) + uv.getY(c)) / 3);
    const reindeerEars = outfit === 'reindeer' && y > floor + height * 0.72;
    if (cape || deliveryBackpack) part = 'body';
    else if (hair || reindeerEars) part = 'head';
    else if ((warrior || HALLOWEEN_OUTFITS.has(outfit ?? '') || Math.abs(x) < width * 0.38) && y > floor + height * upperHeadStart || Math.abs(x) < width * headWidth && y > floor + height * headBottom) part = 'head';
    else if ((outsideTorso || inwardHand) && y > floor + height * 0.12 && y < floor + height * 0.82) part = `${side}Arm`;
    else if (legs && outfit !== 'princess' && Math.abs(x) < width * (outfit === 'king' ? 0.28 : 0.36) && y < floor + height * hipHeight) part = y < floor + height * kneeHeight ? `${side}LowerLeg` : `${side}Leg`;
    const wig = removeWig && Math.abs(x) < width * 0.4 && (y > floor + height * 0.82 || Math.abs(x) > width * 0.2 && y > floor + height * 0.68);
    if (!wig) indices[part].push(a, b, c);
  }
  return { geometry, indices, material: appearance ? colorCharacterMaterial(material, geometry, bounds, appearance, allowGrayHair, princessHair, outfit) : material };
}

function addPrincessHair(root: Group, width: number, height: number, depth: number, floor: number, offsetY: number, hairColor?: string) {
  const hair = new Group();
  hair.name = 'princess-back-hair';
  hair.position.y = offsetY;
  const material = new MeshLambertMaterial({ color: hairColor ?? '#5a321c' });
  const back = new Mesh(new BoxGeometry(width * 0.32, height * 0.3, depth * 0.05), material);
  back.position.set(0, floor + height * 0.76, -depth * 0.615);
  hair.add(back);
  const crown = new Mesh(new BoxGeometry(width * 0.32, height * 0.075, depth * 0.52), material);
  crown.position.set(0, floor + height * 0.89, 0);
  hair.add(crown);
  for (const side of [-1, 1]) {
    const strand = new Mesh(new BoxGeometry(width * 0.09, height * 0.26, depth * 0.04), material);
    strand.position.set(side * width * 0.12, floor + height * 0.68, -depth * 0.66);
    hair.add(strand);
  }
  root.add(hair);
}

function createLegCap(geometry: BufferGeometry, indices: number[], side: number, halfWidth: number) {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const minimum = new Vector3(Infinity, Infinity, Infinity);
  const maximum = new Vector3(-Infinity, -Infinity, -Infinity);
  const point = new Vector3();
  let count = 0;
  let u = 0;
  let v = 0;
  for (const index of indices) {
    if (Math.abs(position.getX(index) - side * halfWidth) > 0.0001) continue;
    point.fromBufferAttribute(position, index);
    minimum.min(point);
    maximum.max(point);
    if (uv) {
      u += uv.getX(index);
      v += uv.getY(index);
    }
    count += 1;
  }
  if (count < 2) return null;
  const cap = new BoxGeometry(Math.max(0.002, halfWidth * 0.08), Math.max(0.002, maximum.y - minimum.y), Math.max(0.002, maximum.z - minimum.z));
  if (uv) {
    const capUv = cap.getAttribute('uv');
    for (let index = 0; index < capUv.count; index += 1) capUv.setXY(index, u / count, v / count);
  }
  cap.translate(side * halfWidth, (minimum.y + maximum.y) / 2, (minimum.z + maximum.z) / 2);
  return cap;
}

function addSaiyanHairRig(rig: Rig, height: number) {
  const head = rig.head;
  if (!head) return;
  const hair = new Group();
  hair.name = 'goku-hair';
  const hairLine = height * 0.14;
  for (const child of [...head.children]) {
    if (!(child instanceof Mesh)) continue;
    const geometry = child.geometry.clone();
    const position = geometry.getAttribute('position');
    const index = geometry.index;
    const hairIndices: number[] = [];
    const headIndices: number[] = [];
    for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
      const a = index?.getX(offset) ?? offset;
      const b = index?.getX(offset + 1) ?? offset + 1;
      const c = index?.getX(offset + 2) ?? offset + 2;
      const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
      (y > hairLine ? hairIndices : headIndices).push(a, b, c);
    }
    child.geometry = compactGeometry(geometry, headIndices);
    if (hairIndices.length > 0) hair.add(new Mesh(compactGeometry(geometry, hairIndices), child.material));
  }
  if (hair.children.length > 0) {
    head.add(hair);
    rig.hair = hair;
  }
}

export function createCharacterRig(source: Object3D, outfit: Exclude<OutfitKind, 'default'> | 'classic-girl' | 'classic-boy', scale: number, appearance?: Pick<CharacterAppearance, 'skinColor' | 'hairColor' | 'eyeColor' | 'eyebrowColor' | 'clothingColor' | 'originalHairColor' | 'originalSkinColor'>, removeWig = false) {
  const scene = SkeletonUtils.clone(source);
  scene.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(scene);
  // Authored costumes already have real joints. Keep their closed meshes and
  // pivots intact instead of cutting the egg hood or the rabbit's long ears.
  const authored = scene.getObjectByName('authored-voxel-character');
  if (authored?.userData.authoredVoxelRig === 1) {
    authored.removeFromParent();
    const joints = { head: 'head', leftArm: 'left-arm', rightArm: 'right-arm', leftLeg: 'left-leg', rightLeg: 'right-leg', leftLowerLeg: 'left-knee', rightLowerLeg: 'right-knee' };
    authored.userData.rig = Object.fromEntries(Object.entries(joints).map(([part, name]) => [part, authored.getObjectByName(name)]));
    authored.userData.armSwing = 0.32;
    authored.userData.sourceBounds = { min: bounds.min.toArray(), max: bounds.max.toArray() };
    const center = bounds.getCenter(new Vector3());
    authored.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    return authored;
  }
  const width = bounds.max.x - bounds.min.x;
  const height = bounds.max.y - bounds.min.y;
  const floor = bounds.min.y;
  const pieces: Array<ReturnType<typeof splitGeometry>> = [];
  const colorAppearance = appearance;
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const [materialIndex, material] of materials.entries()) {
      let geometry = object.geometry;
      const groups = geometry.groups.filter((group: { start: number; count: number; materialIndex?: number }) => group.materialIndex === materialIndex);
      if (materials.length > 1 && groups.length > 0 && geometry.index) {
        const indices: number[] = [];
        for (const group of groups) for (let offset = group.start; offset < group.start + group.count; offset += 1) indices.push(geometry.index.getX(offset));
        geometry = geometry.clone().setIndex(indices);
      }
      pieces.push(splitGeometry(geometry, object.matrixWorld, material, width, height, floor, true, bounds, colorAppearance, outfit === 'louis15', outfit === 'princess' || outfit === 'classic-girl', outfit, removeWig));
    }
  });
  const root = new Group();
  const appearancePieces: AppearancePiece[] = [];
  const rig: Rig = {};
  const names: Record<Part, string> = { body: 'body', head: 'head', leftArm: 'left-arm', rightArm: 'right-arm', leftLeg: 'left-leg', rightLeg: 'right-leg', leftLowerLeg: 'left-knee', rightLowerLeg: 'right-knee' };
  const parts: Part[] = ['body', 'head', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg', 'leftLowerLeg', 'rightLowerLeg'];
  for (const part of parts) {
    for (const [pieceIndex, piece] of pieces.entries()) {
      const indices = piece.indices[part];
      if (indices.length === 0) continue;
      const subset = compactGeometry(piece.geometry, indices);
      const mesh = new Mesh(subset, piece.material);
      const appearancePiece = appearancePieces[pieceIndex] ??= { geometry: piece.geometry, material: piece.material, bounds, allowGrayHair: outfit === 'louis15', princessHair: outfit === 'princess' || outfit === 'classic-girl', outfit, meshNames: [] };
      mesh.name = `character-appearance-${pieceIndex}-${appearancePiece.meshNames.length}`;
      appearancePiece.meshNames.push(mesh.name);
      if (part === 'body') {
        root.add(mesh);
      } else {
        const side = part.startsWith('left') ? -1 : 1;
        const lowerLeg = part.endsWith('LowerLeg');
        const hipHeight = legHipHeight(outfit);
        const kneeHeight = legKneeHeight(outfit);
        const pivotY = floor + height * (part === 'head' ? 0.68 : part.endsWith('Arm') ? outfit === 'egg-costume' ? 0.54 : 0.7 : lowerLeg ? kneeHeight : hipHeight);
        const pivotX = part === 'head' ? 0 : side * width * (part.endsWith('Arm') ? outfit === 'egg-costume' ? 0.375 : outfit === 'saiyan' ? 0.24 : 0.28 : (outfit === 'trader' || outfit === 'king') ? 0.16 : 0.12);
        let pivot = rig[part];
        if (!pivot) {
          pivot = new Group();
          pivot.name = names[part];
          pivot.position.set(lowerLeg ? 0 : pivotX, lowerLeg ? height * (kneeHeight - hipHeight) : pivotY, 0);
          const parent = lowerLeg ? part.startsWith('left') ? rig.leftLeg : rig.rightLeg : undefined;
          (parent ?? root).add(pivot);
          rig[part] = pivot;
        }
        const cap = CAPPED_LEG_OUTFITS.has(outfit) && part.endsWith('Leg') ? createLegCap(piece.geometry, indices, side, centerLegHalfWidth(width, outfit)) : null;
        subset.translate(-pivotX, -pivotY, 0);
        pivot.add(mesh);
        if (cap) {
          cap.translate(-pivotX, -pivotY, 0);
          const capMesh = new Mesh(cap, piece.material);
          capMesh.name = `character-appearance-${pieceIndex}-${appearancePiece.meshNames.length}`;
          appearancePiece.meshNames.push(capMesh.name);
          pivot.add(capMesh);
        }
      }
    }
  }
  if (rig.head) {
    const cover = new Mesh(new BoxGeometry(width * 0.24, height * 0.06, Math.max(0.12, (bounds.max.z - bounds.min.z) * 0.26)), animalMaterial(appearance ? appearanceSkinColor(appearance, 'boy') : '#c9926e'));
    cover.name = 'head-neck-cover';
    cover.visible = outfit !== 'knight' && outfit !== 'pumpkin' && outfit !== 'mummy';
    cover.position.y = -height * 0.03;
    rig.head.add(cover);
  }
  if (outfit === 'princess') addPrincessHair(rig.head ?? root, width, height, bounds.max.z - bounds.min.z, floor, rig.head ? -(floor + height * 0.68) : 0, appearance ? appearanceHairColor(appearance, 'girl') : undefined);
  if (outfit === 'saiyan') addSaiyanHairRig(rig, height);
  if (rig.head) prepareHeadSkin(root, rig.head, bounds, outfit === 'bunny' ? 0.54 : ['saiyan', 'goku', 'vegeta', 'rose'].includes(outfit) ? 0.56 : 0.68);
  root.userData.rig = rig;
  root.userData.appearancePieces = appearancePieces;
  root.userData.armSwing = outfit === 'saiyan' ? 0.55 : 0.32;
  root.userData.keepLegsStraight = outfit === 'diver';
  root.userData.sourceBounds = { min: bounds.min.toArray(), max: bounds.max.toArray() };
  const center = bounds.getCenter(new Vector3());
  root.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  return root;
}

const appearanceResources = new WeakMap<Object3D, { materials: Set<Material>; textures: Set<import('three').Texture> }>();

export function disposeCharacterAppearance(root: Object3D) {
  const resources = appearanceResources.get(root);
  if (!resources) return;
  for (const material of resources.materials) material.dispose();
  for (const texture of resources.textures) texture.dispose();
  // Retain ownership while the rig lives: Suspense may reconnect its effects
  // and upload the same materials again, which must still be released later.
}

export function recolorCharacterRig(root: Object3D, appearance?: CharacterAppearance) {
  disposeCharacterAppearance(root);
  const resources = { materials: new Set<Material>(), textures: new Set<import('three').Texture>() };
  appearanceResources.set(root, resources);
  const pieces = root.userData.appearancePieces as AppearancePiece[] | undefined;
  for (const piece of pieces ?? []) {
    const material = appearance ? colorCharacterMaterial(piece.material, piece.geometry, piece.bounds, appearance, piece.allowGrayHair, piece.princessHair, piece.outfit) : piece.material;
    if (material !== piece.material) {
      resources.materials.add(material);
      const map = (material as MeshLambertMaterial).map;
      if (map && map !== (piece.material as MeshLambertMaterial).map) resources.textures.add(map);
    }
    for (const name of piece.meshNames) {
      const mesh = root.getObjectByName(name) as Mesh | undefined;
      if (mesh) mesh.material = material;
    }
  }
  const cover = root.getObjectByName('head-neck-cover') as Mesh<BoxGeometry, MeshLambertMaterial> | undefined;
  if (cover) {
    cover.material = cover.material.clone();
    resources.materials.add(cover.material);
    cover.material.color.set(appearance ? appearanceSkinColor(appearance, 'boy') : '#c9926e');
  }
  const princessHair = root.getObjectByName('princess-back-hair');
  princessHair?.traverse((object) => {
    if (!(object instanceof Mesh) || Array.isArray(object.material)) return;
    object.material = object.material.clone();
    resources.materials.add(object.material);
    (object.material as MeshLambertMaterial).color.set(appearance ? appearanceHairColor(appearance, 'girl') : '#5a321c');
  });
}

function turn(object: Group | undefined, target: number, delta: number) {
  if (object) object.rotation.x = MathUtils.damp(object.rotation.x, target, 14, delta);
}

export function animateCharacterRig(root: Object3D, time: number, walking: boolean, jumping: boolean, seated: boolean, delta: number, eating?: { startedAt: number } | null) {
  const rig = root.userData.rig as Rig | undefined;
  if (!rig) return;
  const moving = walking && !jumping && !seated;
  const swing = moving ? Math.sin(time * 7) * 0.32 : 0;
  const armSwing = moving ? Math.sin(time * 7) * (root.userData.armSwing ?? 0.32) : 0;
  const bite = eating ? Math.sin(Math.min(1, (performance.now() - eating.startedAt) / 850) * Math.PI) : 0;
  turn(rig.leftArm, seated ? -0.25 : armSwing, delta);
  if (rig.rightArm && eating) rig.rightArm.rotation.x = 1.25 + bite * 0.65;
  else turn(rig.rightArm, seated ? -0.25 : -armSwing, delta);
  const straightLegs = root.userData.keepLegsStraight === true;
  turn(rig.leftLeg, straightLegs ? 0 : seated ? Math.PI / 2 : -swing * 0.85, delta);
  turn(rig.rightLeg, straightLegs ? 0 : seated ? Math.PI / 2 : swing * 0.85, delta);
  turn(rig.leftLowerLeg, straightLegs ? 0 : seated ? -Math.PI / 2 : moving ? -Math.max(0, Math.sin(time * 7)) * 0.5 : 0, delta);
  turn(rig.rightLowerLeg, straightLegs ? 0 : seated ? -Math.PI / 2 : moving ? -Math.max(0, -Math.sin(time * 7)) * 0.5 : 0, delta);
}

export function attachCharacterHand(avatar: Object3D | null, hand: Group | null, fullCharacter: boolean) {
  if (!hand) return fullCharacter;
  if (!fullCharacter) {
    if (avatar && hand.parent !== avatar) {
      avatar.add(hand);
      hand.position.set(0.39, 1.4, 0);
      hand.rotation.set(0, 0, 0);
      hand.scale.setScalar(1);
    }
    return false;
  }
  const character = avatar?.getObjectByName('full-character') ?? avatar?.getObjectByName('saiyan-character');
  const rig = character?.getObjectByName('right-arm') as Group | undefined;
  if (!rig || hand.parent === rig) return true;
  const bounds = new Box3();
  const vertex = new Vector3();
  for (const child of rig.children) {
    if (!(child instanceof Mesh)) continue;
    const position = child.geometry.getAttribute('position');
    const index = child.geometry.index;
    if (index) {
      for (let offset = 0; offset < index.count; offset += 1) bounds.expandByPoint(vertex.fromBufferAttribute(position, index.getX(offset)));
    } else {
      child.geometry.computeBoundingBox();
      if (child.geometry.boundingBox) bounds.union(child.geometry.boundingBox);
    }
  }
  if (bounds.isEmpty()) return true;
  const center = bounds.getCenter(new Vector3());
  rig.add(hand);
  hand.position.set(center.x, bounds.min.y + 0.08, 0.24);
  hand.rotation.set(0, 0, 0);
  hand.scale.setScalar(1);
  return true;
}
