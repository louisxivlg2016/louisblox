import { BlockKind } from './voxel';
import type { Voxel } from './voxel';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], open?: boolean, growth?: number) => void;

const white = BlockKind.ConcreteWhite;
const quartz = BlockKind.SlabWhiteBrick;
const quartzStairs = BlockKind.StairWhiteBrick;
const dark = BlockKind.ConcreteBlack;
const blue = BlockKind.GlassBlue;
const cyan = BlockKind.GlassCyan;
const clear = BlockKind.GlassWhite;
const leaves = BlockKind.Leaves;
const water = BlockKind.CalmWater;
const light = BlockKind.Lantern;

export function writeModernVilla(put: Put, centerX: number, ground: number, centerZ: number) {
  for (let dx = -15; dx <= 16; dx += 1) for (let dz = -10; dz <= 11; dz += 1) put(centerX + dx, ground - 1, centerZ + dz, white);

  for (let dx = -13; dx <= -3; dx += 1) for (let dz = 4; dz <= 10; dz += 1) {
    put(centerX + dx, ground - 1, centerZ + dz, white);
    const edge = dx === -13 || dx === -3 || dz === 4 || dz === 10;
    put(centerX + dx, ground, centerZ + dz, edge && dz === 10 ? clear : edge ? white : water);
  }
  for (const x of [-11, -5]) {
    put(centerX + x, ground + 1, centerZ + 11, BlockKind.StairWhiteBrick, 'north');
  }

  for (let dx = -5; dx <= 5; dx += 1) for (let y = ground; y <= ground + 6; y += 1) for (let dz = -9; dz <= -2; dz += 1) {
    if (Math.abs(dx) !== 5 && dz !== -9 && dz !== -2 || dx === 0 && dz === -2 && y === ground + 1) continue;
    put(centerX - 10 + dx, y, centerZ + dz, (dx + dz + y) % 4 === 0 ? dark : clear);
  }
  for (let dx = -6; dx <= 6; dx += 1) for (let y = ground; y <= ground + 6; y += 1) for (let dz = -9; dz <= 0; dz += 1) {
    if (Math.abs(dx) !== 6 && dz !== -9 && dz !== 0) continue;
    put(centerX + 8 + dx, y, centerZ + dz, (dx + dz + y) % 4 === 0 ? white : clear);
  }
  for (let dx = -5; dx <= 5; dx += 1) for (let dz = -9; dz <= -2; dz += 1) {
    if (Math.abs(dx) === 5 || dz === -9 || dz === -2) put(centerX - 10 + dx, ground + 7, centerZ + dz, white);
  }
  for (let dx = -6; dx <= 6; dx += 1) for (let dz = -9; dz <= 0; dz += 1) {
    if (Math.abs(dx) === 6 || dz === -9 || dz === 0) put(centerX + 8 + dx, ground + 7, centerZ + dz, white);
  }
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = 12; dz <= 15; dz += 1) put(centerX + dx, ground - 1, centerZ + dz, white);
  for (let step = 0; step < 8; step += 1) for (let dx = -1; dx <= 1; dx += 1) for (let depth = 0; depth < 2; depth += 1) {
    put(centerX + dx, ground + step, centerZ + 14 - step * 2 - depth, dx === 1 ? BlockKind.Ladder : quartzStairs, 'north');
  }
  for (let dx = -1; dx <= 1; dx += 1) put(centerX + dx, ground + 8, centerZ - 2, quartz);

  for (const [wingX, wingZ, sizeX, sizeZ] of [[-10, -5, 5, 4], [8, -4, 6, 5]] as const) {
    for (let dx = -sizeX; dx <= sizeX; dx += 1) for (let dz = -sizeZ; dz <= sizeZ; dz += 1) {
      put(centerX + wingX + dx, ground + 8, centerZ + dz, quartz);
      if (Math.abs(dx) === sizeX || Math.abs(dz) === sizeZ) put(centerX + wingX + dx, ground + 9, centerZ + dz, blue);
      if ((dx + dz) % 4 === 0) put(centerX + wingX + dx, ground + 9, centerZ + dz, BlockKind.Grass);
      if ((dx + dz) % 5 === 0) put(centerX + wingX + dx, ground + 10, centerZ + dz, leaves);
    }
  }

  for (let y = ground + 9; y <= ground + 13; y += 1) for (let dx = -5; dx <= 5; dx += 1) for (let dz = -9; dz <= -2; dz += 1) {
    if (Math.abs(dx) !== 5 && dz !== -9 && dz !== -2 || dx === 0 && dz === -2 && y === ground + 10) continue;
    const frame = Math.abs(dx) === 5 || dz === -9 || dz === -2 || y === ground + 13;
    put(centerX - 10 + dx, y, centerZ + dz, frame ? white : (dx + dz) % 3 === 0 ? dark : clear);
  }
  for (let y = ground + 9; y <= ground + 13; y += 1) for (let dx = -6; dx <= 6; dx += 1) for (let dz = -9; dz <= 0; dz += 1) {
    if (Math.abs(dx) !== 6 && dz !== -9 && dz !== 0) continue;
    const frame = Math.abs(dx) === 6 || dz === -9 || dz === 0 || y === ground + 13;
    put(centerX + 8 + dx, y, centerZ + dz, frame ? white : (dx + dz) % 3 === 0 ? dark : clear);
  }
  put(centerX - 10, ground, centerZ - 2, BlockKind.DoorBlack, 'north');
  put(centerX - 10, ground + 9, centerZ - 2, BlockKind.DoorWhite, 'north');
  for (let dx = -15; dx <= 16; dx += 1) for (let dz = -10; dz <= 0; dz += 1) put(centerX + dx, ground + 14, centerZ + dz, quartz);

  for (let y = ground + 7; y <= ground + 11; y += 1) {
    put(centerX, y, centerZ - 3, dark);
    put(centerX + 1, y, centerZ - 3, clear);
  }

  for (let dz = -1; dz <= 5; dz += 1) {
    for (let y = ground; y <= ground + 5; y += 1) put(centerX + 15, y, centerZ + dz, water);
    put(centerX + 15, ground, centerZ + dz, dz === 5 ? water : white);
    put(centerX + 16, ground + 1, centerZ + dz, leaves);
  }
  for (let dx = 12; dx <= 16; dx += 1) for (let dz = 8; dz <= 10; dz += 1) put(centerX + dx, ground, centerZ + dz, BlockKind.SlabPine);
  put(centerX + 16, ground + 1, centerZ + 10, BlockKind.TrapdoorBlack);
  put(centerX + 15, ground, centerZ + 11, BlockKind.SlabPine);

  put(centerX - 10, ground + 1, centerZ - 8, dark);
  put(centerX - 10, ground + 2, centerZ - 8, dark);
  for (const [dx, dz] of [[-2, -3], [-1, -3], [0, -3], [1, -3], [2, -3], [2, -4], [2, -5]] as const) put(centerX - 10 + dx, ground + 1, centerZ + dz, quartzStairs, 'south');
  for (let dx = -1; dx <= 1; dx += 1) put(centerX - 10 + dx, ground + 1, centerZ - 4, quartz);
  put(centerX - 15, ground + 1, centerZ - 3, leaves);
  put(centerX - 12, ground + 1, centerZ - 5, BlockKind.CarpetWhite);
  put(centerX - 12, ground, centerZ - 5, light);

  for (let dx = -5; dx <= 5; dx += 1) {
    put(centerX + 8 + dx, ground + 1, centerZ - 8, dx === -5 ? BlockKind.IronOre : dx === -4 || dx === -3 ? BlockKind.Furnace : quartz);
    put(centerX + 8 + dx, ground + 2, centerZ - 8, dx === -5 ? BlockKind.DoorBlack : quartz);
  }
  for (let dx = -2; dx <= 3; dx += 1) put(centerX + 8 + dx, ground + 1, centerZ - 3, quartz);
  for (const dx of [-2, 0, 2]) put(centerX + 8 + dx, ground + 1, centerZ - 2, BlockKind.TrapdoorBlack);
  for (let dx = -2; dx <= 2; dx += 1) put(centerX + 8 + dx, ground + 1, centerZ, BlockKind.SlabPine);
  put(centerX + 8, ground + 1, centerZ - 8, BlockKind.CalmWater);

  for (const [dx, dz] of [[-14, -7], [12, -7], [-14, -4], [12, -4], [-14, -1], [12, -1]] as const) {
    put(centerX + dx, ground + 9, centerZ + dz, BlockKind.Grass);
    put(centerX + dx, ground + 10, centerZ + dz, leaves);
    put(centerX + dx, ground + 11, centerZ + dz, dx % 2 === 0 ? BlockKind.Tomato : BlockKind.Corn);
  }
}
