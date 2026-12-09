import type { World } from 'koota';
import { Vector3 } from 'three';
import { biomeAt, heightAt, isDryAreaAt, SEA_LEVEL } from './levels';
import { isInAnyRuinFootprint } from './ruins';
import { Trader, TraderMesh, TraderPosition } from './traits';
import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import { fieldBlocks, restaurantBlocks, restaurantAt, smallChurchBlocks, villageHomeBeds } from './villageBuildings';
import { isTraderDead } from './deathSync';
import { useGameStore } from './store';
export { restaurantAt } from './villageBuildings';

const HOUSE_OFFSETS = [[-5, -4], [5, -4], [-5, 5], [5, 5]] as const;
const CITY_HOUSE_OFFSETS = [[-12, -12], [12, -12], [-12, 12], [12, 12], [-12, -4], [12, -4], [-12, 4], [12, 4]] as const;
const CITY_RESIDENT_OFFSETS = [[-2, -2], [2, -2], [-2, 2], [2, 2]] as const;

function hash(x: number, z: number, seed: number) {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

const villageSites = new Map<string, { x: number; z: number } | null>();
const villageBlockCache = new Map<string, Voxel[]>();

function findDryVillageSite(x: number, z: number, cellX: number, cellZ: number, seed: number, sameCell = true) {
  for (let radius = 0; radius <= 192; radius += 1) {
    for (let dx = -radius; dx <= radius; dx += 4) for (let dz = -radius; dz <= radius; dz += 4) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
      const candidateX = x + dx;
      const candidateZ = z + dz;
      if (sameCell && (Math.floor(candidateX / 192) !== cellX || Math.floor(candidateZ / 192) !== cellZ)) continue;
      if (biomeAt(candidateX, candidateZ, seed) !== 'prairie' || heightAt(candidateX, candidateZ, seed) <= SEA_LEVEL + 1 || isInAnyRuinFootprint(candidateX, candidateZ, seed, 32)) continue;
      if (!isDryAreaAt(candidateX - 32, candidateX + 32, candidateZ - 32, candidateZ + 32, seed)) continue;
      return { x: candidateX, z: candidateZ };
    }
  }
  return null;
}

function findVillageSite(cx: number, cz: number, seed: number) {
  const cellX = Math.floor(cx / 12);
  const cellZ = Math.floor(cz / 12);
  const first = cellX === 0 && cellZ === -1;
  if (!first && hash(cellX, cellZ, seed + 1700) < 0.5) return null;
  const x = first ? 28 : cellX * 192 + 96;
  const z = first ? -6 : cellZ * 192 + 96;
  if (biomeAt(x, z, seed) !== 'prairie') return null;
  return findDryVillageSite(x, z, cellX, cellZ, seed);
}

export function villageAt(cx: number, cz: number, seed: number) {
  const key = `${cx},${cz},${seed}`;
  if (villageSites.has(key)) return villageSites.get(key)!;
  const site = findVillageSite(cx, cz, seed);
  if (villageSites.size > 256) villageSites.delete(villageSites.keys().next().value!);
  villageSites.set(key, site);
  return site;
}

export function nearestVillageAt(x: number, z: number, seed: number, maxRadius = 12): { x: number; z: number } | null {
  const centerX = Math.floor(x / 192);
  const centerZ = Math.floor(z / 192);
  const visited = new Set<string>();
  for (let radius = 0; radius <= maxRadius; radius += 1) {
    let nearest: { x: number; z: number } | null = null;
    let bestDistance = Infinity;
    const consider = (site: { x: number; z: number } | null) => {
      if (!site || visited.has(`${site.x},${site.z}`)) return;
      visited.add(`${site.x},${site.z}`);
      const distance = Math.hypot(site.x - x, site.z - z);
      if (distance < bestDistance) {
        nearest = site;
        bestDistance = distance;
      }
    };
    if (radius === 0) consider(villageAt(0, 0, seed));
    for (let dx = -radius; dx <= radius; dx += 1) for (let dz = -radius; dz <= radius; dz += 1) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
      const candidateX = (centerX + dx) * 192 + 96;
      const candidateZ = (centerZ + dz) * 192 + 96;
      consider(villageAt(Math.floor(candidateX / 16), Math.floor(candidateZ / 16), seed));
    }
    if (nearest) return nearest;
  }
  return null;
}

const tradeCitySites = new Map<number, { x: number; z: number }>();

export function tradeCityAt(seed: number) {
  const cached = tradeCitySites.get(seed);
  if (cached) return cached;
  for (let radius = 3; radius <= 32; radius += 1) {
    let best: { x: number; z: number; score: number } | null = null;
    for (let cellX = -radius; cellX <= radius; cellX += 1) {
      for (let cellZ = -radius; cellZ <= radius; cellZ += 1) {
        if (Math.max(Math.abs(cellX), Math.abs(cellZ)) !== radius) continue;
        const x = cellX * 192 + 96;
        const z = cellZ * 192 + 96;
        const site = villageAt(Math.floor(x / 16), Math.floor(z / 16), seed);
        if (!site) continue;
        if (![...HOUSE_OFFSETS, ...CITY_HOUSE_OFFSETS].every(([offsetX, offsetZ]) => heightAt(site.x + offsetX, site.z + offsetZ, seed) >= SEA_LEVEL)) continue;
        const distance = Math.hypot(site.x, site.z);
        if (distance < 500) continue;
        const score = Math.abs(distance - 650);
        if (!best || score < best.score) best = { ...site, score };
      }
    }
    if (best) {
      const site = { x: best.x, z: best.z };
      tradeCitySites.set(seed, site);
      return site;
    }
  }
  const fallback = findDryVillageSite(650, 0, 3, 0, seed, false) ?? findDryVillageSite(28, -6, 0, -1, seed, false);
  if (!fallback) throw new Error('Aucun emplacement sec pour la ville marchande');
  tradeCitySites.set(seed, fallback);
  return fallback;
}

function isTradeCity(site: { x: number; z: number }, seed: number) {
  const city = tradeCityAt(seed);
  return site.x === city.x && site.z === city.z;
}

function villageSiteForChunk(cx: number, cz: number, seed: number) {
  const city = tradeCityAt(seed);
  if (city.x >= cx * 16 - 32 && city.x < (cx + 1) * 16 + 32 && city.z >= cz * 16 - 32 && city.z < (cz + 1) * 16 + 32) return city;
  const cellX = Math.floor(cx / 12);
  const cellZ = Math.floor(cz / 12);
  let nearest: { x: number; z: number } | null = null;
  let bestDistance = Infinity;
  for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) {
    const site = villageAt((cellX + dx) * 12 + 6, (cellZ + dz) * 12 + 6, seed);
    if (!site || site.x < cx * 16 - 32 || site.x >= (cx + 1) * 16 + 32 || site.z < cz * 16 - 32 || site.z >= (cz + 1) * 16 + 32) continue;
    const distance = Math.hypot(site.x - (cx * 16 + 8), site.z - (cz * 16 + 8));
    if (distance < bestDistance) {
      nearest = site;
      bestDistance = distance;
    }
  }
  return nearest;
}

export function generateVillageBlocks(cx: number, cz: number, seed: number): Voxel[] {
  const survival = useGameStore.getState().gameplayMode === 'survival';
  const cacheKey = `${cx},${cz},${seed},${survival}`;
  const cached = villageBlockCache.get(cacheKey);
  if (cached) return cached;
  const site = villageSiteForChunk(cx, cz, seed);
  if (!site) return [];
  const city = isTradeCity(site, seed);
  const houses = city ? [...HOUSE_OFFSETS, ...CITY_HOUSE_OFFSETS] : HOUSE_OFFSETS;
  const blocks: Voxel[] = [];
  const put = (x: number, y: number, z: number, kind: BlockKind, options: Pick<Voxel, 'facing' | 'growth' | 'food' | 'text'> = {}) => {
    if (x < cx * 16 || x >= (cx + 1) * 16 || z < cz * 16 || z >= (cz + 1) * 16) return;
    blocks.push({ x, y, z, kind, ...options });
  };
  for (const [offsetX, offsetZ] of houses) {
    const centerX = site.x + offsetX;
    const centerZ = site.z + offsetZ;
    if (heightAt(centerX, centerZ, seed) < SEA_LEVEL) continue;
    const base = Math.max(...[-2, 0, 2].flatMap((dx) => [-2, 0, 2].map((dz) => heightAt(centerX + dx, centerZ + dz, seed))));
    const floorY = base + 1;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        for (let y = heightAt(centerX + dx, centerZ + dz, seed) + 1; y <= floorY; y++) put(centerX + dx, y, centerZ + dz, BlockKind.OakPlanks);
        for (let y = floorY + 1; y <= floorY + 3; y++) {
          if (dx === -2 || dx === 2 || dz === -2 || dz === 2) {
            const doorway = dz === 2 && dx === 0 && y <= floorY + 2;
            if (!doorway) put(centerX + dx, y, centerZ + dz, dx === -2 || dx === 2 ? BlockKind.Wood : BlockKind.OakPlanks);
          }
        }
        if (dz === 0 && (dx === -2 || dx === 2) || dz === -2 && dx === 0) put(centerX + dx, floorY + 2, centerZ + dz, BlockKind.Glass);
      }
    }
    for (let layer = 0; layer <= 2; layer++) {
      for (let dx = -2 + layer; dx <= 2 - layer; dx++) {
        for (let dz = -3; dz <= 3; dz++) put(centerX + dx, floorY + 4 + layer, centerZ + dz, BlockKind.PinePlanks);
      }
    }
    put(centerX, floorY + 1, centerZ + 2, BlockKind.DoorBrown, { facing: 'north' });
    put(centerX - 1, floorY + 1, centerZ - 1, BlockKind.Bed, { facing: 'south' });
    put(centerX + 1, floorY + 1, centerZ - 1, BlockKind.BedWhite, { facing: 'south' });
    put(centerX + 1, floorY + 1, centerZ, BlockKind.Chest);
  }
  const pathRadius = city ? 24 : 8;
  for (let offset = -pathRadius; offset <= pathRadius; offset++) {
    for (const side of [-1, 0, 1]) {
      const x = site.x + offset;
      const z = site.z + side;
      if (heightAt(x, z, seed) > SEA_LEVEL) put(x, heightAt(x, z, seed), z, BlockKind.Dirt);
      const otherX = site.x + side;
      const otherZ = site.z + offset;
      if (heightAt(otherX, otherZ, seed) > SEA_LEVEL) put(otherX, heightAt(otherX, otherZ, seed), otherZ, BlockKind.Dirt);
    }
  }
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const y = heightAt(site.x + dx, site.z + dz, seed) + 1;
      put(site.x + dx, y, site.z + dz, dx === 0 && dz === 0 ? BlockKind.CalmWater : BlockKind.Stone);
    }
  }
  for (const block of smallChurchBlocks(site, seed)) put(block.x, block.y, block.z, block.kind, block);
  for (const block of restaurantBlocks(site, seed)) put(block.x, block.y, block.z, block.kind, block);
  if (city) {
    for (const block of fieldBlocks(site, seed)) put(block.x, block.y, block.z, block.kind, block);
  }
  const lampOffset = city ? 14 : 7;
  put(site.x - lampOffset, heightAt(site.x - lampOffset, site.z, seed) + 1, site.z, BlockKind.StreetLamp);
  put(site.x + lampOffset, heightAt(site.x + lampOffset, site.z, seed) + 1, site.z, BlockKind.StreetLamp);
  const survivingBlocks = survival ? blocks.filter((block) => {
    if (block.kind === BlockKind.DoorBrown && block.x === site.x && block.z === site.z - 15) return true;
    if (block.y <= heightAt(block.x, block.z, seed) + 1) return true;
    return hash(block.x + block.y * 13, block.z - block.y * 7, seed + 2300) >= 0.5;
  }) : blocks;
  if (villageBlockCache.size > 64) villageBlockCache.delete(villageBlockCache.keys().next().value!);
  villageBlockCache.set(cacheKey, survivingBlocks);
  return survivingBlocks;
}

export function villageBeds(site: { x: number; z: number }, seed: number, city: boolean) {
  const houses = city ? [...HOUSE_OFFSETS, ...CITY_HOUSE_OFFSETS] : HOUSE_OFFSETS;
  return villageHomeBeds(site, seed, houses);
}

export function spawnVillageResidents(world: World, cx: number, cz: number, seed: number) {
  const survival = useGameStore.getState().gameplayMode === 'survival';
  const site = villageSiteForChunk(cx, cz, seed);
  if (!site) return [];
  const city = isTradeCity(site, seed);
  const houses = city ? [...HOUSE_OFFSETS, ...CITY_HOUSE_OFFSETS] : HOUSE_OFFSETS;
  const positions = houses.map(([offsetX, offsetZ]) => ({ x: site.x + offsetX, z: site.z + offsetZ + 3 }));
  if (city) positions.push(...CITY_RESIDENT_OFFSETS.map(([offsetX, offsetZ]) => ({ x: site.x + offsetX, z: site.z + offsetZ })));
  const survivingPositions = survival ? positions.filter(({ x, z }) => heightAt(x, z, seed) >= SEA_LEVEL).filter((_, index) => index % 2 === 0) : positions;
  const beds = villageBeds(site, seed, city);
  const residents = [];
  for (const [index, { x, z }] of survivingPositions.entries()) {
    if (heightAt(x, z, seed) < SEA_LEVEL) continue;
    if (x < cx * 16 || x >= (cx + 1) * 16 || z < cz * 16 || z >= (cz + 1) * 16) continue;
    if (isTraderDead(x, z)) continue;
    const bed = beds[index];
    residents.push(world.spawn(
      Trader({ homeX: x, homeZ: z, targetX: x, targetZ: z, villager: !survival, survivor: survival, attackIn: 0.6 + index * 0.35, phase: (x * 0.7 + z * 0.3) % (Math.PI * 2), bedX: survival ? null : bed?.x ?? null, bedY: survival ? null : bed?.y ?? null, bedZ: survival ? null : bed?.z ?? null, watchman: !survival && index === 0 }),
      TraderPosition(new Vector3(x, heightAt(x, z, seed) + 0.5, z)),
      TraderMesh(),
    ));
  }
  return residents;
}

const naturalTreeKinds = new Set<BlockKind>([BlockKind.Wood, BlockKind.Leaves, BlockKind.PineLeaves, BlockKind.AutumnLeaves, BlockKind.JungleLeaves, BlockKind.JungleVine, BlockKind.Apple]);

export function removeVillageTrees(blocks: Voxel[], cx: number, cz: number, seed: number) {
  const site = villageSiteForChunk(cx, cz, seed);
  if (!site) return blocks;
  const tradeCity = tradeCityAt(seed);
  const radius = site.x === tradeCity.x && site.z === tradeCity.z ? 40 : 32;
  return blocks.filter((block) => !naturalTreeKinds.has(block.kind) || Math.max(Math.abs(block.x - site.x), Math.abs(block.z - site.z)) > radius);
}
