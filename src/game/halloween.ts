import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';

const VILLAGE_LIMIT = 64;
const WALL_COLORS = [BlockKind.ConcreteBlack, BlockKind.ConcretePurple, BlockKind.Stone] as const;
const SHOPS = [
  { item: 'cake', name: 'FRIANDISES HALLOWEEN', price: 8 },
  { item: 'apple', name: 'POMMES ENSORCELEES', price: 4 },
  { item: 'bread', name: 'BOULANGERIE DU MANOIR', price: 6 },
  { item: BlockKind.Candle, name: 'LANTERNES ET BOUGIES', price: 8 },
] as const;

function put(blocks: Voxel[], x: number, y: number, z: number, kind: BlockKind, shop?: Voxel['shop'], text?: string) {
  blocks.push({ x, y, z, kind, ...(shop ? { shop } : {}), ...(text ? { text } : {}) });
}

function hauntedHouse(blocks: Voxel[], centerX: number, centerZ: number, color: BlockKind) {
  for (let x = centerX - 5; x <= centerX + 5; x += 1) for (let z = centerZ - 4; z <= centerZ + 4; z += 1) {
    put(blocks, x, 7, z, BlockKind.Stone);
    const edge = x === centerX - 5 || x === centerX + 5 || z === centerZ - 4 || z === centerZ + 4;
    if (!edge) continue;
    const beam = x === centerX - 5 || x === centerX + 5 || Math.abs(x - centerX) === 3;
    for (let y = 8; y <= 17; y += 1) {
      const door = z === centerZ + 4 && x === centerX && y <= 9;
      const window = y >= 11 && y <= 13 && (beam ? Math.abs(z - centerZ) === 2 : Math.abs(x - centerX) === 2);
      if (!door) put(blocks, x, y, z, window ? BlockKind.GlassYellow : beam || y === 8 || y === 17 ? BlockKind.Wood : color);
    }
  }
  put(blocks, centerX, 8, centerZ + 4, BlockKind.DoorBlack);
  put(blocks, centerX, 9, centerZ + 4, BlockKind.DoorBlack);
  for (const side of [-1, 1]) {
    put(blocks, centerX + side * 2, 8, centerZ + 5, BlockKind.Wood);
    put(blocks, centerX + side * 2, 9, centerZ + 5, BlockKind.Lantern);
  }
  for (let level = 0; level < 6; level += 1) {
    const halfWidth = 6 - level;
    for (let x = centerX - halfWidth; x <= centerX + halfWidth; x += 1) for (let z = centerZ - 5; z <= centerZ + 5; z += 1) {
      put(blocks, x, 18 + level, z, level % 2 === 0 ? BlockKind.ConcreteBlack : BlockKind.ConcretePurple);
    }
  }
  for (let y = 18; y <= 26; y += 1) for (let x = centerX - 1; x <= centerX + 1; x += 1) for (let z = centerZ - 1; z <= centerZ + 1; z += 1) {
    const edge = Math.abs(x - centerX) === 1 || Math.abs(z - centerZ) === 1;
    if (edge) put(blocks, x, y, z, y >= 21 && y <= 23 ? BlockKind.GlassYellow : BlockKind.ConcreteBlack);
  }
  put(blocks, centerX, 27, centerZ, BlockKind.Lantern);
}

function mansion(blocks: Voxel[]) {
  const centerZ = -39;
  for (let x = -11; x <= 11; x += 1) for (let z = centerZ - 6; z <= centerZ + 6; z += 1) {
    put(blocks, x, 7, z, BlockKind.Stone);
    const edge = x === -11 || x === 11 || z === centerZ - 6 || z === centerZ + 6;
    if (!edge) continue;
    for (let y = 8; y <= 24; y += 1) {
      const door = z === centerZ + 6 && Math.abs(x) <= 1 && y <= 11;
      const window = (y >= 11 && y <= 14 || y >= 18 && y <= 21) && (Math.abs(x) % 4 === 2 || Math.abs(z - centerZ) === 3);
      if (!door) put(blocks, x, y, z, window ? BlockKind.GlassYellow : y === 8 || y === 16 || y === 24 || Math.abs(x) % 5 === 0 ? BlockKind.Wood : BlockKind.ConcreteBlack);
    }
  }
  for (let x = -1; x <= 1; x += 1) for (let y = 8; y <= 11; y += 1) put(blocks, x, y, centerZ + 6, BlockKind.DoorBlack);
  for (let level = 0; level < 7; level += 1) {
    const halfWidth = 12 - level * 2;
    if (halfWidth < 0) continue;
    for (let x = -halfWidth; x <= halfWidth; x += 1) for (let z = centerZ - 7; z <= centerZ + 7; z += 1) put(blocks, x, 25 + level, z, level % 2 === 0 ? BlockKind.ConcretePurple : BlockKind.ConcreteBlack);
  }
  for (let y = 25; y <= 35; y += 1) for (let x = -2; x <= 2; x += 1) for (let z = centerZ - 2; z <= centerZ + 2; z += 1) {
    if (Math.abs(x) === 2 || Math.abs(z - centerZ) === 2) put(blocks, x, y, z, y >= 29 && y <= 31 ? BlockKind.GlassYellow : BlockKind.ConcreteBlack);
  }
  put(blocks, 0, 36, centerZ, BlockKind.Lantern);
  for (const side of [-1, 1]) {
    put(blocks, side * 4, 8, centerZ + 7, BlockKind.Wood);
    put(blocks, side * 4, 9, centerZ + 7, BlockKind.Lantern);
  }
  for (let step = 0; step < 4; step += 1) for (let x = -4; x <= 4; x += 1) put(blocks, x, 7, centerZ + 7 + step, BlockKind.Stone);
}

function marketStall(blocks: Voxel[], centerX: number, centerZ: number, shopIndex: number) {
  const shop = SHOPS[shopIndex % SHOPS.length];
  for (let x = centerX - 3; x <= centerX + 3; x += 1) for (let z = centerZ - 1; z <= centerZ + 1; z += 1) put(blocks, x, 8, z, BlockKind.OakPlanks);
  for (const x of [centerX - 3, centerX + 3]) for (const z of [centerZ - 1, centerZ + 1]) for (let y = 9; y <= 11; y += 1) put(blocks, x, y, z, BlockKind.Wood);
  for (let x = centerX - 4; x <= centerX + 4; x += 1) for (let z = centerZ - 2; z <= centerZ + 2; z += 1) put(blocks, x, 12, z, Math.abs(x) % 2 === 0 ? BlockKind.ConcretePurple : BlockKind.ConcreteOrange);
  put(blocks, centerX, 9, centerZ + 1, BlockKind.Sign, { action: 'buy', item: shop.item, price: shop.price, count: 1 }, shop.name);
}

function autumnTree(blocks: Voxel[], x: number, z: number, height: number) {
  for (let y = 8; y < 8 + height; y += 1) put(blocks, x, y, z, BlockKind.Wood);
  for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) for (let dy = -2; dy <= 2; dy += 1) {
    if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 5) continue;
    put(blocks, x + dx, 8 + height + dy, z + dz, BlockKind.AutumnLeaves);
  }
}

export const HALLOWEEN_PUMPKINS: Array<readonly [number, number, number]> = [];
for (let offset = -54; offset <= 54; offset += 9) {
  if (Math.abs(offset) > 5) {
    HALLOWEEN_PUMPKINS.push([-5, 8, offset], [5, 8, offset], [offset, 8, -5], [offset, 8, 5]);
  }
}
for (const [x, z] of [[-10, -24], [10, -24], [-12, 18], [12, 18], [-22, -22], [22, -22], [-22, 22], [22, 22]] as const) HALLOWEEN_PUMPKINS.push([x, 8, z]);

function halloweenWall(blocks: Voxel[]) {
  const sides = [[0, -1], [0, 1], [-1, 0], [1, 0]] as const;
  for (const [sideX, sideZ] of sides) for (let offset = -62; offset <= 62; offset += 1) {
    if (Math.abs(offset) <= 3) continue;
    const x = sideX === 0 ? offset : sideX * 62;
    const z = sideZ === 0 ? offset : sideZ * 62;
    for (let y = 8; y <= 11; y += 1) put(blocks, x, y, z, BlockKind.Stone);
    put(blocks, x, 12, z, BlockKind.ConcretePurple);
    if ((offset + 62) % 2 === 0) put(blocks, x, 13, z, BlockKind.ConcreteBlack);
    if ((offset + 62) % 8 === 0) {
      for (let y = 8; y <= 15; y += 1) put(blocks, x, y, z, y === 13 ? BlockKind.ConcretePurple : BlockKind.ConcreteBlack);
      put(blocks, x, 16, z, BlockKind.Lantern);
    }
  }
  for (const [sideX, sideZ] of sides) {
    for (let offset = -3; offset <= 3; offset += 1) {
      const x = sideX === 0 ? offset : sideX * 62;
      const z = sideZ === 0 ? offset : sideZ * 62;
      put(blocks, x, 15, z, BlockKind.ConcretePurple);
      put(blocks, x, 16, z, BlockKind.ConcreteBlack);
    }
    for (const offset of [-4, 4]) {
      const x = sideX === 0 ? offset : sideX * 62;
      const z = sideZ === 0 ? offset : sideZ * 62;
      for (let y = 8; y <= 17; y += 1) put(blocks, x, y, z, y === 13 || y === 14 ? BlockKind.ConcretePurple : BlockKind.ConcreteBlack);
      put(blocks, x, 18, z, BlockKind.Lantern);
    }
  }
}

let villageCache: Voxel[] | null = null;

export function generateHalloweenChunk(cx: number, cz: number): GeneratedChunk {
  if (!villageCache) {
    const blocks: Voxel[] = [];
    for (let x = -VILLAGE_LIMIT; x < VILLAGE_LIMIT; x += 1) for (let z = -VILLAGE_LIMIT; z < VILLAGE_LIMIT; z += 1) {
      const plaza = Math.abs(x) <= 19 && Math.abs(z) <= 19;
      const road = Math.abs(x) <= 3 || Math.abs(z) <= 3;
      put(blocks, x, 7, z, plaza || road ? BlockKind.GrayBrick : BlockKind.AutumnGrass);
      if (road && (x === 0 || z === 0) && (x + z) % 7 === 0) put(blocks, x, 8, z, BlockKind.ConcretePurple);
    }
    const houses: Array<readonly [number, number]> = [];
    for (let x = -55; x <= 55; x += 11) for (const z of [-54, 38, 54]) if (Math.abs(x) > 4) houses.push([x, z]);
    for (let z = -25; z <= 25; z += 11) for (const x of [-54, -38, 38, 54]) if (Math.abs(z) > 4) houses.push([x, z]);
    houses.forEach(([x, z], index) => hauntedHouse(blocks, x, z, WALL_COLORS[index % WALL_COLORS.length]));
    mansion(blocks);
    for (const [index, position] of [[-14, -14], [14, -14], [14, 14], [-14, 14], [-25, -14], [25, -14], [-25, 14], [25, 14]].entries()) marketStall(blocks, position[0], position[1], index);
    for (const [x, z, height] of [[-59, -20, 6], [59, -20, 7], [-59, 20, 7], [59, 20, 6], [-25, -56, 6], [25, -56, 7], [-25, 59, 7], [25, 59, 6], [-30, 29, 6], [30, 29, 6]] as const) autumnTree(blocks, x, z, height);
    for (let offset = -56; offset <= 56; offset += 8) for (const [x, z] of [[offset, -61], [offset, 61], [-61, offset], [61, offset]] as const) {
      if (Math.abs(offset) <= 3) continue;
      for (let y = 8; y <= 10; y += 1) put(blocks, x, y, z, BlockKind.ConcreteBlack);
      put(blocks, x, 11, z, BlockKind.Lantern);
    }
    halloweenWall(blocks);
    villageCache = [...new Map(blocks.map((block) => [voxelKey(block.x, block.y, block.z), block])).values()];
  }
  return { blocks: villageCache.filter((block) => Math.floor(block.x / CHUNK_SIZE) === cx && Math.floor(block.z / CHUNK_SIZE) === cz).map((block) => ({ ...block })), water: [] };
}

export const HALLOWEEN_SPAWN = { x: 0, y: 8.51, z: 24 };
