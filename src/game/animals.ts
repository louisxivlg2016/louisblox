import type { Entity, World } from 'koota';
import { Vector3 } from 'three';
import { biomeAt, heightAt, MAX_BUILD_Y, MIN_WORLD_Y, safeSpawnAt, SEA_LEVEL } from './levels';
import type { Biome, WaterTile } from './levels';
import { Animal, AnimalHealth, AnimalHit, AnimalHome, AnimalId, AnimalMesh, AnimalMotion, AnimalPosition, CamelLeash, Trader, TraderMesh, TraderPosition } from './traits';
import { useGameStore } from './store';
import { isInRuinFootprint, nearestRuin } from './ruins';
import { spawnVillageResidents, tradeCityAt } from './villages';
import { isAnimalDead, isTraderDead } from './deathSync';
import { applyTameState, isAnimalStored } from './taming';
import { groundAt } from './vehicles';
import { isNight, nightIndex } from './dayNight';

function safeRoamSpawn(x: number, z: number, seed: number) {
  const ruin = nearestRuin(x, z, seed);
  for (let radius = 0; radius <= 16; radius += 1) {
    let best: { x: number; y: number; z: number } | null = null;
    let bestDistance = Infinity;
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        const px = Math.round(x) + dx;
        const pz = Math.round(z) + dz;
        const height = heightAt(px, pz, seed);
        if (height <= SEA_LEVEL || isInRuinFootprint(ruin, px, pz)) continue;
        const distance = dx * dx + dz * dz;
        if (distance >= bestDistance) continue;
        best = { x: px, y: height + 1.01, z: pz };
        bestDistance = distance;
      }
    }
    if (best) return { ...best, onLand: true };
  }
  return safeSpawnAt(x, z, seed);
}

function monkeyTreeSpawn(world: World, x: number, z: number, seed: number) {
  const occupied = world.query(AnimalHome).map((entity) => entity.get(AnimalHome)!);
  for (let radius = 0; radius <= 32; radius += 1) {
    let best: { x: number; y: number; z: number; tree: boolean } | null = null;
    let bestDistance = Infinity;
    for (let dx = -radius; dx <= radius; dx += 1) {
      for (let dz = -radius; dz <= radius; dz += 1) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius) continue;
        const px = Math.round(x) + dx;
        const pz = Math.round(z) + dz;
        const height = heightAt(px, pz, seed);
        if (height <= SEA_LEVEL + 1 || biomeAt(px, pz, seed) !== 'jungle' || hash(px, pz, seed + 91) < 0.9 || occupied.some((home) => home.x === px && home.z === pz)) continue;
        const distance = dx * dx + dz * dz;
        if (distance >= bestDistance) continue;
        const trunkHeight = 12 + Math.floor(hash(px, pz, seed + 37) * 6);
        const canopyGround = groundAt(world, px, pz, MAX_BUILD_Y);
        best = { x: px, y: canopyGround > MIN_WORLD_Y + 0.5 ? canopyGround + 1.01 : height + trunkHeight + 3.01, z: pz, tree: true };
        bestDistance = distance;
      }
    }
    if (best) return best;
  }
  return { ...safeRoamSpawn(x, z, seed), tree: false };
}

export type AnimalKind =
  | 'camel' | 'cow' | 'horse' | 'pig' | 'sheep' | 'chicken' | 'duck'
  | 'bear' | 'deer' | 'wolf' | 'snowWolf' | 'snowBear' | 'snowDeer' | 'zombie' | 'ruinBlue' | 'ruinGold'
  | 'monkey' | 'ocelot' | 'giraffe' | 'elephant';

export const jungleAnimals = new Set<AnimalKind>(['monkey', 'ocelot', 'giraffe', 'elephant']);

const species: Record<Biome, AnimalKind[]> = {
  prairie: ['cow', 'horse', 'pig', 'sheep', 'chicken'],
  desert: ['camel'],
  forest: ['bear', 'deer', 'wolf'],
  jungle: [...jungleAnimals],
  winter: ['snowWolf', 'snowBear', 'snowDeer'],
  autumn: ['cow', 'sheep', 'deer'],
};

const health: Record<AnimalKind, number> = {
  camel: 4,
  cow: 4,
  horse: 4,
  pig: 3,
  sheep: 3,
  chicken: 3,
  duck: 3,
  bear: 6,
  deer: 3,
  wolf: 5,
  snowWolf: 5,
  snowBear: 6,
  snowDeer: 3,
  zombie: 5,
  ruinBlue: 18,
  ruinGold: 45,
  monkey: 3,
  ocelot: 3,
  giraffe: 5,
  elephant: 8,
};

function hash(x: number, z: number, seed: number) {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

export function spawnAnimal(world: World, kind: AnimalKind, x: number, y: number, z: number, seed: number, id = `${kind}:${x}:${z}`, fixedPosition = false) {
  if (isAnimalDead(id) || isAnimalStored(world, id)) return null;
  const existing = world.query(Animal, AnimalId).find((entity) => entity.get(AnimalId) === id);
  if (existing) return existing;
  const site = fixedPosition ? { x, y: y + 0.51, z } : kind === 'duck' ? { x, y, z } : kind === 'monkey' ? monkeyTreeSpawn(world, x, z, seed) : safeRoamSpawn(x, z, seed);
  const yaw = hash(x, z, seed + 41) * Math.PI * 2;
  const entity = world.spawn(
    Animal({ kind }),
    AnimalId(id),
    AnimalHealth({ value: health[kind] }),
    AnimalHit(),
    AnimalPosition(new Vector3(site.x, kind === 'duck' ? y : site.y - 0.51, site.z)),
    AnimalMotion({
      yaw,
      displayYaw: yaw,
      turnIn: 6 + hash(x, z, seed + 42) * 7,
      phase: hash(x, z, seed + 43) * Math.PI * 2,
      speed: 0.65 + hash(x, z, seed + 44) * 0.35,
    }),
    AnimalMesh(),
  );
  entity.add(AnimalHome({ x: site.x, y: site.y - 0.51, z: site.z, radius: 'tree' in site && site.tree ? 1.25 : 0 }));
  applyTameState(world, entity);
  return entity;
}

export function spawnTrader(world: World, x: number, z: number, seed: number, destinationSeed = seed) {
  if (useGameStore.getState().gameplayMode === 'survival') return [];
  const site = safeRoamSpawn(x, z, seed);
  if (isTraderDead(site.x, site.z)) return [];
  const existing = world.query(Trader).find((entity) => {
    const trader = entity.get(Trader)!;
    return !trader.villager && trader.homeX === site.x && trader.homeZ === site.z;
  });
  if (existing) {
    const camels = world.query(CamelLeash).filter((entity) => entity.get(CamelLeash)?.trader === existing).sort((a, b) => a.get(CamelLeash)!.order - b.get(CamelLeash)!.order);
    return [existing, ...camels];
  }
  const destination = tradeCityAt(destinationSeed);
  const trader = world.spawn(
    Trader({ homeX: site.x, homeZ: site.z, targetX: site.x, targetZ: site.z, destinationX: destination.x, destinationZ: destination.z }),
    TraderPosition(new Vector3(site.x, site.y, site.z)),
    TraderMesh(),
  );
  const heading = site.x * 0.17 + site.z * 0.31;
  const camels = [0, 1].flatMap((order) => {
    const gap = 2.7 + order * 2.6;
    const camel = spawnAnimal(world, 'camel', site.x - Math.sin(heading) * gap, site.y, site.z - Math.cos(heading) * gap, seed + order);
    if (!camel) return [];
    camel.set(AnimalMotion, { yaw: heading, displayYaw: heading });
    camel.add(CamelLeash({ trader, order }));
    return [camel];
  });
  return [trader, ...camels];
}

function spawnTradersAlongGrid(world: World, cx: number, cz: number, seed: number) {
  const entities: Entity[] = [];
  for (let cellX = Math.floor(cx * 16 / 100); cellX <= Math.floor((cx * 16 + 15) / 100); cellX += 1) {
    for (let cellZ = Math.floor(cz * 16 / 100); cellZ <= Math.floor((cz * 16 + 15) / 100); cellZ += 1) {
      const x = cellX * 100 + 50;
      const z = cellZ * 100 + 50;
      if (x < cx * 16 || x >= (cx + 1) * 16 || z < cz * 16 || z >= (cz + 1) * 16) continue;
      if (hash(cellX, cellZ, seed + 900) < 0.82) continue;
      entities.push(...spawnTrader(world, x, z, seed + cellX * 37 + cellZ * 61, seed));
    }
  }
  return entities;
}

export function spawnChunkZombies(world: World, cx: number, cz: number, seed: number) {
  const entities: Entity[] = [];
  if (biomeAt(cx * 16 + 8, cz * 16 + 8, seed) === 'jungle' || useGameStore.getState().gameplayMode !== 'survival' || !isNight(world)) return entities;
  const count = hash(cx, cz, seed + 820) > 0.3 ? hash(cx, cz, seed + 821) > 0.7 ? 3 : 2 : 0;
  for (let index = 0; index < count; index += 1) {
    const x = cx * 16 + 2 + Math.floor(hash(cx + index, cz, seed + 822) * 12);
    const z = cz * 16 + 2 + Math.floor(hash(cx, cz + index, seed + 823) * 12);
    const height = heightAt(x, z, seed);
    if (height <= SEA_LEVEL + 1 || height > 24 || Math.abs(groundAt(world, x, z, MAX_BUILD_Y) - (height + 0.5)) > 0.05) continue;
    const entity = spawnAnimal(world, 'zombie', x, height + 0.5, z, seed + index, `zombie:${nightIndex(world)}:${x}:${z}`, true);
    if (entity) entities.push(entity);
  }
  return entities;
}

export function spawnChunkAnimals(world: World, cx: number, cz: number, water: WaterTile[], seed: number) {
  const entities: Entity[] = [...spawnTradersAlongGrid(world, cx, cz, seed), ...spawnVillageResidents(world, cx, cz, seed)];
  const spawn = (...args: Parameters<typeof spawnAnimal>) => {
    const entity = spawnAnimal(...args);
    if (entity) entities.push(entity);
  };
  const chunkBiome = biomeAt(cx * 16 + 8, cz * 16 + 8, seed);

  const ruin = nearestRuin(cx * 16 + 8, cz * 16 + 8, seed);
  const openWater = water.filter((tile) => biomeAt(tile.x, tile.z, seed) !== 'jungle' && !isInRuinFootprint(ruin, tile.x, tile.z));
  if (openWater.length > 0 && hash(cx, cz, seed + 800) > 0.95) {
    const tile = openWater[Math.floor(hash(cx, cz, seed + 801) * openWater.length)];
    spawn(world, 'duck', tile.x, SEA_LEVEL + 0.35, tile.z, seed);
  }

  if (cx === 0 && cz === 0) {
    spawn(world, 'cow', -3, heightAt(-3, -4, seed) + 0.5, -4, seed);
    spawn(world, 'sheep', 4, heightAt(4, -5, seed) + 0.5, -5, seed);
    spawn(world, 'horse', 5, heightAt(5, 3, seed) + 0.5, 3, seed);
    entities.push(...spawnTrader(world, 7, 4, seed));
  }

  entities.push(...spawnChunkZombies(world, cx, cz, seed));

  if (hash(cx, cz, seed + 802) < 0.58) return entities;
  const biome = chunkBiome;
  const candidates = species[biome];
  const x = cx * 16 + 2 + Math.floor(hash(cx, cz, seed + 804) * 12);
  const z = cz * 16 + 2 + Math.floor(hash(cx, cz + 1, seed + 805) * 12);
  const height = heightAt(x, z, seed);
  if (height <= SEA_LEVEL + 1 || height > 24) return entities;
  const kind = candidates[Math.floor(hash(x, z, seed + 806) * candidates.length)];
  spawn(world, kind, x, height + 0.5, z, seed);
  if (hash(cx, cz, seed + 807) > 0.82) {
    const companionX = Math.min(cx * 16 + 14, x + 3);
    const companionZ = Math.max(cz * 16 + 1, z - 2);
    const companionHeight = heightAt(companionX, companionZ, seed);
    if (companionHeight > SEA_LEVEL + 1 && companionHeight <= 24) spawn(world, kind, companionX, companionHeight + 0.5, companionZ, seed);
  }

  return entities;
}
