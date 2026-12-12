import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGameStore } from '../game/store';
import { useSeasonalLoading } from '../game/seasonalLoading';

export function RenderQuality() {
  const gl = useThree((state) => state.gl);
  const setDpr = useThree((state) => state.setDpr);
  const sample = useRef({ elapsed: 0, frames: 0, warmup: 5, fast: 0, slow: 0 });

  useFrame((_, delta) => {
    if (useGameStore.getState().mode !== 'play' || document.hidden || useSeasonalLoading.getState().loading) {
      sample.current.elapsed = 0;
      sample.current.frames = 0;
      sample.current.warmup = 5;
      sample.current.fast = sample.current.slow = 0;
      return;
    }
    // Asset compilation/terrain startup must not permanently blur the game.
    if (sample.current.warmup > 0) {
      sample.current.warmup -= delta;
      return;
    }
    sample.current.elapsed += delta;
    sample.current.frames += 1;
    if (sample.current.elapsed < 3) return;
    const fps = sample.current.frames / sample.current.elapsed;
    const dpr = gl.getPixelRatio();
    sample.current.elapsed = 0;
    sample.current.frames = 0;
    sample.current.fast = fps >= 57 ? sample.current.fast + 1 : 0;
    sample.current.slow = fps < 45 ? sample.current.slow + 1 : 0;
    if (sample.current.slow >= 2 && dpr > 0.5) {
      setDpr(Math.max(0.5, dpr - 0.125));
      sample.current.slow = 0;
    } else if (sample.current.fast >= 3 && dpr < 0.75) {
      setDpr(Math.min(0.75, dpr + 0.125));
      sample.current.fast = 0;
    }
  });
  return null;
}
