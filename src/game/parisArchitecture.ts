import { BlockKind } from './voxel';
import type { Voxel } from './voxel';

type Put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], open?: boolean, growth?: number, text?: string) => void;
type Remove = (x: number, y: number, z: number) => void;
type Side = 'north' | 'south' | 'east' | 'west';

const defaultSandstone = BlockKind.BeigeBrick;
const sandstoneStairs = BlockKind.StairSand;
const sandstoneSlab = BlockKind.SlabSand;
const darkSlate = BlockKind.GrayBrick;
const copper = BlockKind.ConcreteBlue;
const iron = BlockKind.IronOre;
const facadeColors = [BlockKind.BeigeBrick, BlockKind.WhiteBrick, BlockKind.ConcreteLightGray, BlockKind.ConcreteYellow] as const;

function dome(put: Put, centerX: number, centerZ: number, sandstone: BlockKind = defaultSandstone) {
  const base = [
    '. G A A A G .',
    'G A . . . A G',
    'A . . . . . A',
    'A . . . . . A',
    'A . . . . . A',
    'G A . . . A G',
    '. G A A A G .',
  ];
  for (let dz = -3; dz <= 3; dz += 1) {
    const row = base[dz + 3].split(' ');
    for (let dx = -3; dx <= 3; dx += 1) {
      const token = row[dx + 3];
      if (token === '.') continue;
      put(centerX + dx, 30, centerZ + dz, token === 'A' ? darkSlate : sandstone);
      put(centerX + dx, 31, centerZ + dz, token === 'A' ? darkSlate : sandstone);
    }
  }
  const middle = [
    '. G A G .',
    'G A . A G',
    'A . . . A',
    'G A . A G',
    '. G A G .',
  ];
  for (let dz = -2; dz <= 2; dz += 1) {
    const row = middle[dz + 2].split(' ');
    for (let dx = -2; dx <= 2; dx += 1) {
      const token = row[dx + 2];
      if (token === '.') continue;
      put(centerX + dx, 32, centerZ + dz, token === 'A' ? darkSlate : sandstone);
      put(centerX + dx, 33, centerZ + dz, token === 'A' ? darkSlate : sandstone);
    }
  }
  const top = ['G A G', 'A . A', 'G A G'];
  for (let dz = -1; dz <= 1; dz += 1) {
    const row = top[dz + 1].split(' ');
    for (let dx = -1; dx <= 1; dx += 1) put(centerX + dx, 34, centerZ + dz, row[dx + 1] === 'A' ? darkSlate : sandstone);
  }
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) put(centerX + dx, 35, centerZ + dz, dx === 0 && dz === 0 ? darkSlate : BlockKind.SlabStone);
  for (const [dx, dz] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    put(centerX + dx, 36, centerZ + dz, dx === 0 && dz === 0 ? darkSlate : iron);
    put(centerX + dx, 37, centerZ + dz, dx === 0 && dz === 0 ? darkSlate : iron);
  }
  put(centerX, 38, centerZ, iron);
  put(centerX, 39, centerZ, iron);
}

export function writeParisBuilding(put: Put, centerX: number, ground: number, centerZ: number, half = 11) {
  const sandstone = facadeColors[Math.abs(Math.round(centerX * 7 + centerZ * 13)) % facadeColors.length];
  const roofExtents = [half + 1, half, half, half - 1, half - 2, half - 3, half - 4];
  for (let tier = 0; tier < roofExtents.length; tier += 1) {
    const extent = roofExtents[tier];
    const nextExtent = roofExtents[tier + 1];
    for (let dx = -extent; dx <= extent; dx += 1) for (let dz = -extent; dz <= extent; dz += 1) {
      if (nextExtent !== undefined && Math.abs(dx) <= nextExtent && Math.abs(dz) <= nextExtent) continue;
      put(centerX + dx, ground + 25 + tier, centerZ + dz, darkSlate);
    }
  }
  const sides: Side[] = ['north', 'south', 'east', 'west'];
  const place = (side: Side, offset: number, y: number, kind: BlockKind, protrusion = 0, growth?: number) => {
    const facing = side === 'north' ? 'south' : side === 'south' ? 'north' : side === 'east' ? 'west' : 'east';
    if (side === 'north') put(centerX + offset, y, centerZ - half - protrusion, kind, facing, undefined, growth);
    else if (side === 'south') put(centerX + offset, y, centerZ + half + protrusion, kind, facing, undefined, growth);
    else if (side === 'east') put(centerX + half + protrusion, y, centerZ + offset, kind, facing, undefined, growth);
    else put(centerX - half - protrusion, y, centerZ + offset, kind, facing, undefined, growth);
  };
  const modulo = (offset: number) => ((offset + half) % 4 + 4) % 4;
  const recessedWindow = (side: Side, offset: number, y: number) => {
    place(side, offset, y, sandstone, -2);
    place(side, offset, y, BlockKind.GlassWhite, -1);
  };
  for (const side of sides) for (let offset = -half; offset <= half; offset += 1) {
    const module = modulo(offset);
    const solidPier = module === 0 || module === 3 || Math.abs(offset) >= half - 2;
    for (let layer = 1; layer <= 30; layer += 1) {
      const y = ground + layer;
      const centralDoor = side === 'south' && offset === 0 && layer <= 3;
      if (centralDoor) {
        place(side, offset, y, BlockKind.DoorBrown);
        continue;
      }
      if (layer === 1 || layer === 5) place(side, offset, y, BlockKind.ConcreteBlack);
      else if (layer === 2 || layer === 3) place(side, offset, y, module === 0 || module === 3 ? BlockKind.ConcreteBlack : BlockKind.GlassWhite);
      else if (layer === 4) {
        const awning = module % 2 === 0 ? BlockKind.SlabConcreteRed : BlockKind.SlabConcreteWhite;
        place(side, offset, y, sandstone);
        place(side, offset, y, awning, 1);
        place(side, offset, y, awning, 2);
      } else if (layer === 6 || layer === 7) {
        if (solidPier) place(side, offset, y, sandstone);
        else recessedWindow(side, offset, y);
      } else if (layer === 8 || layer === 19) {
        place(side, offset, y, sandstone);
        place(side, offset, y, sandstoneSlab, 1);
      } else if (layer === 9 || layer === 20) {
        place(side, offset, y, sandstone);
        place(side, offset, y, BlockKind.TrapdoorBlack, 1);
      } else if (layer === 10 || layer === 21 || layer === 22 || layer === 11 || layer === 12 || layer === 13 || layer === 16 || layer === 17) {
        if (solidPier) place(side, offset, y, sandstone);
        else recessedWindow(side, offset, y);
      } else if (layer === 14 || layer === 24) {
        place(side, offset, y, sandstone);
        place(side, offset, y, sandstoneStairs, 1, 1);
      } else if (layer === 15) {
        place(side, offset, y, sandstone);
        if (module === 1 || module === 2) place(side, offset, y, BlockKind.TrapdoorBlack, 1);
      } else if (layer === 18 || layer === 23) place(side, offset, y, sandstone);
      else if (layer === 25) place(side, offset, y, darkSlate);
      else if (layer === 26) place(side, offset, y, module === 0 || module === 3 ? copper : BlockKind.GlassWhite);
      else if (layer === 27) place(side, offset, y, module === 0 || module === 3 ? copper : sandstone);
      else if (layer === 28) place(side, offset, y, module === 0 || module === 3 ? darkSlate : sandstoneSlab);
      else if (layer === 29) place(side, offset, y, darkSlate, -1);
      else if (module === 1 || module === 2) place(side, offset, y, iron, -1);
    }
  }
  dome(put, centerX - half + 3, centerZ - half + 3, sandstone);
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
