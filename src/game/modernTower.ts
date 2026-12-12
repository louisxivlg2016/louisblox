import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { inStairwell, writeBuildingStairs } from './buildingStairs';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing']) => void;

export function writeModernTower(put: Put, centerX: number, ground: number, centerZ: number) {
  const variant = Math.abs(Math.round(centerX * 7 + centerZ * 11)) % 3;
  const floors = 9 + variant * 2;
  const glass = [BlockKind.GlassLightBlue, BlockKind.GlassCyan, BlockKind.GlassBlue][variant];
  const frame = BlockKind.ConcreteWhite;
  const accent = variant === 1 ? BlockKind.GrayBrick : BlockKind.BeigeBrick;
  const at: Put = (x, y, z, kind, facing) => put(centerX + x, ground + y, centerZ + z, kind, facing);
  const extent = (floor: number) => floor < 4 ? 10 : floor < 8 ? 8 : 6;
  const inside = (x: number, z: number, half: number) => Math.abs(x) <= half && Math.abs(z) <= half && Math.abs(x) + Math.abs(z) <= half * 2 - 2;
  for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) at(x, 0, z, Math.abs(x) <= 3 && z > 9 ? BlockKind.BeigeBrick : BlockKind.ConcreteLightGray);
  for (let floor = 0; floor < floors; floor++) {
    const half = extent(floor), y = floor * 6;
    // Chamfered corners give the glass facade a lighter, faceted silhouette.
    for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) {
      if (!inside(x, z, half)) continue;
      if (floor === 0 || !inStairwell(x, z, 6)) at(x, y, z, BlockKind.ConcreteLightGray);
      const edge = !inside(x - 1, z, half) || !inside(x + 1, z, half) || !inside(x, z - 1, half) || !inside(x, z + 1, half);
      if (!edge) continue;
      const bevel = Math.abs(x) + Math.abs(z) >= half * 2 - 2;
      const rib = Math.abs(x) === 2 && Math.abs(z) === half || Math.abs(z) === 2 && Math.abs(x) === half;
      for (let dy = 1; dy <= 5; dy++) {
        const entry = z === half && (floor === 0 && Math.abs(x) <= 1 && dy <= 3 || (floor === 4 || floor === 8) && x === 2 && dy <= 2);
        if (entry) continue;
        const material = bevel ? accent : rib ? frame : dy === 5 ? BlockKind.GlassBlack : glass;
        at(x, y + dy, z, material);
      }
    }
    writeBuildingStairs(at, 0, y, 0, 6, BlockKind.StairWhiteBrick);
    at(2, y + 4, 0, BlockKind.Lantern);
    if (floor === 4 || floor === 8) {
      const previous = extent(floor - 1);
      for (let x = -previous; x <= previous; x++) for (let z = -previous; z <= previous; z++) {
        if (!inside(x, z, previous) || inside(x, z, half)) continue;
        at(x, y, z, BlockKind.OakPlanks);
        const edge = !inside(x - 1, z, previous) || !inside(x + 1, z, previous) || !inside(x, z - 1, previous) || !inside(x, z + 1, previous);
        if (edge) at(x, y + 1, z, glass);
        if (Math.abs(z) === previous - 1 && Math.abs(x) >= 4 && Math.abs(x) <= previous - 3) {
          at(x, y + 1, z, accent); at(x, y + 2, z, BlockKind.Leaves);
        }
      }
      at(2, y + 1, half, BlockKind.DoorWhite, 'north');
      for (const x of [-5, 5]) at(x, y + 2, previous - 1, BlockKind.Lantern);
    }
  }
  at(0, 1, 10, BlockKind.DoorWhite, 'north');
  // A framed glass canopy, warm entrance pillars and planted forecourt.
  for (let x = -4; x <= 4; x++) for (let z = 10; z <= 12; z++) at(x, 4, z, z === 12 || Math.abs(x) === 4 ? BlockKind.SlabWhiteBrick : BlockKind.SlabGlassLightBlue);
  for (const x of [-4, 4]) for (let y = 1; y <= 3; y++) at(x, y, 11, accent);
  for (const side of [-1, 1]) {
    for (let x = 6; x <= 9; x++) { at(side * x, 1, 11, accent); at(side * x, 2, 11, BlockKind.Leaves); }
    at(side * 5, 2, 12, BlockKind.Lantern);
    for (let z = -5; z <= -2; z++) at(side * 11, 1, z, BlockKind.StairOak, side > 0 ? 'west' : 'east');
  }
  const roof = floors * 6, half = extent(floors - 1);
  for (let x = -half; x <= half; x++) for (let z = -half; z <= half; z++) {
    if (!inside(x, z, half)) continue;
    if (!inStairwell(x, z, 6)) at(x, roof, z, BlockKind.OakPlanks);
    if (!inside(x - 1, z, half) || !inside(x + 1, z, half) || !inside(x, z - 1, half) || !inside(x, z + 1, half)) at(x, roof + 1, z, glass);
  }
  // Open crown above a usable roof garden; keep the stair opening clear.
  for (const x of [-half + 2, half - 2]) for (const z of [-half + 2, half - 2]) for (let y = 1; y <= 4; y++) at(x, roof + y, z, frame);
  for (let offset = -half + 2; offset <= half - 2; offset++) for (const side of [-1, 1]) {
    at(offset, roof + 4, side * (half - 2), BlockKind.SlabWhiteBrick);
    at(side * (half - 2), roof + 4, offset, BlockKind.SlabWhiteBrick);
  }
  for (let x = 1; x <= 3; x++) { at(x, roof + 1, half - 1, accent); at(x, roof + 2, half - 1, BlockKind.Leaves); }
  at(half - 2, roof + 3, half - 2, BlockKind.Lantern);
}
