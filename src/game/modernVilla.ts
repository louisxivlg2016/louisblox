import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { inStairwell, writeBuildingStairs } from './buildingStairs';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], open?: boolean, growth?: number) => void;

export function writeModernVilla(put: Put, centerX: number, ground: number, centerZ: number) {
  const at: Put = (x, y, z, kind, facing) => put(centerX + x, ground + y, centerZ + z, kind, facing);
  const white = BlockKind.ConcreteWhite, timber = BlockKind.OakPlanks, glass = BlockKind.GlassLightBlue;
  for (let x = -15; x <= 15; x++) for (let z = -11; z <= 11; z++) at(x, 0, z, BlockKind.SlabStone);
  // The main wing and return wing enclose a pool terrace.
  for (const [minX, maxX, minZ, maxZ, floor, height] of [[-13, 12, -9, -1, 0, 6], [5, 12, 0, 7, 0, 6], [-13, 1, -9, -1, 6, 5]]) {
    for (let x = minX; x <= maxX; x++) for (let z = minZ; z <= maxZ; z++) {
      const stairs = inStairwell(x + 4, z + 5, 6);
      if (floor === 0 || !stairs) at(x, floor, z, timber);
      if (floor > 0 || !stairs) at(x, floor + height, z, white);
      const edge = x === minX || x === maxX || z === minZ || z === maxZ;
      if (!edge) continue;
      for (let y = floor + 1; y < floor + height; y++) {
        // Broad bays are framed vertically, without noisy diagonal stripes.
        const pier = (x === minX || x === maxX) && (z === minZ || z === maxZ) || z === minZ || x === 5 && z > -1;
        const door = z === -1 && (x === -8 || x === 8) && y <= floor + 3;
        const returnEntry = z === 0 && x >= 7 && x <= 9 && y <= 3;
        if (door || returnEntry) continue;
        const rearWindow = z === minZ && x > minX + 1 && x < maxX - 1 && Math.abs(x) % 6 < 4 && y >= floor + 2 && y <= floor + 4;
        at(x, y, z, rearWindow ? glass : pier ? (x === minX ? BlockKind.BeigeBrick : white) : glass);
      }
    }
  }
  writeBuildingStairs(at, -4, 0, -5, 6, BlockKind.StairOak);
  for (const x of [-8, 8]) at(x, 1, -1, BlockKind.DoorWhite, 'north');
  at(-8, 7, -1, BlockKind.DoorWhite, 'north');
  // Upper balcony and accessible roof terrace over the lower wing.
  for (let x = -14; x <= 13; x++) for (let z = 0; z <= 2; z++) {
    at(x, 6, z, white);
    if (z === 2 || x === -14 || x === 13) at(x, 7, z, glass);
  }
  for (let x = 2; x <= 13; x++) for (let z = -10; z <= 7; z++) {
    if (x < 5 && z > 2) continue;
    at(x, 6, z, x === 13 || z === -10 || z === 7 ? white : timber);
    if (x === 13 || z === -10 || z === 7) at(x, 7, z, glass);
  }
  for (let x = -14; x <= 2; x++) for (let z = -10; z <= 0; z++) at(x, 11, z, white);
  // Pool with a stone coping, submerged floor, and steps into the water.
  for (let x = -12; x <= 1; x++) for (let z = 4; z <= 10; z++) {
    const edge = x === -12 || x === 1 || z === 4 || z === 10;
    at(x, -1, z, white);
    at(x, 0, z, edge ? BlockKind.SlabWhiteBrick : BlockKind.CalmWater);
  }
  at(-10, 0, 5, BlockKind.StairWhiteBrick, 'south');
  // Timber pergola, outdoor seating, and planters.
  for (const x of [4, 14]) for (const z of [3, 10]) for (let y = 1; y <= 5; y++) at(x, y, z, timber);
  for (let x = 4; x <= 14; x += 2) for (let z = 3; z <= 10; z++) at(x, 5, z, BlockKind.SlabOak);
  for (const x of [-14, 14]) for (const z of [-10, 0, 10]) {
    at(x, 1, z, white); at(x, 2, z, BlockKind.Leaves);
  }
  for (let x = -11; x <= -8; x++) at(x, 1, -7, BlockKind.StairWhiteBrick, 'south');
  at(-9, 1, -5, BlockKind.SlabOak);
  for (let x = 5; x <= 10; x++) at(x, 1, -7, x === 5 ? BlockKind.Furnace : timber);
  for (let x = 7; x <= 9; x++) at(x, 1, -4, BlockKind.SlabOak);
  for (const x of [-11, -7]) at(x, 7, -7, BlockKind.BedWhite, 'south');
  for (const [x, y, z] of [[-12, 4, -8], [11, 4, -8], [-12, 9, -8], [6, 4, 6]]) at(x, y, z, BlockKind.Lantern);
  // Timber sun screens frame the upper glazing without closing the balcony door.
  for (const x of [-12, -4, 1]) for (let y = 7; y <= 10; y++) at(x, y, 0, timber);
  for (let x = -14; x <= 2; x++) at(x, 11, 1, BlockKind.SlabConcreteWhite);
  for (const z of [1, 4, 7]) for (let y = 1; y <= 5; y++) at(13, y, z, BlockKind.BeigeBrick);
  // Shaded rooftop lounge, framed by continuous planted beds.
  for (const x of [5, 11]) for (const z of [-8, -3]) for (let y = 7; y <= 9; y++) at(x, y, z, timber);
  for (let x = 5; x <= 11; x += 2) for (let z = -8; z <= -3; z++) at(x, 10, z, BlockKind.SlabOak);
  for (let x = 6; x <= 9; x++) at(x, 7, -7, BlockKind.StairWhiteBrick, 'south');
  at(8, 7, -5, BlockKind.SlabOak);
  for (let x = 4; x <= 11; x++) { at(x, 7, -9, BlockKind.BeigeBrick); at(x, 8, -9, BlockKind.Leaves); }
  // Timber pool deck with loungers and warm low lanterns.
  for (let x = 3; x <= 14; x++) for (let z = 8; z <= 10; z++) at(x, 0, z, timber);
  for (const x of [5, 9]) {
    at(x, 1, 8, BlockKind.StairWhiteBrick, 'south');
    at(x, 1, 9, BlockKind.SlabWhiteBrick);
    at(x + 1, 1, 9, BlockKind.SlabOak);
  }
  for (const x of [-14, 14]) for (let z = 3; z <= 8; z++) {
    at(x, 1, z, BlockKind.BeigeBrick); at(x, 2, z, BlockKind.Leaves);
  }
  for (const [x,y,z] of [[-13,1,3], [2,1,10], [4,8,-3], [11,8,-3]]) at(x,y,z,BlockKind.Lantern);

}
