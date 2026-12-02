import { create } from 'zustand';
import type { World } from 'koota';
import { useGameStore } from './store';
import { Player, PlayerHealth, PlayerPosition } from './traits';
import { addVoxel, explodeVoxels, getBlockIndex } from './chunks';
import { voxelKey } from './voxel';
import { BlockKind } from './voxel';
import { respawnAtBase } from './battle';
import { SKYFALL_SPAWN } from './skyfallArena';
import { translate } from './language';

export type FallingBlock = { id: string; x: number; y: number; z: number; kind: 'tnt' | 'anvil' | 'safe'; speed: number };
export const SKYFALL_FALL_SPEEDS: Readonly<Record<FallingBlock['kind'], number>> = { tnt: 18, anvil: 24, safe: 16 };
const initial = { phase: 'waiting' as 'waiting' | 'running' | 'finished', startedAt: 0, nextSpawnAt: 0, blocks: [] as FallingBlock[], bestMs: 0 };
export const useSkyfallStore = create<typeof initial>(() => ({ ...initial }));
export function clearSkyfall() { useSkyfallStore.setState({ ...initial, blocks: [] }); }

function handleSkyfallDeath(world: World, fellIntoVoid = false) {
  respawnAtBase(world, null, SKYFALL_SPAWN);
  world.queryFirst(Player)?.set(PlayerHealth, { value: 10, absorbed: 0 });
  useGameStore.getState().setNotice(fellIntoVoid ? translate('Chute dans le vide · tu réapparais dans la même partie !', 'Fell into the void · you respawn in the same game!') : translate('Bloc dangereux · tu réapparais dans la même partie !', 'Dangerous block · you respawn in the same game!'));
}

function spawnBlock(state: typeof initial) {
  const kinds: FallingBlock['kind'][] = ['tnt', 'anvil', 'safe', 'safe'];
  const elapsed = (Date.now() - state.startedAt) / 1000;
  const count = Math.min(6, 2 + Math.floor(elapsed / 20));
  const speedMultiplier = Math.min(2.5, 1 + elapsed / 45);
  const blocks = [...state.blocks];
  for (let index = 0; index < count; index += 1) {
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    blocks.push({ id: crypto.randomUUID(), x: Math.round((Math.random() - 0.5) * 40), y: 26, z: Math.round((Math.random() - 0.5) * 40), kind, speed: SKYFALL_FALL_SPEEDS[kind] * speedMultiplier });
  }
  useSkyfallStore.setState({ blocks, nextSpawnAt: Date.now() + Math.max(180, 600 - elapsed * 15) });
}

function landSafeBlock(world: World, x: number, z: number) {
  const blocks = getBlockIndex(world);
  let y = 8;
  while (y < 40 && blocks.has(voxelKey(x, y, z))) y += 1;
  addVoxel(world, x, y, z, BlockKind.ConcreteLime, undefined, undefined, 0, undefined, undefined, false, true);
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
  if (Date.now() >= state.nextSpawnAt) spawnBlock(state);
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
    if (close) {
      const trapped = addVoxel(world, Math.round(player.x), Math.floor(player.y + 0.5), Math.round(player.z), BlockKind.ConcreteLime, undefined, undefined, 0, undefined, undefined, false, true);
      if (trapped) useGameStore.getState().setNotice(translate('Un bloc te bloque · casse-le pour sortir !', 'A block is trapping you · break it to get out!'));
      continue;
    }
    if (y > 7.5) {
      remaining.push({ ...block, y });
      continue;
    }
    if (block.kind === 'safe') landSafeBlock(world, block.x, block.z);
    else {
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
