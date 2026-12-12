import type { World } from 'koota';
import { consumeFlightToggle, consumeLook, getEdgeLook, getTouchMovement, isDown } from '../input';
import { chunkCoordinate, ensureChunkDepth, getBlockIndex } from '../chunks';
import { MIN_WORLD_Y } from '../levels';
import { useGameStore } from '../store';
import { getSwimState, swimVerticalVelocity } from '../swimming';
import { dismount, vehicleSeatPosition } from '../vehicles';
import { isLadder, isStair } from '../extraBlocks';
import { BlockKind, voxelKey } from '../voxel';
import { AnimalMotion, AnimalPosition, CamelLeash, HorseRider, Player, PlayerBody, PlayerCollider, PlayerHealth, PlayerMount, PlayerPosition, PlayerState, PlayerVelocity, Sleep } from '../traits';
import { moveVoxelCharacter } from './collisionSystem';
import { BATTLE_LIMIT } from '../battleArena';
import { respawnAtBase, useBattleStore } from '../battle';
import { resetEmote, useEmoteStore } from '../emotes';
import { CITY_LIMIT, isCityMode } from '../worldMode';
import { hasEffect, jumpMultiplier, movementMultiplier } from '../effects';
import { isPirateEliminated } from '../piratesClient';
import { heistMovementMultiplier } from '../heistClient';
import { footballBounds, isFootballFrozen } from '../footballClient';
import { isMazeFrozen, mazeBounds } from '../mazeClient';
import { canWalkInVehicle, isAnimalMount } from '../vehicleTypes';
import { animalSeatOffset } from '../mounts';
import { moveCabinPlayer } from './cabinPlayerSystem';
import { keepOutOfSolidEntities } from '../solidEntities';
import { hasFlyingWarrior } from '../saiyan';
import { isWarriorArena } from '../warriorArena';
import { translate } from '../language';
import { getItemMeta } from '../items';

const GRAVITY = 24;
const JUMP_SPEED = 8.4;
const FLY_SPEED = 5.5;
const spaceWasDown = new WeakMap<World, boolean>();
const airJumps = new WeakMap<World, number>();

export function playerSystem(world: World, dt: number, spawn: { x: number; y: number; z: number }) {
  const entity = world.queryFirst(Player);
  if (!entity) return;
  const body = entity.get(PlayerBody)?.value;
  const collider = entity.get(PlayerCollider)?.value;
  const position = entity.get(PlayerPosition);
  const velocity = entity.get(PlayerVelocity);
  const state = entity.get(PlayerState);
  const health = entity.get(PlayerHealth);
  if (useGameStore.getState().gameplayMode === 'creative' && health && health.value <= 0) entity.set(PlayerHealth, { value: health.max });
  if (!body || !collider || !position || !velocity || !state) return;

  const sleep = world.queryFirst(Sleep)?.get(Sleep);
  if (sleep) {
    consumeLook();
    consumeFlightToggle();
    position.set(sleep.x, sleep.y + 0.58, sleep.z);
    body.setNextKinematicTranslation(position);
    velocity.set(0, 0, 0);
    entity.set(PlayerState, { grounded: true, flying: false, yaw: sleep.yaw, pitch: 0, parachuting: false });
    updateHud(world, position, health, false, dt);
    return;
  }

  if (useGameStore.getState().gameplayMode === 'battle' && useBattleStore.getState().deadUntil > Date.now()) {
    consumeLook();
    consumeFlightToggle();
    velocity.set(0, 0, 0);
    entity.set(PlayerState, { flying: false });
    updateHud(world, position, health, false, dt);
    return;
  }

  if (isPirateEliminated() || useGameStore.getState().gameplayMode === 'football' && isFootballFrozen() || useGameStore.getState().gameplayMode === 'maze' && isMazeFrozen()) {
    consumeLook();
    consumeFlightToggle();
    velocity.set(0, 0, 0);
    entity.set(PlayerState, { flying: false });
    updateHud(world, position, health, false, dt);
    return;
  }

  const mouse = consumeLook();
  const edge = getEdgeLook();
  const yaw = state.yaw - mouse.x * 0.004 - edge.x * dt * 3.2;
  const pitch = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, state.pitch - mouse.y * 0.004 - edge.y * dt * 3.2));
  const flightToggles = consumeFlightToggle();
  const canDoubleJump = hasEffect('doubleJump') && !state.grounded && !state.flying && (airJumps.get(world) ?? 0) < 1;
  const selected = useGameStore.getState().selected;
  const balloonSelected = typeof selected === 'string' && getItemMeta(selected).shape === 'balloon';
  const seasonalFlightForbidden = ['christmas', 'halloween', 'easter'].includes(useGameStore.getState().gameplayMode);
  const flightForbidden = seasonalFlightForbidden || !balloonSelected && ['pirates', 'football', 'maze', 'survival', 'heist', 'delivery', 'skyfall', 'planet', 'deep-dive', 'roleplay'].includes(useGameStore.getState().gameplayMode);
  const flyingWarrior = !seasonalFlightForbidden && hasFlyingWarrior();
  const flying = flightForbidden && !flyingWarrior ? false : selected !== 'parachute' && (!canDoubleJump || flyingWarrior) && flightToggles % 2 === 1 ? !state.flying : state.flying;
  if (health && health.value <= 0 && entity.get(PlayerMount)?.vehicle) dismount(world);

  const mount = entity.get(PlayerMount);
  if (mount?.vehicle) {
    if (mount.kind && canWalkInVehicle(mount.kind, mount.role)) {
      moveCabinPlayer(world, entity, dt, yaw, pitch);
      updateHud(world, position, health, false, dt);
      return;
    }
    if (isAnimalMount(mount.kind)) {
      const vehiclePosition = mount.vehicle.get(AnimalPosition);
      const vehicleYaw = (mount.vehicle.get(AnimalMotion)?.yaw ?? state.yaw) + (mount.kind === 'camel' && mount.vehicle.get(CamelLeash)?.trader != null ? Math.PI : 0);
      if (vehiclePosition) {
        const offset = animalSeatOffset(mount.kind, mount.role, vehicleYaw);
        position.set(vehiclePosition.x + offset[0], vehiclePosition.y + offset[1], vehiclePosition.z + offset[2]);
      }
    } else if (mount.kind) {
      position.copy(vehicleSeatPosition(mount.vehicle, mount.kind, mount.role, mount.seat));
    }
    body.setNextKinematicTranslation(position);
    velocity.set(0, 0, 0);
    entity.set(PlayerState, { grounded: isAnimalMount(mount.kind) ? mount.vehicle.get(HorseRider)?.grounded ?? true : true, flying: false, yaw, pitch, parachuting: false });
    updateHud(world, position, health, false, dt);
    return;
  }

  const touch = getTouchMovement();
  const keyboardForward = Number(isDown('KeyW') || isDown('ArrowUp')) - Number(isDown('KeyS') || isDown('ArrowDown'));
  const keyboardStrafe = Number(isDown('KeyD') || isDown('ArrowRight')) - Number(isDown('KeyA') || isDown('ArrowLeft'));
  const forward = Math.max(-1, Math.min(1, keyboardForward - touch.y));
  const strafe = Math.max(-1, Math.min(1, keyboardStrafe + touch.x));
  const length = Math.max(1, Math.hypot(forward, strafe));
  const shifting = isDown('ShiftLeft') || isDown('ShiftRight');
  const blocks = getBlockIndex(world);
  const swimming = getSwimState(blocks, position);
  if (useGameStore.getState().gameplayMode === 'pirates' && swimming.inWater && health && health.value > 0) {
    entity.set(PlayerHealth, { value: 0, absorbed: 0 });
    useGameStore.getState().setNotice(translate('Tu es tombé dans l’eau ! Réapparition sur ton bateau.', 'You fell into the water! Respawning on your ship.', '¡Caíste al agua! Reapareces en tu barco.'));
    respawnAtBase(world, useBattleStore.getState().team);
    updateHud(world, position, health, false, dt);
    return;
  }
  const inWater = !flying && swimming.inWater;
  const parachuting = useGameStore.getState().selected === 'parachute' && !flying && !state.grounded && !inWater && velocity.y < 0;
  const ladderAt = (y: number) => {
    for (const height of [y, y + 0.75, y + 1.5]) {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dz = -1; dz <= 1; dz += 1) {
          const block = blocks.get(voxelKey(Math.round(position.x) + dx, Math.round(height), Math.round(position.z) + dz));
          if (block?.kind !== BlockKind.Ladder) continue;
          if (Math.hypot(position.x - block.x, position.z - block.z) <= 1.25) return block;
        }
      }
    }
    return null;
  };
  const ladder = flying ? null : ladderAt(position.y);
  const onLadder = ladder !== null;
  const gameplaySpeed = useGameStore.getState().gameplayMode;
  const jumpSpeed = gameplaySpeed === 'delivery' ? 10.8 : JUMP_SPEED;
  const arcadeSpeed = gameplaySpeed === 'heist' || gameplaySpeed === 'delivery' ? 1.35 : 1;
  const speed = (flying ? (shifting ? 11.5 : 6.5) * (flyingWarrior ? 5 : 1) : shifting ? 7.4 : 4.8) * (inWater ? 0.65 : 1) * movementMultiplier() * arcadeSpeed * (gameplaySpeed === 'heist' ? heistMovementMultiplier() : 1);
  const emote = useEmoteStore.getState().current;
  if ((forward !== 0 || strafe !== 0 || flying) && emote !== null) resetEmote();
  const normalizedForward = forward / length;
  const normalizedStrafe = strafe / length;
  velocity.x = (-Math.sin(yaw) * normalizedForward + Math.cos(yaw) * normalizedStrafe) * speed;
  velocity.z = (-Math.cos(yaw) * normalizedForward - Math.sin(yaw) * normalizedStrafe) * speed;
  const stair = blocks.get(voxelKey(Math.round(position.x), Math.round(position.y - 0.5), Math.round(position.z)));
  const descendingStair = state.grounded && stair && isStair(stair.kind) && (stair.facing === 'north' ? velocity.z < -0.5 : stair.facing === 'south' || !stair.facing ? velocity.z > 0.5 : stair.facing === 'east' ? velocity.x < -0.5 : velocity.x > 0.5);
  if (descendingStair) {
    velocity.x *= 3;
    velocity.z *= 3;
  }

  const spaceDown = isDown('Space');
  if (ladder && spaceDown) {
    const dx = ladder.x - position.x;
    const dz = ladder.z - position.z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.01) {
      const approach = Math.min(speed, distance / Math.max(dt, 0.001));
      velocity.x = dx / distance * approach;
      velocity.z = dz / distance * approach;
    }
  }
  const spacePressed = spaceDown && !spaceWasDown.get(world);
  spaceWasDown.set(world, spaceDown);
  if (state.grounded) airJumps.set(world, 0);
  if (flying) velocity.y = (Number(spaceDown) - Number(isDown('KeyN'))) * FLY_SPEED;
  else if (parachuting) velocity.y = -4.5;
  else if (onLadder) velocity.y = spaceDown ? 3.8 : isDown('KeyN') ? -7 : Math.max(velocity.y, -2.5);
  else if (descendingStair) velocity.y = -12;
  else if (inWater) velocity.y = swimVerticalVelocity(swimming, velocity.y, isDown('KeyN'), spaceDown, position.y);
  else if (state.grounded && spaceDown) velocity.y = jumpSpeed * jumpMultiplier();
  else if (spacePressed && hasEffect('doubleJump') && (airJumps.get(world) ?? 0) < 1) {
    velocity.y = jumpSpeed * jumpMultiplier();
    airJumps.set(world, 1);
  } else velocity.y -= GRAVITY * dt;

  if (!flying && velocity.y < 0) ensureChunkDepth(world, chunkCoordinate(position.x), chunkCoordinate(position.z), position.y);
  const next = { ...position };
  const movement = moveVoxelCharacter(blocks, next, {
    x: velocity.x * dt,
    y: velocity.y * dt,
    z: velocity.z * dt,
  }, !flying && !onLadder && (state.grounded || inWater), undefined, 1.8, 1.05, inWater);
  keepOutOfSolidEntities(world, next, position);
  const grounded = movement.grounded;
  const nextFlying = flying && grounded && isDown('KeyN') ? false : flying;
  if (movement.stepped) velocity.y = 0;
  else {
    if (grounded && velocity.y < 0) velocity.y = -0.1;
    if (movement.hitCeiling) velocity.y = 0;
  }

  const gameplayMode = useGameStore.getState().gameplayMode;
  if (gameplayMode === 'battle') {
    const limit = isWarriorArena() ? 29.5 : BATTLE_LIMIT;
    next.x = Math.max(-limit, Math.min(limit, next.x));
    next.z = Math.max(-limit, Math.min(limit, next.z));
  } else if (gameplayMode === 'pirates') {
    next.x = Math.max(-63.5, Math.min(63.5, next.x));
    next.z = Math.max(-47.5, Math.min(47.5, next.z));
  } else if (gameplayMode === 'football') {
    const bounds = footballBounds();
    next.x = Math.max(bounds.minX, Math.min(bounds.maxX, next.x));
    next.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, next.z));
  } else if (gameplayMode === 'maze') {
    const bounds = mazeBounds();
    next.x = Math.max(bounds.minX, Math.min(bounds.maxX, next.x));
    next.z = Math.max(bounds.minZ, Math.min(bounds.maxZ, next.z));
  } else if (isCityMode(gameplayMode)) {
    next.x = Math.max(-CITY_LIMIT + 0.5, Math.min(CITY_LIMIT - 0.5, next.x));
    next.z = Math.max(-CITY_LIMIT + 0.5, Math.min(CITY_LIMIT - 0.5, next.z));
  }
  const respawn = useGameStore.getState().checkpoint ?? spawn;
  const invalidPosition = next.y < MIN_WORLD_Y - 12 || !Number.isFinite(next.x + next.y + next.z);
  if (invalidPosition) {
    next.x = respawn.x;
    next.y = respawn.y;
    next.z = respawn.z;
  }
  if (health && health.value <= 0) {
    next.x = respawn.x;
    next.y = respawn.y;
    next.z = respawn.z;
    velocity.set(0, 0, 0);
    entity.set(PlayerHealth, { value: health.max, absorbed: 0 });
  } else if (invalidPosition) {
    velocity.set(0, 0, 0);
  }
  body.setNextKinematicTranslation(next);
  position.set(next.x, next.y, next.z);
  entity.set(PlayerState, { grounded, flying: nextFlying, yaw, pitch, parachuting });
  updateHud(world, next, health, nextFlying, dt);
}

const hudClocks = new WeakMap<World, number>();

function updateHud(world: World, position: { x: number; y: number; z: number }, health: { value: number } | undefined, flying: boolean, dt: number) {
  const hud = useGameStore.getState();
  if (health && hud.lives !== health.value) hud.setLives(health.value);
  if (hud.flying !== flying) hud.setFlying(flying);
  const remaining = (hudClocks.get(world) ?? 0) - dt;
  if (remaining > 0) {
    hudClocks.set(world, remaining);
    return;
  }
  hudClocks.set(world, 0.1);
  const coordinates = { x: Math.round(position.x * 100) / 100, y: Math.round(position.y * 100) / 100, z: Math.round(position.z * 100) / 100 };
  if (hud.coordinates.x !== coordinates.x || hud.coordinates.y !== coordinates.y || hud.coordinates.z !== coordinates.z) hud.setCoordinates(coordinates);
}
