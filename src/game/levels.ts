import { BlockKind, voxelKey } from './voxel';

import { translate } from './language';
import { generateRuinsForChunk } from './ruins';
import { CROP_KINDS } from './extraBlocks';
import type { Voxel } from './voxel';

export const CHUNK_SIZE = 16;
export const VIEW_DISTANCE = 3;
export const SEA_LEVEL = 5;
export const MIN_WORLD_Y = -256;
export const MAX_BUILD_Y = Number.MAX_SAFE_INTEGER;

export type Biome = 'prairie' | 'forest' | 'jungle' | 'winter' | 'desert' | 'autumn';
export type WaterTile = { x: number; z: number };
export type GeneratedChunk = { blocks: Voxel[]; water: WaterTile[]; terrainCuts?: Map<string, number> };
export type LevelData = { spawn: { x: number; y: number; z: number } };

export const BIOME_NAMES = (): Record<Biome, string> => ({
  prairie: translate('Prairie', 'Prairie', 'Pradera'),
  forest: translate('Forêt de sapins', 'Pine Forest', 'Bosque de pinos'),
  jungle: 'Jungle',
  winter: translate('Montagnes enneigées', 'Snowy Mountains', 'Montañas nevadas'),
  desert: translate('Désert', 'Desert', 'Desierto'),
  autumn: translate('Automne', 'Autumn', 'Otoño'),
});

function hash(x: number, z: number, seed: number) {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(value: number) {
  return value * value * (3 - 2 * value);
}

function noise(x: number, z: number, seed: number) {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const tx = smoothstep(x - x0);
  const tz = smoothstep(z - z0);
  const a = hash(x0, z0, seed);
  const b = hash(x0 + 1, z0, seed);
  const c = hash(x0, z0 + 1, seed);
  const d = hash(x0 + 1, z0 + 1, seed);
  const top = a + (b - a) * tx;
  const bottom = c + (d - c) * tx;
  return top + (bottom - top) * tz;
}

function baseBiome(cx: number, cz: number, seed: number): Biome {
  if (cx === 0 && cz === 0) return 'prairie';
  const value = hash(cx, cz, seed + 301);
  if (value < 0.5) return 'prairie';
  if (value < 0.65) return 'forest';
  if (value < 0.75) return 'jungle';
  if (value < 0.85) return 'autumn';
  if (value < 0.94) return 'winter';
  if (cx * cx + cz * cz < 25) return 'forest';
  return 'desert';
}

export function biomeAt(x: number, z: number, seed: number): Biome {
  if (x * x + z * z < 48 * 48) return 'prairie';
  const cx = Math.floor(x / 1024);
  const cz = Math.floor(z / 1024);
  const biome = baseBiome(cx, cz, seed);
  if (biome !== 'desert') {
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        if ((dx !== 0 || dz !== 0) && baseBiome(cx + dx, cz + dz, seed) === 'desert') return 'forest';
      }
    }
  }
  return biome;
}

const terrainHeights = new Map<string, number>();
// Rotate and warp the sampling coordinates so ridges do not follow the voxel axes.
function terrainCoordinates(x: number, z: number, seed: number) {
  const warpedX = x + (noise(x / 115, z / 115, seed + 601) - 0.5) * 64;
  const warpedZ = z + (noise(x / 115, z / 115, seed + 607) - 0.5) * 64;
  return { x: warpedX * 0.8 + warpedZ * 0.6, z: warpedZ * 0.8 - warpedX * 0.6 };
}

function ridgeNoise(x: number, z: number, seed: number) {
  const ridge = 1 - Math.abs(noise(x, z, seed) * 2 - 1);
  return ridge * ridge;
}

function hillHeightAt(x: number, z: number, seed: number, baseHeight: number) {
  const p = terrainCoordinates(x, z, seed);
  const broad = noise(p.x / 95, p.z / 110, seed + 613);
  const folds = ridgeNoise(p.x / 39, p.z / 47, seed + 617);
  const knolls = noise(p.x / 24, p.z / 28, seed + 619);
  // Rolling foothills remain present even between the larger hills.
  return baseHeight + broad * broad * 23 + folds * 9 + knolls * 4;
}

function winterHeightAt(x: number, z: number, seed: number) {
  const p = terrainCoordinates(x, z, seed);
  const foothills = noise(p.x / 170, p.z / 170, seed + 41);
  const spine = ridgeNoise(p.x / 100, p.z / 135, seed + 43);
  const shoulders = ridgeNoise(p.x / 43, p.z / 51, seed + 47);
  const rock = (noise(p.x / 11, p.z / 13, seed + 53) - 0.5) * 7;
  // Grassy rolling hills lead into the mountain. Fade their contribution out
  // on the main ridge so the unequal summits retain their existing silhouette.
  const hill = noise(p.x / 57, p.z / 65, seed + 719);
  const rolling = (hill * hill * 15 + ridgeNoise(p.x / 29, p.z / 35, seed + 727) * 5) * Math.pow(1 - spine, 1.5);
  return 5 + foothills * 8 + spine * (38 + foothills * 30)
    + shoulders * spine * 12 + rock * spine + rolling;
}

function riverDistanceAt(x: number, z: number, seed: number) {
  const centerX = (noise(z / 110, 0, seed + 501) - 0.5) * 220;
  return Math.abs(x - centerX) / 110;
}

export function riverSurfaceAt(x: number, z: number, seed: number) {
  if (biomeAt(x, z, seed) === 'winter' || riverDistanceAt(x, z, seed) >= 0.045) return null;
  return heightAt(x, z, seed) + 4;
}

export function riverBankAt(x: number, z: number, seed: number) {
  if (biomeAt(x, z, seed) === 'winter') return false;
  const distance = riverDistanceAt(x, z, seed);
  return distance >= 0.045 && distance < 0.075;
}

export function heightAt(x: number, z: number, seed: number) {
  const key = `${seed}:${x}:${z}`;
  const cached = terrainHeights.get(key);
  if (cached !== undefined) return cached;
  const biome = biomeAt(x, z, seed);
  let height: number;
  if (biome === 'winter') {
    height = winterHeightAt(x, z, seed);
  } else {
    const broad = noise(x / 34, z / 34, seed) * 0.66;
    const detail = noise(x / 11, z / 11, seed + 19) * 0.34;
    const jungleRoll = biome === 'jungle' ? noise(x / 23, z / 23, seed + 107) * 3 : 0;
    height = Math.floor(3.5 + (broad + detail) * 7 + jungleRoll);
    if (biome !== 'desert') height = hillHeightAt(x, z, seed, height);
    const riverDistance = riverDistanceAt(x, z, seed);
    if (riverDistance < 0.045) {
      const carve = 1 - riverDistance / 0.025;
      height = Math.max(1, Math.floor(height - (height > 10 ? 2 + carve * 2 : 3 + carve * 7)));
    }
  }

  const result = Math.max(1, Math.floor(height));
  terrainHeights.set(key, result);
  if (terrainHeights.size > 65536) terrainHeights.delete(terrainHeights.keys().next().value!);
  return result;
}

const dryTerrainCache = new Map<string, boolean>();

function dryTerrainAt(x: number, z: number, seed: number) {
  const key = `${seed}:${x}:${z}`;
  const cached = dryTerrainCache.get(key);
  if (cached !== undefined) return cached;
  const dry = heightAt(x, z, seed) > SEA_LEVEL + 1 && riverSurfaceAt(x, z, seed) === null && !riverBankAt(x, z, seed);
  dryTerrainCache.set(key, dry);
  if (dryTerrainCache.size > 262144) dryTerrainCache.delete(dryTerrainCache.keys().next().value!);
  return dry;
}

export function isDryAreaAt(minX: number, maxX: number, minZ: number, maxZ: number, seed: number, step = 1) {
  const dryAt = (x: number, z: number) => dryTerrainAt(x, z, seed);
  if (step === 1) for (let x = minX; x <= maxX; x += 16) for (let z = minZ; z <= maxZ; z += 16) if (!dryAt(x, z)) return false;
  for (let x = minX; x <= maxX; x += step) for (let z = minZ; z <= maxZ; z += step) if (!dryAt(x, z)) return false;
  return true;
}

export function safeSpawnAt(x: number, z: number, seed: number, biome?: Biome) {
  const centerX = Math.round(x);
  const centerZ = Math.round(z);
  for (let radius = 0; radius <= 16; radius += 1) {
    let best: { x: number; y: number; z: number } | null = null;
    let bestDistance = Infinity;
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        const px = centerX + dx;
        const pz = centerZ + dz;
        const height = heightAt(px, pz, seed);
        if (height <= SEA_LEVEL || (biome && biomeAt(px, pz, seed) !== biome)) continue;
        const distance = dx * dx + dz * dz;
        if (distance < bestDistance) {
          best = { x: px, y: height + 1.01, z: pz };
          bestDistance = distance;
        }
      }
    }
    if (best) return { ...best, onLand: true };
  }
  return { x: centerX, y: Math.max(heightAt(centerX, centerZ, seed) + 1.01, SEA_LEVEL + 0.51), z: centerZ, onLand: false };
}

function stoneAt(x: number, y: number, z: number, seed: number): BlockKind {
  if (y === MIN_WORLD_Y) return BlockKind.Bedrock;
  const value = hash(x + y * 31, z - y * 17, seed + 907);
  if (y <= -24 && value > 0.992) return BlockKind.DiamondOre;
  if (y <= 0 && value > 0.985) return BlockKind.GoldOre;
  if (y <= 32 && value > 0.97) return BlockKind.IronOre;
  if (value > 0.955) return BlockKind.CoalOre;
  return BlockKind.Stone;
}

// The same deterministic materials serve the initial shell and newly exposed rock.
export function terrainBlockAt(x: number, y: number, z: number, seed: number): Voxel | null {
  const height = heightAt(x, z, seed);
  if (y < MIN_WORLD_Y || y > height) return null;
  let kind = stoneAt(x, y, z, seed);
  const depth = height - y;
  if (depth <= 5) {
    const biome = biomeAt(x, z, seed);
    const beach = height < SEA_LEVEL || riverBankAt(x, z, seed);
    if (biome === 'winter' && !beach) {
      const slope = Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => Math.abs(height - heightAt(x + dx, z + dz, seed))));
      const meadowLine = 34 + (noise(x / 70, z / 73, seed + 733) - 0.5) * 10;
      const snowLine = 54 + (noise(x / 48, z / 53, seed + 701) - 0.5) * 10;
      const aboveSnow = height - snowLine;
      const exposed = slope >= 3 && aboveSnow < 12 && noise(x / 12, z / 14, seed + 709) < 0.28;
      const snowDepth = aboveSnow > 0 && !exposed ? Math.min(5, 1 + Math.floor(aboveSnow * 0.35)) : 0;
      if (height < meadowLine && slope <= 2) {
        if (depth === 0) kind = BlockKind.Grass;
        else if (depth <= 3) kind = BlockKind.Dirt;
      } else {
        // A connected white summit cap with an irregular rocky lower edge.
        kind = depth < snowDepth ? BlockKind.Snow : BlockKind.Stone;
      }
    } else if (depth <= 3) {
      if (beach || biome === 'desert') kind = BlockKind.Sand;
      else if (depth > 0) kind = BlockKind.Dirt;
      else kind = biome === 'autumn' ? BlockKind.AutumnGrass : biome === 'forest' ? BlockKind.ForestGrass : biome === 'jungle' ? BlockKind.JungleGrass : BlockKind.Grass;
    }
  }
  return { x, y, z, kind };
}

export function generateChunkDepth(cx: number, cz: number, minY: number, maxY: number, seed = 73421): Voxel[] {
  const blocks: Voxel[] = [];
  for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x += 1) for (let z = cz * CHUNK_SIZE; z < (cz + 1) * CHUNK_SIZE; z += 1) {
    for (let y = Math.max(MIN_WORLD_Y, minY); y <= maxY; y += 1) blocks.push({ x, y, z, kind: stoneAt(x, y, z, seed) });
  }
  return blocks;
}

export function generateChunk(cx: number, cz: number, seed = 73421, surfaceOnly = true): GeneratedChunk {
  const blocks = new Map<string, Voxel>();
  const water: WaterTile[] = [];
  const minX = cx * CHUNK_SIZE;
  const minZ = cz * CHUNK_SIZE;
  const maxX = minX + CHUNK_SIZE;
  const maxZ = minZ + CHUNK_SIZE;

  const put = (x: number, y: number, z: number, kind: BlockKind, overwrite = true, growth?: number, facing?: Voxel['facing'], text?: string) => {
    if (x < minX || x >= maxX || z < minZ || z >= maxZ || y < MIN_WORLD_Y || y > MAX_BUILD_Y) return;
    const treePart = kind === BlockKind.Wood || kind === BlockKind.Leaves || kind === BlockKind.PineLeaves || kind === BlockKind.AutumnLeaves || kind === BlockKind.JungleLeaves || kind === BlockKind.JungleVine || kind === BlockKind.Apple;
    if (treePart && (biomeAt(x, z, seed) === 'winter' && heightAt(x, z, seed) > 14 || riverSurfaceAt(x, z, seed) !== null)) return;
    const key = voxelKey(x, y, z);
    if (overwrite || !blocks.has(key)) blocks.set(key, { x, y, z, kind, ...(growth !== undefined ? { growth } : {}), ...(facing ? { facing } : {}), ...(text ? { text } : {}), ...(kind === BlockKind.Water ? { floodSource: true } : {}) });
  };

  for (let x = minX; x < maxX; x += 1) {
    for (let z = minZ; z < maxZ; z += 1) {
      const height = heightAt(x, z, seed);
      const biome = biomeAt(x, z, seed);
      // Cover the exposed slopes, including chunk edges, without filling the massif.
      const lowestNeighbor = Math.min(height, heightAt(x - 1, z, seed), heightAt(x + 1, z, seed), heightAt(x, z - 1, seed), heightAt(x, z + 1, seed));
      for (let y = Math.max(MIN_WORLD_Y, surfaceOnly ? lowestNeighbor - 1 : Math.min(height - 12, lowestNeighbor - 1)); y <= height; y += 1) {
        const block = terrainBlockAt(x, y, z, seed)!;
        put(x, y, z, block.kind);
      }
      put(x, MIN_WORLD_Y, z, BlockKind.Bedrock);

      const riverSurface = riverSurfaceAt(x, z, seed);
      if (height < SEA_LEVEL || riverSurface !== null) {
        water.push({ x, z });
        const surface = height < SEA_LEVEL ? SEA_LEVEL : riverSurface!;
        for (let y = height + 1; y <= surface; y += 1) put(x, y, z, BlockKind.CalmWater);
        if (biome === 'winter') {
          put(x, SEA_LEVEL, z, BlockKind.Ice);
          put(x, SEA_LEVEL + 1, z, BlockKind.CalmWater);
        }
      }
    }
  }

  for (let x = minX - 3; x < maxX + 3; x += 1) {
    for (let z = minZ - 3; z < maxZ + 3; z += 1) {
      const height = heightAt(x, z, seed);
      if (biomeAt(x, z, seed) !== 'prairie' || height <= SEA_LEVEL + 1) continue;
      if (hash(x, z, seed + 613) > 0.988) {
        const crop = CROP_KINDS[Math.floor(hash(Math.floor(x / 4), Math.floor(z / 4), seed + 614) * CROP_KINDS.length)];
        put(x, height + 1, z, crop, false);
      }
    }
  }
  if (cx === 0 && cz === 0) {
    const starterCrops = [[4, -3], [5, -2], [6, -1], [7, 0], [8, 1]];
    starterCrops.forEach(([x, z], index) => {
      const height = heightAt(x, z, seed);
      if (height > SEA_LEVEL + 1) put(x, height + 1, z, CROP_KINDS[index], false);
    });
  }

  for (let x = minX - 5; x < maxX + 5; x += 1) {
    for (let z = minZ - 5; z < maxZ + 5; z += 1) {
      if (Math.abs(x) < 4 && Math.abs(z) < 4) continue;
      const height = heightAt(x, z, seed);
      if (height <= SEA_LEVEL + 1 || riverSurfaceAt(x, z, seed) !== null || riverBankAt(x, z, seed)) continue;
      const biome = biomeAt(x, z, seed);
      const chance = hash(x, z, seed + 91);
      if (biome === 'winter' && height > 14) continue;

      if (biome === 'desert') {
        if (chance > 0.993) {
          const cactusHeight = 2 + Math.floor(hash(x, z, seed + 17) * 2);
          for (let y = 1; y <= cactusHeight; y += 1) put(x, height + y, z, BlockKind.Cactus, false);
        }
        continue;
      }

      const isPine = biome === 'forest' || biome === 'winter';
      const threshold = biome === 'prairie' ? 0.991 : biome === 'autumn' ? 0.975 : biome === 'jungle' ? 0.9 : 0.925;
      if (biome === 'jungle' && chance < 0.035) {
        put(x, height + 1, z, BlockKind.JungleVine, false);
        continue;
      }
      if (chance < threshold) continue;

      if (biome === 'jungle') {
        const trunkHeight = 12 + Math.floor(hash(x, z, seed + 37) * 6);
        for (let y = 1; y <= trunkHeight; y += 1) put(x, height + y, z, BlockKind.Wood);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          put(x + dx, height + 1, z + dz, BlockKind.Wood, false);
          if (hash(x + dx, z + dz, seed + 53) > 0.42) put(x + dx * 2, height + 1, z + dz * 2, BlockKind.Wood, false);
        }

        const crownY = height + trunkHeight;
        for (let oy = -2; oy <= 1; oy += 1) {
          const radius = oy === 0 ? 4 : oy === 1 ? 3 : oy === -1 ? 3 : 2;
          for (let ox = -radius; ox <= radius; ox += 1) {
            for (let oz = -radius; oz <= radius; oz += 1) {
              if (ox * ox + oz * oz > radius * radius + 1) continue;
              if (Math.max(Math.abs(ox), Math.abs(oz)) >= radius && hash(x + ox, z + oz, seed + oy + 163) < 0.18) continue;
              put(x + ox, crownY + oy, z + oz, BlockKind.JungleLeaves, false);
            }
          }
        }
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let step = 1; step <= 3; step += 1) put(x + dx * step, crownY - 3 + (step > 1 ? 1 : 0), z + dz * step, BlockKind.Wood);
        }
        for (let ox = -3; ox <= 3; ox += 1) {
          for (let oz = -3; oz <= 3; oz += 1) {
            if (Math.max(Math.abs(ox), Math.abs(oz)) !== 3 || hash(x + ox, z + oz, seed + 181) < 0.72) continue;
            const length = 2 + Math.floor(hash(x + ox, z + oz, seed + 197) * 3);
            for (let drop = 0; drop <= length; drop += 1) put(x + ox, crownY - 2 - drop, z + oz, BlockKind.JungleVine, false);
          }
        }
        put(x, crownY + 2, z, BlockKind.JungleLeaves, false);
        put(x + 1, crownY + 2, z, BlockKind.JungleLeaves, false);
        put(x, crownY + 2, z + 1, BlockKind.JungleLeaves, false);
        continue;
      }

      if (!isPine) {
        const trunkHeight = 5 + Math.floor(hash(x, z, seed + 37) * 2);
        for (let y = 1; y <= trunkHeight; y += 1) put(x, height + y, z, BlockKind.Wood);
        const crownY = height + trunkHeight;
        const leafKind = biome === 'autumn' ? BlockKind.AutumnLeaves : BlockKind.Leaves;
        for (let ox = -2; ox <= 2; ox += 1) {
          for (let oz = -2; oz <= 2; oz += 1) {
            for (let oy = -1; oy <= 1; oy += 1) {
              if (Math.abs(ox) + Math.abs(oz) + Math.abs(oy) > 4) continue;
              put(x + ox, crownY + oy, z + oz, leafKind, false);
              if (biome === 'prairie' && !(ox === 0 && oz === 0 && oy <= 0) && hash(x + ox, z + oz, seed + crownY + oy) > 0.88) {
                const appleX = x + ox;
                const appleY = crownY + oy;
                const appleZ = z + oz;
                put(appleX, appleY, appleZ, BlockKind.Apple);
                for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
                  if (blocks.get(voxelKey(appleX + dx, appleY + dy, appleZ + dz))?.kind !== BlockKind.Apple) put(appleX + dx, appleY + dy, appleZ + dz, leafKind);
                }
                const below = blocks.get(voxelKey(appleX, appleY - 1, appleZ));
                if (below && below.kind !== BlockKind.Apple) put(appleX, appleY - 1, appleZ, leafKind);
              }
            }
          }
        }
        put(x, crownY + 2, z, leafKind, false);
        continue;
      }

      const trunkHeight = 8 + Math.floor(hash(x, z, seed + 37) * 4);
      for (let y = 1; y <= trunkHeight; y += 1) put(x, height + y, z, BlockKind.Wood);
      for (let dy = 5; dy <= trunkHeight + 1; dy += 1) {
        const remaining = trunkHeight + 1 - dy;
        let radius = Math.min(3, Math.floor((remaining + 1) / 2));
        if (dy % 2 === 0) radius = Math.max(0, radius - 1);

        for (let ox = -radius; ox <= radius; ox += 1) {
          for (let oz = -radius; oz <= radius; oz += 1) {
            const distance = Math.abs(ox) + Math.abs(oz);
            if (distance === 0 || distance > radius + (radius > 1 ? 1 : 0)) continue;
            if (radius > 1 && distance < radius && hash(x + ox, z + oz, seed + dy) < 0.65) continue;
            put(x + ox, height + dy, z + oz, BlockKind.PineLeaves, false);
            if (biome === 'winter' && dy % 2 === 1 && hash(x + ox, z + oz, seed + dy + 19) > 0.45) {
              put(x + ox, height + dy + 1, z + oz, BlockKind.Snow, false);
            }
          }
        }
      }
      put(x, height + trunkHeight + 1, z, BlockKind.PineLeaves, false);
      if (biome === 'winter') put(x, height + trunkHeight + 2, z, BlockKind.Snow, false);
    }
  }

  const terrainCuts = new Map<string, number>();
  generateRuinsForChunk(cx, cz, seed, put, (x, y, z) => {
    if (x < minX || x >= maxX || z < minZ || z >= maxZ) return;
    blocks.delete(voxelKey(x, y, z));
    const column = `${x},${z}`;
    terrainCuts.set(column, Math.min(terrainCuts.get(column) ?? Infinity, y));
  });
  return { blocks: [...blocks.values()], water, terrainCuts };
}
