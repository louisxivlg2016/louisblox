import { WorldPointLight } from './WorldLights';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useQuery } from 'koota/react';
import type { Entity } from 'koota';
import { MeshBasicMaterial } from 'three';
import type { Group } from 'three';
import { Ghost, GhostMesh, GhostPosition, Player, PlayerPosition } from '../game/traits';
import { world } from '../game/world';

const cloakMaterial = new MeshBasicMaterial({ color: '#03040a', transparent: true, opacity: 0.9, depthWrite: false });
const hoodMaterial = new MeshBasicMaterial({ color: '#080914', transparent: true, opacity: 0.94, depthWrite: false });
const eyeMaterial = new MeshBasicMaterial({ color: '#d8f5ff', toneMapped: false });

function GhostView({ entity }: { entity: Entity }) {
  const group = useRef<Group>(null);
  const position = entity.get(GhostPosition)!;
  const phase = entity.get(Ghost)?.phase ?? 0;
  useFrame(({ clock }) => {
    if (!group.current) return;
    const holder = entity.get(GhostMesh);
    if (holder) holder.value = group.current;
    group.current.position.set(position.x, position.y + Math.sin(clock.elapsedTime * 2.4 + phase) * 0.16, position.z);
    const player = world.queryFirst(Player)?.get(PlayerPosition);
    if (player) group.current.rotation.y = Math.atan2(player.x - position.x, player.z - position.z);
  });
  return <group ref={group} name="church-ghost" position={[position.x, position.y, position.z]}>
    <mesh position={[0, 0.8, 0]} material={cloakMaterial}>
      <coneGeometry args={[0.72, 1.65, 7]} />
    </mesh>
    <mesh position={[0, 1.62, 0]} material={hoodMaterial}>
      <sphereGeometry args={[0.4, 10, 8]} />
    </mesh>
    <mesh position={[-0.65, 1.05, 0]} rotation={[0, 0, -0.65]} material={cloakMaterial}>
      <boxGeometry args={[0.22, 0.9, 0.25]} />
    </mesh>
    <mesh position={[0.65, 1.05, 0]} rotation={[0, 0, 0.65]} material={cloakMaterial}>
      <boxGeometry args={[0.22, 0.9, 0.25]} />
    </mesh>
    <mesh position={[-0.13, 1.67, 0.36]} material={eyeMaterial}>
      <boxGeometry args={[0.09, 0.075, 0.035]} />
    </mesh>
    <mesh position={[0.13, 1.67, 0.36]} material={eyeMaterial}>
      <boxGeometry args={[0.09, 0.075, 0.035]} />
    </mesh>
    <WorldPointLight color="#9bc9ff" intensity={1.4} distance={3.5} position={[0, 1.5, 0.3]} />
  </group>;
}

export function Ghosts() {
  const ghosts = useQuery(Ghost, GhostPosition);
  return ghosts.map((entity) => <GhostView key={entity} entity={entity} />);
}
