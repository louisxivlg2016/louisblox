import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useQuery } from 'koota/react';
import type { Entity } from 'koota';
import type { Group } from 'three';
import { AdditiveBlending } from 'three';
import { RuinFireball, RuinFireballPosition, RuinFireballVelocity } from '../game/traits';

function Fireball({ entity }: { entity: Entity }) {
  const group = useRef<Group>(null);
  const position = entity.get(RuinFireballPosition)!;
  const velocity = entity.get(RuinFireballVelocity)!;
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.position.copy(position);
    group.current.lookAt(position.x + velocity.x, position.y + velocity.y, position.z + velocity.z);
    const pulse = 1 + Math.sin(clock.elapsedTime * 18 + Number(entity)) * 0.12;
    group.current.scale.setScalar(pulse);
  });
  return (
    <group ref={group} position={[position.x, position.y, position.z]} name="ruin-fireball">
      <mesh>
        <icosahedronGeometry args={[0.32, 1]} />
        <meshBasicMaterial color="#ff8a00" />
      </mesh>
      <mesh scale={0.58}>
        <icosahedronGeometry args={[0.32, 1]} />
        <meshBasicMaterial color="#fff3a0" />
      </mesh>
      <mesh scale={1.65}>
        <icosahedronGeometry args={[0.32, 1]} />
        <meshBasicMaterial color="#ff9d00" transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      {[1, 2, 3, 4].map((index) => <mesh key={index} position={[0, 0, -index * 0.38]} scale={1 - index * 0.16}>
        <boxGeometry args={[0.24, 0.24, 0.24]} />
        <meshBasicMaterial color={index % 2 ? '#ffb400' : '#ff5a00'} transparent opacity={0.8 - index * 0.13} depthWrite={false} blending={AdditiveBlending} />
      </mesh>)}
    </group>
  );
}

export function RuinFireballs() {
  return useQuery(RuinFireball).map((entity) => <Fireball key={entity} entity={entity} />);
}
