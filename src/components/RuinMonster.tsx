import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending } from 'three';
import type { Group } from 'three';
import type { Entity } from 'koota';

export function RuinMonsterModel({ entity }: { entity: Entity }) {
  const body = useRef<Group>(null);
  const aura = useRef<Group>(null);
  const innerAura = useRef<Group>(null);
  const particles = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  useFrame(({ clock }) => {
    const time = clock.elapsedTime + Number(entity) * 0.37;
    if (body.current) body.current.position.y = Math.sin(time * 2.4) * 0.06;
    if (aura.current) {
      aura.current.rotation.y = time * 0.85;
      const pulse = 1 + Math.sin(time * 3.2) * 0.1;
      aura.current.scale.setScalar(pulse);
    }
    if (innerAura.current) {
      innerAura.current.rotation.y = -time * 1.25;
      innerAura.current.rotation.z = Math.sin(time * 1.7) * 0.25;
    }
    if (particles.current) {
      particles.current.rotation.y = -time * 1.5;
      particles.current.position.y = 0.25 + Math.sin(time * 2.8) * 0.18;
    }
    if (leftArm.current) leftArm.current.rotation.x = -0.25 + Math.sin(time * 3.4) * 0.22;
    if (rightArm.current) rightArm.current.rotation.x = -0.25 + Math.sin(time * 3.4 + Math.PI) * 0.22;
  });

  return (
    <group name="ruin-monster" scale={1.12}>
      <group ref={body} name="ruin-monster-body">
        <mesh position={[-0.28, 0.48, 0]}><boxGeometry args={[0.38, 0.95, 0.46]} /><meshStandardMaterial color="#102c59" roughness={0.8} /></mesh>
        <mesh position={[0.28, 0.48, 0]}><boxGeometry args={[0.38, 0.95, 0.46]} /><meshStandardMaterial color="#102c59" roughness={0.8} /></mesh>
        <mesh position={[0, 1.35, 0]}><boxGeometry args={[1.05, 1.15, 0.62]} /><meshStandardMaterial color="#17477f" emissive="#071b38" emissiveIntensity={0.7} roughness={0.72} /></mesh>
        <mesh position={[0, 1.55, 0.34]}><boxGeometry args={[0.48, 0.52, 0.08]} /><meshStandardMaterial color="#2b76b7" emissive="#123b66" emissiveIntensity={0.8} /></mesh>
        <mesh position={[0, 2.3, 0]}><boxGeometry args={[0.82, 0.78, 0.72]} /><meshStandardMaterial color="#235d9b" emissive="#0b274a" emissiveIntensity={0.65} /></mesh>
        <mesh position={[0, 2.08, 0.39]}><boxGeometry args={[0.48, 0.18, 0.08]} /><meshBasicMaterial color="#050810" /></mesh>
        {[-0.17, -0.06, 0.06, 0.17].map((x) => <mesh key={x} position={[x, 2.04, 0.45]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.045, 0.2, 4]} /><meshStandardMaterial color="#d9f5ff" /></mesh>)}
        {[-0.21, 0.21].map((x) => <mesh key={x} position={[x, 2.39, 0.38]}><boxGeometry args={[0.14, 0.11, 0.08]} /><meshBasicMaterial color="#ff263c" /></mesh>)}
        {[-0.21, 0.21].map((x) => <mesh key={x} position={[x, 2.51, 0.4]} rotation={[0, 0, x < 0 ? -0.2 : 0.2]}><boxGeometry args={[0.22, 0.07, 0.06]} /><meshStandardMaterial color="#081a34" /></mesh>)}
        {[-1, 1].map((side) => <group key={side} ref={side < 0 ? leftArm : rightArm} position={[side * 0.72, 1.8, 0]}>
          <mesh position={[side * 0.12, -0.5, 0]} rotation={[0, 0, side * -0.12]}><boxGeometry args={[0.36, 1.15, 0.42]} /><meshStandardMaterial color="#1a4f8d" /></mesh>
          <mesh position={[side * 0.18, -1.15, 0.08]}><boxGeometry args={[0.42, 0.34, 0.5]} /><meshStandardMaterial color="#2a78b9" /></mesh>
          {[-0.13, 0, 0.13].map((z) => <mesh key={z} position={[side * 0.18, -1.38, z]}><coneGeometry args={[0.055, 0.34, 4]} /><meshStandardMaterial color="#9be2ff" emissive="#316b91" /></mesh>)}
        </group>)}
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.38, 2.87, -0.02]} rotation={[0, 0, side * -0.55]}><coneGeometry args={[0.18, 0.78, 5]} /><meshStandardMaterial color="#0a203f" /></mesh>)}
        {[0.9, 1.25, 1.6].map((y) => <mesh key={y} position={[0, y, -0.45]} rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.13, 0.45, 4]} /><meshStandardMaterial color="#0b2d55" /></mesh>)}
      </group>
      <group ref={aura} name="ruin-monster-aura" position={[0, 0.18, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.25, 0.045, 8, 64]} /><meshBasicMaterial color="#28b9ff" transparent opacity={0.72} depthWrite={false} blending={AdditiveBlending} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} scale={1.15}><torusGeometry args={[1.25, 0.025, 8, 64]} /><meshBasicMaterial color="#685cff" transparent opacity={0.38} depthWrite={false} blending={AdditiveBlending} /></mesh>
      </group>
      <group ref={innerAura} name="ruin-monster-inner-aura" position={[0, 1.25, 0]} rotation={[0.35, 0, 0]}>
        <mesh rotation={[0.2, 0.35, 0]}><torusGeometry args={[0.95, 0.035, 8, 48]} /><meshBasicMaterial color="#3fd9ff" transparent opacity={0.62} depthWrite={false} blending={AdditiveBlending} /></mesh>
      </group>
      <group ref={particles} name="ruin-monster-aura-particles">
        {Array.from({ length: 12 }, (_, index) => {
          const angle = index / 12 * Math.PI * 2;
          const y = 0.35 + (index % 4) * 0.55;
          return <mesh key={index} position={[Math.cos(angle) * 1.25, y, Math.sin(angle) * 1.25]}><octahedronGeometry args={[0.075, 0]} /><meshBasicMaterial color={index % 2 ? '#66e4ff' : '#7568ff'} transparent opacity={0.9} depthWrite={false} blending={AdditiveBlending} /></mesh>;
        })}
      </group>
    </group>
  );
}
