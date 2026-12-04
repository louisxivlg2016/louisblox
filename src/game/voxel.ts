import type { Vector3 } from 'three';
import { EXTRA_BLOCKS, EXTRA_BLOCK_META, EXTRA_BLOCK_ORDER, isDoor, isSlab, isTrapdoor } from './extraBlocks';

export const BlockKind = {
  Grass: 0,
  Dirt: 1,
  Stone: 2,
  Sand: 3,
  Wood: 4,
  Leaves: 5,
  Snow: 6,
  Cactus: 7,
  PineLeaves: 8,
  Apple: 9,
  AutumnLeaves: 10,
  AutumnGrass: 11,
  ForestGrass: 12,
  CoalOre: 13,
  IronOre: 14,
  GoldOre: 15,
  DiamondOre: 16,
  Bedrock: 17,
  Ice: 18,
  Tnt: 19,
  Candle: 20,
  ...EXTRA_BLOCKS,
  Water: 47,
  CalmWater: 126,
  Food: 129,
  JungleGrass: 142,
  JungleLeaves: 143,
  JungleVine: 144,
} as const;

export type BlockKind = (typeof BlockKind)[keyof typeof BlockKind];
export const isWaterBlock = (kind: number | undefined) => kind === BlockKind.Water || kind === BlockKind.CalmWater;
export const SIGN_TEXT_SIZES = [15, 20, 30, 60] as const;
export const DEFAULT_SIGN_TEXT_SIZE = 20;
export const cleanSignTextSize = (value: unknown) => typeof value === 'number' && (SIGN_TEXT_SIZES as readonly number[]).includes(value) ? value : DEFAULT_SIGN_TEXT_SIZE;
export const MIN_PAINTING_SIZE = 0.5;
export const MAX_PAINTING_SIZE = 4;
export const cleanPaintingSize = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? Math.max(MIN_PAINTING_SIZE, Math.min(MAX_PAINTING_SIZE, Math.round(value * 2) / 2)) : 1;

export type Voxel = {
  x: number;
  y: number;
  z: number;
  kind: BlockKind;
  open?: boolean;
  growth?: number;
  items?: import('./items').SelectedKind[];
  text?: string;
  textSize?: number;
  image?: string;
  paintingSize?: number;
  radioTrack?: number;
  facing?: 'north' | 'south' | 'east' | 'west';
  food?: import('./items').SelectedKind;
  meat?: import('./animals').AnimalKind;
  protected?: boolean;
  waterlogged?: boolean;
  floodSource?: boolean;
  floodDepth?: number;
  shop?: { action: 'buy' | 'sell' | 'earn' | 'gift' | 'heal' | 'teleport' | 'effect' | 'checkpoint' | 'message' | 'trap' | 'bomb' | 'firework' | 'day' | 'night' | 'weather' | 'spawn'; item?: import('./items').SelectedKind; count?: number; price?: number; destination?: { x: number; y: number; z: number }; effect?: 'speed' | 'jump' | 'invisibility'; weather?: 'clear' | 'rain' | 'snow'; animal?: import('./animals').AnimalKind };
  season?: import('./seasons').Season;
};

export type VoxelHit = {
  block: Voxel;
  x: number;
  y: number;
  z: number;
  normal: { x: number; y: number; z: number };
  distance: number;
};

export const HOTBAR_BLOCKS = [
  BlockKind.Grass,
  BlockKind.Dirt,
  BlockKind.Stone,
  BlockKind.Sand,
  BlockKind.Wood,
  BlockKind.Leaves,
  BlockKind.Snow,
  BlockKind.Cactus,
  BlockKind.CoalOre,
  BlockKind.IronOre,
  BlockKind.GoldOre,
  BlockKind.DiamondOre,
  BlockKind.Bedrock,
  BlockKind.Tnt,
  BlockKind.Candle,
  ...EXTRA_BLOCK_ORDER,
  BlockKind.JungleGrass,
  BlockKind.JungleLeaves,
  BlockKind.JungleVine,
  BlockKind.Water,
  BlockKind.CalmWater,
] as const;

const baseBlockInfo = {
  [BlockKind.Grass]: { name: 'Herbe', color: '#69a947' },
  [BlockKind.Dirt]: { name: 'Terre', color: '#8b5e3c' },
  [BlockKind.Stone]: { name: 'Pierre', color: '#858585' },
  [BlockKind.Sand]: { name: 'Sable', color: '#dfcf8a' },
  [BlockKind.Wood]: { name: 'Bois', color: '#8b633c' },
  [BlockKind.Leaves]: { name: 'Feuilles', color: '#3f823c' },
  [BlockKind.PineLeaves]: { name: 'Aiguilles de sapin', color: '#2d5b40' },
  [BlockKind.Snow]: { name: 'Neige', color: '#edf5f7' },
  [BlockKind.Cactus]: { name: 'Cactus', color: '#397443' },
  [BlockKind.Apple]: { name: 'Pomme', color: '#c83b32' },
  [BlockKind.AutumnLeaves]: { name: 'Feuilles d’automne', color: '#d8752f' },
  [BlockKind.AutumnGrass]: { name: 'Herbe dorée', color: '#c8a44e' },
  [BlockKind.ForestGrass]: { name: 'Herbe forestière', color: '#386c36' },
  [BlockKind.JungleGrass]: { name: 'Herbe de jungle', color: '#479b36' },
  [BlockKind.JungleLeaves]: { name: 'Feuilles tropicales', color: '#328f3e' },
  [BlockKind.JungleVine]: { name: 'Liane de jungle', color: '#378b37' },
  [BlockKind.CoalOre]: { name: 'Charbon', color: '#424242' },
  [BlockKind.IronOre]: { name: 'Fer', color: '#b88b6a' },
  [BlockKind.GoldOre]: { name: 'Or', color: '#e3bd32' },
  [BlockKind.DiamondOre]: { name: 'Diamant', color: '#45c8cf' },
  [BlockKind.Bedrock]: { name: 'Bedrock', color: '#2d2d2d' },
  [BlockKind.Ice]: { name: 'Glace', color: '#a8d5e2' },
  [BlockKind.Tnt]: { name: 'Bombe TNT', color: '#c93d32' },
  [BlockKind.Candle]: { name: 'Bougie', color: '#f2d68a' },
  [BlockKind.Water]: { name: 'Eau innondation', color: '#3b9bd5' },
  [BlockKind.CalmWater]: { name: 'Eau calme (sans inondation)', color: '#3599d0' },
  [BlockKind.Food]: { name: 'Nourriture', color: '#d9a75f' },
};

const baseBlockHardness = {
  [BlockKind.Grass]: 0.55,
  [BlockKind.Dirt]: 0.6,
  [BlockKind.Stone]: 2.5,
  [BlockKind.Sand]: 0.5,
  [BlockKind.Wood]: 1.8,
  [BlockKind.Leaves]: 0.35,
  [BlockKind.PineLeaves]: 0.4,
  [BlockKind.Snow]: 0.25,
  [BlockKind.Cactus]: 0.65,
  [BlockKind.Apple]: 0.2,
  [BlockKind.AutumnLeaves]: 0.35,
  [BlockKind.AutumnGrass]: 0.6,
  [BlockKind.ForestGrass]: 0.65,
  [BlockKind.JungleGrass]: 0.65,
  [BlockKind.JungleLeaves]: 0.35,
  [BlockKind.JungleVine]: 0.2,
  [BlockKind.CoalOre]: 4,
  [BlockKind.IronOre]: 6,
  [BlockKind.GoldOre]: 7,
  [BlockKind.DiamondOre]: 10,
  [BlockKind.Bedrock]: 30,
  [BlockKind.Ice]: 1.5,
  [BlockKind.Tnt]: 0.8,
  [BlockKind.Candle]: 0.4,
  [BlockKind.Water]: 0.1,
  [BlockKind.CalmWater]: 0.1,
  [BlockKind.Food]: 0.2,
};

export const BLOCK_INFO = {
  ...baseBlockInfo,
  ...Object.fromEntries(Object.entries(EXTRA_BLOCK_META).map(([kind, meta]) => [kind, { name: meta.name, color: meta.color }])),
} as Record<BlockKind, { name: string; color: string }>;

export const BLOCK_HARDNESS = {
  ...baseBlockHardness,
  ...Object.fromEntries(Object.entries(EXTRA_BLOCK_META).map(([kind, meta]) => [kind, meta.hardness])),
} as Record<BlockKind, number>;

export const voxelKey = (x: number, y: number, z: number) => `${x},${y},${z}`;

function raycastSlab(block: Voxel, origin: Vector3, direction: Vector3, entry: number, exit: number, entryNormal: VoxelHit['normal'], expandY = 0) {
  const wall = block.growth === 2;
  const min = { x: block.x - 0.5, y: block.y - 0.5, z: block.z - 0.5 };
  const max = { x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 };
  if (wall && block.facing === 'east') max.x = block.x - 0.32;
  else if (wall && block.facing === 'west') min.x = block.x + 0.32;
  else if (wall && block.facing === 'south') max.z = block.z - 0.32;
  else if (wall) min.z = block.z + 0.32;
  if (!wall && block.growth === 1) min.y = block.y + 0.32;
  else if (!wall) max.y = block.y - 0.32;
  if (expandY > 0) {
    min.y = block.y - 0.5;
    max.y = block.y + 0.5 + expandY;
  }

  let near = Math.max(0, entry);
  let far = exit;
  const normal = { ...entryNormal };
  for (const axis of ['x', 'y', 'z'] as const) {
    const component = direction[axis];
    if (Math.abs(component) < 1e-10) {
      if (origin[axis] < min[axis] || origin[axis] > max[axis]) return null;
      continue;
    }
    const entering = component > 0 ? min[axis] : max[axis];
    const leaving = component > 0 ? max[axis] : min[axis];
    const axisNear = (entering - origin[axis]) / component;
    const axisFar = (leaving - origin[axis]) / component;
    if (axisNear > near) {
      near = axisNear;
      normal.x = axis === 'x' ? component > 0 ? -1 : 1 : 0;
      normal.y = axis === 'y' ? component > 0 ? -1 : 1 : 0;
      normal.z = axis === 'z' ? component > 0 ? -1 : 1 : 0;
    }
    far = Math.min(far, axisFar);
    if (near > far) return null;
  }
  return { distance: near, normal };
}

function raycastDoor(block: Voxel, origin: Vector3, direction: Vector3, entry: number, exit: number, entryNormal: VoxelHit['normal']) {
  return raycastSlab({ ...block, y: block.y + 1 }, origin, direction, entry, exit, entryNormal, 1);
}

export function raycastVoxel(
  blocks: Map<string, Voxel>,
  origin: Vector3,
  direction: Vector3,
  maxDistance = 6,
  includeWater = false,
): VoxelHit | null {
  let x = Math.floor(origin.x + 0.5);
  let y = Math.floor(origin.y + 0.5);
  let z = Math.floor(origin.z + 0.5);

  const stepX = Math.sign(direction.x);
  const stepY = Math.sign(direction.y);
  const stepZ = Math.sign(direction.z);
  const deltaX = stepX === 0 ? Infinity : Math.abs(1 / direction.x);
  const deltaY = stepY === 0 ? Infinity : Math.abs(1 / direction.y);
  const deltaZ = stepZ === 0 ? Infinity : Math.abs(1 / direction.z);
  let maxX = stepX === 0 ? Infinity : (x + stepX * 0.5 - origin.x) / direction.x;
  let maxY = stepY === 0 ? Infinity : (y + stepY * 0.5 - origin.y) / direction.y;
  let maxZ = stepZ === 0 ? Infinity : (z + stepZ * 0.5 - origin.z) / direction.z;
  let distance = 0;
  let normal = { x: 0, y: 0, z: 0 };

  for (let steps = 0; steps < 128 && distance <= maxDistance; steps += 1) {
    const direct = blocks.get(voxelKey(x, y, z));
    const block = direct ?? [y - 2, y - 1, y + 1, y + 2].map((height) => blocks.get(voxelKey(x, height, z))).find((candidate) => candidate && isDoor(candidate.kind));
    if (block !== undefined && (includeWater || !isWaterBlock(block.kind)) && (!block.open || isDoor(block.kind) || isTrapdoor(block.kind))) {
      const exit = Math.min(maxX, maxY, maxZ, maxDistance);
      if (isDoor(block.kind)) {
        const doorHit = raycastDoor(block, origin, direction, distance, exit, normal);
        if (doorHit) return { block, x: block.x, y: block.y, z: block.z, normal: doorHit.normal, distance: doorHit.distance };
        continue;
      }
      const slabHit = isSlab(block.kind) ? raycastSlab(block, origin, direction, distance, exit, normal) : null;
      if (!isSlab(block.kind)) return { block, x, y, z, normal, distance };
      if (slabHit) return { block, x, y, z, normal: slabHit.normal, distance: slabHit.distance };
    }

    if (maxX <= maxY && maxX <= maxZ) {
      x += stepX;
      distance = maxX;
      maxX += deltaX;
      normal = { x: -stepX, y: 0, z: 0 };
    } else if (maxY <= maxZ) {
      y += stepY;
      distance = maxY;
      maxY += deltaY;
      normal = { x: 0, y: -stepY, z: 0 };
    } else {
      z += stepZ;
      distance = maxZ;
      maxZ += deltaZ;
      normal = { x: 0, y: 0, z: -stepZ };
    }
  }

  return null;
}
