import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { inStairwell, writeBuildingStairs } from './buildingStairs';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], open?: boolean, growth?: number, text?: string) => void;
type Remove = (x: number, y: number, z: number) => void;
const copper = BlockKind.ConcreteGreen;

export function writeParisBuilding(put: Put, centerX: number, ground: number, centerZ: number, half = 11) {
  const limestone = BlockKind.BeigeBrick;
  const roof = BlockKind.ConcreteGray;
  const at = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing']) => put(centerX + x, ground + y, centerZ + z, kind, facing);
  for (let floor = 0; floor <= 5; floor++) {
    const y = floor * 4;
    for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) {
      if (floor > 0 && inStairwell(x, z, 4)) continue;
      at(x, y, z, floor === 0 ? BlockKind.GrayBrick : Math.abs(x) === half || Math.abs(z) === half ? limestone : BlockKind.OakPlanks);
    }
    if (floor === 5) break;
    for (const side of [-1, 1]) for (let offset = -half; offset <= half; offset++) {
      const bay = Math.abs(offset) < half - 1 && ((offset + half) % 4 === 1 || (offset + half) % 4 === 2);
      for (let dy = 1; dy <= 4; dy++) {
        const kind = dy === 4 || !bay ? limestone : floor === 0 ? BlockKind.Glass : BlockKind.GlassLightBlue;
        at(side * half, y + dy, offset, kind);
        if (floor === 0 && side === 1 && Math.abs(offset) <= 1 && dy <= 3) continue;
        at(offset, y + dy, side * half, kind);
      }
      // Continuous wrought-iron balconies on the principal and top storeys.
      if (floor === 1 || floor === 4) {
        at(offset, y, side * (half + 1), BlockKind.SlabBeigeBrick);
        at(offset, y + 1, side * (half + 1), BlockKind.TrapdoorBlack, side === 1 ? 'north' : 'south');
        at(side * (half + 1), y, offset, BlockKind.SlabBeigeBrick);
        at(side * (half + 1), y + 1, offset, BlockKind.TrapdoorBlack, side === 1 ? 'west' : 'east');
      } else if (floor > 0 && bay) {
        at(offset, y, side * (half + 1), BlockKind.SlabBeigeBrick);
        at(side * (half + 1), y, offset, BlockKind.SlabBeigeBrick);
      }
    }
    writeBuildingStairs(at, 0, y, 0, 4);
    at(2, y + 3, 2, BlockKind.Lantern);
  }
  at(0, 1, half, BlockKind.DoorBrown, 'north');
  for (const x of [-2, 2]) {
    at(x, 2, half + 1, BlockKind.Lantern);
    for (let y = 1; y <= 3; y++) at(x, y, half, BlockKind.BeigeBrick);
  }
  for (const side of [-1, 1]) for (let offset = -half - 1; offset <= half + 1; offset++) {
    at(offset, 20, side * (half + 1), BlockKind.SlabBeigeBrick);
    at(side * (half + 1), 20, offset, BlockKind.SlabBeigeBrick);
  }
  // A steep lower mansard and shallow zinc cap, with distinct dormer windows.
  for (let tier = 0; tier <= 5; tier++) {
    const extent = half - Math.floor(tier * 0.6);
    for (let x = -extent; x <= extent; x++) for (let z = -extent; z <= extent; z++) {
      if (tier < 5 && Math.abs(x) !== extent && Math.abs(z) !== extent) continue;
      at(x, 21 + tier, z, roof);
    }
  }
  for (const side of [-1, 1]) for (let bay = -half + 3; bay <= half - 3; bay += 4) {
    for (let dy = 0; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) {
      const kind = dx === 0 && dy < 2 ? BlockKind.GlassLightBlue : BlockKind.BeigeBrick;
      at(bay + dx, 22 + dy, side * (half - 1), kind);
      at(side * (half - 1), 22 + dy, bay + dx, kind);
    }
    at(bay, 25, side * (half - 1), BlockKind.SlabStone);
    at(side * (half - 1), 25, bay, BlockKind.SlabStone);
  }
  for (const x of [-half + 3, half - 3]) for (let y = 25; y <= 29; y++) {
    at(x, y, 2, y === 29 ? BlockKind.SlabStone : BlockKind.RedBrick);
    at(x, y, 3, y === 29 ? BlockKind.SlabStone : BlockKind.RedBrick);
  }
}

export function writeParisMetro(put: Put, remove: Remove, centerX: number, ground: number, startZ: number) {
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = 1; dz <= 5; dz += 1) {
    for (let y = ground - 4; y <= ground; y += 1) remove(centerX + dx, y, startZ + dz);
    for (let step = 0; step < 5; step += 1) put(centerX + dx, ground - 1 - step, startZ + 1 + step, BlockKind.StairStone, 'south');
  }
  for (let dx = -2; dx <= 2; dx += 1) for (let dz = 0; dz <= 6; dz += 1) {
    const border = Math.abs(dx) === 2 || dz === 0 || dz === 6;
    if (border && dz !== 6) put(centerX + dx, ground, startZ + dz, BlockKind.GrayBrick);
    if (border && dz !== 6) put(centerX + dx, ground + 1, startZ + dz, Math.abs(dx) === 2 && (dz === 0 || dz === 6) ? copper : BlockKind.TrapdoorIronSmall);
    if (dz === 6 && Math.abs(dx) === 2) {
      put(centerX + dx, ground + 1, startZ + dz, copper);
      put(centerX + dx, ground + 2, startZ + dz, copper);
      put(centerX + dx, ground + 3, startZ + dz, BlockKind.Lantern);
    }
    if (Math.abs(dx) === 2 && dz > 0 && dz < 6) for (let y = ground - 3; y <= ground - 1; y += 1) put(centerX + dx, y, startZ + dz, BlockKind.ConcreteWhite);
  }
  for (const dx of [-2, 2]) for (let dz = 1; dz <= 5; dz += 1) put(centerX + dx, ground - 2, startZ + dz, BlockKind.Lantern);
  for (let dx = -2; dx <= 2; dx += 1) put(centerX + dx, ground + 4, startZ + 6, BlockKind.SlabConcreteGreen);
  put(centerX, ground + 4, startZ + 7, BlockKind.Sign, 'north', undefined, undefined, 'MÉTROPOLITAIN');
  put(centerX - 2, ground + 2, startZ + 5, BlockKind.Sign, 'east', undefined, undefined, 'PLAN');
}
