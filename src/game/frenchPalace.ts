import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { inStairwell, writeBuildingStairs } from './buildingStairs';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], growth?: number) => void;

const sandstone = BlockKind.BeigeBrick;
const quartz = BlockKind.ConcreteWhite;
const quartzStairs = BlockKind.StairWhiteBrick;
const quartzSlab = BlockKind.SlabWhiteBrick;
const copper = BlockKind.ConcreteGreen;
const iron = BlockKind.IronOre;
const clear = BlockKind.GlassLightBlue;
const dark = BlockKind.ConcreteBlack;
const water = BlockKind.CalmWater;
const leaves = BlockKind.Leaves;
const light = BlockKind.Lantern;

function octagon(put: Put, centerX: number, y: number, centerZ: number, radius: number, kind: BlockKind, growth?: number) {
  for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
    const distance = Math.hypot(dx, dz);
    if (distance > radius + 0.35 || distance < radius - 0.85) continue;
    put(centerX + dx, y, centerZ + dz, kind, undefined, growth);
  }
}

function dome(put: Put, centerX: number, baseY: number, centerZ: number, flag = true) {
  for (let y = baseY + 24; y <= baseY + 33; y += 1) for (let dx = -7; dx <= 7; dx += 1) for (let dz = -7; dz <= 7; dz += 1) {
    const distance = Math.hypot(dx, dz);
    if (distance > 7.35 || distance < 6.1) continue;
    const rib = dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz);
    put(centerX + dx, y, centerZ + dz, rib ? quartz : (dx + dz + y) % 4 === 0 ? quartz : clear);
  }
  octagon(put, centerX, baseY + 34, centerZ, 7, quartzStairs, 1);
  for (let tier = 0; tier < 10; tier += 1) {
    const radius = Math.max(2, 6 - Math.floor(tier / 2));
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius && radius > 2) continue;
      const rib = dx === 0 || dz === 0 || Math.abs(dx) === Math.abs(dz);
      put(centerX + dx, baseY + 35 + tier, centerZ + dz, rib ? sandstone : copper);
    }
  }
  for (let y = baseY + 45; y <= baseY + 47; y += 1) for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) === 2) put(centerX + dx, y, centerZ + dz, (dx + dz) % 2 === 0 ? clear : sandstone);
  }
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) put(centerX + dx, baseY + 48, centerZ + dz, copper);
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(centerX + dx, baseY + 49, centerZ + dz, copper);
  for (let y = baseY + 50; y <= baseY + 52; y += 1) put(centerX, y, centerZ, iron);
  if (flag) {
    put(centerX + 1, baseY + 52, centerZ, BlockKind.ConcreteGreen);
    put(centerX + 2, baseY + 52, centerZ, BlockKind.ConcreteGreen);
    put(centerX + 3, baseY + 52, centerZ, BlockKind.ConcreteGreen);
  }
}

function wing(put: Put, centerX: number, baseY: number, centerZ: number, halfX: number, halfZ: number, roof: BlockKind) {
  for (let floor = 0; floor < 3; floor++) {
    const floorY = baseY + 5 + floor * 6;
    for (let dx = -halfX; dx <= halfX; dx++) for (let dz = -halfZ; dz <= halfZ; dz++) {
      if (floor === 0 || !inStairwell(dx, dz, 6)) put(centerX + dx, floorY, centerZ + dz, quartz);
      if (Math.abs(dx) !== halfX && Math.abs(dz) !== halfZ) continue;
      const offset = Math.abs(dz) === halfZ ? dx : dz;
      for (let dy = 1; dy <= 5; dy++) {
        if (floor === 0 && Math.abs(dx) <= 1 && Math.abs(dz) === halfZ && dy <= 3) continue;
        const window = Math.abs(offset) < (Math.abs(dz) === halfZ ? halfX : halfZ) - 1 && (offset + 30) % 4 < 2 && dy <= 3;
        put(centerX + dx, floorY + dy, centerZ + dz, dy === 5 ? quartz : window ? clear : sandstone);
      }
    }
    if (floor < 2) writeBuildingStairs(put, centerX, floorY, centerZ, 6, quartzStairs);
    put(centerX + 2, floorY + 4, centerZ, light);
  }
  for (const side of [-1, 1]) put(centerX, baseY + 6, centerZ + side * halfZ, BlockKind.DoorBlack, side === 1 ? 'north' : 'south');
  for (let tier = 0; tier <= 5; tier++) {
    const hx = halfX + 1 - tier, hz = halfZ + 1 - tier;
    for (let dx = -hx; dx <= hx; dx++) for (let dz = -hz; dz <= hz; dz++) {
      if (tier < 5 && Math.abs(dx) !== hx && Math.abs(dz) !== hz) continue;
      put(centerX + dx, baseY + 23 + tier, centerZ + dz, tier === 0 ? quartzSlab : roof);
    }
  }
}

function fountain(put: Put, centerX: number, ground: number, centerZ: number) {
  for (let dx = -5; dx <= 5; dx += 1) for (let dz = -5; dz <= 5; dz += 1) {
    const distance = Math.hypot(dx, dz);
    if (distance > 5.4) continue;
    put(centerX + dx, ground - 1, centerZ + dz, distance > 4.2 ? quartzSlab : distance > 3.8 ? quartz : water);
  }
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) for (let y = ground + 1; y <= ground + 2; y += 1) put(centerX + dx, y, centerZ + dz, quartz);
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) put(centerX + dx, ground + 3, centerZ + dz, Math.max(Math.abs(dx), Math.abs(dz)) === 2 ? quartzSlab : quartz);
  for (let y = ground + 4; y <= ground + 5; y += 1) put(centerX, y, centerZ, quartz);
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(centerX + dx, ground + 6, centerZ + dz, dx === 0 && dz === 0 ? quartz : quartzSlab);
  put(centerX, ground + 7, centerZ, light);
  put(centerX, ground + 8, centerZ, water);
}

function gardens(put: Put, centerX: number, ground: number, centerZ: number) {
  for (const x of [-18, 18]) for (const z of [16, 36]) {
    for (let dx = -6; dx <= 6; dx += 1) for (let dz = -5; dz <= 5; dz += 1) {
      if (Math.abs(dx) === 6 || Math.abs(dz) === 5) put(centerX + x + dx, ground, centerZ + z + dz, leaves);
      else if ((dx + dz) % 3 === 0) put(centerX + x + dx, ground, centerZ + z + dz, (dx + dz) % 2 === 0 ? BlockKind.Tomato : BlockKind.Corn);
    }
    for (let y = ground + 1; y <= ground + 3; y += 1) put(centerX + x, y, centerZ + z, BlockKind.Wood);
    for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) put(centerX + x + dx, ground + 4, centerZ + z + dz, leaves);
  }
  for (let z = 12; z <= 46; z += 1) for (const x of [-1, 0, 1]) put(centerX + x, ground, centerZ + z, (x + z) % 4 === 0 ? BlockKind.GrayBrick : BlockKind.Dirt);
  fountain(put, centerX, ground, centerZ + 26);
}

export function writeFrenchPalace(put: Put, centerX: number, ground: number, centerZ: number) {
  for (let dx = -32; dx <= 32; dx += 1) for (let dz = -17; dz <= 11; dz += 1) for (let y = ground; y <= ground + 5; y += 1) put(centerX + dx, y, centerZ + dz, y === ground + 5 ? quartzSlab : sandstone);
  for (let step = 0; step < 6; step += 1) {
    for (let dx = -4; dx <= 4; dx += 1) put(centerX + dx, ground + step, centerZ + 17 - step, quartzStairs, 'south');
    for (const side of [-1, 1]) {
      put(centerX + side * 20, ground + step, centerZ + 17 - step, quartzStairs, 'south');
      put(centerX + side * 21, ground + step - 1, centerZ + 17 - step, water);
    }
  }
  wing(put, centerX - 25, ground + 1, centerZ - 3, 7, 12, dark);
  wing(put, centerX + 25, ground + 1, centerZ - 3, 7, 12, dark);
  wing(put, centerX - 12, ground + 1, centerZ - 3, 6, 9, dark);
  wing(put, centerX + 12, ground + 1, centerZ - 3, 6, 9, dark);
  wing(put, centerX, ground + 1, centerZ - 3, 6, 9, dark);
  for (const x of [-4, -1, 1, 4]) for (let y = ground + 6; y <= ground + 17; y += 1) put(centerX + x, y, centerZ - 12, quartz);
  for (const x of [-2, 0, 2]) for (let y = ground + 6; y <= ground + 9; y += 1) put(centerX + x, y, centerZ - 12, BlockKind.DoorBlack, 'south');
  for (let tier = 0; tier < 5; tier += 1) for (let dx = -6 + tier; dx <= 6 - tier; dx += 1) put(centerX + dx, ground + 18 + tier, centerZ - 12, quartzStairs);
  for (const side of [-1, 1]) for (let tier = 0; tier < 8; tier += 1) {
    const radius = Math.max(1, 3 - Math.floor(tier / 2));
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) put(centerX + side * 15 + dx, ground + 25 + tier, centerZ - 3 + dz, tier % 3 === 0 ? sandstone : copper);
  }
  dome(put, centerX, ground + 1, centerZ - 3);
  gardens(put, centerX, ground, centerZ);
}
