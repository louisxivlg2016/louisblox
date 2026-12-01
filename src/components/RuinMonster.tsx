import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, DataTexture, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, SRGBColorSpace } from 'three';
import type { Group, Material, Vector3 } from 'three';
import type { Entity } from 'koota';
import { AnimalHit, AnimalMesh, AnimalMotion, AnimalPosition, RuinBoss, RuinMonsterCombat } from '../game/traits';

function pixelTexture(base: number[], light: number[], dark: number[], seed: number) {
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const noise = ((x * 37 + y * 61 + seed * 17 + (x * y) * 13) % 101) / 100;
    const crack = (x * 7 + y * 11 + seed) % 43 === 0 || (x + y * 3 + seed) % 37 === 0;
    const color = crack ? dark : noise > 0.82 ? light : noise < 0.18 ? dark : base;
    const index = (y * size + x) * 4;
    data[index] = color[0];
    data[index + 1] = color[1];
    data[index + 2] = color[2];
    data[index + 3] = 255;
  }
  const texture = new DataTexture(data, size, size);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function stoneMaterial(base: number[], light: number[], dark: number[], seed: number) {
  return new MeshStandardMaterial({
    map: pixelTexture(base, light, dark, seed),
    roughness: 0.82,
    metalness: 0.12,
    emissive: new Color().setRGB(dark[0] / 255 * 0.25, dark[1] / 255 * 0.25, dark[2] / 255 * 0.25),
    emissiveIntensity: 0.45,
  });
}

function materials(golden: boolean) {
  return {
    skin: golden ? stoneMaterial([205, 139, 32], [255, 214, 85], [97, 49, 4], 3) : stoneMaterial([30, 83, 139], [55, 119, 177], [14, 42, 76], 3),
    armor: golden ? stoneMaterial([108, 58, 7], [172, 104, 13], [48, 24, 2], 7) : stoneMaterial([20, 49, 91], [42, 84, 137], [7, 20, 46], 7),
    lightArmor: golden ? stoneMaterial([244, 183, 48], [255, 232, 131], [152, 85, 8], 11) : stoneMaterial([48, 113, 172], [88, 156, 207], [22, 63, 108], 11),
    dark: new MeshStandardMaterial({ color: golden ? '#2b1603' : '#07152c', roughness: 0.9 }),
    mouth: new MeshBasicMaterial({ color: '#02050c' }),
    claw: new MeshStandardMaterial({ color: golden ? '#fff0ae' : '#b9e6f2', roughness: 0.4, metalness: 0.18, emissive: golden ? '#6b4d12' : '#234d67', emissiveIntensity: 0.5 }),
    eye: new MeshBasicMaterial({ color: golden ? '#fffbd0' : '#8cf7ff' }),
    rune: new MeshBasicMaterial({ color: golden ? '#fff27a' : '#42dfff' }),
    eyeGlow: new MeshBasicMaterial({ color: golden ? '#ffe65c' : '#55e7ff', transparent: true, opacity: 0.28, depthWrite: false, blending: AdditiveBlending }),
    auraInner: new MeshBasicMaterial({ color: golden ? '#ff7b00' : '#7668ff', transparent: true, opacity: 0.42, depthWrite: false, blending: AdditiveBlending }),
    flame: new MeshBasicMaterial({ color: golden ? '#ffd329' : '#3fd9ff', transparent: true, opacity: 0.34, depthWrite: false, blending: AdditiveBlending }),
  };
}

type VoxelProps = {
  position: [number, number, number];
  size: [number, number, number];
  material: Material;
  rotation?: [number, number, number];
};

function Voxel({ position, size, material, rotation }: VoxelProps) {
  return <mesh position={position} rotation={rotation} material={material}><boxGeometry args={size} /></mesh>;
}

export function RuinMonsterModel({ entity }: { entity: Entity }) {
  const body = useRef<Group>(null);
  const particles = useRef<Group>(null);
  const flames = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const previousPosition = useRef<Vector3 | null>(null);
  const walkBlend = useRef(0);
  const boss = entity.has(RuinBoss);
  const material = useMemo(() => materials(boss), [boss]);

  useFrame(({ clock }, delta) => {
    const time = clock.elapsedTime + Number(entity) * 0.37;
    const position = entity.get(AnimalPosition);
    const motion = entity.get(AnimalMotion);
    const mesh = entity.get(AnimalMesh)?.value;
    if (motion && mesh) mesh.rotation.y = motion.displayYaw;
    const moved = position && previousPosition.current ? Math.hypot(position.x - previousPosition.current.x, position.z - previousPosition.current.z) : 0;
    const walking = moved > 0.0005 ? 1 : 0;
    walkBlend.current += (walking - walkBlend.current) * Math.min(1, delta * 10);
    if (position) {
      if (previousPosition.current) previousPosition.current.copy(position);
      else previousPosition.current = position.clone();
    }
    const stride = Math.sin(time * 6.5) * walkBlend.current;
    const recoil = Math.max(0, (entity.get(AnimalHit)?.time ?? 0) / 0.24);
    if (body.current) {
      body.current.position.y = Math.sin(time * 2.4) * 0.035 + Math.abs(stride) * 0.045;
      body.current.position.z = -0.28 * recoil;
      body.current.rotation.x = -0.32 * recoil + Math.sin(time * 45) * 0.035 * recoil;
    }
    if (leftLeg.current) leftLeg.current.rotation.x = stride * 0.38;
    if (rightLeg.current) rightLeg.current.rotation.x = -stride * 0.38;
    const combat = entity.get(RuinMonsterCombat);
    const attacking = Boolean(combat && combat.attackUntil > performance.now());
    const radialAttack = attacking && (combat?.attack === 'nova' || combat?.attack === 'shockwave');
    if (leftArm.current) {
      leftArm.current.rotation.x = attacking ? -1.25 + Math.sin(time * 18) * 0.12 : -0.18 - stride * 0.22;
      leftArm.current.rotation.z = radialAttack ? -1.05 : 0;
    }
    if (rightArm.current) {
      rightArm.current.rotation.x = attacking ? -1.25 + Math.sin(time * 18) * 0.12 : -0.18 + stride * 0.22;
      rightArm.current.rotation.z = radialAttack ? 1.05 : 0;
    }
    if (flames.current) for (const [index, flame] of flames.current.children.entries()) {
      flame.scale.y = 0.85 + Math.sin(time * 6 + index * 1.7) * 0.28 + (attacking ? 0.35 : 0);
      flame.position.y = 0.55 + (index % 4) * 0.58 + Math.sin(time * 4 + index) * 0.18;
    }
    if (particles.current) {
      particles.current.rotation.y = -time * 1.5;
      particles.current.position.y = 0.25 + Math.sin(time * 2.8) * 0.18;
    }
  });

  return (
    <group name="ruin-monster" scale={boss ? 1.55 : 1.12}>
      <group ref={body} name="ruin-monster-body">
        <group ref={leftLeg} position={[-0.27, 1.05, 0]}>
          <Voxel position={[0, -0.32, 0]} size={[0.4, 0.65, 0.48]} material={material.armor} />
          <Voxel position={[0, -0.78, 0.02]} size={[0.34, 0.5, 0.4]} material={material.skin} />
          <Voxel position={[0, -0.53, 0.26]} size={[0.38, 0.18, 0.1]} material={material.lightArmor} />
          <Voxel position={[0, -1.01, 0.12]} size={[0.44, 0.2, 0.66]} material={material.armor} />
          <Voxel position={[0, -1.04, 0.47]} size={[0.36, 0.12, 0.16]} material={material.claw} />
        </group>
        <group ref={rightLeg} position={[0.27, 1.05, 0]}>
          <Voxel position={[0, -0.32, 0]} size={[0.4, 0.65, 0.48]} material={material.armor} />
          <Voxel position={[0, -0.78, 0.02]} size={[0.34, 0.5, 0.4]} material={material.skin} />
          <Voxel position={[0, -0.53, 0.26]} size={[0.38, 0.18, 0.1]} material={material.lightArmor} />
          <Voxel position={[0, -1.01, 0.12]} size={[0.44, 0.2, 0.66]} material={material.armor} />
          <Voxel position={[0, -1.04, 0.47]} size={[0.36, 0.12, 0.16]} material={material.claw} />
        </group>

        {boss ? <>
          <Voxel position={[0, 1.12, 0]} size={[0.95, 0.38, 0.62]} material={material.armor} />
          <Voxel position={[0, 1.38, 0]} size={[0.78, 0.42, 0.58]} material={material.armor} />
          <Voxel position={[0, 1.82, 0]} size={[1.28, 0.72, 0.72]} material={material.skin} />
          <Voxel position={[0, 1.86, 0.41]} size={[1.12, 0.5, 0.16]} material={material.lightArmor} />
          {[1.35, 1.48, 1.61].map((y) => <Voxel key={y} position={[0, y, 0.36]} size={[0.74, 0.1, 0.1]} material={material.lightArmor} />)}
          <Voxel position={[0, 1.86, 0.52]} size={[0.24, 0.24, 0.07]} material={material.rune} rotation={[0, 0, Math.PI / 4]} />
          <Voxel position={[0, 1.86, 0.56]} size={[0.11, 0.11, 0.04]} material={material.eyeGlow} rotation={[0, 0, Math.PI / 4]} />
          {[-1, 1].map((side) => <Voxel key={side} position={[side * 0.62, 2.08, 0]} size={[0.36, 0.26, 0.78]} material={material.lightArmor} />)}
        </> : <>
          <Voxel position={[0, 1.12, 0]} size={[0.88, 0.34, 0.58]} material={material.armor} />
          <Voxel position={[0, 1.62, 0]} size={[1.08, 0.9, 0.64]} material={material.skin} />
          <Voxel position={[0, 1.72, 0.36]} size={[0.9, 0.62, 0.14]} material={material.lightArmor} />
          <Voxel position={[0, 1.42, 0.35]} size={[0.72, 0.16, 0.12]} material={material.armor} />
          <Voxel position={[-0.48, 1.76, 0.42]} size={[0.12, 0.48, 0.08]} material={material.armor} />
          <Voxel position={[0.48, 1.76, 0.42]} size={[0.12, 0.48, 0.08]} material={material.armor} />
          <Voxel position={[0, 1.76, 0.45]} size={[0.16, 0.34, 0.06]} material={material.rune} />
          <Voxel position={[0, 1.76, 0.47]} size={[0.34, 0.12, 0.04]} material={material.rune} />
          {[-0.3, 0.3].map((x) => <Voxel key={x} position={[x, 1.98, 0.39]} size={[0.18, 0.12, 0.08]} material={material.armor} />)}
        </>}

        <group ref={leftArm} position={[-0.73, 1.96, 0]}>
          <Voxel position={[-0.08, -0.06, 0]} size={[0.48, 0.42, 0.72]} material={material.lightArmor} />
          <Voxel position={[-0.18, -0.45, 0]} size={[0.36, 0.62, 0.44]} material={material.skin} rotation={[0, 0, -0.12]} />
          <Voxel position={[-0.22, -0.77, 0.02]} size={[0.44, 0.26, 0.52]} material={material.armor} />
          <Voxel position={[-0.24, -1.04, 0.08]} size={[0.42, 0.36, 0.5]} material={material.skin} />
          {[-0.16, 0, 0.16].map((z) => <Voxel key={z} position={[-0.25, -1.29, z + 0.08]} size={[0.12, 0.28, 0.1]} material={material.claw} />)}
        </group>
        <group ref={rightArm} position={[0.73, 1.96, 0]}>
          <Voxel position={[0.08, -0.06, 0]} size={[0.48, 0.42, 0.72]} material={material.lightArmor} />
          <Voxel position={[0.18, -0.45, 0]} size={[0.36, 0.62, 0.44]} material={material.skin} rotation={[0, 0, 0.12]} />
          <Voxel position={[0.22, -0.77, 0.02]} size={[0.44, 0.26, 0.52]} material={material.armor} />
          <Voxel position={[0.24, -1.04, 0.08]} size={[0.42, 0.36, 0.5]} material={material.skin} />
          {[-0.16, 0, 0.16].map((z) => <Voxel key={z} position={[0.25, -1.29, z + 0.08]} size={[0.12, 0.28, 0.1]} material={material.claw} />)}
        </group>

        {boss ? <>
          <Voxel position={[0, 1.55, -0.48]} size={[1.15, 1.3, 0.16]} material={material.armor} />
          <Voxel position={[-0.3, 0.9, -0.48]} size={[0.5, 0.4, 0.14]} material={material.lightArmor} />
          <Voxel position={[0.3, 0.9, -0.48]} size={[0.5, 0.4, 0.14]} material={material.lightArmor} />
          <Voxel position={[0, 2.22, 0]} size={[0.5, 0.28, 0.48]} material={material.armor} />
          <Voxel position={[0, 2.64, 0]} size={[0.96, 0.78, 0.8]} material={material.armor} />
          <Voxel position={[0, 2.58, 0.43]} size={[0.72, 0.54, 0.12]} material={material.dark} />
          <Voxel position={[0, 2.68, 0.51]} size={[0.58, 0.1, 0.08]} material={material.mouth} />
          <Voxel position={[0, 2.68, 0.56]} size={[0.44, 0.05, 0.04]} material={material.eye} />
          {[-0.2, 0, 0.2].map((x) => <Voxel key={x} position={[x, 2.42, 0.48]} size={[0.08, 0.26, 0.08]} material={material.lightArmor} />)}
          <Voxel position={[-0.47, 2.52, 0]} size={[0.14, 0.38, 0.6]} material={material.lightArmor} />
          <Voxel position={[0.47, 2.52, 0]} size={[0.14, 0.38, 0.6]} material={material.lightArmor} />
          <Voxel position={[0, 3.02, 0]} size={[1, 0.18, 0.84]} material={material.lightArmor} />
          {[-0.4, -0.2, 0, 0.2, 0.4].map((x) => <Voxel key={x} position={[x, 3.2 + (x === 0 ? 0.12 : 0), 0]} size={[0.14, x === 0 ? 0.5 : 0.32, 0.16]} material={x === 0 ? material.rune : material.claw} />)}
        </> : <>
          <Voxel position={[0, 2.22, 0]} size={[0.46, 0.3, 0.46]} material={material.armor} />
          <Voxel position={[0, 2.61, 0]} size={[0.86, 0.74, 0.72]} material={material.skin} />
          <Voxel position={[0, 2.35, 0.08]} size={[0.72, 0.28, 0.66]} material={material.lightArmor} />
          <Voxel position={[0, 2.58, 0.41]} size={[0.16, 0.2, 0.14]} material={material.lightArmor} />
          <Voxel position={[0, 2.3, 0.43]} size={[0.52, 0.14, 0.08]} material={material.mouth} />
          {[-0.19, -0.07, 0.07, 0.19].map((x) => <Voxel key={x} position={[x, 2.25, 0.47]} size={[0.07, 0.2, 0.08]} material={material.claw} />)}
          {[-0.22, 0.22].map((x) => <group key={x}>
            <Voxel position={[x, 2.68, 0.39]} size={[0.15, 0.12, 0.09]} material={material.eye} />
            <Voxel position={[x, 2.68, 0.42]} size={[0.25, 0.22, 0.04]} material={material.eyeGlow} />
            <Voxel position={[x, 2.82, 0.39]} size={[0.25, 0.09, 0.08]} material={material.armor} rotation={[0, 0, x < 0 ? -0.16 : 0.16]} />
          </group>)}
          <Voxel position={[-0.4, 2.55, 0.02]} size={[0.14, 0.34, 0.52]} material={material.armor} />
          <Voxel position={[0.4, 2.55, 0.02]} size={[0.14, 0.34, 0.52]} material={material.armor} />

          {[-1, 1].map((side) => <group key={side} position={[side * 0.34, 2.96, -0.02]} rotation={[0, 0, side * -0.38]}>
            <Voxel position={[0, 0.08, 0]} size={[0.24, 0.34, 0.28]} material={material.armor} />
            <Voxel position={[0, 0.34, 0]} size={[0.18, 0.28, 0.2]} material={material.lightArmor} />
            <Voxel position={[0, 0.56, 0]} size={[0.1, 0.2, 0.12]} material={material.claw} />
          </group>)}
          {[1.3, 1.62, 1.94, 2.26].map((y, index) => <Voxel key={y} position={[0, y, -0.42]} size={[0.18 - index * 0.015, 0.26, 0.24]} material={index % 2 ? material.lightArmor : material.armor} rotation={[Math.PI / 4, 0, 0]} />)}
        </>}
      </group>

      <group ref={flames} name="ruin-monster-dragon-aura">
        {Array.from({ length: 20 }, (_, index) => {
          const angle = index / 20 * Math.PI * 2;
          const radius = 0.72 + (index % 3) * 0.2;
          return <mesh key={index} position={[Math.cos(angle) * radius, 0.55 + (index % 4) * 0.58, Math.sin(angle) * radius]} rotation={[Math.sin(angle) * 0.16, 0, -Math.cos(angle) * 0.16]} material={material.flame}>
            <coneGeometry args={[0.18 + (index % 2) * 0.08, 1.5 + (index % 3) * 0.45, 5]} />
          </mesh>;
        })}
      </group>
      <group ref={particles} name="ruin-monster-aura-particles">
        {Array.from({ length: 16 }, (_, index) => {
          const angle = index / 16 * Math.PI * 2;
          const y = 0.35 + (index % 5) * 0.5;
          const size = index % 3 === 0 ? 0.12 : 0.075;
          return <Voxel key={index} position={[Math.cos(angle) * 1.55, y, Math.sin(angle) * 1.55]} size={[size, size, size]} material={index % 2 ? material.rune : material.auraInner} />;
        })}
      </group>
    </group>
  );
}
