import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { useWorld } from 'koota/react';
import { preloadUndergroundStep } from '../game/chunks';
import { useSeasonalLoading } from '../game/seasonalLoading';

export function SeasonalPreloader() {
  const world = useWorld();
  const settledFrames = useRef(0);
  useFrame(() => {
    if (!useSeasonalLoading.getState().loading) return;
    let ready = false;
    // Yield between small batches so the loading screen remains responsive.
    const deadline = performance.now() + 8;
    for (let i = 0; i < 4 && performance.now() < deadline; i++) {
      if (preloadUndergroundStep(world)) { ready = true; break; }
    }
    if (!ready || useProgress.getState().active) { settledFrames.current = 0; return; }
    if (++settledFrames.current >= 2) useSeasonalLoading.getState().setLoading(false);
  });
  return null;
}
