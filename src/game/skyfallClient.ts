import { create } from 'zustand';
import type { World } from 'koota';
import { useGameStore } from './store';
import { Player, PlayerHealth, PlayerPosition } from './traits';
import { explodeVoxels, getBlockIndex, removeVoxel } from './chunks';
import { voxelKey } from './voxel';
import { BlockKind } from './voxel';
import { respawnAtBase } from './battle';
import { SKYFALL_SPAWN } from './skyfallArena';
import { world } from './world';
import { translate } from './language';

export type FallingBlock = { id: string; x: number; y: number; z: number; kind: 'tnt' | 'anvil' | 'safe'; speed: number };
export const SKYFALL_FALL_SPEEDS: Readonly<Record<FallingBlock['kind'], number>> = { tnt: 12, anvil: 17, safe: 9.5 };
const initial = { phase: 'waiting' as 'waiting' | 'running' | 'finished', startedAt: 0, nextSpawnAt: 0, blocks: [] as FallingBlock[], bestMs: 0 };
export const useSkyfallStore = create<typeof initial>(() => ({ ...initial }));
export function clearSkyfall() { useSkyfallStore.setState({ ...initial, blocks: [] }); }

function handleSkyfallDeath(world: World, fellIntoVoid = false) {
  respawnAtBase(world, null, SKYFALL_SPAWN);
  world.queryFirst(Player)?.set(PlayerHealth, { value: 10, absorbed: 0 });
  useGameStore.getState().setNotice(fellIntoVoid ? translate('Chute dans le vide · tu réapparais dans la même partie !', 'Fell into the void · you respawn in the same game!') : translate('Bloc dangereux · tu réapparais dans la même partie !', 'Dangerous block · you respawn in the same game!'));
}

function spawnBlock(world: World, state: typeof initial) {
  const kinds: FallingBlock['kind'][] = ['tnt', 'anvil', 'safe', 'safe'];
  const elapsed = (Date.now() - state.startedAt) / 1000;
  const count = Math.min(4, 1 + Math.floor(elapsed / 20));
  const speedMultiplier = Math.min(3, 1 + elapsed / 45);
  const blocks = [...state.blocks];
  const player = world.queryFirst(Player)?.get(PlayerPosition);
  for (let index = 0; index < count; index += 1) {
    const kind = index === 0 ? 'safe' : kinds[Math.floor(Math.random() * kinds.length)];
    blocks.push({ id: crypto.randomUUID(), x: kind === 'safe' && player ? Math.round(player.x) : Math.round((Math.random() - 0.5) * 36), y: 26, z: kind === 'safe' && player ? Math.round(player.z) : Math.round((Math.random() - 0.5) * 36), kind, speed: SKYFALL_FALL_SPEEDS[kind] * speedMultiplier });
  }
  useSkyfallStore.setState({ blocks, nextSpawnAt: Date.now() + Math.max(200, 800 - elapsed * 25) });
}

export function skyfallControlSystem(world: World, dt: number) {
  if (useGameStore.getState().gameplayMode !== 'skyfall') return false;
  let state = useSkyfallStore.getState();
  if (state.phase === 'waiting') {
    respawnAtBase(world, null, SKYFALL_SPAWN);
    world.queryFirst(Player)?.set(PlayerHealth, { value: 10, absorbed: 0 });
    useSkyfallStore.setState({ phase: 'running', startedAt: Date.now(), nextSpawnAt: Date.now() + 500 });
    state = useSkyfallStore.getState();
  }
  if (state.phase !== 'running') return true;
  if (Date.now() >= state.nextSpawnAt) spawnBlock(world, state);
  const player = world.queryFirst(Player)?.get(PlayerPosition);
  const health = world.queryFirst(Player)?.get(PlayerHealth);
  if (!player || !health) return true;
  const remaining: FallingBlock[] = [];
  for (const block of useSkyfallStore.getState().blocks) {
    const y = block.y - block.speed * dt;
    const close = Math.hypot(player.x - block.x, player.z - block.z) < 1.1 && Math.abs(player.y + 0.8 - y) < 1.5;
    if (close && block.kind !== 'safe') {
      health.value = 0;
      useSkyfallStore.setState({ blocks: useSkyfallStore.getState().blocks.filter((entry) => entry.id !== block.id) });
      handleSkyfallDeath(world);
      return true;
    }
    if (y > 7.5) {
      remaining.push({ ...block, y });
      continue;
    }
    if (block.kind === 'safe') {
      for (let dx = -1; dx <= 1; dx += 1) for (let dz = -1; dz <= 1; dz += 1) {
        const x = block.x + dx;
        const z = block.z + dz;
        const ground = getBlockIndex(world).get(voxelKey(x, 7, z));
        if (ground) removeVoxel(world, { block: ground, x, y: 7, z, normal: { x: 0, y: 1, z: 0 }, distance: 0 }, true);
      }
    } else {
      explodeVoxels(world, block.x, 8, block.z, block.kind === 'anvil' ? 2.5 : 1.8);
      if (Math.hypot(player.x - block.x, player.z - block.z) < 2.5) health.value = 0;
    }
  }
  if (player.y < 6.5 || health.value <= 0) {
    handleSkyfallDeath(world, player.y < 6.5);
    return true;
  }
  useSkyfallStore.setState({ blocks: remaining });
  return true;
}
