import { EXTRA_BLOCKS } from './extraBlocks';
import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import type { BattleTeam } from './battleArena';
import type { OutfitKind } from './outfits';
import { useGameStore } from './store';
import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';

export const WARRIOR_OUTFITS = ['saiyan', 'vegeta', 'goku', 'rose'] as const;
export type WarriorOutfit = (typeof WARRIOR_OUTFITS)[number];
export const WARRIOR_TEAMS = ['red', 'blue', 'green', 'yellow'] as const;
export type WarriorTeam = (typeof WARRIOR_TEAMS)[number];

export function isWarriorArena() {
  const game = useGameStore.getState();
  return game.gameplayMode === 'battle' && game.worldTemplate === 'warrior-arena';
}

export function warriorTeamForOutfit(outfit: OutfitKind): WarriorTeam | null {
  const index = WARRIOR_OUTFITS.indexOf(outfit as WarriorOutfit);
  return index < 0 ? null : WARRIOR_TEAMS[index];
}

export function warriorOutfitForTeam(team: BattleTeam | null): WarriorOutfit | null {
  const index = team ? WARRIOR_TEAMS.indexOf(team as WarriorTeam) : -1;
  return index < 0 ? null : WARRIOR_OUTFITS[index];
}

export function warriorSpawn(team: BattleTeam | null) {
  if (team === 'blue') return { x: 24, y: 8.51, z: 0 };
  if (team === 'green') return { x: 0, y: 8.51, z: 24 };
  if (team === 'yellow') return { x: -24, y: 8.51, z: 0 };
  return { x: 0, y: 8.51, z: -24 };
}

function arenaTile(x: number, z: number) {
  return (x + z) % 2 === 0 ? EXTRA_BLOCKS.ConcreteWhite : EXTRA_BLOCKS.ConcreteBlack;
}

function createGround(blocks: Map<string, Voxel>, x: number, z: number) {
  blocks.set(voxelKey(x, 7, z), { x, y: 7, z, kind: BlockKind.Bedrock });
  blocks.set(voxelKey(x, 8, z), { x, y: 8, z, kind: arenaTile(x, z) });
}

function createCenterMonument(blocks: Map<string, Voxel>, x: number, z: number) {
  const radius = Math.hypot(x, z);
  if (radius <= 10) {
    blocks.set(voxelKey(x, 9, z), { x, y: 9, z, kind: arenaTile(x, z) });
    if ((x * 7 + z * 11) % 5 !== 0) blocks.set(voxelKey(x, 10, z), { x, y: 10, z, kind: arenaTile(x + 1, z) });
  }
  if (Math.abs(x) <= 1 && Math.abs(z) <= 1) {
    for (let y = 11; y <= 15; y += 1) {
      if (y === 15 && x === 1 && z === 1) continue;
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: y % 2 === 0 ? BlockKind.Stone : EXTRA_BLOCKS.ConcreteOrange });
    }
  }
}

function createCoverObjects(blocks: Map<string, Voxel>, x: number, z: number) {
  const wall = (Math.abs(x) === 14 && Math.abs(z) <= 3) || (Math.abs(z) === 14 && Math.abs(x) <= 3);
  if (wall) {
    blocks.set(voxelKey(x, 9, z), { x, y: 9, z, kind: EXTRA_BLOCKS.ConcreteOrange });
    if ((x + z) % 3 !== 0) blocks.set(voxelKey(x, 10, z), { x, y: 10, z, kind: BlockKind.Stone });
  }
  const column = (Math.abs(x) === 18 && Math.abs(z) === 8) || (Math.abs(z) === 18 && Math.abs(x) === 8);
  if (column) for (let y = 9; y <= 12 - (Math.abs(x + z) % 2); y += 1) blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Stone });
  const crate = (Math.abs(x) === 11 && Math.abs(z) === 7) || (Math.abs(z) === 11 && Math.abs(x) === 7);
  if (crate) blocks.set(voxelKey(x, 9, z), { x, y: 9, z, kind: BlockKind.Wood });
  const dune = (x >= -21 && x <= -17 && z >= 4 && z <= 7) || (x >= 16 && x <= 20 && z >= -7 && z <= -4);
  if (dune && (x + z) % 3 !== 0) blocks.set(voxelKey(x, 9, z), { x, y: 9, z, kind: BlockKind.Sand });
}

function createSpawnArch(blocks: Map<string, Voxel>, x: number, z: number) {
  const northSouth = Math.abs(z) === 27 && Math.abs(x) <= 4;
  const eastWest = Math.abs(x) === 27 && Math.abs(z) <= 4;
  if (!northSouth && !eastWest) return;
  const lateral = northSouth ? x : z;
  if (Math.abs(lateral) === 3) for (let y = 9; y <= 12; y += 1) blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Stone });
  if (Math.abs(lateral) <= 3) blocks.set(voxelKey(x, 13, z), { x, y: 13, z, kind: EXTRA_BLOCKS.ConcreteOrange });
  if (lateral === 0) blocks.set(voxelKey(x, 12, z), { x, y: 12, z, kind: northSouth ? EXTRA_BLOCKS.ConcreteRed : EXTRA_BLOCKS.ConcreteCyan });
}

function createBleachers(blocks: Map<string, Voxel>, x: number, z: number) {
  const ring = Math.max(Math.abs(x), Math.abs(z));
  if (ring < 21 || ring > 27 || Math.abs(x) <= 4 || Math.abs(z) <= 4) return;
  const tier = Math.floor((ring - 21) / 2);
  const top = 9 + tier;
  for (let y = 9; y <= top; y += 1) blocks.set(voxelKey(x, y, z), { x, y, z, kind: tier % 2 === 0 ? EXTRA_BLOCKS.ConcreteWhite : EXTRA_BLOCKS.ConcreteBlack });
}

function createPerimeterWalls(blocks: Map<string, Voxel>, x: number, z: number) {
  const edge = Math.abs(x) >= 29 || Math.abs(z) >= 29;
  const spawnGap = Math.abs(x) <= 4 || Math.abs(z) <= 4;
  if (edge && !spawnGap) {
    const height = 11 + Math.abs(x * 3 + z * 5) % 3;
    for (let y = 9; y <= height; y += 1) blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Stone });
  }
  const tower = Math.abs(x) >= 24 && Math.abs(x) <= 26 && Math.abs(z) >= 24 && Math.abs(z) <= 26;
  if (tower) {
    blocks.set(voxelKey(x, 13, z), { x, y: 13, z, kind: EXTRA_BLOCKS.ConcreteOrange });
    if (Math.abs(x) === 26 || Math.abs(z) === 26) blocks.set(voxelKey(x, 14, z), { x, y: 14, z, kind: BlockKind.Stone });
  }
  const rampX = Math.sign(x) * (20 + Math.abs(z) - 20);
  const rampZ = Math.sign(z) * (20 + Math.abs(x) - 20);
  const onRamp = Math.abs(x) >= 20 && Math.abs(x) <= 25 && Math.abs(z) >= 20 && Math.abs(z) <= 25 && (rampX === x || rampZ === z);
  if (onRamp) {
    const height = 9 + Math.min(4, Math.max(Math.abs(x), Math.abs(z)) - 20);
    blocks.set(voxelKey(x, height, z), { x, y: height, z, kind: BlockKind.Sand });
  }
}

export function generateWarriorArenaChunk(cx: number, cz: number): GeneratedChunk {
  const blocks = new Map<string, Voxel>();
  for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x += 1) {
    for (let z = cz * CHUNK_SIZE; z < (cz + 1) * CHUNK_SIZE; z += 1) {
      if (Math.abs(x) > 30 || Math.abs(z) > 30) continue;
      createGround(blocks, x, z);
      createCenterMonument(blocks, x, z);
      createCoverObjects(blocks, x, z);
      createSpawnArch(blocks, x, z);
      createPerimeterWalls(blocks, x, z);
      createBleachers(blocks, x, z);
    }
  }
  return { blocks: [...blocks.values()], water: [] };
}
