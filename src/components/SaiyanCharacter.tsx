import { Suspense, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { animateCharacterRig, createCharacterRig } from '../game/characterRig';
import { world } from '../game/world';
import { Player, PlayerMount, PlayerState, PlayerVelocity } from '../game/traits';
import { canWalkInVehicle } from '../game/vehicleTypes';
import saiyanUrl from '../../assets/models/full-saiyan.glb';

const NATIVE_HEIGHT = 1.1613051295280457;
const TARGET_HEIGHT = 2.45;

function SaiyanModel({ moving, airborne, remote = false, seated = false }: { moving?: boolean; airborne?: boolean; remote?: boolean; seated?: boolean }) {
  const group = useRef<Group>(null);
  const { scene } = useGLTF(saiyanUrl);
  const scale = TARGET_HEIGHT / NATIVE_HEIGHT;
  const character = useMemo(() => createCharacterRig(scene, 'saiyan', scale), [scene, scale]);

  useFrame((_, delta) => {
    const player = world.queryFirst(Player);
    const state = player?.get(PlayerState);
    const velocity = remote ? null : player?.get(PlayerVelocity);
    const mounted = player?.get(PlayerMount);
    const walkingCabin = Boolean(mounted?.kind && canWalkInVehicle(mounted.kind, mounted.role));
    const walking = moving ?? Boolean((!mounted?.vehicle || walkingCabin) && state?.grounded && !state.flying && velocity && Math.hypot(velocity.x, velocity.z) > 0.1);
    const jumping = airborne ?? Boolean(!state?.grounded || state?.flying || Math.abs(velocity?.y ?? 0) > 2);
    if (group.current) group.current.position.y = seated ? -0.45 : 0;
    animateCharacterRig(character, performance.now() / 1000, walking, jumping, seated, Math.min(delta, 0.05));
  });

  return <group ref={group} name="saiyan-character">
    <primitive object={character} scale={scale} rotation={[0, Math.PI, 0]} />
  </group>;
}

export function SaiyanCharacter(props: Parameters<typeof SaiyanModel>[0]) {
  return <Suspense fallback={null}><SaiyanModel {...props} /></Suspense>;
}
