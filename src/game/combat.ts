import type { Entity, World } from 'koota';
import { Vector3 } from 'three';
import type { AnimalKind } from './animals';
import { Animal, AnimalHealth, AnimalHit, AnimalId, AnimalMotion, AnimalPosition, ChunkData, HorseRider, MeatDrop, MeatDropMesh, MeatDropMotion, MeatDropPosition, Player, PlayerHealth, RuinBoss, RuinMonster, Trader, TraderPosition } from './traits';
import { useGameStore } from './store';
import { ITEM_META } from './items';
import { absorbWithShield, attackMultiplier, defenceMultiplier, hasEffect } from './effects';
import { getBlockIndex } from './chunks';
import { moveVoxelCharacter } from './systems/collisionSystem';
import { applyAnimalDeath, reportAnimalDeath } from './deathSync';
import { alertAnimalSound } from './systems/animalSoundSystem';
import { reportAnimalSpawn } from './animalSync';

export function damagePlayer(world: World, amount: number, kind: 'physical' | 'fire' = 'physical') {
  if (useGameStore.getState().gameplayMode === 'creative') return;
  const player = world.queryFirst(Player);
  const health = player?.get(PlayerHealth);
  if (!player || !health || (kind === 'fire' && hasEffect('heatResistance'))) return;
  const armor = useGameStore.getState().equippedArmor;
  const protection = armor ? ITEM_META[`armor_${armor}`].protection ?? 0 : 0;
  const incoming = absorbWithShield(amount * defenceMultiplier());
  const absorbed = health.absorbed + incoming * (1 - protection);
  const damage = Math.floor(absorbed);
  player.set(PlayerHealth, { value: Math.max(0, health.value - damage), absorbed: absorbed - damage });
}

export type AnimalTarget = { entity: Entity; kind: AnimalKind; health: number; distance: number };
const offset = new Vector3();

export function findAnimalTarget(world: World, origin: Vector3, direction: Vector3, maxDistance = 4.5): AnimalTarget | null {
  let target: AnimalTarget | null = null;
  let closest = maxDistance;
  for (const entity of world.query(Animal, AnimalPosition, AnimalHealth)) {
    if (entity.get(AnimalHealth)!.value <= 0 || entity.get(HorseRider)?.mounted || entity.get(HorseRider)?.passenger) continue;
    const kind = entity.get(Animal)!.kind;
    const position = entity.get(AnimalPosition)!;
    const bird = kind === 'chicken' || kind === 'duck';
    const boss = entity.has(RuinBoss);
    offset.set(position.x, position.y + (boss ? 2.4 : bird ? 0.4 : 0.85), position.z).sub(origin);
    const distance = offset.dot(direction);
    if (distance < 0 || distance >= closest) continue;
    const radius = boss ? 1.8 : kind === 'horse' || kind === 'camel' ? 1 : bird ? 0.55 : 0.85;
    if (offset.lengthSq() - distance * distance > radius * radius) continue;
    closest = distance;
    target = { entity, kind, health: entity.get(AnimalHealth)!.value, distance };
  }
  return target;
}

const traderOffset = new Vector3();

export function findTraderTarget(world: World, origin: Vector3, direction: Vector3, maxDistance = 4.5) {
  let result: { entity: Entity; distance: number } | null = null;
  let closest = maxDistance;
  for (const entity of world.query(Trader, TraderPosition)) {
    if ((entity.get(Trader)?.health ?? 0) <= 0) continue;
    traderOffset.copy(entity.get(TraderPosition)!);
    traderOffset.y += 1.05;
    traderOffset.sub(origin);
    const distance = traderOffset.dot(direction);
    if (distance < 0 || distance >= closest || traderOffset.lengthSq() - distance * distance > 0.75 * 0.75) continue;
    closest = distance;
    result = { entity, distance };
  }
  return result;
}

export function removeAnimal(world: World, target: Entity) {
  const id = target.get(AnimalId);
  reportAnimalDeath(target);
  if (id) {
    applyAnimalDeath(world, id);
    return;
  }
  for (const chunkEntity of world.query(ChunkData)) {
    const data = chunkEntity.get(ChunkData)!;
    data.animals = data.animals.filter((entity) => entity !== target);
  }
  target.destroy();
}

export function killAnimal(world: World, target: Entity, drop = true) {
  const health = target.get(AnimalHealth);
  const animal = target.get(Animal);
  const position = target.get(AnimalPosition);
  if (!health || !animal || !position || health.value <= 0) return false;
  target.set(AnimalHealth, { value: 0 });
  if (drop) {
    const dropY = position.y + 0.35;
    const dropKind = target.has(RuinBoss) ? 'ruinGold' : target.has(RuinMonster) ? 'ruinBlue' : animal.kind;
    world.spawn(
      MeatDrop({ kind: dropKind }),
      MeatDropPosition(new Vector3(position.x, dropY, position.z)),
      MeatDropMotion({ age: 0, baseY: dropY }),
      MeatDropMesh(),
    );
  }
  if (animal.kind === 'zombie') {
    target.set(AnimalHit, { time: 0.45, panic: 0, flashed: false, attackIn: 0, deathIn: 0.45 });
    return true;
  }
  removeAnimal(world, target);
  return true;
}

const lastPlayerHits = new WeakMap<World, { entity: Entity; worldId: string }>();

export function animalHitByPlayer(world: World) {
  const hit = lastPlayerHits.get(world);
  return hit?.worldId === useGameStore.getState().worldId ? hit.entity : null;
}

export function damageAnimal(world: World, target: Entity, amount: number, attacker?: Vector3, fromPlayer = false, playSound = true) {
  const health = target.get(AnimalHealth);
  const animal = target.get(Animal);
  const position = target.get(AnimalPosition);
  if (!health || !animal || !position || health.value <= 0 || target.get(HorseRider)?.mounted || target.get(HorseRider)?.passenger) return false;
  if (fromPlayer) lastPlayerHits.set(world, { entity: target, worldId: useGameStore.getState().worldId });
  if (amount > 0 && playSound) alertAnimalSound(world, target);
  const remaining = health.value - amount * (attacker ? attackMultiplier() : 1);
  if (remaining > 0) {
    target.set(AnimalHealth, { value: remaining });
    target.set(AnimalHit, { time: 0.24, panic: 2.4, flashed: false });
    reportAnimalSpawn(target);
    if (attacker) {
      const yaw = Math.atan2(position.x - attacker.x, position.z - attacker.z);
      target.set(AnimalMotion, { yaw });
      if (hasEffect('knockback')) moveVoxelCharacter(getBlockIndex(world), position, { x: Math.sin(yaw) * 2, y: 0, z: Math.cos(yaw) * 2 }, false);
    }
    return false;
  }

  return killAnimal(world, target);
}
