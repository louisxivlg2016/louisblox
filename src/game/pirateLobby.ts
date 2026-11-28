import type { PirateTeam } from './pirateTeams';
import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';

export const PIRATE_LOBBY_SPAWN = { x: 0, y: 7.51, z: 36 };
export const PIRATE_LOBBY_PLATFORMS: Array<{ team: PirateTeam; x: number; z: number }> = [
  { team: 'red', x: -5, z: 32 },
  { team: 'blue', x: 5, z: 32 },
  { team: 'green', x: -5, z: 40 },
  { team: 'yellow', x: 5, z: 40 },
];

const colors = {
  red: BlockKind.ConcreteRed,
  blue: BlockKind.ConcreteBlue,
  green: BlockKind.ConcreteGreen,
  yellow: BlockKind.ConcreteYellow,
} as const;

export function addPirateLobby(blocks: Voxel[], cx: number, cz: number, fortress: boolean) {
  const merged = new Map(blocks.map((block) => [voxelKey(block.x, block.y, block.z), block]));
  const put = (x: number, y: number, z: number, kind: BlockKind) => {
    if (Math.floor(x / 16) !== cx || Math.floor(z / 16) !== cz) return;
    merged.set(voxelKey(x, y, z), { x, y, z, kind, protected: true });
  };
  for (let x = -12; x <= 12; x += 1) for (let z = 26; z <= 46; z += 1) {
    put(x, 7, z, BlockKind.ConcreteWhite);
    if (x === -12 || x === 12 || z === 26 || z === 46) for (let y = 8; y <= 10; y += 1) put(x, y, z, BlockKind.GrayBrick);
  }
  for (const platform of PIRATE_LOBBY_PLATFORMS) {
    if (fortress && platform.team !== 'red' && platform.team !== 'blue') continue;
    for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(platform.x + dx, 8, platform.z + dz, colors[platform.team]);
  }
  blocks.splice(0, blocks.length, ...merged.values());
}
