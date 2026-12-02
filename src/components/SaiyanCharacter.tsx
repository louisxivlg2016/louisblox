import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, DataTexture, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
import type { Group, Material } from 'three';
import { world } from '../game/world';
import { Player, PlayerVelocity } from '../game/traits';

type VoxelProps = { position: [number, number, number]; size: [number, number, number]; material: Material; rotation?: [number, number, number] };

function Voxel({ position, size, material, rotation }: VoxelProps) {
  return <mesh position={position} rotation={rotation} material={material} castShadow receiveShadow><boxGeometry args={size} /></mesh>;
}

function pixelTexture(palette: string[], kind: 'cloth' | 'skin' | 'hair') {
  const size = 16;
  const data = new Uint8Array(size * size * 4);
  const colors = palette.map((hex) => [1, 3, 5].map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16)));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const cluster = (Math.floor(x / 2) * 7 + Math.floor(y / 2) * 11 + Math.floor(x / 4) * 3) % 17;
      const fleck = (x * 13 + y * 7 + x * y * 3) % 29;
      let shade = cluster === 0 && fleck % 2 === 0 ? 1 : cluster === 8 && fleck % 3 === 0 ? 2 : 0;
      if (kind === 'cloth' && (x === 3 || x === 12) && y > 3 && y < 14 && y % 3 !== 0) shade = 2;
      if (kind === 'hair' && (x + Math.floor(y / 3)) % 7 === 0) shade = 1;
      if (kind === 'skin' && shade === 2 && fleck % 2 === 0) shade = 0;
      const color = colors[shade];
      const offset = (y * size + x) * 4;
      data[offset] = color[0];
      data[offset + 1] = color[1];
      data[offset + 2] = color[2];
      data[offset + 3] = 255;
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function SteppedSpike({ position, width, depth, lean, steps, material, highlight }: { position: [number, number, number]; width: number; depth: number; lean: [number, number]; steps: number; material: Material; highlight: Material }) {
  let previousX = 0;
  let previousY = 0;
  let previousZ = 0;
  let previousWidth = width;
  let previousDepth = depth;
  let previousHeight = 0;
  return <group position={position}>
    {Array.from({ length: steps }, (_, step) => {
      const progress = step / Math.max(1, steps - 1);
      const scale = 1 - progress * 0.75;
      const segmentHeight = step === steps - 1 ? 0.09 : 0.16 - progress * 0.03;
      const currentWidth = Math.max(0.05, width * scale);
      const currentDepth = Math.max(0.06, depth * scale);
      const x = step === 0 ? 0 : previousX + Math.sign(lean[0]) * Math.min(Math.abs(lean[0]), (previousWidth + currentWidth) * 0.5);
      const y = step === 0 ? 0 : previousY + (previousHeight + segmentHeight) / 2 - 0.025;
      const z = step === 0 ? 0 : previousZ + Math.sign(lean[1]) * Math.min(Math.abs(lean[1]), (previousDepth + currentDepth) * 0.38);
      previousX = x;
      previousY = y;
      previousZ = z;
      previousWidth = currentWidth;
      previousDepth = currentDepth;
      previousHeight = segmentHeight;
      return <Voxel
        key={step}
        position={[x, y, z]}
        size={[currentWidth, segmentHeight, currentDepth]}
        material={step === steps - 1 ? highlight : material}
      />;
    })}
  </group>;
}

function SaiyanEye({ side, material }: { side: -1 | 1; material: Record<string, Material> }) {
  return <group position={[side * 0.145, 1.985, 0.269]} rotation={[0, 0, side * 0.06]}>
    <Voxel position={[0, 0, 0.012]} size={[0.175, 0.085, 0.014]} material={material.eyeWhite} />
    <Voxel position={[0, 0.052, 0.02]} size={[0.19, 0.025, 0.014]} material={material.dark} />
    <Voxel position={[side * 0.091, 0, 0.02]} size={[0.025, 0.085, 0.014]} material={material.dark} />
    <Voxel position={[-side * 0.018, -0.004, 0.024]} size={[0.072, 0.084, 0.014]} material={material.eyes} />
    <Voxel position={[-side * 0.018, -0.008, 0.033]} size={[0.028, 0.06, 0.01]} material={material.pupil} />
    <Voxel position={[-side * 0.038, 0.022, 0.041]} size={[0.018, 0.02, 0.007]} material={material.eyeWhite} />
    <Voxel position={[0, 0.098, 0.014]} size={[0.21, 0.04, 0.025]} material={material.hairShade} rotation={[0, 0, side * 0.08]} />
  </group>;
}

function HairBang({ position, tipOffset, material, tipMaterial }: { position: [number, number, number]; tipOffset: [number, number]; material: Material; tipMaterial: Material }) {
  return <group position={position}>
    <Voxel position={[0, -0.065, 0]} size={[0.17, 0.2, 0.15]} material={material} />
    <Voxel position={[tipOffset[0] * 0.55, -0.155, 0.008]} size={[0.13, 0.14, 0.13]} material={material} />
    <Voxel position={[tipOffset[0], tipOffset[1], 0.014]} size={[0.075, 0.09, 0.1]} material={tipMaterial} />
  </group>;
}

function SaiyanLeg({ side, material, legRef }: { side: -1 | 1; material: Record<string, Material>; legRef: React.RefObject<Group | null> }) {
  return <group ref={legRef} position={[side * 0.24, 0.88, 0]}>
    <Voxel position={[0, -0.2, 0]} size={[0.33, 0.43, 0.38]} material={material.gi} />
    <Voxel position={[side * 0.07, -0.27, 0.197]} size={[0.12, 0.055, 0.025]} material={material.giDark} />
    <Voxel position={[0, -0.48, 0]} size={[0.31, 0.31, 0.35]} material={material.gi} />
    <Voxel position={[-side * 0.06, -0.48, 0.184]} size={[0.13, 0.045, 0.025]} material={material.giLight} />
    <Voxel position={[0, -0.68, 0.015]} size={[0.34, 0.37, 0.38]} material={material.blue} />
    <Voxel position={[0, -0.535, 0.02]} size={[0.355, 0.075, 0.4]} material={material.gold} />
    <Voxel position={[0, -0.81, 0.105]} size={[0.36, 0.19, 0.54]} material={material.red} />
    <Voxel position={[0, -0.78, -0.13]} size={[0.35, 0.18, 0.18]} material={material.blue} />
    <Voxel position={[0, -0.885, 0.13]} size={[0.37, 0.055, 0.53]} material={material.blueDark} />
    <Voxel position={[0, -0.73, 0.383]} size={[0.35, 0.055, 0.035]} material={material.gold} />
  </group>;
}

function SaiyanArm({ side, material, armRef }: { side: -1 | 1; material: Record<string, Material>; armRef: React.RefObject<Group | null> }) {
  return <group ref={armRef} position={[side * 0.48, 1.49, 0]}>
    <Voxel position={[0, -0.11, 0]} size={[0.3, 0.34, 0.36]} material={material.gi} />
    <Voxel position={[0, -0.265, 0]} size={[0.305, 0.07, 0.365]} material={material.blueDark} />
    <Voxel position={[0, -0.43, 0]} size={[0.255, 0.3, 0.29]} material={material.skin} />
    <Voxel position={[side * 0.075, -0.39, 0.151]} size={[0.07, 0.14, 0.025]} material={material.skinLight} />
    <Voxel position={[0, -0.625, 0]} size={[0.29, 0.145, 0.32]} material={material.blue} />
    <Voxel position={[0, -0.775, 0.025]} size={[0.265, 0.22, 0.29]} material={material.skin} />
    <Voxel position={[0, -0.79, 0.178]} size={[0.21, 0.035, 0.025]} material={material.skinShade} />
    <Voxel position={[-side * 0.13, -0.72, 0.07]} size={[0.09, 0.13, 0.16]} material={material.skin} />
  </group>;
}

export function SaiyanCharacter({ moving, airborne, remote = false, seated = false }: { moving?: boolean; airborne?: boolean; remote?: boolean; seated?: boolean }) {
  const body = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const aura = useRef<Group>(null);
  const material = useMemo(() => {
    const giMap = pixelTexture(['#ed761b', '#ff9b32', '#c9510c'], 'cloth');
    const blueMap = pixelTexture(['#164caa', '#2c6bd0', '#0b2e78'], 'cloth');
    const skinMap = pixelTexture(['#f1b28b', '#ffd0a9', '#d98e69'], 'skin');
    const hairMap = pixelTexture(['#ffd21c', '#ffe75a', '#df9c06'], 'hair');
    return {
      skin: new MeshStandardMaterial({ map: skinMap, roughness: 0.82 }),
      skinLight: new MeshStandardMaterial({ color: '#ffd0a9', roughness: 0.82 }),
      skinShade: new MeshStandardMaterial({ color: '#c77c5f', roughness: 0.85 }),
      gi: new MeshStandardMaterial({ map: giMap, roughness: 0.78 }),
      giLight: new MeshStandardMaterial({ color: '#ff9b32', roughness: 0.78 }),
      giDark: new MeshStandardMaterial({ color: '#bd4808', roughness: 0.82 }),
      blue: new MeshStandardMaterial({ map: blueMap, roughness: 0.74 }),
      blueDark: new MeshStandardMaterial({ color: '#092861', roughness: 0.8 }),
      red: new MeshStandardMaterial({ color: '#cf3825', roughness: 0.76 }),
      gold: new MeshStandardMaterial({ color: '#ffd92c', roughness: 0.65, emissive: '#624000', emissiveIntensity: 0.25 }),
      hair: new MeshStandardMaterial({ map: hairMap, roughness: 0.58, emissive: '#765000', emissiveIntensity: 0.35 }),
      hairLight: new MeshStandardMaterial({ color: '#ffe34a', roughness: 0.58, emissive: '#806000', emissiveIntensity: 0.25 }),
      hairShade: new MeshStandardMaterial({ color: '#d69306', roughness: 0.65 }),
      eyeWhite: new MeshBasicMaterial({ color: '#f7fff4' }),
      eyes: new MeshBasicMaterial({ color: '#39c9c5' }),
      pupil: new MeshBasicMaterial({ color: '#123b3c' }),
      dark: new MeshBasicMaterial({ color: '#523522' }),
      aura: new MeshBasicMaterial({ color: '#ffe43b', transparent: true, opacity: 0.28, depthWrite: false, blending: AdditiveBlending }),
    };
  }, []);

  useEffect(() => () => {
    const textures = new Set<import('three').Texture>();
    for (const entry of Object.values(material)) {
      if (entry instanceof MeshStandardMaterial && entry.map) textures.add(entry.map);
      entry.dispose();
    }
    for (const texture of textures) texture.dispose();
  }, [material]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime;
    const velocity = remote ? null : world.queryFirst(Player)?.get(PlayerVelocity);
    const walking = moving ?? Boolean(velocity && Math.hypot(velocity.x, velocity.z) > 0.1);
    const swing = walking ? Math.sin(time * 8) * 0.42 : 0;
    if (leftLeg.current) leftLeg.current.rotation.x = seated ? Math.PI / 2 : swing;
    if (rightLeg.current) rightLeg.current.rotation.x = seated ? Math.PI / 2 : -swing;
    if (leftArm.current) leftArm.current.rotation.x = seated ? -0.25 : airborne ? -1.1 : -swing * 0.75;
    if (rightArm.current) rightArm.current.rotation.x = seated ? -0.25 : airborne ? -1.1 : swing * 0.75;
    if (body.current) body.current.position.y = seated ? -0.45 : walking ? Math.abs(Math.sin(time * 8)) * 0.035 : 0;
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
      <group ref={body} rotation={[0, Math.PI, 0]} scale={[0.82, 0.98, 0.9]}>
        <SaiyanLeg side={-1} material={material} legRef={leftLeg} />
        <SaiyanLeg side={1} material={material} legRef={rightLeg} />

        <Voxel position={[0, 0.88, 0]} size={[0.68, 0.25, 0.4]} material={material.gi} />
        <Voxel position={[0, 1.25, 0]} size={[0.72, 0.62, 0.42]} material={material.gi} />
        <Voxel position={[0, 1.47, 0]} size={[0.84, 0.22, 0.43]} material={material.gi} />
        <Voxel position={[0, 1.44, 0.226]} size={[0.43, 0.23, 0.045]} material={material.blue} />
        <Voxel position={[-0.13, 1.43, 0.255]} size={[0.095, 0.31, 0.035]} material={material.giLight} rotation={[0, 0, -0.57]} />
        <Voxel position={[0.13, 1.43, 0.255]} size={[0.095, 0.31, 0.035]} material={material.giLight} rotation={[0, 0, 0.57]} />
        <Voxel position={[0, 1.25, 0.228]} size={[0.18, 0.22, 0.04]} material={material.blueDark} />
        <Voxel position={[-0.27, 1.23, 0.226]} size={[0.06, 0.25, 0.025]} material={material.giDark} />
        <Voxel position={[0.27, 1.23, 0.226]} size={[0.06, 0.25, 0.025]} material={material.giLight} />
        <Voxel position={[0, 1.01, 0]} size={[0.75, 0.13, 0.45]} material={material.blue} />
        <Voxel position={[0.04, 1.0, 0.27]} size={[0.17, 0.15, 0.13]} material={material.blueDark} />
        <Voxel position={[-0.025, 0.855, 0.26]} size={[0.09, 0.23, 0.055]} material={material.blue} rotation={[0, 0, -0.15]} />
        <Voxel position={[0.11, 0.87, 0.255]} size={[0.08, 0.2, 0.055]} material={material.blue} rotation={[0, 0, 0.22]} />

        <SaiyanArm side={-1} material={material} armRef={leftArm} />
        <SaiyanArm side={1} material={material} armRef={rightArm} />

        <Voxel position={[0, 1.65, 0]} size={[0.3, 0.2, 0.29]} material={material.skin} />
        <Voxel position={[0, 1.94, 0]} size={[0.62, 0.52, 0.52]} material={material.skin} />
        <Voxel position={[0, 1.705, 0.025]} size={[0.5, 0.12, 0.45]} material={material.skin} />
        <Voxel position={[-0.335, 1.92, 0]} size={[0.09, 0.18, 0.18]} material={material.skin} />
        <Voxel position={[0.335, 1.92, 0]} size={[0.09, 0.18, 0.18]} material={material.skin} />
        <Voxel position={[-0.345, 1.92, 0.075]} size={[0.025, 0.08, 0.07]} material={material.skinShade} />
        <Voxel position={[0.345, 1.92, 0.075]} size={[0.025, 0.08, 0.07]} material={material.skinShade} />
        <SaiyanEye side={-1} material={material} />
        <SaiyanEye side={1} material={material} />
        <Voxel position={[0, 1.885, 0.282]} size={[0.055, 0.07, 0.05]} material={material.skinLight} />
        <Voxel position={[0.035, 1.85, 0.295]} size={[0.055, 0.025, 0.025]} material={material.skinShade} />
        <Voxel position={[0, 1.775, 0.275]} size={[0.14, 0.03, 0.025]} material={material.dark} />
        <Voxel position={[0, 1.748, 0.263]} size={[0.075, 0.018, 0.018]} material={material.skinLight} />

        <group name="saiyan-hair" position={[0, -0.17, 0.14]} scale={[1.18, 1.08, 1.08]}>
        <Voxel position={[0, 2.205, -0.015]} size={[0.68, 0.2, 0.58]} material={material.hair} />
        <Voxel position={[0, 2.09, -0.27]} size={[0.65, 0.34, 0.16]} material={material.hair} />
        <Voxel position={[-0.32, 2.09, 0.02]} size={[0.18, 0.36, 0.46]} material={material.hairShade} />
        <Voxel position={[0.32, 2.09, 0.02]} size={[0.18, 0.36, 0.46]} material={material.hair} />
        <Voxel position={[-0.4, 2, 0.02]} size={[0.12, 0.22, 0.34]} material={material.hairShade} />
        <Voxel position={[0.4, 2, 0.02]} size={[0.12, 0.22, 0.34]} material={material.hair} />
        <HairBang position={[-0.27, 2.26, 0.295]} tipOffset={[0.04, -0.17]} material={material.hairShade} tipMaterial={material.hair} />
        <HairBang position={[-0.135, 2.26, 0.315]} tipOffset={[0.02, -0.2]} material={material.hair} tipMaterial={material.hairLight} />
        <HairBang position={[0, 2.26, 0.32]} tipOffset={[-0.025, -0.15]} material={material.hair} tipMaterial={material.hairLight} />
        <HairBang position={[0.135, 2.26, 0.315]} tipOffset={[-0.02, -0.19]} material={material.hair} tipMaterial={material.hairLight} />
        <HairBang position={[0.27, 2.26, 0.295]} tipOffset={[-0.04, -0.16]} material={material.hair} tipMaterial={material.hairLight} />

        <SteppedSpike position={[-0.26, 2.18, -0.04]} width={0.38} depth={0.36} lean={[-0.12, -0.025]} steps={3} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[-0.15, 2.27, -0.11]} width={0.4} depth={0.36} lean={[-0.13, -0.02]} steps={4} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[0, 2.26, -0.14]} width={0.3} depth={0.32} lean={[-0.025, -0.025]} steps={6} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[-0.14, 2.27, -0.08]} width={0.26} depth={0.3} lean={[-0.07, 0.01]} steps={4} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[0.12, 2.29, -0.1]} width={0.27} depth={0.3} lean={[0.07, -0.02]} steps={5} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[0.17, 2.26, -0.1]} width={0.4} depth={0.36} lean={[0.15, -0.02]} steps={4} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[0.3, 2.16, -0.03]} width={0.38} depth={0.34} lean={[0.12, -0.02]} steps={3} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[-0.2, 2.19, 0.08]} width={0.28} depth={0.3} lean={[-0.12, 0.025]} steps={3} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[0.16, 2.2, 0.1]} width={0.28} depth={0.3} lean={[0.12, 0.02]} steps={3} material={material.hairLight} highlight={material.hair} />
        <SteppedSpike position={[0, 2.18, -0.28]} width={0.4} depth={0.3} lean={[0, -0.1]} steps={4} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[-0.34, 2.08, 0.02]} width={0.3} depth={0.3} lean={[-0.1, 0.02]} steps={3} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[0.34, 2.08, 0.02]} width={0.3} depth={0.3} lean={[0.1, 0.02]} steps={3} material={material.hair} highlight={material.hairLight} />
        </group>
      </group>
    </group>
  );
}
