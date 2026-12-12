import { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeElements } from '@react-three/fiber';
import { Group, PointLight, Vector3 } from 'three';
import type { ColorRepresentation, Object3D } from 'three';

type LightProps = { name?: string; position?: ThreeElements['group']['position']; color?: ColorRepresentation; intensity?: number; distance?: number; decay?: number };
type Source = { object: Group; props: LightProps; position: Vector3; score: number };
const LightRegistry = createContext<Set<Source> | null>(null);
const LIGHT_COUNT = 8;

function visible(object: Object3D) {
  for (let parent: Object3D | null = object; parent; parent = parent.parent) if (!parent.visible) return false;
  return true;
}

export function WorldLights({ children }: { children: ReactNode }) {
  const registry = useMemo(() => new Set<Source>(), []);
  const lights = useMemo(() => Array.from({ length: LIGHT_COUNT }, () => new PointLight(0xffffff, 0)), []);
  const slots = useRef<Array<Source | undefined>>([]);
  useFrame(({ camera }) => {
    const nearby: Source[] = [];
    for (const source of registry) {
      if (!visible(source.object) || source.props.intensity === 0) continue;
      source.object.getWorldPosition(source.position);
      const distance = source.position.distanceToSquared(camera.position);
      const reach = source.props.distance || 60;
      if (distance > (reach + 35) ** 2) continue;
      source.score = distance / Math.max(1, reach);
      nearby.push(source);
    }
    nearby.sort((a, b) => a.score - b.score);
    const chosen = new Set(nearby.slice(0, LIGHT_COUNT));
    // Keep existing sources in their slot, so sorting never swaps lights around.
    for (let i = 0; i < LIGHT_COUNT; i++) {
      if (slots.current[i] && chosen.has(slots.current[i]!)) chosen.delete(slots.current[i]!);
      else slots.current[i] = undefined;
    }
    for (let i = 0; i < LIGHT_COUNT; i++) {
      const light = lights[i];
      if (!slots.current[i]) {
        const source = chosen.values().next().value;
        slots.current[i] = source;
        if (source) chosen.delete(source);
      }
      const source = slots.current[i];
      if (!source) { light.intensity = 0; continue; }
      light.position.copy(source.position);
      light.color.set(source.props.color ?? 0xffffff);
      light.intensity = source.props.intensity ?? 1;
      light.distance = source.props.distance ?? 0;
      light.decay = source.props.decay ?? 2;
    }
  });
  // A fixed light count avoids recompiling all materials whenever a lamp's
  // chunk becomes visible. Distant lamps keep their visible luminous surfaces.
  return <LightRegistry.Provider value={registry}>
    {lights.map((light, index) => <primitive key={index} object={light} name={`world-light-${index}`} />)}
    {children}
  </LightRegistry.Provider>;
}

export function WorldPointLight(props: LightProps) {
  const registry = useContext(LightRegistry);
  const group = useRef<Group>(null);
  useLayoutEffect(() => {
    if (!registry || !group.current) return;
    const source: Source = { object: group.current, props, position: new Vector3(), score: 0 };
    registry.add(source);
    return () => { registry.delete(source); };
  }, [registry, props.color, props.intensity, props.distance, props.decay]);
  // Item/shop previews have their own renderer and retain their original light.
  return registry ? <group ref={group} name={props.name} position={props.position} /> : <pointLight {...props} />;
}
