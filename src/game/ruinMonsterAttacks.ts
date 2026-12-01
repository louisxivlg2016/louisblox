import type { World } from 'koota';
import { Vector3 } from 'three';
import { damageAnimal, damagePlayer, findAnimalTarget } from './combat';
import { getBlockIndex } from './chunks';
import { MIN_WORLD_Y } from './levels';
import { translate } from './language';
import { useGameStore } from './store';
import { AnimalHit, AnimalMotion, AnimalPosition, Player, PlayerHealth, PlayerPosition, PlayerState, RuinFireball, RuinFireballMesh, RuinFireballPosition, RuinFireballVelocity, RuinMonsterCombat } from './traits';
import { useSaiyanStore } from './saiyan';
import { world as gameWorld } from './world';
import { raycastVoxel } from './voxel';

const attacks = ['fireball', 'burst', 'nova', 'shockwave', 'rain'] as const;
const attackNames = {
  fireball: ['Flamme dorée !', 'Golden flame!'],
  burst: ['Rafale divine !', 'Divine burst!'],
  nova: ['Nova du gardien !', 'Guardian nova!'],
  shockwave: ['Onde de choc sacrée !', 'Sacred shockwave!'],
  rain: ['Pluie de feu !', 'Fire rain!'],
} as const;
const step = new Vector3();
const direction = new Vector3();

function spawnFireball(world: World, origin: Vector3, velocity: Vector3, damage = 5, owner: 'monster' | 'player' = 'monster') {
  world.spawn(
    RuinFireball({ time: 0, damage, owner }),
    RuinFireballPosition(origin.clone()),
    RuinFireballVelocity(velocity.clone()),
    RuinFireballMesh(),
  );
}

function aimed(world: World, origin: Vector3, target: Vector3, speed: number, angle = 0, owner: 'monster' | 'player' = 'monster') {
  direction.copy(target).sub(origin).normalize();
  direction.applyAxisAngle(new Vector3(0, 1, 0), angle);
  spawnFireball(world, origin, direction.clone().multiplyScalar(speed), 5, owner);
}

function radial(world: World, origin: Vector3, count: number, speed: number, owner: 'monster' | 'player' = 'monster') {
  for (let index = 0; index < count; index += 1) {
    const angle = index / count * Math.PI * 2;
    spawnFireball(world, origin, new Vector3(Math.sin(angle) * speed, 0, Math.cos(angle) * speed), 5, owner);
  }
}

export function ruinMonsterAttackSystem(world: World, dt: number) {
  const playerEntity = world.queryFirst(Player);
  const player = playerEntity?.get(PlayerPosition);
  const playerAlive = Boolean(player && (playerEntity?.get(PlayerHealth)?.value ?? 0) > 0);
  const now = performance.now();
  if (player && playerAlive) world.query(RuinMonsterCombat, AnimalPosition, AnimalMotion, AnimalHit).updateEach(([combat, position, motion, hit], entity) => {
    const distance = position.distanceTo(player);
    if (hit.time > 0) {
      combat.enragedUntil = now + 8000;
      combat.nextAttackAt = Math.min(combat.nextAttackAt, now);
    }
    if (distance > 22 && now >= combat.enragedUntil) return;
    motion.hunting = true;
    if (now < combat.nextAttackAt) return;
    const attack = attacks[combat.attackIndex % attacks.length];
    combat.attackIndex = (combat.attackIndex + 1) % attacks.length;
    combat.attack = attack;
    combat.attackUntil = now + 1100;
    combat.nextAttackAt = now + (now < combat.enragedUntil ? 2100 : 3500);
    const origin = position.clone().add(new Vector3(0, 3.8, 0));
    const target = player.clone().add(new Vector3(0, 1, 0));
    const name = attackNames[attack];
    useGameStore.getState().setNotice(translate(name[0], name[1]));
    if (attack === 'fireball') aimed(world, origin, target, 15);
    else if (attack === 'burst') for (const angle of [-0.26, -0.13, 0, 0.13, 0.26]) aimed(world, origin, target, 14, angle);
    else if (attack === 'nova') radial(world, origin, 12, 10);
    else if (attack === 'shockwave') {
      radial(world, origin, 20, 13);
      aimed(world, origin, target, 18);
    } else {
      for (let index = 0; index < 7; index += 1) {
        const angle = index / 7 * Math.PI * 2;
        const start = target.clone().add(new Vector3(Math.cos(angle) * (2 + index % 3), 8 + index % 2, Math.sin(angle) * (2 + index % 3)));
        spawnFireball(world, start, new Vector3(0, -11, 0), 5);
      }
    }
  });
  if (!playerAlive) world.query(RuinMonsterCombat, AnimalMotion).updateEach(([, motion]) => { motion.hunting = false; });

  const blocks = getBlockIndex(world);
  world.query(RuinFireball, RuinFireballPosition, RuinFireballVelocity).updateEach(([fireball, position, velocity], entity) => {
    if (fireball.owner === 'monster' && !playerAlive) {
      entity.destroy();
      return;
    }
    fireball.time += dt;
    step.copy(velocity).multiplyScalar(dt);
    const distance = step.length();
    direction.copy(step).normalize();
    const hit = raycastVoxel(blocks, position, direction, distance);
    const hitPlayer = fireball.owner === 'monster' && playerAlive && player && position.distanceTo(player) < 1;
    const target = fireball.owner === 'player' ? findAnimalTarget(world, position, direction, distance + 0.8) : null;
    if (hitPlayer || target || hit || fireball.time > 6 || position.y < MIN_WORLD_Y) {
      if (hitPlayer) damagePlayer(world, fireball.damage);
      if (target) damageAnimal(world, target.entity, fireball.damage, position, true);
      entity.destroy();
      return;
    }
    position.add(step);
    if (fireball.owner === 'monster' && playerAlive && player && position.distanceTo(player) < 1) {
      damagePlayer(world, fireball.damage);
      entity.destroy();
    }
  });
}

export function fireSaiyanAttack(kind: 'single' | 'burst' | 'nova' | 'rain') {
  if (!useSaiyanStore.getState().active) return false;
  const entity = gameWorld.queryFirst(Player);
  const position = entity?.get(PlayerPosition);
  const state = entity?.get(PlayerState);
  if (!position || !state) return false;
  const direction = new Vector3(-Math.sin(state.yaw) * Math.cos(state.pitch), -Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch)).normalize();
  const origin = position.clone().add(new Vector3(0, 2.1, 0)).addScaledVector(direction, 0.8);
  const target = origin.clone().addScaledVector(direction, 24);
  if (kind === 'single') aimed(gameWorld, origin, target, 18, 0, 'player');
  else if (kind === 'burst') for (const angle of [-0.26, -0.13, 0, 0.13, 0.26]) aimed(gameWorld, origin, target, 17, angle, 'player');
  else if (kind === 'nova') radial(gameWorld, origin, 16, 12, 'player');
  else {
    for (let index = 0; index < 7; index += 1) {
      const angle = index / 7 * Math.PI * 2;
      const start = target.clone().add(new Vector3(Math.cos(angle) * (2 + index % 3), 8 + index % 2, Math.sin(angle) * (2 + index % 3)));
      spawnFireball(gameWorld, start, new Vector3(0, -12, 0), 5, 'player');
    }
  }
  return true;
}
