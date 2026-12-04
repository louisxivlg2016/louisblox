import type { World } from 'koota';
import { Vector3 } from 'three';
import { getBlockIndex, explodeVoxels, removeVoxel } from '../chunks';
import { damageAnimal, damagePlayer, findAnimalTarget, findTraderTarget } from '../combat';
import { damageCreaturesInRadius, damageTrader } from '../hazards';
import { damageBattlePlayersInRadius, findBattleTarget } from '../battleCombat';
import { requestBattleHit } from '../battle';
import { syncProjectileMotion, syncProjectileRemoval, syncProjectileSpawn } from '../projectileSync';
import { AnimalPosition, Explosion, ExplosionMaterial, ExplosionMesh, ExplosionPosition, Player, PlayerPosition, Projectile, ProjectileMesh, ProjectilePosition, ProjectileVelocity, Trader, TraderPosition } from '../traits';
import { MIN_WORLD_Y } from '../levels';
import { raycastVoxel } from '../voxel';
import { spawnPaintSplash } from '../paintball';
import { raycastPaintSurface } from '../paintSurface';
import { playSound } from '../audio';
import { damagePirateObjectivesInRadius } from '../piratesClient';
import { damagePirateFortressWalls } from '../pirateFortress';
import { useGameStore } from '../store';
import { damageHeistBot, findHeistBotTarget } from '../heistCombat';
import { damageHeistPolice, findHeistPoliceTarget } from '../heistLife';

const step = new Vector3();
const next = new Vector3();
const targetOffset = new Vector3();
const targetPoint = new Vector3();

function targetDistance(origin: Vector3, direction: Vector3, point: Vector3, maxDistance: number, radius: number) {
  targetOffset.copy(point).sub(origin);
  const distance = targetOffset.dot(direction);
  if (distance < 0 || distance > maxDistance || targetOffset.lengthSq() - distance * distance > radius * radius) return null;
  return distance;
}

function localPlayerTarget(world: World, origin: Vector3, direction: Vector3, maxDistance: number) {
  const position = world.queryFirst(Player)?.get(PlayerPosition);
  if (!position) return null;
  targetPoint.copy(position);
  targetPoint.y += 1.05;
  return targetDistance(origin, direction, targetPoint, maxDistance, 0.7);
}

function paintImpact(world: World, color: string | undefined, position: Vector3, normal: Vector3) {
  if (!color) return undefined;
  spawnPaintSplash(world, position, normal, color);
  return { position: position.clone(), normal: normal.clone() };
}

export function fireProjectile(world: World, origin: Vector3, direction: Vector3, kind: 'arrow' | 'bullet' | 'bomb', damage = 1, color?: string | null, effect?: 'smoke' | 'firework', hostile = false) {
  if (kind !== 'arrow' && !color) playSound('gunshot', 0.45);
  const velocity = direction.clone().normalize().multiplyScalar(kind === 'bullet' ? 48 : kind === 'bomb' ? 18 : 30);
  let life = effect === 'firework' ? 1.5 : effect === 'smoke' ? 2.5 : kind === 'bullet' ? 1.5 : 8;
  if (effect === 'firework') {
    const aim = direction.clone().normalize();
    const hit = raycastVoxel(getBlockIndex(world), origin, aim, 64);
    const flightTime = hit ? Math.max(0.8, Math.min(2.4, hit.distance / 18)) : 1.5;
    const target = hit ? origin.clone().addScaledVector(aim, hit.distance).add(new Vector3(hit.normal.x, hit.normal.y, hit.normal.z).multiplyScalar(3)) : origin.clone().addScaledVector(aim, 30);
    target.y = Math.max(target.y, origin.y + 4);
    const start = origin.clone().addScaledVector(aim, 0.8);
    velocity.copy(target.sub(start).divideScalar(flightTime));
    velocity.y += 4 * flightTime;
    life = flightTime;
  }
  const position = origin.clone().addScaledVector(direction, 0.8);
  const entity = world.spawn(
    Projectile({ id: crypto.randomUUID(), kind, life, damage, hostile, color: color ?? undefined, effect }),
    ProjectilePosition(position),
    ProjectileVelocity(velocity),
    ProjectileMesh(),
  );
  syncProjectileSpawn(world, entity);
  return entity;
}

export function detonateProjectile(world: World, position: Vector3, damagePlayers = true) {
  playSound('explosion', 0.6);
  const pirates = useGameStore.getState().gameplayMode === 'pirates';
  explodeVoxels(world, position.x, position.y, position.z, pirates ? 1.6 : 2.8);
  damageCreaturesInRadius(world, position, pirates ? 2.5 : 4.5);
  damagePirateObjectivesInRadius(position, pirates ? 2 : 3.5);
  if (pirates) damagePirateFortressWalls(world, getBlockIndex(world), (block) => removeVoxel(world, { block, x: block.x, y: block.y, z: block.z, normal: { x: 0, y: 1, z: 0 }, distance: 0 }, true), position, 1.6);
  if (damagePlayers) damageBattlePlayersInRadius(world, position, pirates ? 2 : 3.5);
  world.spawn(
    Explosion({ time: 0.45, maxTime: 0.45 }),
    ExplosionPosition(position.clone()),
    ExplosionMesh(),
    ExplosionMaterial(),
  );
}

function detonateProjectileEffect(world: World, position: Vector3, projectile: { effect?: 'smoke' | 'firework'; color?: string }, damagePlayers = true) {
  if (!projectile.effect) {
    detonateProjectile(world, position, damagePlayers);
    return;
  }
  playSound('explosion', projectile.effect === 'firework' ? 0.35 : 0.15);
  const duration = projectile.effect === 'smoke' ? useGameStore.getState().gameplayMode === 'heist' ? 6 : 12 : 1.8;
  world.spawn(
    Explosion({ time: duration, maxTime: duration, effect: projectile.effect, color: projectile.color }),
    ExplosionPosition(position.clone()),
    ExplosionMesh(),
    ExplosionMaterial(),
  );
}

export function projectileSystem(world: World, dt: number) {
  const blocks = getBlockIndex(world);
  world.query(Projectile, ProjectilePosition, ProjectileVelocity).updateEach(([projectile, position, velocity], entity) => {
    projectile.life -= dt;
    if (projectile.kind === 'bomb') velocity.y -= 8 * dt;
    if (projectile.remote) {
      if (projectile.life <= 0) {
        entity.destroy();
        return;
      }
      if (projectile.kind === 'bomb') {
        step.copy(velocity).multiplyScalar(dt);
        const distance = step.length();
        const hit = raycastVoxel(blocks, position, step.normalize(), distance);
        if (hit) {
          position.set(hit.x + hit.normal.x * 0.6, hit.y + hit.normal.y * 0.6, hit.z + hit.normal.z * 0.6);
          detonateProjectileEffect(world, position, projectile, false);
          syncProjectileRemoval(world, entity, true);
          entity.destroy();
          return;
        }
      }
      position.addScaledVector(velocity, dt);
    } else if (projectile.hostile) {
      step.copy(velocity).multiplyScalar(dt);
      const distance = step.length();
      next.copy(position).add(step);
      const direction = step.normalize();
      const hit = raycastVoxel(blocks, position, direction, distance);
      const playerDistance = localPlayerTarget(world, position, direction, distance + 1.2);
      if (playerDistance !== null && (!hit || playerDistance < hit.distance)) {
        damagePlayer(world, projectile.damage);
        syncProjectileRemoval(world, entity, false);
        entity.destroy();
        return;
      }
      if (hit || next.y < MIN_WORLD_Y || projectile.life <= 0) {
        syncProjectileRemoval(world, entity, false);
        entity.destroy();
        return;
      }
      position.copy(next);
      syncProjectileMotion(world, entity);
    } else {
      step.copy(velocity).multiplyScalar(dt);
      const distance = step.length();
      next.copy(position).add(step);
      const direction = step.normalize();
      const hit = projectile.color && !projectile.effect ? raycastPaintSurface(blocks, position, direction, distance) : raycastVoxel(blocks, position, direction, distance);
      const heistTarget = findHeistBotTarget(world, position, direction, distance + 1.2);
      if (heistTarget && (!hit || heistTarget.distance < hit.distance)) {
        if (projectile.kind === 'bomb') {
          position.copy(heistTarget.position);
          detonateProjectileEffect(world, position, projectile);
        }
        damageHeistBot(projectile.damage);
        syncProjectileRemoval(world, entity, projectile.kind === 'bomb');
        entity.destroy();
        return;
      }
      const policeTarget = findHeistPoliceTarget(world, position, direction, distance + 1.2);
      if (policeTarget && (!hit || policeTarget.distance < hit.distance)) {
        damageHeistPolice(policeTarget.id, projectile.damage);
        syncProjectileRemoval(world, entity, false);
        entity.destroy();
        return;
      }
      const playerTarget = findBattleTarget(world, position, direction, distance + 1.2);
      if (playerTarget && (!hit || playerTarget.distance < hit.distance)) {
        if (projectile.kind === 'bomb') {
          position.copy(playerTarget.position);
          detonateProjectileEffect(world, position, projectile);
        } else {
          requestBattleHit(playerTarget.playerId, projectile.kind === 'bullet' && projectile.damage > 1 ? 'rifle' : projectile.kind);
        }
        const paint = paintImpact(world, projectile.effect ? undefined : projectile.color, playerTarget.position, direction.clone().negate());
        syncProjectileRemoval(world, entity, projectile.kind === 'bomb', paint);
        entity.destroy();
        return;
      }
      const trader = findTraderTarget(world, position, direction, distance + 0.9);
      if (trader && (!hit || trader.distance < hit.distance)) {
        damageTrader(world, trader.entity, projectile.damage);
        syncProjectileRemoval(world, entity, false);
        entity.destroy();
        return;
      }
      const target = findAnimalTarget(world, position, direction, distance + 0.7);
      if (target && (!hit || target.distance < hit.distance)) {
        const animalPosition = target.entity.get(AnimalPosition)!;
        if (projectile.kind === 'bomb') {
          position.copy(animalPosition);
          detonateProjectileEffect(world, position, projectile);
        } else {
          damageAnimal(world, target.entity, projectile.damage, position, true);
        }
        const paint = paintImpact(world, projectile.effect ? undefined : projectile.color, animalPosition, direction.clone().negate());
        syncProjectileRemoval(world, entity, projectile.kind === 'bomb', paint);
        entity.destroy();
        return;
      }
      if (hit || next.y < MIN_WORLD_Y || projectile.life <= 0) {
        if (projectile.kind === 'bomb') {
          if (hit) next.set(hit.x + hit.normal.x * 0.6, hit.y + hit.normal.y * 0.6, hit.z + hit.normal.z * 0.6);
          position.copy(next);
          detonateProjectileEffect(world, position, projectile);
        }
        const paint = hit ? paintImpact(world, projectile.effect ? undefined : projectile.color, position.clone().addScaledVector(direction, hit.distance), new Vector3(hit.normal.x, hit.normal.y, hit.normal.z)) : undefined;
        syncProjectileRemoval(world, entity, projectile.kind === 'bomb', paint);
        entity.destroy();
        return;
      }
      position.copy(next);
      syncProjectileMotion(world, entity);
    }
    const mesh = entity.get(ProjectileMesh)?.value;
    if (mesh) {
      mesh.position.copy(position);
      next.copy(position).add(velocity);
      mesh.lookAt(next);
    }
  });
}
