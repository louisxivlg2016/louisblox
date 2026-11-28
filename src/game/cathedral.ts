import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';

function wear(x: number, y: number, z: number) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

export function cathedralBlocks(centerX: number, centerZ: number, baseY: number, weathered = false): Voxel[] {
  const blocks = new Map<string, Voxel>();
  const put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing']) => {
    if (weathered && wear(x, y, z) < 0.025) return;
    blocks.set(voxelKey(x, y, z), { x, y, z, kind, ...(facing ? { facing } : {}) });
  };
  const stone = (x: number, y: number, z: number) => put(x, y, z, wear(x, y, z) < 0.25 ? BlockKind.GrayBrick : BlockKind.BeigeBrick);
  const glass = [BlockKind.GlassRed, BlockKind.GlassBlue, BlockKind.GlassYellow, BlockKind.GlassPurple] as const;
  const floorY = baseY - 1;

  for (let x = centerX - 31; x <= centerX + 31; x += 1) for (let z = centerZ - 47; z <= centerZ + 47; z += 1) put(x, floorY, z, x % 4 === 0 || z % 4 === 0 ? BlockKind.WhiteBrick : BlockKind.OakPlanks);

  for (const side of [-1, 1]) {
    for (let z = centerZ - 18; z <= centerZ + 18; z += 1) for (let y = baseY; y <= baseY + 24; y += 1) {
      const window = y >= baseY + 7 && (z - centerZ) % 6 !== 0;
      put(centerX + side * 14, y, z, window ? glass[Math.abs(z + y) % glass.length] : BlockKind.BeigeBrick);
      if (!window && (z - centerZ) % 4 === 0) put(centerX + side * 13, y, z, BlockKind.GrayBrick);
    }
    for (let z = centerZ - 18; z <= centerZ + 18; z += 6) {
      for (let y = baseY; y <= baseY + 22; y += 1) put(centerX + side * 18, y, z, BlockKind.GrayBrick);
      for (let step = 0; step < 5; step += 1) for (let x = 14; x <= 18; x += 1) put(centerX + side * x, baseY + 18 + step, z, BlockKind.StairStone);
      put(centerX + side * 18, baseY + 23, z, BlockKind.Lantern);
    }
  }

  for (const side of [-1, 1]) {
    for (let x = centerX - 35; x <= centerX + 35; x += 1) for (let y = baseY; y <= baseY + 24; y += 1) {
      const window = y >= baseY + 7 && x % 6 !== 0;
      put(x, y, centerZ + side * 10, window ? glass[Math.abs(x + y) % glass.length] : BlockKind.BeigeBrick);
    }
    for (let x = centerX - 34; x <= centerX + 34; x += 6) for (let step = 0; step < 5; step += 1) for (let z = 10; z <= 14; z += 1) put(x, baseY + 18 + step, centerZ + side * z, BlockKind.StairStone);
  }

  for (const side of [-1, 1]) {
    for (let z = centerZ + 20; z <= centerZ + 44; z += 1) for (let y = baseY; y <= baseY + 26; y += 1) {
      const window = y >= baseY + 7 && (z - centerZ) % 6 !== 0;
      put(centerX + side * 12, y, z, window ? glass[Math.abs(z + y) % glass.length] : BlockKind.BeigeBrick);
    }
  }
  for (let x = centerX - 12; x <= centerX + 12; x += 1) for (let y = baseY; y <= baseY + 26; y += 1) {
    if (Math.abs(x - centerX) <= 3) put(x, y, centerZ + 47, y >= baseY + 8 ? glass[Math.abs(x + y) % glass.length] : BlockKind.BeigeBrick);
    else put(x, y, centerZ + 47, BlockKind.BeigeBrick);
  }

  for (let tier = 0; tier < 10; tier += 1) {
    const radius = 15 - tier;
    for (let x = -radius; x <= radius; x += 1) for (let z = centerZ - 20; z <= centerZ + 47; z += 1) put(centerX + x, baseY + 25 + tier, z, tier === 9 ? BlockKind.ConcreteGreen : BlockKind.ConcreteBlack);
  }
  for (let tier = 0; tier < 8; tier += 1) {
    const radius = Math.max(1, 12 - tier * 2);
    for (let x = -radius; x <= radius; x += 1) for (let z = -radius; z <= radius; z += 1) put(centerX + x, baseY + 36 + tier, centerZ + z, tier < 2 ? BlockKind.ConcreteGreen : BlockKind.ConcreteBlack);
  }
  for (let y = baseY + 44; y <= baseY + 78; y += 1) put(centerX, y, centerZ, y < baseY + 48 ? BlockKind.ConcreteGreen : BlockKind.ConcreteBlack);

  for (const towerX of [centerX - 22, centerX + 22]) {
    const towerZ = centerZ - 37;
    for (let y = baseY; y <= baseY + 29; y += 1) for (let dx = -9; dx <= 9; dx += 1) for (let dz = -9; dz <= 9; dz += 1) {
      if (Math.abs(dx) < 8 && Math.abs(dz) < 8) continue;
      const doorway = dz === -9 && dx === 0 && y <= baseY + 2;
      if (doorway) put(towerX + dx, y, towerZ + dz, BlockKind.DoorBlack, 'south');
      else put(towerX + dx, y, towerZ + dz, y % 7 === 0 ? BlockKind.WhiteBrick : BlockKind.BeigeBrick);
    }
    for (let y = baseY + 30; y <= baseY + 59; y += 1) for (let dx = -9; dx <= 9; dx += 1) for (let dz = -9; dz <= 9; dz += 1) {
      if (Math.abs(dx) !== 9 && Math.abs(dz) !== 9) continue;
      const opening = (Math.abs(dx) <= 1 && Math.abs(dz) === 9) || (Math.abs(dz) <= 1 && Math.abs(dx) === 9);
      const support = (Math.abs(dx) >= 7 && Math.abs(dz) >= 7) || y % 8 === 0;
      put(towerX + dx, y, towerZ + dz, support ? BlockKind.GrayBrick : opening ? glass[Math.abs(dx + dz + y) % glass.length] : BlockKind.BeigeBrick);
    }
    for (let dx = -10; dx <= 10; dx += 1) for (let dz = -10; dz <= 10; dz += 1) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) === 10) put(towerX + dx, baseY + 60, towerZ + dz, BlockKind.StairStone);
      if (Math.max(Math.abs(dx), Math.abs(dz)) === 10 && (dx + dz) % 2 === 0) put(towerX + dx, baseY + 61, towerZ + dz, BlockKind.SlabStone);
    }
    for (const dx of [-10, 10]) for (const dz of [-10, 10]) for (let y = baseY + 61; y <= baseY + 66; y += 1) put(towerX + dx, y, towerZ + dz, BlockKind.GrayBrick);
    for (let tier = 0; tier < 23; tier += 1) {
      const radius = Math.max(1, 7 - Math.floor(tier / 3));
      for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius && radius > 1) continue;
        put(towerX + dx, baseY + 65 + tier, towerZ + dz, tier % 6 === 0 ? BlockKind.GrayBrick : BlockKind.ConcreteBlack);
      }
    }
    for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) for (let y = baseY + 88; y <= baseY + 91; y += 1) put(towerX + dx, y, towerZ + dz, BlockKind.GrayBrick);
    for (let y = baseY + 92; y <= baseY + 97; y += 1) put(towerX, y, towerZ, BlockKind.IronOre);
    for (let dx = -2; dx <= 2; dx += 1) put(towerX + dx, baseY + 95, towerZ, BlockKind.IronOre);
  }

  for (const portalX of [-8, 0, 8]) {
    for (let y = baseY; y <= baseY + 11; y += 1) for (let dx = -3; dx <= 3; dx += 1) {
      const edge = Math.abs(dx) === 3 || y === baseY + 11;
      if (edge) put(centerX + portalX + dx, y, centerZ - 47, BlockKind.StairStone);
      else if (Math.abs(dx) <= 1 && y <= baseY + 6) put(centerX + portalX + dx, y, centerZ - 47, BlockKind.DoorBlack, 'south');
    }
    for (let depth = 0; depth < 4; depth += 1) for (let dx = -3; dx <= 3; dx += 1) for (let y = baseY + 7; y <= baseY + 11; y += 1) put(centerX + portalX + dx, y, centerZ - 46 + depth, Math.abs(dx) === 3 ? BlockKind.StairStone : BlockKind.GrayBrick);
  }
  for (let x = centerX - 12; x <= centerX + 12; x += 1) for (let y = baseY + 12; y <= baseY + 25; y += 1) {
    if (Math.abs(x - centerX) % 4 === 0 || y === baseY + 25) put(x, y, centerZ - 47, BlockKind.GrayBrick);
  }

  const roseY = baseY + 40;
  for (let dx = -7; dx <= 7; dx += 1) for (let dy = -7; dy <= 7; dy += 1) {
    const distance = Math.hypot(dx, dy);
    if (distance > 7.2) continue;
    const mullion = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy) || distance > 5.6;
    put(centerX + dx, roseY + dy, centerZ - 47, mullion ? BlockKind.GrayBrick : glass[(Math.abs(dx * 2 + dy * 3)) % glass.length]);
  }

  for (let z = centerZ - 42; z <= centerZ + 42; z += 6) for (const side of [-1, 1]) {
    put(centerX + side * 16, baseY + 2, z, BlockKind.GrayBrick);
    put(centerX + side * 16, baseY + 3, z, BlockKind.Lantern);
  }
  return [...blocks.values()];
}
