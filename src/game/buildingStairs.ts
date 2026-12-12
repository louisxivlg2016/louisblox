import { BlockKind } from './voxel';
import type { Voxel } from './voxel';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing']) => void;

// Leave this opening in every floor above a flight, so the stairs have headroom.
export const inStairwell = (x: number, z: number, rise: number) => x >= -2 && x <= 0 && z >= -4 && z <= rise - 4;

export function writeBuildingStairs(put: Put, x: number, y: number, z: number, rise: number, kind: BlockKind = BlockKind.StairStone) {
  for (let step = 0; step < rise; step++) for (let dx = -2; dx <= -1; dx++) {
    put(x + dx, y + step + 1, z - 3 + step, kind, 'north');
  }
}
