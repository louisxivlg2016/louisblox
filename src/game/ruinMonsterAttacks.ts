import type { World } from 'koota';
import { Vector3 } from 'three';
import { damagePlayer } from './combat';
import { getBlockIndex } from './chunks';
import { MIN_WORLD_Y } from './levels';
import { translate } from './language';
import { useGameStore } from './store';
import { AnimalHit, AnimalMotion, AnimalPosition, Explosion, ExplosionMaterial, ExplosionMesh, ExplosionPosition, Player, PlayerPosition, RuinFireball, RuinFireballMesh, RuinFireballPosition, RuinFireballVelocity, RuinMonsterCombat } from './traits';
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

function spawnFireball(world: World, origin: Vector3, velocity: Vector3, damage = 2) {
  world.spawn(
    RuinFireball({ time: 0, damage }),
    RuinFireballPosition(origin.clone()),
    RuinFireballVelocity(velocity.clone()),
    RuinFireballMesh(),
  );
}

function aimed(world: World, origin: Vector3, target: Vector3, speed: number, angle = 0) {
  direction.copy(target).sub(origin).normalize();
  direction.applyAxisAngle(new Vector3(0, 1, 0), angle);
  spawnFireball(world, origin, direction.clone().multiplyScalar(speed));
}

function radial(world: World, origin: Vector3, count: number, speed: number) {
  for (let index = 0; index < count; index += 1) {
    const angle = index / count * Math.PI * 2;
    spawnFireball(world, origin, new Vector3(Math.sin(angle) * speed, 0, Math.cos(angle) * speed));
  }
}

function burst(world: World, position: Vector3) {
  world.spawn(
    Explosion({ time: 0.35, maxTime: 0.35, effect: 'firework', color: '#ffb400' }),
    ExplosionPosition(position.clone()),
    ExplosionMesh(),
    ExplosionMaterial(),
  );
}

export function ruinMonsterAttackSystem(world: World, dt: number) {
  const playerEntity = world.queryFirst(Player);
  const player = playerEntity?.get(PlayerPosition);
  const now = performance.now();
  if (player) world.query(RuinMonsterCombat, AnimalPosition, AnimalMotion, AnimalHit).updateEach(([combat, position, motion, hit], entity) => {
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
        spawnFireball(world, start, new Vector3(0, -11, 0), 3);
      }
    }
  });

  const blocks = getBlockIndex(world);
  world.query(RuinFireball, RuinFireballPosition, RuinFireballVelocity).updateEach(([fireball, position, velocity], entity) => {
    fireball.time += dt;
    step.copy(velocity).multiplyScalar(dt);
    const distance = step.length();
    direction.copy(step).normalize();
    const hit = raycastVoxel(blocks, position, direction, distance);
    const hitPlayer = player && position.distanceTo(player) < 1;
    if (hitPlayer || hit || fireball.time > 6 || position.y < MIN_WORLD_Y) {
      if (hitPlayer) damagePlayer(world, fireball.damage);
      burst(world, position);
      entity.destroy();
      return;
    }
    position.add(step);
    if (player && position.distanceTo(player) < 1) {
      damagePlayer(world, fireball.damage);
      burst(world, position);
      entity.destroy();
    }
  });
}
