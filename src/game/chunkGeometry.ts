import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, SRGBColorSpace, Vector2 } from 'three';
import type { Material } from 'three';
import { brickTexture, texture } from './textures';
import { createWaterMaterial } from './waterMaterial';
import { EXTRA_BLOCK_META, hasWaterOpening, isCarpet, isCrop, isDoor, isGlass, isGrassPlate, isPainting, isSapling, isSign, isSlab, isStair, isThinPlank, isTrapdoor, isUtilityBlock } from './extraBlocks';
import { getVitrailDesign, getVitrailTexture } from './vitrailDesigns';
import type { ExtraBlockKind } from './extraBlocks';
import { BlockKind, isWaterBlock, voxelKey } from './voxel';
import type { Voxel } from './voxel';
import { useSeasonStore } from './seasons';
import type { Season } from './seasons';

const TILE_SIZE = 16;
const ATLAS_COLUMNS = 16;
const WHITE_TILE = 'white';
const tileIndices = new Map<string, number>();
const glassDesignKinds = new Map<string, BlockKind>();
for (const kind of Object.values(BlockKind)) {
  const design = isGlass(kind) ? getVitrailDesign(kind) : undefined;
  if (design) glassDesignKinds.set(design.url, kind);
}
let atlas: CanvasTexture | null = null;
let materials: Record<string, Material> | null = null;

const faces = [
  { direction: [1, 0, 0], corners: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]] },
  { direction: [-1, 0, 0], corners: [[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5]] },
  { direction: [0, 1, 0], corners: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
  { direction: [0, -1, 0], corners: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
  { direction: [0, 0, 1], corners: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
  { direction: [0, 0, -1], corners: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
] as const;

type GeometryGroup = {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
  tileOrigins: number[];
};

function createAtlas() {
  if (atlas) return atlas;
  const kinds = Object.values(BlockKind);
  const canvas = document.createElement('canvas');
  canvas.width = ATLAS_COLUMNS * TILE_SIZE;
  canvas.height = Math.ceil((kinds.length * 3 + 1) / ATLAS_COLUMNS) * TILE_SIZE;
  const context = canvas.getContext('2d')!;
  let index = 0;
  for (const kind of kinds) {
    for (const face of ['side', 'top', 'bottom'] as const) {
      tileIndices.set(`${kind}:${face}`, index);
      if (!isGlass(kind)) context.drawImage(texture(kind, face).image, (index % ATLAS_COLUMNS) * TILE_SIZE, Math.floor(index / ATLAS_COLUMNS) * TILE_SIZE);
      index += 1;
    }
  }
  tileIndices.set(WHITE_TILE, index);
  context.fillStyle = '#ffffff';
  context.fillRect((index % ATLAS_COLUMNS) * TILE_SIZE, Math.floor(index / ATLAS_COLUMNS) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  atlas = new CanvasTexture(canvas);
  atlas.magFilter = NearestFilter;
  atlas.minFilter = NearestFilter;
  atlas.generateMipmaps = false;
  atlas.colorSpace = SRGBColorSpace;
  return atlas;
}

// Un cache par combinaison de miroirs (U, V) pour éviter de construire une clé par face.
const tileCoordinates = [0, 1, 2, 3].map(() => new Map<string, ReturnType<typeof calculateTileUV>>());

function calculateTileUV(key: string, mirrorU: boolean, mirrorV: boolean) {
  if (isGlass(Number(key.split(':')[0]) as BlockKind)) {
    return { left: mirrorU ? 1 : 0, right: mirrorU ? 0 : 1, top: mirrorV ? 0 : 1, bottom: mirrorV ? 1 : 0 };
  }
  const index = tileIndices.get(key)!;
  const x = (index % ATLAS_COLUMNS) * TILE_SIZE;
  const y = Math.floor(index / ATLAS_COLUMNS) * TILE_SIZE;
  const canvas = createAtlas().image as HTMLCanvasElement;
  const padding = 0.04;
  return {
    left: (mirrorU ? x + TILE_SIZE - padding : x + padding) / canvas.width,
    right: (mirrorU ? x + padding : x + TILE_SIZE - padding) / canvas.width,
    top: 1 - (mirrorV ? y + TILE_SIZE - padding : y + padding) / canvas.height,
    bottom: 1 - (mirrorV ? y + padding : y + TILE_SIZE - padding) / canvas.height,
  };
}

function tileUV(key: string, mirrorU = false, mirrorV = false) {
  const cache = tileCoordinates[(mirrorU ? 2 : 0) + (mirrorV ? 1 : 0)];
  let coordinates = cache.get(key);
  if (!coordinates) {
    coordinates = calculateTileUV(key, mirrorU, mirrorV);
    cache.set(key, coordinates);
  }
  return coordinates;
}

function isBrick(kind: BlockKind) {
  return kind >= BlockKind.BeigeBrick && kind <= BlockKind.GrayBrick || kind === BlockKind.RedBrick;
}

function groupFor(kind: BlockKind) {
  if (isWaterBlock(kind)) return 'water';
  if (isGlass(kind)) return `glass:${glassDesignKinds.get(getVitrailDesign(kind)?.url ?? '') ?? kind}`;
  if (kind === BlockKind.Leaves || kind === BlockKind.PineLeaves || kind === BlockKind.AutumnLeaves || kind === BlockKind.JungleLeaves) return 'foliage';
  if (isBrick(kind)) return `brick:${kind}`;
  return 'opaque';
}

export function refreshSeasonTextures() {
  atlas?.dispose();
  if (materials) for (const material of Object.values(materials)) material.dispose();
  atlas = null;
  materials = null;
  tileIndices.clear();
  for (const cache of tileCoordinates) cache.clear();
}

const separateModelKinds = new Map<number, boolean>();

function usesSeparateModel(kind: BlockKind) {
  let separate = separateModelKinds.get(kind);
  if (separate === undefined) {
    separate = computeSeparateModel(kind);
    separateModelKinds.set(kind, separate);
  }
  return separate;
}

function computeSeparateModel(kind: BlockKind) {
  return kind === BlockKind.Candle || kind === BlockKind.Campfire || kind === BlockKind.Wildfire || kind === BlockKind.Food || kind === BlockKind.JungleVine || isCrop(kind) || isSapling(kind) || isDoor(kind) || isTrapdoor(kind) || isStair(kind) || isSlab(kind) || isCarpet(kind) || isThinPlank(kind) || isUtilityBlock(kind) || isSign(kind) || isPainting(kind);
}

function visibleFace(block: Voxel, neighbor: Voxel | undefined) {
  if (!neighbor || neighbor.open || isGrassPlate(neighbor)) return true;
  if (neighbor.kind === BlockKind.JungleVine) return true;
  if (block.kind === BlockKind.JungleLeaves && neighbor.kind === block.kind) return false;
  if (isGlass(block.kind) && isTrapdoor(neighbor.kind)) return true;
  if (usesSeparateModel(neighbor.kind)) return !isWaterBlock(block.kind) && !isGlass(block.kind);
  if (isGlass(block.kind)) return !isGlass(neighbor.kind);
  if (isWaterBlock(block.kind)) return isGlass(neighbor.kind);
  return isWaterBlock(neighbor.kind) || isGlass(neighbor.kind);
}

// Clés de texture [côté, dessus, dessous] par type de bloc, calculées une seule fois.
const faceTextureKeys = new Map<number, readonly [string, string, string]>();

function faceTexture(block: Voxel, direction: readonly number[]) {
  let keys = faceTextureKeys.get(block.kind);
  if (!keys) {
    const kind = block.kind;
    keys = kind === BlockKind.Apple
      ? [`${BlockKind.Leaves}:side`, `${BlockKind.Leaves}:side`, `${BlockKind.Leaves}:side`]
      : kind === BlockKind.Grass || kind === BlockKind.AutumnGrass || kind === BlockKind.ForestGrass || kind === BlockKind.JungleGrass
        ? [`${kind}:side`, `${kind}:top`, `${BlockKind.Dirt}:side`]
      : kind === BlockKind.Wood
        ? [`${kind}:side`, `${kind}:top`, `${kind}:bottom`]
        : kind === BlockKind.Tnt || kind === BlockKind.OakLog
          ? [`${kind}:side`, `${kind}:top`, `${kind}:bottom`]
          : [`${kind}:side`, `${kind}:side`, `${kind}:side`];
    faceTextureKeys.set(kind, keys);
  }
  return direction[1] === 0 ? keys[0] : direction[1] > 0 ? keys[1] : keys[2];
}

export type ChunkLookup = (x: number, y: number, z: number) => Voxel | undefined;

// Grille locale du chunk : les voisins se trouvent par index numérique au lieu de construire
// une clé "x,y,z" par recherche. Une case vide ou hors grille retombe sur l'index global,
// ce qui garde exactement le même résultat (blocs des chunks voisins compris).
export function createChunkLookup(blocks: Voxel[], blockIndex: Map<string, Voxel>): ChunkLookup {
  const fallback: ChunkLookup = (x, y, z) => blockIndex.get(voxelKey(x, y, z));
  if (blocks.length === 0) return fallback;
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const block of blocks) {
    if (block.x < minX) minX = block.x;
    if (block.x > maxX) maxX = block.x;
    if (block.y < minY) minY = block.y;
    if (block.y > maxY) maxY = block.y;
    if (block.z < minZ) minZ = block.z;
    if (block.z > maxZ) maxZ = block.z;
  }
  const sizeY = maxY - minY + 1;
  const sizeZ = maxZ - minZ + 1;
  const cellCount = (maxX - minX + 1) * sizeY * sizeZ;
  if (!Number.isFinite(cellCount) || cellCount > 4_000_000) return fallback;
  const cells = new Int32Array(cellCount).fill(-1);
  blocks.forEach((block, index) => {
    // Seuls les blocs qui sont aussi ceux de l'index global vont dans la grille.
    if (blockIndex.get(voxelKey(block.x, block.y, block.z)) !== block) return;
    cells[((block.x - minX) * sizeY + (block.y - minY)) * sizeZ + (block.z - minZ)] = index;
  });
  return (x, y, z) => {
    if (x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ) {
      const index = cells[((x - minX) * sizeY + (y - minY)) * sizeZ + (z - minZ)];
      if (index >= 0) return blocks[index];
    }
    return fallback(x, y, z);
  };
}

const fullFaceUV = { left: 0, right: 1, top: 1, bottom: 0 };

function addFace(group: GeometryGroup, block: Voxel, face: (typeof faces)[number], uv: ReturnType<typeof tileUV>, color: Color | null) {
  const base = group.positions.length / 3;
  const tile = isBrick(block.kind) ? fullFaceUV : (block.kind === BlockKind.ConcreteBeige || block.kind >= BlockKind.ConcreteWhite && block.kind <= BlockKind.ConcreteBlack) ? tileUV(WHITE_TILE) : uv;
  const uvCorners = [[tile.left, tile.top], [tile.right, tile.top], [tile.right, tile.bottom], [tile.left, tile.bottom]];
  const [nx, ny, nz] = face.direction;
  for (let index = 0; index < 4; index += 1) {
    const corner = face.corners[index];
    group.positions.push(block.x + corner[0], block.y + corner[1], block.z + corner[2]);
    group.normals.push(nx, ny, nz);
    group.uvs.push(uvCorners[index][0], uvCorners[index][1]);
    group.tileOrigins.push(0, 0);
    if (color) group.colors.push(color.r, color.g, color.b);
    else group.colors.push(1, 1, 1);
  }
  group.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

type FaceRecord = {
  block: Voxel;
  face: (typeof faces)[number];
  uvKey: string;
  color: Color | null;
  mirrorU: boolean;
  mirrorV: boolean;
};

function faceCoordinates(record: FaceRecord) {
  const normal = record.face.direction;
  return normal[0] !== 0
    ? { u: record.block.z, v: record.block.y, fixed: record.block.x, uAxis: 2, vAxis: 1, fixedAxis: 0 }
    : normal[1] !== 0
      ? { u: record.block.x, v: record.block.z, fixed: record.block.y, uAxis: 0, vAxis: 2, fixedAxis: 1 }
      : { u: record.block.x, v: record.block.y, fixed: record.block.z, uAxis: 0, vAxis: 1, fixedAxis: 2 };
}

function addMergedFace(group: GeometryGroup, record: FaceRecord, u: number, v: number, width: number, height: number, coordinates: ReturnType<typeof faceCoordinates>) {
  const { face, block, mirrorU, mirrorV, color } = record;
  const tile = (block.kind === BlockKind.ConcreteBeige || block.kind >= BlockKind.ConcreteWhite && block.kind <= BlockKind.ConcreteBlack) ? tileUV(WHITE_TILE) : tileUV(record.uvKey, mirrorU, mirrorV);
  const rows = createAtlas().image.height / TILE_SIZE;
  const tileOrigin = [Math.floor(Math.min(tile.left, tile.right) * ATLAS_COLUMNS) / ATLAS_COLUMNS, Math.floor(Math.min(tile.top, tile.bottom) * rows) / rows];
  const base = group.positions.length / 3;
  const normal = face.direction;
  for (let index = 0; index < 4; index += 1) {
    const corner = face.corners[index];
    const position = [0, 0, 0];
    position[coordinates.uAxis] = corner[coordinates.uAxis] < 0 ? u - 0.5 : u + width - 0.5;
    position[coordinates.vAxis] = corner[coordinates.vAxis] < 0 ? v - 0.5 : v + height - 0.5;
    position[coordinates.fixedAxis] = coordinates.fixed + corner[coordinates.fixedAxis];
    group.positions.push(...position);
    group.normals.push(...normal);
    // World-up must sample the top of the texture on every vertical face.
    // Use whole-tile periods, with an inset only at the merged rectangle's edges;
    // multiplying the padded tile width made long walls drift into the next tile.
    const inset = 0.0025;
    const uRatio = corner[coordinates.uAxis] < 0 ? inset : width - inset;
    const vRatio = corner[coordinates.vAxis] < 0 ? inset : height - inset;
    group.uvs.push(tileOrigin[0] + (mirrorU ? width - uRatio : uRatio) / ATLAS_COLUMNS, tileOrigin[1] + (mirrorV ? height - vRatio : vRatio) / rows);
    group.tileOrigins.push(...tileOrigin);
    if (color) group.colors.push(color.r, color.g, color.b);
    else group.colors.push(1, 1, 1);
  }
  group.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function mergeOpaqueFaces(records: FaceRecord[], groups: Map<string, GeometryGroup>) {
  type Plane = { records: FaceRecord[]; minU: number; maxU: number; minV: number };
  const planes = new Map<string, Plane>();
  for (const record of records) {
    const { u, v, fixed } = faceCoordinates(record);
    const color = record.color ? `${record.color.r},${record.color.g},${record.color.b}` : '1';
    const key = `${record.block.kind}:${faces.indexOf(record.face)}:${fixed}:${color}:${record.uvKey}:${record.mirrorU}:${record.mirrorV}`;
    let plane = planes.get(key);
    if (!plane) {
      plane = { records: [], minU: u, maxU: u, minV: v };
      planes.set(key, plane);
    }
    plane.records.push(record);
    plane.minU = Math.min(plane.minU, u);
    plane.maxU = Math.max(plane.maxU, u);
    plane.minV = Math.min(plane.minV, v);
  }
  if (!records.length) return;
  const group: GeometryGroup = { positions: [], normals: [], uvs: [], colors: [], indices: [], tileOrigins: [] };
  groups.set('opaque', group);
  // Each plane uses small integer cell keys instead of rebuilding long strings
  // for every neighbour. Sparse rows also support very tall player buildings.
  for (const plane of planes.values()) {
    const stride = plane.maxU - plane.minU + 1;
    const cellKey = (u: number, v: number) => (v - plane.minV) * stride + u - plane.minU;
    const cells = new Map<number, FaceRecord>();
    const ordered = plane.records.map(record => ({ record, coordinate: faceCoordinates(record) }));
    for (const { record, coordinate: { u, v } } of ordered) cells.set(cellKey(u, v), record);
    ordered.sort((a, b) => a.coordinate.v - b.coordinate.v || a.coordinate.u - b.coordinate.u);
    for (const { record, coordinate } of ordered) {
      const { u, v } = coordinate;
      if (!cells.has(cellKey(u, v))) continue;
      let width = 1;
      while (u + width <= plane.maxU && cells.has(cellKey(u + width, v))) width++;
      let height = 1;
      expand: while (true) {
        for (let offset = 0; offset < width; offset++) {
          if (!cells.has(cellKey(u + offset, v + height))) break expand;
        }
        height++;
      }
      for (let dv = 0; dv < height; dv++) for (let du = 0; du < width; du++) cells.delete(cellKey(u + du, v + dv));
      addMergedFace(group, record, u, v, width, height, coordinate);
    }
  }
}

function makeGeometry(group: GeometryGroup) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(group.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(group.normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(group.uvs, 2));
  geometry.setAttribute('color', new Float32BufferAttribute(group.colors, 3));
  geometry.setAttribute('tileOrigin', new Float32BufferAttribute(group.tileOrigins, 2));
  geometry.setIndex(group.indices);
  geometry.computeBoundingSphere();
  return geometry;
}

function repeatedTileMaterial(map: CanvasTexture) {
  const material = new MeshLambertMaterial({ map, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.atlasSize = { value: new Vector2(map.image.width / TILE_SIZE, map.image.height / TILE_SIZE) };
    shader.vertexShader = `attribute vec2 tileOrigin; varying vec2 vTileOrigin;\n${shader.vertexShader}`;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', 'vTileOrigin = tileOrigin;\n#include <begin_vertex>');
    shader.fragmentShader = `uniform vec2 atlasSize; varying vec2 vTileOrigin;\n${shader.fragmentShader}`;
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        // Keep every sample inside its tile, including the constant white concrete tile.
        // Without the half-texel inset, repeated UVs reach adjacent atlas tiles at block edges.
        vec2 localUv = clamp(fract(vMapUv * atlasSize), vec2(0.5 / 16.0), vec2(15.5 / 16.0));
        vec2 tileUv = vTileOrigin + localUv / atlasSize;
        vec4 sampledDiffuseColor = texture2D(map, tileUv);
        diffuseColor *= sampledDiffuseColor;
      #endif
    `);
  };
  material.customProgramCacheKey = () => 'atlas-tile-repeat-v3';
  return material;
}

function getMaterials() {
  if (materials) return materials;
  const map = createAtlas();
  materials = {
    opaque: repeatedTileMaterial(map),
    unlit: new MeshBasicMaterial({ map, vertexColors: true }),
    foliage: new MeshLambertMaterial({ map, vertexColors: true, alphaTest: 0.35 }),
    water: createWaterMaterial({ color: '#2084b6', vertexColors: true }),
  };
  return materials;
}

const glassMaterials = new Map<BlockKind, Material>();

function glassMaterial(kind: BlockKind) {
  let material = glassMaterials.get(kind);
  if (!material) {
    material = new MeshLambertMaterial({
      map: kind === BlockKind.Glass ? texture(kind, 'side') : getVitrailTexture(kind),
      vertexColors: true,
      alphaTest: kind === BlockKind.Glass ? 0.05 : 0,
      transparent: true,
      opacity: kind === BlockKind.Glass ? 0.7 : 0.94,
      depthWrite: kind !== BlockKind.Glass,
    });
    glassMaterials.set(kind, material);
  }
  return material;
}

const brickMaterials = new Map<BlockKind, Material>();

function brickMaterial(kind: BlockKind) {
  let material = brickMaterials.get(kind);
  if (!material) {
    const map = brickTexture(kind);
    material = kind === BlockKind.GrayBrick || kind === BlockKind.RedBrick
      ? new MeshLambertMaterial({ map, vertexColors: true })
      : new MeshBasicMaterial({ map, vertexColors: true });
    brickMaterials.set(kind, material);
  }
  return material;
}

const concreteColors = new Map<BlockKind, Color>();
const seasonColors = new Map<Exclude<Season, 'auto'>, Color>([
  ['spring', new Color('#a8ff9a')],
  ['summer', new Color('#70c96a')],
  ['autumn', new Color('#ff9b55')],
  ['winter', new Color('#ffffff')],
]);

export function buildChunkGeometry(blocks: Voxel[], blockIndex: Map<string, Voxel>, lookup = createChunkLookup(blocks, blockIndex)) {
  createAtlas();
  const groups = new Map<string, GeometryGroup>();
  const opaqueRecords: FaceRecord[] = [];
  const appendBlock = (block: Voxel) => {
    if (isGrassPlate(block) || usesSeparateModel(block.kind)) return;
    const groupName = groupFor(block.kind);
    const concrete = (block.kind === BlockKind.ConcreteBeige || block.kind >= BlockKind.ConcreteWhite && block.kind <= BlockKind.ConcreteBlack);
    let color: Color | null = null;
    if (concrete) {
      color = concreteColors.get(block.kind) ?? new Color(EXTRA_BLOCK_META[block.kind as ExtraBlockKind].color);
      concreteColors.set(block.kind, color);
    }
    const mixedSeasons = useSeasonStore.getState().mixedSeasons;
    const season = block.season ?? (mixedSeasons.length > 0 ? mixedSeasons[Math.abs(Math.floor((block.x + block.z) / 16)) % mixedSeasons.length] : undefined);
    const seasonalFoliage = block.kind === BlockKind.Grass || block.kind === BlockKind.ForestGrass || block.kind === BlockKind.AutumnGrass || block.kind === BlockKind.JungleGrass || block.kind === BlockKind.Leaves || block.kind === BlockKind.PineLeaves || block.kind === BlockKind.AutumnLeaves || block.kind === BlockKind.JungleLeaves || block.kind === BlockKind.JungleVine;
    if (!concrete && season && season !== 'auto' && seasonalFoliage) color = seasonColors.get(season) ?? null;
    for (const face of faces) {
      const [dx, dy, dz] = face.direction;
      const neighbor = lookup(block.x + dx, block.y + dy, block.z + dz);
      if (!visibleFace(block, neighbor)) continue;
      const mirrorU = isGlass(block.kind) && (face.direction[0] !== 0 ? block.z % 2 !== 0 : block.x % 2 !== 0);
      const mirrorV = isGlass(block.kind) && (face.direction[1] !== 0 ? block.z % 2 !== 0 : block.y % 2 !== 0);
      const uvKey = faceTexture(block, face.direction);
      if (groupName === 'opaque') {
        opaqueRecords.push({ block, face, uvKey, color, mirrorU, mirrorV });
        continue;
      }
      let group = groups.get(groupName);
      if (!group) {
        group = { positions: [], normals: [], uvs: [], colors: [], indices: [], tileOrigins: [] };
        groups.set(groupName, group);
      }
      addFace(group, block, face, tileUV(uvKey, mirrorU, mirrorV), color);
    }
  };
  for (const block of blocks) {
    if (block.waterlogged && hasWaterOpening(block)) appendBlock({ ...block, kind: BlockKind.Water });
    appendBlock(block);
  }
  mergeOpaqueFaces(opaqueRecords, groups);
  const sharedMaterials = getMaterials();
  return [...groups.entries()].map(([name, group]) => ({
    geometry: makeGeometry(group),
    material: name.startsWith('brick:') ? brickMaterial(Number(name.slice(6)) as BlockKind) : name.startsWith('glass:') ? glassMaterial(Number(name.slice(6)) as BlockKind) : sharedMaterials[name],
  }));
}
