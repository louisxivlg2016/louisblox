import { BlockKind } from './voxel';
import type { Voxel } from './voxel';

type Put = (x: number, y: number, z: number, kind: BlockKind, ...args: any[]) => void;

const white = BlockKind.ConcreteWhite;
const quartzStairs = BlockKind.StairWhiteBrick;
const quartzSlab = BlockKind.SlabWhiteBrick;
const cyan = BlockKind.GlassCyan;
const blue = BlockKind.GlassBlue;
const gray = BlockKind.ConcreteLightGray;
const leaves = BlockKind.Leaves;
const iron = BlockKind.IronOre;
const light = BlockKind.Lantern;

export function writeModernTower(put: Put, centerX: number, ground: number, centerZ: number) {
  const baseY = ground + 1;
  for (let dx = -10; dx <= 10; dx += 1) for (let dz = -10; dz <= 10; dz += 1) put(centerX + dx, ground, centerZ + dz, BlockKind.ConcreteLightGray);

  for (let step = 0; step < 20; step += 1) {
    const y = baseY + step;
    const z = centerZ + 11 - step;
    put(centerX + 11, y, z, quartzStairs, 'north');
    put(centerX + 12, y, z, cyan);
    put(centerX + 13, y, z, gray);
    put(centerX + 14, y, z, white);
    if (step % 4 === 0) put(centerX + 12, y - 1, z, light);
  }

  for (let y = baseY; y <= baseY + 5; y += 1) for (let dx = -10; dx <= 10; dx += 1) for (let dz = -10; dz <= 10; dz += 1) {
    if (Math.abs(dx) !== 10 && Math.abs(dz) !== 10) continue;
    const pillar = Math.abs(dx) === 10 && Math.abs(dz) === 10 || (Math.abs(dx) === 10 || Math.abs(dz) === 10) && (dx + dz) % 5 === 0;
    put(centerX + dx, y, centerZ + dz, pillar ? white : (dx + dz) % 3 === 0 ? cyan : blue);
  }
  for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) {
    if (Math.abs(dx) === 3 || Math.abs(dz) === 3) for (let y = baseY; y <= baseY + 5; y += 1) put(centerX + dx, y, centerZ + dz, white);
  }
  put(centerX, baseY, centerZ + 10, BlockKind.DoorWhite, 'south');

  for (let step = 0; step < 7; step += 1) for (let dx = -10 + step; dx <= -7; dx += 1) {
    put(centerX + dx, baseY + step, centerZ + 10, BlockKind.Grass);
    put(centerX + dx, baseY + step + 1, centerZ + 10, leaves);
  }

  for (let y = baseY + 20; y <= baseY + 41; y += 1) for (let dx = -10; dx <= 10; dx += 1) for (let dz = -10; dz <= 10; dz += 1) {
    if (Math.abs(dx) !== 10 && Math.abs(dz) !== 10) continue;
    const frame = (dx + dz + y) % 6 === 0 || y % 7 === 0;
    put(centerX + dx, y, centerZ + dz, frame ? white : (dx + dz) % 3 === 0 ? cyan : blue);
  }
  for (const [startY, endY] of [[baseY + 23, baseY + 27], [baseY + 32, baseY + 36]] as const) {
    for (let y = startY; y <= endY; y += 1) for (let dx = -7; dx <= 7; dx += 1) {
      const width = 7 - Math.abs(dx);
      if (width < 0) continue;
      put(centerX + dx, y, centerZ + 11, y === endY ? quartzSlab : white);
      if (width > 3) put(centerX + dx, y - 1, centerZ + 11, BlockKind.Grass);
      if (width > 4) put(centerX + dx, y, centerZ + 12, leaves);
    }
  }
  for (const [startY, endY] of [[baseY + 24, baseY + 28], [baseY + 33, baseY + 37]] as const) {
    for (let y = startY; y <= endY; y += 1) for (let dx = 10; dx <= 13; dx += 1) for (let dz = -7; dz <= 7; dz += 1) {
      const frame = dx === 13 || Math.abs(dz) === 7 || y === startY || y === endY;
      put(centerX + dx, y, centerZ + dz, frame ? white : cyan);
    }
  }

  const diamond = [
    'W W W W W W W W W W W W W W W',
    'W C C C C C W W W C C C C C W',
    'W C C C C W C C C W C C C C W',
    'W C C C W C C C C C W C C C W',
    'W C C W C G G G G G C W C C W',
    'W C W C C C C C C C C C W C W',
    'W W C C C C C C C C C C C W W',
    'W F W C C G G G G G C C W F W',
    'W C C W C C C C C C C W C C W',
    'W C C C W C C C C C W C C C W',
    'W C C C C W G G G W C C C C W',
    'W C C C C C W C W C C C C C W',
    'W B B B B B B W B B B B B B W',
    'W B B B B B W B W B B B B B W',
    'W B B B B W B B B W B B B B W',
    'W B B B W G G G G G W B B B W',
    'W B B W B B B B B B B W B B W',
    'W B W B B B B B B B B B W B W',
    'W W B B B B B B B B B B B W W',
    'W F F F F F F F F F F F F F W',
    'W W W W W W W W W W W W W W W',
  ];
  const tokenKind = (token: string) => token === 'W' ? white : token === 'C' ? cyan : token === 'B' ? blue : token === 'G' ? gray : leaves;
  for (let row = 0; row < diamond.length; row += 1) {
    const y = baseY + 47 + row;
    const tokens = diamond[row].split(' ');
    for (let index = 0; index < tokens.length; index += 1) {
      const dx = index - 7;
      put(centerX + dx, y, centerZ + 10, tokenKind(tokens[index]) === white || tokenKind(tokens[index]) === gray ? cyan : blue);
      put(centerX + dx, y, centerZ + 11, tokenKind(tokens[index]));
    }
  }
  for (const side of [-1, 1]) for (let y = baseY + 42; y <= baseY + 67; y += 1) for (let dz = -10; dz <= 10; dz += 1) put(centerX + side * 10, y, centerZ + dz, (dz + y) % 5 === 0 ? white : cyan);

  for (let dx = -10; dx <= 10; dx += 1) for (let dz = -10; dz <= 10; dz += 1) {
    if (Math.abs(dx) === 10 || Math.abs(dz) === 10) put(centerX + dx, baseY + 68, centerZ + dz, white);
    if (Math.abs(dx) >= 8 && Math.abs(dz) >= 8) put(centerX + dx, baseY + 69, centerZ + dz, leaves);
  }
  for (const offset of [-4, 4]) for (let tier = 0; tier < 7; tier += 1) {
    const radius = tier < 2 ? 2 : tier < 5 ? 1 : 0;
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) put(centerX + offset + dx, baseY + 69 + tier, centerZ + dz, tier % 2 === 0 ? cyan : BlockKind.GlassLightBlue);
  }
  const antennas = [
    [0, 0, 85],
    [-6, -4, 81],
    [6, -4, 79],
    [-5, 4, 83],
    [5, 4, 80],
  ] as const;
  for (const [dx, dz, top] of antennas) {
    for (let y = baseY + 76; y <= ground + top; y += 1) put(centerX + dx, y, centerZ + dz, y < ground + top - 2 ? gray : iron);
    put(centerX + dx, ground + top, centerZ + dz, top % 2 === 0 ? light : BlockKind.ConcreteRed);
  }
}
