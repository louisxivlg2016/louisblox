import { test, expect } from 'bun:test';
import { createWorld } from 'koota';
import { Environment } from '../src/game/traits';
import { DAY_DURATION, dayProgressAt, isNightProgress } from '../src/game/dayNight';
import { startSleep, sleepSystem } from '../src/game/systems/sleepSystem';
import { environmentAt } from '../src/game/systems/environmentSystem';
import { useGameStore } from '../src/game/store';

test('first and subsequent sleeps advance the clock once, including after midnight, and publish the final sky immediately', () => {
  for(const hour of [0,3,5,6,9,12,16,20,23]) {
    const world=createWorld();
    const elapsed=(2+hour/24-.38)*DAY_DURATION;
    const env=world.spawn(Environment({elapsed,dayProgress:dayProgressAt(elapsed)})).get(Environment)!;
    try {
      for(let sleep=0;sleep<3;sleep++) {
        const before=env.elapsed, target=isNightProgress(dayProgressAt(before))?.38:.88;
        startSleep(world,0,0,0);sleepSystem(world,2.5);
        expect(env.elapsed).toBeGreaterThan(before);
        expect(env.elapsed-before).toBeLessThan(DAY_DURATION);
        expect(env.dayProgress).toBeCloseTo(target,8);
        expect(useGameStore.getState().environment.dayProgress).toBeCloseTo(target,8);
        expect(environmentAt(env.elapsed+.016,'prairie').dayProgress).toBeCloseTo(target,3);
        expect(useGameStore.getState().sleepProgress).toBeNull();
      }
    } finally { world.destroy(); }
  }
});
