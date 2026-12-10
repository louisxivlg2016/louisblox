import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';

const VILLAGE_LIMIT = 64;
const HOUSE_COLORS = [BlockKind.ConcreteRed, BlockKind.ConcreteYellow, BlockKind.ConcreteGreen, BlockKind.ConcreteOrange, BlockKind.ConcreteLightBlue, BlockKind.ConcretePink, BlockKind.ConcreteLime, BlockKind.ConcreteMagenta] as const;
const GARLAND_COLORS = [BlockKind.ConcreteRed, BlockKind.ConcreteGreen, BlockKind.ConcreteYellow] as const;
const SHOPS = [
  { item: 'cake', name: 'PATISSERIE DE NOEL', price: 12 },
  { item: 'bread', name: 'BOULANGERIE', price: 6 },
  { item: 'apple', name: 'FRUITS DE NOEL', price: 4 },
  { item: BlockKind.Candle, name: 'BOUGIES ET LUMIERES', price: 8 },
] as const;

function put(blocks: Voxel[], x: number, y: number, z: number, kind: BlockKind, shop?: Voxel['shop'], text?: string) {
  blocks.push({ x, y, z, kind, ...(shop ? { shop } : {}), ...(text ? { text } : {}) });
}

function house(blocks: Voxel[], centerX: number, centerZ: number, color: BlockKind) {
  for (let x = centerX - 5; x <= centerX + 5; x += 1) for (let z = centerZ - 4; z <= centerZ + 4; z += 1) {
    put(blocks, x, 7, z, BlockKind.OakPlanks);
    const edge = x === centerX - 5 || x === centerX + 5 || z === centerZ - 4 || z === centerZ + 4;
    if (!edge) continue;
    const beam = x === centerX - 5 || x === centerX + 5;
    for (let y = 8; y <= 21; y += 1) {
      const door = z === centerZ + 4 && x === centerX && y <= 9;
      const windowHeight = y >= 13 && y <= 15 || y >= 18 && y <= 20;
      const windowColumn = beam ? Math.abs(z - centerZ) === 2 : y < 17 ? Math.abs(x - centerX) <= 2 && (x - centerX) % 2 === 0 : Math.abs(x - centerX) === 2;
      const window = windowHeight && windowColumn;
      if (y === 12) put(blocks, x, y, z, GARLAND_COLORS[Math.abs(x + z) % GARLAND_COLORS.length]);
      else if (!door) put(blocks, x, y, z, window ? BlockKind.GlassYellow : beam || y === 17 ? BlockKind.Wood : color);
    }
  }
  put(blocks, centerX, 8, centerZ + 4, BlockKind.DoorBlack);
  put(blocks, centerX, 9, centerZ + 4, BlockKind.DoorBlack);
  for (let x = centerX - 5; x <= centerX + 5; x += 2) put(blocks, x, 17, centerZ + 5, BlockKind.Candle);
  for (let level = 0; level < 6; level += 1) {
    const halfWidth = 6 - level;
    for (let x = centerX - halfWidth; x <= centerX + halfWidth; x += 1) for (let z = centerZ - 5; z <= centerZ + 5; z += 1) {
      const snowyEdge = Math.abs(x - centerX) === halfWidth || level === 5;
      put(blocks, x, 22 + level, z, snowyEdge ? BlockKind.Snow : BlockKind.Wood);
    }
  }
}

function marketStall(blocks: Voxel[], centerX: number, centerZ: number, shopIndex: number) {
  const shop = SHOPS[shopIndex % SHOPS.length];
  for (let x = centerX - 4; x <= centerX + 4; x += 1) for (let z = centerZ - 1; z <= centerZ + 1; z += 1) put(blocks, x, 8, z, BlockKind.OakPlanks);
  for (const x of [centerX - 4, centerX + 4]) for (const z of [centerZ - 1, centerZ + 1]) for (let y = 9; y <= 11; y += 1) put(blocks, x, y, z, BlockKind.Wood);
  const awning = shopIndex % 2 === 0 ? [BlockKind.ConcretePurple, BlockKind.ConcreteYellow] : [BlockKind.ConcreteRed, BlockKind.ConcreteGreen];
  for (let x = centerX - 5; x <= centerX + 5; x += 1) for (let z = centerZ - 2; z <= centerZ + 2; z += 1) put(blocks, x, 12, z, awning[Math.abs(x) % 2]);
  put(blocks, centerX, 9, centerZ + 1, BlockKind.Sign, { action: 'buy', item: shop.item, price: shop.price, count: 1 }, shop.name);
}

function christmasTree(blocks: Voxel[]) {
  for (let y = 8; y <= 14; y += 1) put(blocks, 0, y, 0, BlockKind.Wood);
  for (let y = 10; y <= 23; y += 1) {
    const radius = Math.max(1, 6 - Math.floor((y - 10) / 2));
    for (let x = -radius; x <= radius; x += 1) for (let z = -radius; z <= radius; z += 1) {
      if (Math.abs(x) + Math.abs(z) > radius + 1) continue;
      const edge = Math.abs(x) + Math.abs(z) >= radius;
      put(blocks, x, y, z, edge && (x + z + y) % 5 === 0 ? GARLAND_COLORS[Math.abs(x + z + y) % GARLAND_COLORS.length] : BlockKind.ConcreteGreen);
      if (edge && (x * 3 + z * 5 + y) % 13 === 0) put(blocks, x, y + 1, z, BlockKind.Candle);
    }
  }
  put(blocks, 0, 24, 0, BlockKind.Candle);
  for (const [x, y, z] of [[0, 25, 0], [0, 26, 0], [-1, 25, 0], [1, 25, 0], [0, 25, -1], [0, 25, 1]] as const) put(blocks, x, y, z, BlockKind.GoldOre);
}

function christmasWall(blocks: Voxel[]) {
  const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (const [sideX, sideZ] of sides) for (let offset = -62; offset <= 62; offset += 1) {
    if (Math.abs(offset) <= 3) continue;
    const x = sideX === 0 ? offset : sideX * 62;
    const z = sideZ === 0 ? offset : sideZ * 62;
    for (let y = 8; y <= 10; y += 1) put(blocks, x, y, z, BlockKind.WhiteBrick);
    put(blocks, x, 11, z, Math.floor((offset + 62) / 6) % 2 === 0 ? BlockKind.ConcreteRed : BlockKind.ConcreteGreen);
    put(blocks, x, 12, z, BlockKind.Snow);
    if ((offset + 62) % 8 === 0) {
      for (let y = 8; y <= 14; y += 1) put(blocks, x, y, z, y % 2 === 0 ? BlockKind.ConcreteRed : BlockKind.WhiteBrick);
      put(blocks, x, 15, z, BlockKind.Candle);
    }
  }
  for (const [sideX, sideZ] of sides) {
    for (let offset = -3; offset <= 3; offset += 1) {
      const x = sideX === 0 ? offset : sideX * 62;
      const z = sideZ === 0 ? offset : sideZ * 62;
      put(blocks, x, 15, z, offset % 2 === 0 ? BlockKind.ConcreteGreen : BlockKind.ConcreteRed);
      put(blocks, x, 16, z, BlockKind.Snow);
    }
    for (const offset of [-4, 4]) {
      const x = sideX === 0 ? offset : sideX * 62;
      const z = sideZ === 0 ? offset : sideZ * 62;
      for (let y = 8; y <= 15; y += 1) put(blocks, x, y, z, y % 2 === 0 ? BlockKind.ConcreteRed : BlockKind.WhiteBrick);
      put(blocks, x, 16, z, BlockKind.Candle);
    }
  }
}

let villageCache: Voxel[] | null = null;

export function generateChristmasChunk(cx: number, cz: number): GeneratedChunk {
  if (!villageCache) {
    const blocks: Voxel[] = [];
    for (let x = -VILLAGE_LIMIT; x < VILLAGE_LIMIT; x += 1) for (let z = -VILLAGE_LIMIT; z < VILLAGE_LIMIT; z += 1) {
      const plaza = Math.abs(x) <= 20 && Math.abs(z) <= 20;
      const road = Math.abs(x) <= 3 || Math.abs(z) <= 3;
      put(blocks, x, 7, z, plaza || road ? BlockKind.ConcreteLightGray : BlockKind.Snow);
      if (road && (x === 0 || z === 0) && (x + z) % 6 === 0) put(blocks, x, 8, z, BlockKind.CarpetWhite);
    }
    const houses: Array<readonly [number, number]> = [];
    for (let x = -55; x <= 55; x += 11) for (const z of [-52, -36, 36, 52]) if (Math.abs(x) > 4) houses.push([x, z]);
    for (let z = -25; z <= 25; z += 11) for (const x of [-52, -36, 36, 52]) if (Math.abs(z) > 4) houses.push([x, z]);
    houses.forEach(([x, z], index) => house(blocks, x, z, HOUSE_COLORS[index % HOUSE_COLORS.length]));
    const marketSites = [
      [-13, -13, 0], [13, -13, 1], [13, 13, 2], [-13, 13, 3],
      [-22, -22, 1], [22, -22, 2], [22, 22, 3], [-22, 22, 0],
      [-33, -26, 0], [-11, -26, 1], [11, -26, 2], [33, -26, 3],
      [-33, 26, 1], [-11, 26, 2], [11, 26, 3], [33, 26, 0],
      [-26, -11, 1], [-26, 11, 2], [26, -11, 3], [26, 11, 0],
    ] as const;
    for (const [x, z, index] of marketSites) marketStall(blocks, x, z, index);
    christmasTree(blocks);
    for (let index = 0; index < 16; index += 1) {
      const angle = index / 16 * Math.PI * 2;
      const x = Math.round(Math.sin(angle) * 8);
      const z = Math.round(Math.cos(angle) * 8);
      put(blocks, x, 9, z, index % 2 === 0 ? BlockKind.Candle : GARLAND_COLORS[index % GARLAND_COLORS.length]);
    }
    for (const x of [-8, 8]) for (const z of [-24, 24]) {
      for (let y = 8; y <= 11; y += 1) put(blocks, x, y, z, BlockKind.Wood);
      put(blocks, x, 12, z, BlockKind.Candle);
      put(blocks, x, 13, z, BlockKind.ConcreteYellow);
    }
    christmasWall(blocks);
    villageCache = [...new Map(blocks.map((block) => [voxelKey(block.x, block.y, block.z), block])).values()];
  }
  return { blocks: villageCache.filter((block) => Math.floor(block.x / CHUNK_SIZE) === cx && Math.floor(block.z / CHUNK_SIZE) === cz).map((block) => ({ ...block })), water: [] };
}

export const CHRISTMAS_SPAWN = { x: 0, y: 8.51, z: 24 };
