import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { PIRATE_CHEST_OFFSETS } from './pirateShipGeometry';
import { voxelKey } from './voxel';
import type { World } from 'koota';
import { addPirateLobby } from './pirateLobby';

const wallHits = new WeakMap<World, Map<string, number>>();

export function damagePirateFortressWalls(world: World, blocks: Map<string, Voxel>, removeBlock: (block: Voxel) => void, position: { x: number; y: number; z: number }, radius = 1.6) {
  const hits = wallHits.get(world) ?? new Map<string, number>();
  for (const block of [...blocks.values()]) {
    if (block.kind !== BlockKind.GrayBrick && block.kind !== BlockKind.Stone || Math.hypot(block.x - position.x, block.y - position.y, block.z - position.z) > radius) continue;
    const key = voxelKey(block.x, block.y, block.z);
    const count = (hits.get(key) ?? 0) + 1;
    hits.set(key, count);
    if (count >= 20) {
      removeBlock(block);
      hits.delete(key);
    }
  }
  wallHits.set(world, hits);
}

export function pirateFortressSpawn(team: 'red' | 'blue' | 'green' | 'yellow' | null) {
  return { x: team === 'red' ? -24 : 24, y: 8.51, z: 3 };
}

type Put = (x: number, y: number, z: number, kind: BlockKind, protectedBlock?: boolean, facing?: Voxel['facing'], growth?: number) => Voxel | undefined;

function put(blocks: Voxel[], cx: number, cz: number, x: number, y: number, z: number, kind: BlockKind, protectedBlock = true, facing?: Voxel['facing'], growth?: number) {
  if (Math.floor(x / CHUNK_SIZE) !== cx || Math.floor(z / CHUNK_SIZE) !== cz) return;
  const block: Voxel = { x, y, z, kind, ...(protectedBlock ? { protected: true } : {}), ...(facing ? { facing } : {}), ...(growth !== undefined ? { growth } : {}) };
  blocks.push(block);
  return block;
}

function ring(blocks: Voxel[], cx: number, cz: number, centerX: number, centerZ: number, y: number, radius: number, kind: BlockKind, growth?: number) {
  for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
    put(blocks, cx, cz, centerX + dx, y, centerZ + dz, kind, true, undefined, growth);
  }
}

function filledSquare(blocks: Voxel[], cx: number, cz: number, centerX: number, centerZ: number, y: number, radius: number, kind: BlockKind) {
  for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) put(blocks, cx, cz, centerX + dx, y, centerZ + dz, kind);
}

function centralKeep(blocks: Voxel[], cx: number, cz: number, centerX: number, team: 'red' | 'blue') {
  for (let layer = 1; layer <= 18; layer += 1) {
    const y = 7 + layer;
    for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) {
      const edge = Math.max(Math.abs(dx), Math.abs(dz)) === 3;
      const entrance = dx === 0 && dz === 3 && layer <= 3;
      const window = (layer === 8 || layer === 9 || layer === 14 || layer === 15) && ((Math.abs(dx) === 3 && dz === 0) || (Math.abs(dz) === 3 && dx === 0));
      if (edge && !entrance) put(blocks, cx, cz, centerX + dx, y, dz, window ? BlockKind.Stone : BlockKind.GrayBrick);
      if (entrance) put(blocks, cx, cz, centerX, y, dz, BlockKind.DoorBlack, true, 'south');
    }
    put(blocks, cx, cz, centerX, y, 0, BlockKind.Stone);
  }
  ring(blocks, cx, cz, centerX, 0, 28, 3, BlockKind.StairStone);
  filledSquare(blocks, cx, cz, centerX, 0, 28, 2, BlockKind.GrayBrick);
  for (let y = 27; y <= 29; y += 1) for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== 2) continue;
    const window = (dx === 0 && Math.abs(dz) === 2) || (dz === 0 && Math.abs(dx) === 2);
    put(blocks, cx, cz, centerX + dx, y, dz, window ? BlockKind.Glass : BlockKind.GrayBrick);
  }
  filledSquare(blocks, cx, cz, centerX, 0, 30, 2, BlockKind.GrayBrick);
  ring(blocks, cx, cz, centerX, 0, 30, 3, BlockKind.StairStone, 1);
  ring(blocks, cx, cz, centerX, 0, 31, 3, BlockKind.StairPine);
  ring(blocks, cx, cz, centerX, 0, 32, 2, BlockKind.StairPine);
  ring(blocks, cx, cz, centerX, 0, 33, 2, BlockKind.StairPine);
  filledSquare(blocks, cx, cz, centerX, 0, 34, 1, BlockKind.StairPine);
  filledSquare(blocks, cx, cz, centerX, 0, 35, 1, BlockKind.StairPine);
  put(blocks, cx, cz, centerX, 36, 0, BlockKind.PinePlanks);
  put(blocks, cx, cz, centerX, 37, 0, BlockKind.PinePlanks);
  put(blocks, cx, cz, centerX, 38, 0, BlockKind.Stone);
  put(blocks, cx, cz, centerX, 39, 0, BlockKind.Stone);
  put(blocks, cx, cz, centerX, 40, 0, team === 'red' ? BlockKind.ConcreteRed : BlockKind.ConcreteBlue);
  for (const [dx, dy, dz] of PIRATE_CHEST_OFFSETS) {
    put(blocks, cx, cz, centerX + dx, 6 + dy, dz, BlockKind.Stone);
    put(blocks, cx, cz, centerX + dx, 7 + dy, dz, BlockKind.Chest, true, 'south');
  }
}

function outerWalls(blocks: Voxel[], cx: number, cz: number, centerX: number, team: 'red' | 'blue') {
  const color = team === 'red' ? BlockKind.ConcreteRed : BlockKind.ConcreteBlue;
  for (let dx = -17; dx <= 17; dx += 1) for (let dz = -17; dz <= 17; dz += 1) {
    const edge = Math.abs(dx) === 17 || Math.abs(dz) === 17;
    const path = Math.abs(dx) <= 1 || Math.abs(dz) <= 1;
    const pathKind = Math.abs(dx * 13 + dz * 17) % 5 === 0 ? BlockKind.Stone : Math.abs(dx * 13 + dz * 17) % 3 === 0 ? BlockKind.GrayBrick : BlockKind.Dirt;
    put(blocks, cx, cz, centerX + dx, 7, dz, path ? pathKind : BlockKind.Grass);
    if (!edge) continue;
    const gate = dz === 17 && Math.abs(dx) <= 1;
    for (let y = 8; y <= 17; y += 1) {
      if (gate && y <= 10) put(blocks, cx, cz, centerX + dx, y, dz, BlockKind.DoorBlack, true, 'north');
      else put(blocks, cx, cz, centerX + dx, y, dz, y === 12 && (dx + dz) % 4 === 0 ? BlockKind.Glass : BlockKind.GrayBrick);
    }
    if ((dx + dz) % 2 === 0) put(blocks, cx, cz, centerX + dx, 18, dz, BlockKind.Stone);
  }
  const corners: Array<[number, number]> = [[centerX - 17, -17], [centerX - 17, 17], [centerX + 17, 17]];
  for (const [towerX, towerZ] of corners) {
    for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) {
      for (let y = 8; y <= 20; y += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) === 3) put(blocks, cx, cz, towerX + dx, y, towerZ + dz, BlockKind.GrayBrick);
      }
      put(blocks, cx, cz, towerX + dx, 21, towerZ + dz, BlockKind.Stone);
      if ((dx + dz) % 2 === 0 && Math.max(Math.abs(dx), Math.abs(dz)) === 3) put(blocks, cx, cz, towerX + dx, 22, towerZ + dz, BlockKind.Stone);
    }
    put(blocks, cx, cz, towerX, 23, towerZ, color);
    put(blocks, cx, cz, towerX, 24, towerZ, color);
  }
}

function gatehouse(blocks: Voxel[], cx: number, cz: number, centerX: number, team: 'red' | 'blue') {
  for (const towerX of [centerX - 5, centerX + 5]) {
    for (let dx = -2; dx <= 2; dx += 1) for (let dz = 12; dz <= 16; dz += 1) {
      for (let y = 8; y <= 11; y += 1) {
        const edge = Math.abs(dx) === 2 || dz === 12 || dz === 16;
        if (edge) put(blocks, cx, cz, towerX + dx, y, dz, BlockKind.GrayBrick);
      }
    }
    put(blocks, cx, cz, towerX, 11, 17, BlockKind.Lantern);
    for (let y = 12; y <= 13; y += 1) for (let dx = -2; dx <= 2; dx += 1) for (let dz = 12; dz <= 16; dz += 1) {
      const edge = Math.abs(dx) === 2 || dz === 12 || dz === 16;
      if (edge) put(blocks, cx, cz, towerX + dx, y, dz, dz === 16 && Math.abs(dx) <= 1 ? BlockKind.StairStone : BlockKind.GrayBrick, true, undefined, 1);
    }
    for (let dx = -2; dx <= 2; dx += 1) for (let dz = 12; dz <= 16; dz += 1) {
      put(blocks, cx, cz, towerX + dx, 13, dz, Math.abs(dx) === 2 || dz === 12 || dz === 16 ? BlockKind.GrayBrick : BlockKind.PinePlanks);
      for (let y = 14; y <= 17; y += 1) {
        const edge = Math.abs(dx) === 2 || dz === 12 || dz === 16;
        if (edge) put(blocks, cx, cz, towerX + dx, y, dz, (dx + dz + y) % 3 === 0 ? BlockKind.Wood : BlockKind.PinePlanks);
      }
      if (Math.abs(dx) === 2 || dz === 12 || dz === 16) put(blocks, cx, cz, towerX + dx, 18, dz, BlockKind.SlabStone);
    }
    for (let y = 19; y <= 21; y += 1) for (let dx = -2; dx <= 2; dx += 1) for (let dz = 12; dz <= 16; dz += 1) {
      const edge = Math.abs(dx) === 2 || dz === 12 || dz === 16;
      if (edge) put(blocks, cx, cz, towerX + dx, y, dz, y === 20 && (dx === 0 || dz === 12 || dz === 16) ? BlockKind.Stone : BlockKind.GrayBrick);
    }
    for (let dx = -3; dx <= 3; dx += 1) for (let dz = 11; dz <= 17; dz += 1) {
      const outer = Math.max(Math.abs(dx), Math.abs(dz - 14)) === 3;
      const corner = Math.abs(dx) === 3 && Math.abs(dz - 14) === 3;
      if (outer && !corner) put(blocks, cx, cz, towerX + dx, 22, dz, BlockKind.StairStone, true, undefined, 1);
      if (outer && !corner) put(blocks, cx, cz, towerX + dx, 23, dz, BlockKind.GrayBrick);
      else put(blocks, cx, cz, towerX + dx, 23, dz, BlockKind.PinePlanks);
      if (outer && !corner && (dx + dz) % 2 === 0) put(blocks, cx, cz, towerX + dx, 24, dz, BlockKind.GrayBrick);
    }
    for (let y = 15; y <= 17; y += 1) put(blocks, cx, cz, towerX, y, 17, y % 2 === 0 ? BlockKind.ConcreteYellow : BlockKind.ConcreteRed);
    for (let y = 25; y <= 28; y += 1) put(blocks, cx, cz, towerX, y, 14, BlockKind.Wood);
    put(blocks, cx, cz, towerX, 29, 14, team === 'red' ? BlockKind.ConcreteRed : BlockKind.ConcreteYellow);
    put(blocks, cx, cz, towerX, 30, 14, team === 'red' ? BlockKind.ConcreteYellow : BlockKind.ConcreteBlue);
  }
  for (let x = centerX - 2; x <= centerX + 2; x += 1) {
    for (let y = 8; y <= 10; y += 1) put(blocks, cx, cz, x, y, 16, Math.abs(x - centerX) === 2 ? BlockKind.GrayBrick : BlockKind.DoorBlack, true, 'north');
    put(blocks, cx, cz, x, 9, 14, BlockKind.IronOre);
    for (let y = 7; y <= 13; y += 1) put(blocks, cx, cz, x, y, 17, BlockKind.IronOre);
  }
  for (let x = centerX - 2; x <= centerX + 2; x += 1) for (let z = 13; z <= 15; z += 1) put(blocks, cx, cz, x, 13, z, BlockKind.PinePlanks);
  for (let x = centerX - 2; x <= centerX + 2; x += 1) {
    put(blocks, cx, cz, x, 18, 16, x % 2 === 0 ? BlockKind.Stone : BlockKind.SlabStone);
    put(blocks, cx, cz, x, 18, 14, BlockKind.SlabStone);
  }
}

function roundTower(blocks: Voxel[], cx: number, cz: number, centerX: number, team: 'red' | 'blue') {
  const centerZ = -14;
  const shell = (radius: number, y: number, kind: BlockKind, growth?: number) => {
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
      const distance = Math.hypot(dx, dz);
      if (distance > radius + 0.35 || distance < radius - 0.85) continue;
      put(blocks, cx, cz, centerX + dx, y, centerZ + dz, kind, true, undefined, growth);
    }
  };
  for (let y = 8; y <= 25; y += 1) {
    for (let dx = -4; dx <= 4; dx += 1) for (let dz = -4; dz <= 4; dz += 1) {
      const distance = Math.hypot(dx, dz);
      if (distance > 4.5 || distance < 3.25) continue;
      const arrow = (y === 14 || y === 15 || y === 20 || y === 21) && (dx === 0 || dz === 0);
      put(blocks, cx, cz, centerX + dx, y, centerZ + dz, arrow ? BlockKind.Stone : BlockKind.GrayBrick);
    }
  }
  shell(4, 25, BlockKind.StairStone, 1);
  for (let y = 26; y <= 29; y += 1) {
    for (let dx = -4; dx <= 4; dx += 1) for (let dz = -4; dz <= 4; dz += 1) {
      const distance = Math.hypot(dx, dz);
      if (distance > 4.5 || distance < 3.25) continue;
      const window = (y === 27 || y === 28) && (dx === 0 || dz === 0);
      const beam = Math.abs(dx) >= 3 && Math.abs(dz) >= 3;
      put(blocks, cx, cz, centerX + dx, y, centerZ + dz, window ? BlockKind.TrapdoorOakSmall : beam ? BlockKind.Wood : BlockKind.PinePlanks);
    }
  }
  shell(5, 30, BlockKind.ConcreteBlack);
  shell(4, 31, BlockKind.ConcreteBlack);
  shell(3, 32, BlockKind.ConcreteBlack);
  shell(3, 33, BlockKind.ConcreteBlack);
  shell(2, 34, BlockKind.ConcreteBlack);
  shell(2, 35, BlockKind.ConcreteBlack);
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(blocks, cx, cz, centerX + dx, 36, centerZ + dz, BlockKind.ConcreteBlack);
  for (let y = 37; y <= 40; y += 1) put(blocks, cx, cz, centerX, y, centerZ, BlockKind.ConcreteBlack);
  put(blocks, cx, cz, centerX, 39, centerZ, BlockKind.Wood);
  put(blocks, cx, cz, centerX + 1, 39, centerZ, team === 'red' ? BlockKind.ConcreteRed : BlockKind.ConcreteBlue);
  put(blocks, cx, cz, centerX + 2, 39, centerZ, BlockKind.ConcreteYellow);
}

function hill(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  for (let y = 1; y <= 6; y += 1) {
    const radius = 23 - y;
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
      const edge = Math.max(Math.abs(dx), Math.abs(dz));
      if (edge > radius || edge < radius - 2 || dx === 0 && dz > 17) continue;
      const kind = Math.abs(dx * 7 + dz * 11 + y) % 4 === 0 ? BlockKind.Stone : BlockKind.GrayBrick;
      put(blocks, cx, cz, centerX + dx, y, dz, kind);
    }
  }
  for (let step = 0; step < 10; step += 1) for (let dx = -1; dx <= 1; dx += 1) put(blocks, cx, cz, centerX + dx, 6 + Math.floor(step / 4), 18 + step, step % 3 === 0 ? BlockKind.Stone : BlockKind.Dirt);
}

function logis(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  for (let dx = -5; dx <= 5; dx += 1) for (let dz = -12; dz <= -4; dz += 1) {
    put(blocks, cx, cz, centerX + dx, 7, dz, BlockKind.PinePlanks);
    const edge = Math.abs(dx) === 5 || dz === -12 || dz === -4;
    for (let y = 8; y <= 12; y += 1) {
      if (!edge) continue;
      const door = dz === -4 && dx === 0 && y <= 10;
      const window = y === 10 && (dx === 0 || dz === -12 || dz === -4) && (dx + dz) % 3 === 0;
      if (door) put(blocks, cx, cz, centerX + dx, y, dz, BlockKind.DoorBrown, true, 'south');
      else put(blocks, cx, cz, centerX + dx, y, dz, window ? BlockKind.Glass : BlockKind.GrayBrick);
    }
  }
  for (let layer = 0; layer < 5; layer += 1) {
    for (let dx = -5 + layer; dx <= 5 - layer; dx += 1) for (let dz = -12 + layer; dz <= -4 - layer; dz += 1) {
      const edge = dx === -5 + layer || dx === 5 - layer || dz === -12 + layer || dz === -4 - layer;
      put(blocks, cx, cz, centerX + dx, 13 + layer, dz, edge ? BlockKind.StairPine : BlockKind.PinePlanks);
    }
  }
}

function stable(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  const centerZ = 7;
  for (const dx of [-3, 2]) for (const dz of [-2, 2]) for (let y = 8; y <= 11; y += 1) put(blocks, cx, cz, centerX - 9 + dx, y, centerZ + dz, BlockKind.Wood);
  for (let dx = -3; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) put(blocks, cx, cz, centerX - 9 + dx, 12, centerZ + dz, BlockKind.SlabPine);
  for (const [dx, dz] of [[-2, -1], [-1, -1], [1, 0], [-2, 1], [1, 1], [0, -1], [-1, 1], [1, -1], [0, 1], [-2, 0]] as const) put(blocks, cx, cz, centerX - 9 + dx, 8, centerZ + dz, BlockKind.ConcreteYellow);
  put(blocks, cx, cz, centerX - 9, 7, centerZ, BlockKind.GrayBrick);
  put(blocks, cx, cz, centerX - 9, 8, centerZ, BlockKind.CalmWater);
}

function forge(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  const centerZ = 7;
  for (const dx of [-3, 2]) for (const dz of [-2, 2]) for (let y = 8; y <= 11; y += 1) put(blocks, cx, cz, centerX + 9 + dx, y, centerZ + dz, BlockKind.Wood);
  for (let dx = -3; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) put(blocks, cx, cz, centerX + 9 + dx, 12, centerZ + dz, BlockKind.SlabPine);
  put(blocks, cx, cz, centerX + 8, 8, centerZ - 1, BlockKind.Furnace);
  put(blocks, cx, cz, centerX + 10, 8, centerZ - 1, BlockKind.Furnace);
  put(blocks, cx, cz, centerX + 8, 8, centerZ + 1, BlockKind.IronOre);
  put(blocks, cx, cz, centerX + 10, 8, centerZ + 1, BlockKind.Stone);
  put(blocks, cx, cz, centerX + 9, 8, centerZ, BlockKind.Campfire);
  for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) put(blocks, cx, cz, centerX + 9 + dx, 8, centerZ + dz, BlockKind.Glass);
  for (const [dx, dz] of [[-2, 1], [2, -1], [2, 1], [-2, -1]] as const) put(blocks, cx, cz, centerX + 9 + dx, 8, centerZ + dz, BlockKind.Wood);
}

function well(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  const centerZ = 6;
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(blocks, cx, cz, centerX + dx, 6, centerZ + dz, BlockKind.GrayBrick);
  put(blocks, cx, cz, centerX, 6, centerZ, BlockKind.CalmWater);
  for (const dx of [-1, 1]) for (const dz of [-1, 1]) for (let y = 7; y <= 8; y += 1) put(blocks, cx, cz, centerX + dx, y, centerZ + dz, BlockKind.Wood);
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(blocks, cx, cz, centerX + dx, 9, centerZ + dz, BlockKind.SlabPine);
  put(blocks, cx, cz, centerX, 8, centerZ, BlockKind.Lantern);
}

// Traversable routes, separate from decorative roof stairs. The wider spiral
// has room for the player's shoulders and enough clearance under the next turn.
export function fortressStairRoutes(): Voxel[][] {
  const perimeter = [[0, 2], [-1, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1], [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2], [2, -1], [2, 0], [2, 1], [2, 2], [1, 2]];
  const spiral: Voxel[] = [];
  for (let step = 0; step <= 21; step++) {
    const [x, z] = perimeter[step % perimeter.length];
    const [px, pz] = perimeter[(step + perimeter.length - 1) % perimeter.length];
    const facing = x > px ? 'east' : x < px ? 'west' : z > pz ? 'north' : 'south';
    spiral.push({ x, y: 7 + step, z, kind: step === 0 || step === 21 || Math.abs(x) === 2 && Math.abs(z) === 2 ? BlockKind.PinePlanks : BlockKind.StairPine, facing });
  }
  const routes = [spiral];
  for (const side of [-1, 1]) for (const width of [12, 13]) {
    const flight: Voxel[] = [{ x: side * width, y: 7, z: 6, kind: BlockKind.GrayBrick }];
    for (let step = 0; step < 10; step++) flight.push({ x: side * width, y: 8 + step, z: 7 + step, kind: BlockKind.StairStone, facing: 'north' });
    flight.push({ x: side * width, y: 17, z: 17, kind: BlockKind.GrayBrick });
    routes.push(flight);
  }
  return routes;
}

function finishFortressStairs(blocks: Voxel[], centerX: number) {
  const index = new Map(blocks.map(block => [voxelKey(block.x, block.y, block.z), block]));
  const routes = fortressStairRoutes().flat();
  // Carve first, then place: later decorative passes cannot obstruct the route.
  for (const step of routes) for (let dy = 1; dy <= 3; dy++) index.delete(voxelKey(centerX + step.x, step.y + dy, step.z));
  for (const step of routes) {
    const block = { ...step, x: centerX + step.x, protected: true };
    index.set(voxelKey(block.x, block.y, block.z), block);
  }
  return [...index.values()];
}

function courtyardDetails(blocks: Voxel[], cx: number, cz: number, centerX: number) {
  const lamps: Array<[number, number]> = [];
  for (const x of [-10, 10]) for (const z of [-8, -4, 0, 4, 8]) lamps.push([x, z]);
  for (const z of [-10, 10]) for (const x of [-8, -4, 4, 8]) lamps.push([x, z]);
  lamps.push([-2, 4], [2, 4]);
  for (const [dx, dz] of lamps) {
    for (let y = 8; y <= 10; y += 1) put(blocks, cx, cz, centerX + dx, y, dz, BlockKind.Wood);
    put(blocks, cx, cz, centerX + dx, 11, dz, BlockKind.Lantern);
  }
  for (let index = 0; index < 15; index += 1) {
    const x = ((index * 7) % 21) - 10;
    const z = ((index * 11) % 19) - 9;
    put(blocks, cx, cz, centerX + x, 8, z, index % 2 === 0 ? BlockKind.Wood : BlockKind.ConcreteYellow);
  }
  for (let index = 0; index < 24; index += 1) {
    const side = index % 4;
    const x = side === 0 ? -11 : side === 1 ? 11 : ((index * 5) % 19) - 9;
    const z = side === 2 ? -11 : side === 3 ? 11 : ((index * 7) % 19) - 9;
    put(blocks, cx, cz, centerX + x, 8 + index % 3, z, BlockKind.Leaves);
  }
  for (let index = 0; index < 18; index += 1) {
    const x = ((index * 9) % 19) - 9;
    const z = ((index * 5) % 17) - 8;
    put(blocks, cx, cz, centerX + x, 8, z, index % 3 === 0 ? BlockKind.Corn : index % 3 === 1 ? BlockKind.Wheat : BlockKind.Tomato);
  }
}

function fortress(blocks: Voxel[], cx: number, cz: number, centerX: number, team: 'red' | 'blue') {
  hill(blocks, cx, cz, centerX);
  outerWalls(blocks, cx, cz, centerX, team);
  gatehouse(blocks, cx, cz, centerX, team);
  roundTower(blocks, cx, cz, centerX + 14, team);
  centralKeep(blocks, cx, cz, centerX, team);
  logis(blocks, cx, cz, centerX);
  stable(blocks, cx, cz, centerX);
  forge(blocks, cx, cz, centerX);
  well(blocks, cx, cz, centerX);
  courtyardDetails(blocks, cx, cz, centerX);
}

export function pirateFortressBlocks(centerX: number, centerZ: number, team: 'red' | 'blue'): Voxel[] {
  const blocks = new Map<string, Voxel>();
  const minCx = Math.floor((centerX - 23) / CHUNK_SIZE);
  const maxCx = Math.floor((centerX + 23) / CHUNK_SIZE);
  const minCz = Math.floor(-23 / CHUNK_SIZE);
  const maxCz = Math.floor(27 / CHUNK_SIZE);
  for (let cx = minCx; cx <= maxCx; cx += 1) for (let cz = minCz; cz <= maxCz; cz += 1) {
    const generated: Voxel[] = [];
    hill(generated, cx, cz, centerX);
    outerWalls(generated, cx, cz, centerX, team);
    gatehouse(generated, cx, cz, centerX, team);
    roundTower(generated, cx, cz, centerX + 14, team);
    centralKeep(generated, cx, cz, centerX, team);
    logis(generated, cx, cz, centerX);
    stable(generated, cx, cz, centerX);
    forge(generated, cx, cz, centerX);
    well(generated, cx, cz, centerX);
    courtyardDetails(generated, cx, cz, centerX);
    for (const block of generated) blocks.set(voxelKey(block.x, block.y, block.z), block);
  }
  return finishFortressStairs([...blocks.values()], centerX).map(block => ({ ...block, z: block.z + centerZ }));
}

export function generatePirateFortressChunk(cx: number, cz: number): GeneratedChunk {
  const blocks: Voxel[] = [];
  for (const [centerX, team] of [[-16, 'red'], [16, 'blue']] as const) {
    const fort: Voxel[] = [];
    fortress(fort, cx, cz, centerX, team);
    blocks.push(...finishFortressStairs(fort, centerX).filter(b => Math.floor(b.x / CHUNK_SIZE) === cx && Math.floor(b.z / CHUNK_SIZE) === cz));
  }
  addPirateLobby(blocks, cx, cz, true);
  return { blocks, water: [] };
}
