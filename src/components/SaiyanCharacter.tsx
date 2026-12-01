import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { Group, Material } from 'three';
import { world } from '../game/world';
import { Player, PlayerVelocity } from '../game/traits';

function Voxel({ position, size, material, rotation }: { position: [number, number, number]; size: [number, number, number]; material: Material; rotation?: [number, number, number] }) {
  return <mesh position={position} rotation={rotation} material={material}><boxGeometry args={size} /></mesh>;
}

export function SaiyanCharacter({ moving, airborne, remote = false }: { moving?: boolean; airborne?: boolean; remote?: boolean }) {
  const body = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const aura = useRef<Group>(null);
  const material = useMemo(() => ({
    skin: new MeshStandardMaterial({ color: '#f2b58d', roughness: 0.8 }),
    gi: new MeshStandardMaterial({ color: '#e87516', roughness: 0.78 }),
    blue: new MeshStandardMaterial({ color: '#164b9b', roughness: 0.72 }),
    hair: new MeshStandardMaterial({ color: '#ffd500', roughness: 0.62, emissive: '#6b4d00', emissiveIntensity: 0.45 }),
    hairLight: new MeshStandardMaterial({ color: '#fff06a', roughness: 0.62, emissive: '#806000', emissiveIntensity: 0.5 }),
    eyes: new MeshBasicMaterial({ color: '#42d9df' }),
    dark: new MeshBasicMaterial({ color: '#2a1c12' }),
    aura: new MeshBasicMaterial({ color: '#ffe43b', transparent: true, opacity: 0.35, depthWrite: false, blending: AdditiveBlending }),
  }), []);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const velocity = remote ? null : world.queryFirst(Player)?.get(PlayerVelocity);
    const walking = moving ?? Boolean(velocity && Math.hypot(velocity.x, velocity.z) > 0.1);
    const swing = walking ? Math.sin(time * 8) * 0.42 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = swing;
    if (rightLeg.current) rightLeg.current.rotation.x = -swing;
    if (leftArm.current) leftArm.current.rotation.x = airborne ? -1.1 : -swing * 0.75;
    if (rightArm.current) rightArm.current.rotation.x = airborne ? -1.1 : swing * 0.75;
    if (body.current) body.current.position.y = walking ? Math.abs(Math.sin(time * 8)) * 0.035 : 0;
    if (aura.current) {
      aura.current.rotation.y = time * 0.75;
      aura.current.scale.setScalar(1 + Math.sin(time * 4) * 0.06);
      for (const [index, flame] of aura.current.children.entries()) flame.position.y = 0.35 + (index % 4) * 0.48 + Math.sin(time * 5 + index) * 0.16;
    }
  });

  return (
    <group name="saiyan-character">
      <group ref={aura} name="saiyan-aura">
        {Array.from({ length: 16 }, (_, index) => {
          const angle = index / 16 * Math.PI * 2;
          return <mesh key={index} position={[Math.cos(angle) * 0.72, 0.35 + (index % 4) * 0.48, Math.sin(angle) * 0.72]} material={material.aura} rotation={[Math.sin(angle) * 0.16, 0, -Math.cos(angle) * 0.16]}>
            <coneGeometry args={[0.13, 0.9 + (index % 3) * 0.25, 4]} />
          </mesh>;
        })}
      </group>
      <group ref={body}>
        <group ref={leftLeg} position={[-0.18, 0.78, 0]}>
          <Voxel position={[0, -0.28, 0]} size={[0.28, 0.58, 0.32]} material={material.gi} />
          <Voxel position={[0, -0.66, 0.03]} size={[0.3, 0.3, 0.36]} material={material.blue} />
          <Voxel position={[0, -0.57, 0.21]} size={[0.3, 0.08, 0.04]} material={material.hair} />
          <Voxel position={[0, -0.82, 0.12]} size={[0.32, 0.16, 0.48]} material={material.blue} />
        </group>
        <group ref={rightLeg} position={[0.18, 0.78, 0]}>
          <Voxel position={[0, -0.28, 0]} size={[0.28, 0.58, 0.32]} material={material.gi} />
          <Voxel position={[0, -0.66, 0.03]} size={[0.3, 0.3, 0.36]} material={material.blue} />
          <Voxel position={[0, -0.57, 0.21]} size={[0.3, 0.08, 0.04]} material={material.hair} />
          <Voxel position={[0, -0.82, 0.12]} size={[0.32, 0.16, 0.48]} material={material.blue} />
        </group>

        <Voxel position={[0, 0.88, 0]} size={[0.62, 0.24, 0.36]} material={material.gi} />
        <Voxel position={[0, 1.24, 0]} size={[0.72, 0.64, 0.4]} material={material.gi} />
        <Voxel position={[0, 1.47, 0.22]} size={[0.36, 0.18, 0.05]} material={material.blue} />
        <Voxel position={[0, 1.06, 0.23]} size={[0.72, 0.14, 0.08]} material={material.blue} />
        <Voxel position={[0, 1.29, 0.23]} size={[0.18, 0.32, 0.05]} material={material.blue} />

        <group ref={leftArm} position={[-0.49, 1.48, 0]}>
          <Voxel position={[0, -0.12, 0]} size={[0.24, 0.32, 0.32]} material={material.gi} />
          <Voxel position={[0, -0.43, 0]} size={[0.22, 0.34, 0.28]} material={material.skin} />
          <Voxel position={[0, -0.63, 0]} size={[0.26, 0.14, 0.3]} material={material.blue} />
          <Voxel position={[0, -0.79, 0.03]} size={[0.22, 0.2, 0.26]} material={material.skin} />
        </group>
        <group ref={rightArm} position={[0.49, 1.48, 0]}>
          <Voxel position={[0, -0.12, 0]} size={[0.24, 0.32, 0.32]} material={material.gi} />
          <Voxel position={[0, -0.43, 0]} size={[0.22, 0.34, 0.28]} material={material.skin} />
          <Voxel position={[0, -0.63, 0]} size={[0.26, 0.14, 0.3]} material={material.blue} />
          <Voxel position={[0, -0.79, 0.03]} size={[0.22, 0.2, 0.26]} material={material.skin} />
        </group>

        <Voxel position={[0, 1.66, 0]} size={[0.3, 0.18, 0.28]} material={material.skin} />
        <Voxel position={[0, 1.91, 0]} size={[0.58, 0.5, 0.5]} material={material.skin} />
        <Voxel position={[0, 1.72, 0.04]} size={[0.5, 0.18, 0.46]} material={material.skin} />
        {[-0.14, 0.14].map((x) => <group key={x}>
          <Voxel position={[x, 1.94, 0.265]} size={[0.11, 0.09, 0.04]} material={material.eyes} />
          <Voxel position={[x, 2.04, 0.27]} size={[0.15, 0.045, 0.035]} material={material.dark} rotation={[0, 0, x < 0 ? -0.12 : 0.12]} />
        </group>)}
        <Voxel position={[0, 1.79, 0.27]} size={[0.12, 0.035, 0.035]} material={material.dark} />

        {Array.from({ length: 16 }, (_, index) => {
          const angle = index / 16 * Math.PI * 2;
          const radius = 0.29;
          return <Voxel
            key={index}
            position={[Math.cos(angle) * radius, 2.2 + (index % 3) * 0.08, Math.sin(angle) * radius]}
            size={[0.14, 0.48 + (index % 3) * 0.08, 0.15]}
            material={index % 3 === 0 ? material.hairLight : material.hair}
            rotation={[Math.sin(angle) * 0.55, 0, -Math.cos(angle) * 0.55]}
          />;
        })}
        {[-0.18, 0, 0.18].map((x, index) => <Voxel key={x} position={[x, 2.47 + (index === 1 ? 0.08 : 0), -0.03]} size={[0.15, 0.5, 0.16]} material={index === 1 ? material.hairLight : material.hair} rotation={[0.12, 0, x * 0.8]} />)}
      </group>
    </group>
  );
}
