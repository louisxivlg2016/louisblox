import type { World } from 'koota';
import type { Voxel } from '../voxel';
import { useGameStore } from '../store';
import { dismount } from '../vehicles';
import { facingYaw } from '../extraBlocks';
import { Sleep, Environment, Player, PlayerMount } from '../traits';
import { environmentAt } from './environmentSystem';
import { DAY_DURATION, dayProgressAt, isNightProgress } from '../dayNight';
import { translate } from '../language';

export function startSleep(world: World, x: number, y: number, z: number, facing?: Voxel['facing']) {
  if (world.queryFirst(Sleep)) return;
  if (world.queryFirst(Player)?.get(PlayerMount)?.vehicle) dismount(world);
  world.spawn(Sleep({ x, y, z, yaw: facingYaw(facing) }));
  useGameStore.getState().setSleepProgress(0);
  useGameStore.getState().setNotice('');
}

export function sleepSystem(world: World, dt: number) {
  world.query(Sleep).updateEach(([sleep], entity) => {
    sleep.remaining = Math.max(0, sleep.remaining - dt);
    useGameStore.getState().setSleepProgress(1 - sleep.remaining / sleep.total);
    if (sleep.remaining > 0) return;
    const environment = world.queryFirst(Environment)?.get(Environment);
    const sleepingThroughDay = environment !== undefined && !isNightProgress(dayProgressAt(environment.elapsed));
    if (environment) {
      const current = dayProgressAt(environment.elapsed);
      const target = sleepingThroughDay ? 0.88 : 0.38;
      // Advance from the actual clock, including nights after midnight. Never
      // rewind elapsed time or publish a temporary, inconsistent sky/clock pair.
      environment.elapsed += ((target - current + 1) % 1) * DAY_DURATION;
      Object.assign(environment, environmentAt(environment.elapsed, environment.biome));
      environment.uiTimer = 0;
      useGameStore.getState().setEnvironment({ elapsed: environment.elapsed, dayProgress: environment.dayProgress, biome: environment.biome, weather: environment.weather });
    }
    entity.destroy();
    useGameStore.getState().setSleepProgress(null);
    useGameStore.getState().setNotice(sleepingThroughDay ? translate('La nuit tombe.', 'Night is falling.') : translate('Le jour se lève.', 'Day is breaking.'));
  });
}
