import { BlockKind } from './voxel';

// Three solid, stepped tiers; the centre stays free for the trunk below the crown.
export function oakCrown(x: number, y: number, z: number, put: (x: number, y: number, z: number, kind: BlockKind) => void) {
  for (let layer = 0; layer < 3; layer++) {
    const radius = layer === 0 ? 2 : 1;
    for (let dx = layer === 2 ? 0 : -radius; dx <= radius; dx++) for (let dz = layer === 2 ? 0 : -radius; dz <= radius; dz++) {
      if (layer === 0 && dx === 0 && dz === 0) continue;
      const apple = layer === 0 && Math.abs(dx) === 2 && dz === 0 && Math.abs(x * 13 + z * 17 + dx) % 5 === 0;
      put(x + dx, y + layer, z + dz, apple ? BlockKind.Apple : BlockKind.Leaves);
    }
  }
}
