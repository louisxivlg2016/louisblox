import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';
import type { PirateTeam } from './pirateTeams';

export const PIRATE_CHEST_OFFSETS = [[-1, 0, -2], [1, 0, -2], [-1, 0, 0], [1, 0, 0], [-1, 0, 2], [1, 0, 2]] as const;

export function addPirateShip(blocks: Voxel[], center: number, team: PirateTeam) {
  const ship = new Map<string, Voxel>();
  const put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], growth?: number) => {
    ship.set(voxelKey(center + x, y, z), { x: center + x, y, z, kind, ...(facing ? { facing } : {}), ...(growth !== undefined ? { growth } : {}) });
  };
  const teamColor = team === 'red' ? BlockKind.ConcreteRed : team === 'blue' ? BlockKind.ConcreteBlue : team === 'green' ? BlockKind.ConcreteGreen : BlockKind.ConcreteYellow;

  for (let z = -18; z <= 18; z += 1) {
    const bow = z < -8;
    const width = bow ? Math.min(6, Math.max(0, z + 18)) : 6;
    for (let x = -width; x <= width; x += 1) {
      const side = Math.abs(x) === width;
      for (let y = 1; y <= 8; y += 1) {
        const keelWidth = y === 1 ? 3 : y === 2 ? 4 : y === 3 ? 5 : 6;
        if (Math.abs(x) > keelWidth) continue;
        if (y === 1 || y === 2 || y === 3 || y === 6) put(x, y, z, BlockKind.PinePlanks);
        else if (y === 8 && side) put(x, y, z, BlockKind.GrayBrick);
        else if (side) put(x, y, z, BlockKind.ConcreteBlack);
      }
    }
  }

  for (let z = -26; z <= -19; z += 1) {
    const y = 8 + Math.floor((z + 26) / 2);
    put(0, y, z, z === -19 ? BlockKind.GoldOre : BlockKind.SlabPine);
  }
  for (const side of [-1, 1]) for (const z of [-12, -6, 0, 6, 12]) {
    put(side * 6, 5, z, BlockKind.ConcreteBlack);
    put(side * 7, 5, z, BlockKind.ConcreteBlack);
    put(side * 8, 5, z, BlockKind.ConcreteBlack);
  }

  for (let z = 8; z <= 18; z += 1) {
    for (let x = -4; x <= 4; x += 1) {
      for (let y = 7; y <= 11; y += 1) {
        const edge = Math.abs(x) === 4 || z === 8 || z === 18;
        if (edge) put(x, y, z, (x + z + y) % 3 === 0 ? BlockKind.PinePlanks : BlockKind.ConcreteBlack);
      }
      put(x, 12, z, BlockKind.PinePlanks);
      put(x, 13, z, BlockKind.SlabPine);
    }
  }
  for (const x of [-3, 0, 3]) for (let y = 8; y <= 10; y += 1) put(x, y, 18, BlockKind.GlassBlue);
  for (const x of [-3, 3]) for (let step = 0; step < 6; step += 1) put(x, 7 + step, 7 + step, BlockKind.StairStone, 'south');
  put(0, 14, 12, BlockKind.TrapdoorBlack);
  put(0, 14, 11, BlockKind.Wood);

  for (const [dx, dy, dz] of PIRATE_CHEST_OFFSETS) put(dx, 7 + dy, dz, BlockKind.Chest, 'south');
  for (const [dx, dz] of [[-3, -4], [3, -4], [-3, 5], [3, 5]] as const) put(dx, 6, dz, BlockKind.Wood);

  const mast = (z: number, bottom: number, top: number) => {
    for (let y = bottom; y <= top; y += 1) put(0, y, z, BlockKind.Wood);
    for (let y = bottom; y <= top; y += 1) {
      put(-1, y, z, BlockKind.Ladder, 'west');
      put(1, y, z, BlockKind.Ladder, 'east');
    }
  };
  mast(-10, 7, 28);
  mast(0, 7, 32);
  mast(12, 13, 28);
  for (const [y, z, width] of [[18, -10, 5], [24, -10, 5], [16, 0, 6], [26, 0, 6], [20, 12, 4]] as const) for (let x = -width; x <= width; x += 1) put(x, y, z, BlockKind.Wood);
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(dx, 31, dz, BlockKind.SlabPine);
  for (const [x, y, z] of [[-4, 20, -5], [4, 20, -5], [-4, 26, 5], [4, 26, 5], [-3, 28, 12], [3, 28, 12]] as const) put(x, y, z, BlockKind.TrapdoorBlack);
  for (const [x, y, z] of [[-4, 22, -5], [4, 22, -5], [-4, 28, 5], [4, 28, 5]] as const) put(x, y, z, BlockKind.Ladder);

  for (let y = 18; y <= 23; y += 1) {
    const width = Math.min(5, y - 16);
    for (let x = -width; x <= width; x += 1) put(x, y, -10, y % 3 === 0 ? BlockKind.ConcreteBlack : BlockKind.ConcreteWhite);
  }
  for (let y = 20; y <= 24; y += 1) {
    const width = Math.max(1, 6 - Math.floor((y - 20) / 2));
    for (let x = -width; x <= width; x += 1) put(x, y, 12, BlockKind.ConcreteWhite);
  }

  const sail = [
    'B B B B B B B B B B B',
    'N N N N N N N N N N N',
    'N N N N W W W N N N N',
    'N N N W W W W W N N N',
    'N N N W N W N W N N N',
    'N N N W W N W W N N N',
    'N N N N W W W N N N N',
    'N N W N N N N N W N N',
    'N N N W N N N W N N N',
    'N N N N W W W N N N N',
    'N N N W N N N W N N N',
    'N N W N N N N N W N N',
    'B B B B B B B B B B B',
  ];
  for (let row = 0; row < sail.length; row += 1) {
    const y = 26 - row;
    const bulge = y >= 18 && y <= 22 ? -2 : (y === 24 || y === 23 || y === 17 || y === 16) ? -1 : 0;
    const tokens = sail[row].split(' ');
    for (let x = -5; x <= 5; x += 1) put(x, y, bulge, tokens[x + 5] === 'B' ? BlockKind.Wood : tokens[x + 5] === 'W' ? BlockKind.ConcreteWhite : BlockKind.ConcreteBlack);
  }
  put(0, 33, 0, BlockKind.ConcreteBlack);
  put(0, 34, 0, BlockKind.ConcreteWhite);
  put(-1, 33, 0, BlockKind.ConcreteWhite);
  put(1, 33, 0, teamColor);

  const first = blocks[0];
  if (!first) return;
  const merged = new Map(blocks.map((block) => [voxelKey(block.x, block.y, block.z), block]));
  for (const block of ship.values()) {
    if (block.x < first.x || block.x > first.x + 15 || block.z < first.z || block.z > first.z + 15) continue;
    merged.set(voxelKey(block.x, block.y, block.z), block);
  }
  blocks.splice(0, blocks.length, ...merged.values());
}
