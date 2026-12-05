import type { Entity, World } from 'koota';
import { Vector3 } from 'three';
import { addVoxel, batchVoxelEdits, getBlockIndex, getWorldSeed, removeVoxel, streamChunks } from './chunks';
import { playSound } from './audio';
import { nearestVillageAt } from './villages';
import { villageChurchAt } from './villageBuildings';
import { nearestRuinOfType, ruinHauntDetails } from './ruins';
import type { RuinSite } from './ruins';
import { detonateProjectile } from './systems/projectileSystem';
import { groundAt } from './vehicles';
import { useGameStore } from './store';
import { translate } from './language';
import { Explosion, ExplosionMaterial, ExplosionMesh, ExplosionPosition, Ghost, GhostMesh, GhostPosition, Player, PlayerBody, PlayerPosition, PlayerState, PlayerVelocity } from './traits';
import { BlockKind } from './voxel';
import type { Voxel } from './voxel';

type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };
type Haunt = {
  centerX: number;
  centerZ: number;
  ground: number;
  minY: number;
  maxY: number;
  doorZ: number;
  exitSign: number;
  entryX: number;
  entryZ: number;
  bounds: Bounds;
  label: string;
  multiplied: boolean;
  explodeIn: number;
};
const haunts = new WeakMap<World, Map<string, Haunt>>();
const explodedHaunts = new WeakMap<World, Set<string>>();
const hauntWorldIds = new WeakMap<World, string>();
const hauntPlayers = new WeakMap<World, Entity>();
const discoveryTimes = new WeakMap<World, number>();

function spawnGhost(world: World, x: number, y: number, z: number, phase: number) {
  return world.spawn(Ghost({ phase }), GhostPosition(new Vector3(x, y, z)), GhostMesh());
}

function startHaunt(world: World, key: string, haunt: Haunt) {
  if (explodedHaunts.get(world)?.has(key)) return false;
  let worldHaunts = haunts.get(world);
  if (!worldHaunts) {
    worldHaunts = new Map();
    haunts.set(world, worldHaunts);
  }
  if (worldHaunts.has(key)) return false;
  worldHaunts.set(key, haunt);
  spawnGhost(world, haunt.centerX, haunt.ground + 1.1, haunt.centerZ, 0);
  playSound('churchGhost', 0.85);
  useGameStore.getState().setNotice(translate(`Un vrai fantôme apparaît dans le noir du ${haunt.label}… Ne va pas plus loin !`, `A real ghost appears in the dark… Do not go any further!`, '¡Un fantasma aparece en la oscuridad… No avances más!'));
  return true;
}

function villageHaunt(world: World, x: number, z: number, entryX: number, entryZ: number) {
  const site = nearestVillageAt(x, z, getWorldSeed(world), 1);
  if (!site) return false;
  const church = villageChurchAt(site, getWorldSeed(world));
  const bounds = { minX: church.centerX - 5, maxX: church.centerX + 5, minZ: church.centerZ - 7, maxZ: church.doorZ + 2 };
  if (entryX < bounds.minX || entryX > bounds.maxX || entryZ < bounds.minZ || entryZ > bounds.maxZ) return false;
  return startHaunt(world, `village:${site.x}:${site.z}`, {
    centerX: church.centerX,
    centerZ: church.centerZ,
    ground: church.ground,
    minY: church.ground + 1,
    maxY: church.ground + 22,
    doorZ: church.doorZ,
    exitSign: 1,
    entryX,
    entryZ,
    bounds,
    label: 'église',
    multiplied: false,
    explodeIn: 0,
  });
}

function ruinHaunt(world: World, site: RuinSite, entryX: number, entryZ: number) {
  const details = ruinHauntDetails(site);
  if (entryX < details.bounds.minX || entryX > details.bounds.maxX || entryZ < details.bounds.minZ || entryZ > details.bounds.maxZ) return false;
  return startHaunt(world, `ruin:${site.type}:${site.x}:${site.z}`, {
    centerX: site.x,
    centerZ: (details.bounds.minZ + details.bounds.maxZ) / 2,
    ground: details.ground,
    minY: details.ground - 1,
    maxY: details.ground + 62,
    doorZ: details.doorZ,
    exitSign: details.exitSign,
    entryX,
    entryZ,
    bounds: details.bounds,
    label: details.label,
    multiplied: false,
    explodeIn: 0,
  });
}

export function triggerChurchDoor(world: World, block: Voxel) {
  if (useGameStore.getState().gameplayMode !== 'survival') return false;
  if (villageHaunt(world, block.x, block.z, block.x, block.z)) return true;
  for (const type of ['church', 'palace', 'fort'] as const) {
    const site = nearestRuinOfType(block.x, block.z, getWorldSeed(world), type);
    const details = ruinHauntDetails(site);
    if (block.z === details.doorZ && Math.abs(block.x - site.x) <= 10 && ruinHaunt(world, site, block.x, block.z)) return true;
  }
  return false;
}

function destroyGhost(entity: Entity) {
  if (entity.isAlive()) entity.destroy();
}

function explodeStructure(world: World, key: string, haunt: Haunt) {
  explodedHaunts.set(world, (explodedHaunts.get(world) ?? new Set()).add(key));
  const { centerX, centerZ, ground, doorZ, exitSign } = haunt;
  const blocks = getBlockIndex(world);
  batchVoxelEdits(world, () => {
    for (const block of [...blocks.values()]) {
      if (block.x < haunt.bounds.minX || block.x > haunt.bounds.maxX || block.z < haunt.bounds.minZ || block.z > haunt.bounds.maxZ || block.y < haunt.minY || block.y > haunt.maxY) continue;
      const fragment = Math.abs(block.x * 13 + block.y * 7 + block.z * 17) % 10;
      if (block.y <= ground + 3 && fragment < 7 || block.y <= ground + 7 && fragment < 2) continue;
      removeVoxel(world, { block, x: block.x, y: block.y, z: block.z, normal: { x: 0, y: 1, z: 0 }, distance: 0 }, true);
    }
  });
  detonateProjectile(world, new Vector3(centerX, ground + 4, centerZ), false);
  const player = world.queryFirst(Player);
  const position = player?.get(PlayerPosition);
  if (player && position) {
    const outsideZ = doorZ + exitSign * 8;
    for (let index = 0; index < 4; index += 1) streamChunks(world, centerX, outsideZ);
    const outsideY = groundAt(world, centerX, outsideZ, ground + 20) + 0.8;
    position.set(centerX, outsideY, outsideZ);
    player.get(PlayerVelocity)?.set(0, 6, exitSign * 8);
    player.get(PlayerBody)?.value?.setTranslation({ x: centerX, y: outsideY, z: outsideZ }, true);
    player.get(PlayerBody)?.value?.setNextKinematicTranslation({ x: centerX, y: outsideY, z: outsideZ });
    player.set(PlayerState, { grounded: false, flying: false });
    useGameStore.getState().setFlying(false);
  }
  for (let index = 0; index < 8; index += 1) {
    const angle = index / 8 * Math.PI * 2;
    world.spawn(
      Explosion({ time: 4, maxTime: 4, effect: 'smoke', color: '#4d525b' }),
      ExplosionPosition(new Vector3(centerX + Math.cos(angle) * 3.5, ground + 2 + index % 3, centerZ + Math.sin(angle) * 4.5)),
      ExplosionMesh(),
      ExplosionMaterial(),
    );
  }
  for (let index = 0; index < 12; index += 1) {
    const angle = index / 12 * Math.PI * 2;
    const radius = 4 + index % 3;
    const x = Math.round(centerX + Math.cos(angle) * radius);
    const z = Math.round(centerZ + Math.sin(angle) * radius);
    addVoxel(world, x, groundAt(world, x, z, ground + 20) + 1, z, BlockKind.Wildfire);
  }
  for (const entity of world.query(Ghost)) destroyGhost(entity);
  useGameStore.getState().setNotice(translate(`Les fantômes ont fait exploser le ${haunt.label} ! Tu as été projeté dehors.`, 'The ghosts destroyed the structure! You were thrown outside.', '¡Los fantasmas destruyeron la estructura! Saliste expulsado.'));
}

function discoverStructure(world: World, player: Vector3) {
  if (villageHaunt(world, player.x, player.z, player.x, player.z)) return;
  for (const type of ['church', 'palace', 'fort'] as const) {
    if (ruinHaunt(world, nearestRuinOfType(player.x, player.z, getWorldSeed(world), type), player.x, player.z)) return;
  }
}

export function churchHauntSystem(world: World, dt: number) {
  const game = useGameStore.getState();
  const scope = `${game.worldId}:${game.gameplayMode}`;
  const playerEntity = world.queryFirst(Player);
  if (hauntWorldIds.get(world) !== scope) explodedHaunts.set(world, new Set());
  if (hauntWorldIds.get(world) !== scope || playerEntity && hauntPlayers.get(world) !== playerEntity) {
    for (const entity of world.query(Ghost)) destroyGhost(entity);
    haunts.set(world, new Map());
    hauntWorldIds.set(world, scope);
    if (playerEntity) hauntPlayers.set(world, playerEntity);
    discoveryTimes.set(world, 0);
    return;
  }
  if (game.gameplayMode !== 'survival') return;
  const player = world.queryFirst(Player)?.get(PlayerPosition);
  if (!player) return;
  const discoveryIn = (discoveryTimes.get(world) ?? 0) - dt;
  if (discoveryIn <= 0) {
    discoverStructure(world, player);
    discoveryTimes.set(world, 0.15);
  } else discoveryTimes.set(world, discoveryIn);
  const worldHaunts = haunts.get(world);
  if (!worldHaunts || worldHaunts.size === 0) return;
  for (const [key, haunt] of worldHaunts) {
    const inside = player.x >= haunt.bounds.minX && player.x <= haunt.bounds.maxX && player.z >= haunt.bounds.minZ && player.z <= haunt.bounds.maxZ && player.y >= haunt.minY - 2 && player.y <= haunt.maxY;
    if (!haunt.multiplied) {
      const progress = Math.hypot(player.x - haunt.entryX, player.z - haunt.entryZ);
      if (!inside || progress <= 5) continue;
      haunt.multiplied = true;
      haunt.explodeIn = 0.5;
      const offsets = [[-2, -2], [2, -2], [-2, 2], [2, 2], [0, 1]];
      for (const [index, [dx, dz]] of offsets.entries()) spawnGhost(world, haunt.centerX + dx, haunt.ground + 1.1, haunt.centerZ + dz, index + 1);
      playSound('churchGhost', 0.7);
      useGameStore.getState().setNotice(translate('Les fantômes se multiplient ! Le bâtiment va exploser !', 'The ghosts are multiplying! The building is going to explode!', '¡Los fantasmas se multiplican! ¡El edificio va a explotar!'));
    } else {
      haunt.explodeIn -= dt;
      if (haunt.explodeIn <= 0) {
        explodeStructure(world, key, haunt);
        worldHaunts.delete(key);
      }
    }
  }
}
