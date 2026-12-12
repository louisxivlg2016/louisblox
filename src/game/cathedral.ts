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
  const stone = (x: number, y: number, z: number) => put(x, y, z, wear(x, y, z) < 0.16 ? BlockKind.GrayBrick : BlockKind.BeigeBrick);
  const glass = [BlockKind.GlassBlue, BlockKind.GlassRed, BlockKind.GlassYellow, BlockKind.GlassPurple] as const;
  const stained = (x: number, y: number, z: number) => put(x, y, z, glass[Math.abs(x * 3 + y * 5 + z) % glass.length]);
  const floorY = baseY - 1;
  const lancet = (offset: number, height: number) => (Math.abs(offset) <= 1 && height <= 4) || (height === 5 && offset === 0);
  const apseRadius = (z: number, radius = 8, length = 11) => Math.max(0, Math.round(radius * Math.sqrt(Math.max(0, 1 - ((z - 21) / length) ** 2))));

  for (let dx = -12; dx <= 12; dx += 1) for (let dz = -22; dz <= 20; dz += 1) {
    put(centerX + dx, floorY, centerZ + dz, (dx + dz) % 4 === 0 ? BlockKind.WhiteBrick : BlockKind.GrayBrick);
  }
  for (let dx = -15; dx <= 15; dx += 1) for (let dz = 2; dz <= 9; dz += 1) {
    put(centerX + dx, floorY, centerZ + dz, (dx + dz) % 4 === 0 ? BlockKind.WhiteBrick : BlockKind.GrayBrick);
  }
  for (let dz = 21; dz <= 32; dz += 1) {
    const radius = apseRadius(dz);
    for (let dx = -radius; dx <= radius; dx += 1) put(centerX + dx, floorY, centerZ + dz, (dx + dz) % 3 === 0 ? BlockKind.WhiteBrick : BlockKind.GrayBrick);
  }

  for (const side of [-1, 1]) {
    for (let dz = -15; dz <= 20; dz += 1) {
      if (dz >= 2 && dz <= 9) continue;
      for (let dy = 1; dy <= 9; dy += 1) {
        const bay = [-11, -5, 13, 19].find((value) => lancet(dz - value, dy - 3));
        if (bay !== undefined && dy >= 3 && dy <= 8) stained(centerX + side * 12, baseY + dy, centerZ + dz);
        else if (dy === 1 || dy === 9 || dz % 6 === 0) put(centerX + side * 12, baseY + dy, centerZ + dz, BlockKind.WhiteBrick);
        else stone(centerX + side * 12, baseY + dy, centerZ + dz);
      }
    }
    for (let dz = -15; dz <= 20; dz += 1) for (let dy = 1; dy <= 15; dy += 1) {
      const column = [-15, -9, -3, 3, 9, 15, 20].includes(dz);
      if (dy <= 9 && !column && dy < 8) continue;
      const bay = [-12, -6, 0, 6, 12, 18].find((value) => lancet(dz - value, dy - 10));
      if (bay !== undefined && dy >= 10 && dy <= 15) stained(centerX + side * 8, baseY + dy, centerZ + dz);
      else if (column || dy === 9 || dy === 15) put(centerX + side * 8, baseY + dy, centerZ + dz, BlockKind.WhiteBrick);
      else stone(centerX + side * 8, baseY + dy, centerZ + dz);
    }
  }

  // Two complete bell towers frame the rose window and the three portals.
  for (const side of [-1, 1]) {
    const tx = centerX + side * 9;
    for (let dx = -4; dx <= 4; dx++) for (let dz = -4; dz <= 4; dz++) {
      put(tx + dx, floorY, centerZ - 19 + dz, BlockKind.GrayBrick);
      for (let dy = 1; dy <= 32; dy++) {
        if (Math.abs(dx) !== 4 && Math.abs(dz) !== 4) continue;
        const offset = Math.abs(dz) === 4 ? dx : dz;
        const door = dz === -4 && Math.abs(dx) <= 1 && dy <= 5;
        const belfry = Math.abs(offset) <= 1 && dy >= 24 && dy <= 29 && (dy < 29 || offset === 0);
        const lancetWindow = offset === 0 && dy >= 12 && dy <= 18;
        if (door || belfry) continue;
        const trim = dy === 10 || dy === 21 || dy === 32 || Math.abs(dx) === 4 && Math.abs(dz) === 4;
        if (lancetWindow) stained(tx + dx, baseY + dy, centerZ - 19 + dz);
        else put(tx + dx, baseY + dy, centerZ - 19 + dz, trim ? BlockKind.WhiteBrick : BlockKind.BeigeBrick);
      }
      if (Math.abs(dx) <= 3 && Math.abs(dz) <= 3) put(tx + dx, baseY + 23, centerZ - 19 + dz, BlockKind.GrayBrick);
      put(tx + dx, baseY + 32, centerZ - 19 + dz, BlockKind.GrayBrick);
      if (Math.abs(dx) === 4 || Math.abs(dz) === 4) put(tx + dx, baseY + 33, centerZ - 19 + dz, BlockKind.SlabWhiteBrick);
    }
    put(tx, baseY + 1, centerZ - 23, BlockKind.DoorBlack, 'south');
    for (let dy = 28; dy <= 30; dy++) put(tx, baseY + dy, centerZ - 19, BlockKind.Wood);
    for (let dx = -1; dx <= 1; dx++) put(tx + dx, baseY + 27, centerZ - 19, BlockKind.GoldOre);
    for (const dx of [-4, 4]) for (const dz of [-4, 4]) {
      for (let dy = 34; dy <= 36; dy++) put(tx + dx, baseY + dy, centerZ - 19 + dz, BlockKind.WhiteBrick);
      put(tx + dx, baseY + 37, centerZ - 19 + dz, BlockKind.SlabStone);
    }
  }
  // Transverse ribs keep the nave readable from inside, under the pitched roof.
  for (let dz = -12; dz <= 18; dz += 6) for (let dx = -7; dx <= 7; dx++) {
    put(centerX + dx, baseY + 16 + Math.floor((7 - Math.abs(dx)) * 0.8), centerZ + dz, BlockKind.WhiteBrick);
  }

  for (let dx = -5; dx <= 5; dx += 1) for (let dy = 1; dy <= 22; dy += 1) {
    const portal = (Math.abs(dx) <= 1 && dy <= 5) || (dx === 0 && dy === 6);
    const rose = Math.hypot(dx, dy - 16) <= 4.4;
    if (!portal && !rose) {
      if (dy === 10 || dy === 21 || Math.abs(dx) === 5) put(centerX + dx, baseY + dy, centerZ - 22, BlockKind.WhiteBrick);
      else stone(centerX + dx, baseY + dy, centerZ - 22);
    }
  }
  for (let dy = 23; dy <= 28; dy += 1) {
    const radius = Math.max(0, 5 - (dy - 23));
    for (let dx = -radius; dx <= radius; dx += 1) stone(centerX + dx, baseY + dy, centerZ - 22);
  }

  for (const towerX of [centerX - 9, centerX + 9]) {
    for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) {
      if (Math.abs(dx) !== 3 && Math.abs(dz) !== 3) continue;
      for (let dy = 1; dy <= 29; dy += 1) {
        const offset = Math.abs(dz) === 3 ? dx : dz;
        const lowerWindow = dy >= 11 && dy <= 16 && lancet(offset, dy - 11);
        const upperWindow = dy >= 22 && dy <= 27 && lancet(offset, dy - 22);
        const portal = dz === -3 && ((Math.abs(dx) <= 1 && dy <= 5) || (dx === 0 && dy === 6));
        if (portal) continue;
        if (lowerWindow || upperWindow) stained(towerX + dx, baseY + dy, centerZ - 19 + dz);
        else if (dy === 10 || dy === 20 || dy === 29 || (Math.abs(dx) === 3 && Math.abs(dz) === 3)) put(towerX + dx, baseY + dy, centerZ - 19 + dz, BlockKind.WhiteBrick);
        else stone(towerX + dx, baseY + dy, centerZ - 19 + dz);
      }
    }
    for (let dx = -3; dx <= 3; dx += 1) for (let dz = -3; dz <= 3; dz += 1) {
      put(towerX + dx, baseY + 30, centerZ - 19 + dz, BlockKind.Stone);
      if (Math.abs(dx) === 3 || Math.abs(dz) === 3) put(towerX + dx, baseY + 31, centerZ - 19 + dz, BlockKind.SlabStone);
    }
    for (const dx of [-3, 3]) for (const dz of [-3, 3]) {
      for (let dy = 31; dy <= 34; dy += 1) put(towerX + dx, baseY + dy, centerZ - 19 + dz, dy === 34 ? BlockKind.SlabStone : BlockKind.GrayBrick);
    }
  }

  for (const portalX of [-9, 0, 9]) {
    for (let dx = -1; dx <= 1; dx += 1) put(centerX + portalX + dx, baseY + 1, centerZ - 22, BlockKind.DoorBlack, 'south');
    for (const side of [-1, 1]) for (let dy = 1; dy <= 5; dy += 1) put(centerX + portalX + side * 2, baseY + dy, centerZ - 23, BlockKind.GrayBrick);
    for (let dx = -1; dx <= 1; dx += 1) put(centerX + portalX + dx, baseY + 6, centerZ - 23, BlockKind.GrayBrick);
    put(centerX + portalX, baseY + 7, centerZ - 23, BlockKind.WhiteBrick);
  }
  for (let dx = -4; dx <= 4; dx += 1) for (let dy = -4; dy <= 4; dy += 1) {
    const distance = Math.hypot(dx, dy);
    if (distance > 4.4) continue;
    const mullion = distance > 3.5 || dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
    put(centerX + dx, baseY + 16 + dy, centerZ - 22, mullion ? BlockKind.WhiteBrick : glass[Math.abs(dx * 2 + dy * 3) % glass.length]);
  }
  for (let dx = -5; dx <= 5; dx += 2) {
    put(centerX + dx, baseY + 9, centerZ - 23, BlockKind.GrayBrick);
    put(centerX + dx, baseY + 10, centerZ - 23, BlockKind.WhiteBrick);
  }
  for (let dx = -5; dx <= 5; dx += 1) {
    put(centerX + dx, floorY, centerZ - 24, BlockKind.GrayBrick);
    put(centerX + dx, floorY, centerZ - 23, BlockKind.WhiteBrick);
    put(centerX + dx, baseY, centerZ - 23, BlockKind.SlabStone);
  }

  for (const side of [-1, 1]) {
    for (let dz = 2; dz <= 9; dz += 1) for (let dy = 1; dy <= 15; dy += 1) {
      const rose = Math.hypot(dz - 5.5, dy - 10) <= 3.5;
      if (!rose) {
        if (dy === 1 || dy === 15 || dz === 2 || dz === 9) put(centerX + side * 15, baseY + dy, centerZ + dz, BlockKind.WhiteBrick);
        else stone(centerX + side * 15, baseY + dy, centerZ + dz);
      }
    }
    for (let dz = 2; dz <= 9; dz += 1) for (let dy = 6; dy <= 14; dy += 1) {
      const distance = Math.hypot(dz - 5.5, dy - 10);
      if (distance > 3.5) continue;
      const mullion = distance > 2.6 || dy === 10 || dz === 5 || dz === 6;
      put(centerX + side * 15, baseY + dy, centerZ + dz, mullion ? BlockKind.WhiteBrick : glass[Math.abs(dz + dy * 2) % glass.length]);
    }
    for (const dz of [2, 9]) for (let dx = 9; dx <= 14; dx += 1) for (let dy = 1; dy <= 14; dy += 1) {
      const window = lancet(dx - 11, dy - 5) && dy >= 5 && dy <= 10;
      if (window) stained(centerX + side * dx, baseY + dy, centerZ + dz);
      else stone(centerX + side * dx, baseY + dy, centerZ + dz);
    }
  }

  for (let dx = -8; dx <= 8; dx += 1) for (let dz = -15; dz <= 20; dz += 1) {
    put(centerX + dx, baseY + 16 + (8 - Math.abs(dx)), centerZ + dz, BlockKind.ConcreteBlack);
  }
  for (const side of [-1, 1]) for (let dx = 9; dx <= 12; dx += 1) for (let dz = -15; dz <= 20; dz += 1) {
    if (dz >= 1 && dz <= 10) continue;
    put(centerX + side * dx, baseY + 13 - (dx - 9), centerZ + dz, BlockKind.ConcreteBlack);
  }
  for (let dx = -16; dx <= 16; dx += 1) for (let dz = 1; dz <= 10; dz += 1) {
    const height = Math.max(0, 4 - Math.ceil(Math.abs(dz - 5.5)));
    put(centerX + dx, baseY + 16 + height, centerZ + dz, BlockKind.ConcreteBlack);
  }

  for (let dz = 21; dz <= 32; dz += 1) {
    const radius = apseRadius(dz);
    const nextRadius = dz < 32 ? apseRadius(dz + 1) : -1;
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (Math.abs(dx) !== radius && Math.abs(dx) <= nextRadius) continue;
      for (let dy = 1; dy <= 13; dy += 1) {
        const window = dy >= 4 && dy <= 11 && dz % 3 !== 1 && dx !== 0;
        if (window) stained(centerX + dx, baseY + dy, centerZ + dz);
        else if (dy === 1 || dy === 13) put(centerX + dx, baseY + dy, centerZ + dz, BlockKind.WhiteBrick);
        else stone(centerX + dx, baseY + dy, centerZ + dz);
      }
    }
  }
  for (let tier = 0; tier <= 8; tier += 1) {
    const radius = 8 - tier;
    const end = 32 - tier;
    for (let dz = 21; dz <= end; dz += 1) {
      const width = apseRadius(dz, radius, Math.max(1, end - 21));
      for (let dx = -width; dx <= width; dx += 1) put(centerX + dx, baseY + 14 + tier, centerZ + dz, BlockKind.ConcreteBlack);
    }
  }

  for (const side of [-1, 1]) for (const dz of [-12, -6, 0, 12, 18]) {
    for (let dy = 1; dy <= 11; dy += 1) put(centerX + side * 14, baseY + dy, centerZ + dz, dy === 1 || dy === 11 ? BlockKind.WhiteBrick : BlockKind.GrayBrick);
    for (let step = 0; step <= 5; step += 1) put(centerX + side * (14 - step), baseY + 10 + step, centerZ + dz, BlockKind.GrayBrick);
    put(centerX + side * 14, baseY + 12, centerZ + dz, BlockKind.SlabStone);
    put(centerX + side * 14, baseY + 13, centerZ + dz, BlockKind.WhiteBrick);
  }

  for (let dx = -2; dx <= 2; dx += 1) for (let dz = 3; dz <= 7; dz += 1) put(centerX + dx, baseY + 25, centerZ + dz, BlockKind.GrayBrick);
  for (let tier = 0; tier < 11; tier += 1) {
    const radius = Math.max(0, 2 - Math.floor(tier / 4));
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
      if (radius > 0 && Math.abs(dx) !== radius && Math.abs(dz) !== radius) continue;
      put(centerX + dx, baseY + 26 + tier, centerZ + 5 + dz, BlockKind.ConcreteBlack);
    }
  }
  for (let dy = 37; dy <= 40; dy += 1) put(centerX, baseY + dy, centerZ + 5, BlockKind.GoldOre);
  put(centerX - 1, baseY + 39, centerZ + 5, BlockKind.GoldOre);
  put(centerX + 1, baseY + 39, centerZ + 5, BlockKind.GoldOre);

  for (const side of [-1, 1]) for (const dz of [-12, -6, 0, 6, 12, 18]) {
    for (let dy = 1; dy <= 12; dy += 1) put(centerX + side * 7, baseY + dy, centerZ + dz, dy === 1 || dy === 12 ? BlockKind.WhiteBrick : BlockKind.GrayBrick);
    put(centerX + side * 6, baseY + 11, centerZ + dz, BlockKind.Lantern);
  }
  for (const dz of [-11, -8, -5, -2, 12, 15]) for (const side of [-1, 1]) for (let dx = 2; dx <= 5; dx += 1) {
    put(centerX + side * dx, baseY + 1, centerZ + dz, BlockKind.OakPlanks);
  }
  for (let dx = -2; dx <= 2; dx += 1) put(centerX + dx, baseY + 1, centerZ + 18, BlockKind.WhiteBrick);
  put(centerX - 1, baseY + 2, centerZ + 18, BlockKind.Candle);
  put(centerX + 1, baseY + 2, centerZ + 18, BlockKind.Candle);
  put(centerX, baseY + 2, centerZ + 18, BlockKind.GoldOre);

  return [...blocks.values()];
}
