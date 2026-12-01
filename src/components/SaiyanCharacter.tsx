import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferGeometry, DataTexture, Float32BufferAttribute, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, RGBAFormat, SRGBColorSpace, UnsignedByteType } from 'three';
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
  return <group position={position}>
    {Array.from({ length: steps }, (_, step) => {
      const scale = 1 - step * 0.17;
      return <Voxel
        key={step}
        position={[lean[0] * step, step * 0.125, lean[1] * step]}
        size={[Math.max(0.065, width * scale), 0.17, Math.max(0.075, depth * scale)]}
        material={step === steps - 1 ? highlight : material}
      />;
    })}
  </group>;
}

const EYE_OUTLINE = [[-0.112, 0.052], [0.108, -0.002], [0.096, -0.07], [-0.096, -0.026]] as const;
const EYE_WHITE = [[-0.09, 0.037], [0.087, -0.005], [0.078, -0.052], [-0.077, -0.021]] as const;
const EYEBROW = [[-0.115, 0.055], [0.105, -0.018], [0.1, -0.055], [-0.11, 0.012]] as const;

function FaceQuad({ points, position, material, mirror }: { points: readonly (readonly [number, number])[]; position: [number, number, number]; material: Material; mirror: -1 | 1 }) {
  const geometry = useMemo(() => {
    const result = new BufferGeometry();
    result.setAttribute('position', new Float32BufferAttribute(points.flatMap(([x, y]) => [x * mirror, y, 0]), 3));
    result.setIndex(mirror === 1 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    result.computeVertexNormals();
    return result;
  }, [points, mirror]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} position={position} material={material} />;
}

function SaiyanEye({ side, material }: { side: -1 | 1; material: Record<string, Material> }) {
  return <group position={[side * 0.145, 1.985, 0.269]}>
    <FaceQuad points={EYE_OUTLINE} position={[0, 0, 0]} material={material.dark} mirror={side} />
    <FaceQuad points={EYE_WHITE} position={[0, 0, 0.008]} material={material.eyeWhite} mirror={side} />
    <Voxel position={[-side * 0.018, -0.014, 0.022]} size={[0.06, 0.068, 0.014]} material={material.eyes} />
    <Voxel position={[-side * 0.018, -0.017, 0.032]} size={[0.024, 0.052, 0.01]} material={material.pupil} />
    <Voxel position={[-side * 0.031, 0.008, 0.039]} size={[0.016, 0.016, 0.007]} material={material.eyeWhite} />
    <FaceQuad points={EYEBROW} position={[0, 0.09, 0.014]} material={material.hairShade} mirror={side} />
  </group>;
}

function HairBang({ position, tipOffset, material, tipMaterial }: { position: [number, number, number]; tipOffset: [number, number]; material: Material; tipMaterial: Material }) {
  return <group position={position}>
    <Voxel position={[0, -0.065, 0]} size={[0.16, 0.18, 0.13]} material={material} />
    <Voxel position={[tipOffset[0] * 0.55, -0.155, 0.008]} size={[0.11, 0.11, 0.11]} material={material} />
    <Voxel position={[tipOffset[0], tipOffset[1], 0.014]} size={[0.065, 0.075, 0.085]} material={tipMaterial} />
  </group>;
}

function SaiyanLeg({ side, material, legRef }: { side: -1 | 1; material: Record<string, Material>; legRef: React.RefObject<Group | null> }) {
  return <group ref={legRef} position={[side * 0.185, 0.88, 0]}>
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

export function SaiyanCharacter({ moving, airborne, remote = false }: { moving?: boolean; airborne?: boolean; remote?: boolean }) {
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
    const hairMap = pixelTexture(['#ffdb21', '#fff475', '#e5a408'], 'hair');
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
      hairLight: new MeshStandardMaterial({ color: '#fff475', roughness: 0.58, emissive: '#806000', emissiveIntensity: 0.4 }),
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
      <group ref={body} rotation={[0, Math.PI, 0]} scale={0.9}>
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

        <Voxel position={[0, 2.205, -0.015]} size={[0.68, 0.2, 0.58]} material={material.hair} />
        <Voxel position={[0, 2.09, -0.27]} size={[0.65, 0.34, 0.16]} material={material.hair} />
        <Voxel position={[-0.29, 2.095, 0.02]} size={[0.13, 0.28, 0.47]} material={material.hairShade} />
        <Voxel position={[0.29, 2.095, 0.02]} size={[0.13, 0.28, 0.47]} material={material.hair} />
        <HairBang position={[-0.25, 2.26, 0.295]} tipOffset={[0.035, -0.13]} material={material.hairShade} tipMaterial={material.hair} />
        <HairBang position={[-0.085, 2.26, 0.315]} tipOffset={[-0.025, -0.14]} material={material.hair} tipMaterial={material.hairLight} />
        <HairBang position={[0.085, 2.26, 0.315]} tipOffset={[0.025, -0.13]} material={material.hairLight} tipMaterial={material.hair} />
        <HairBang position={[0.25, 2.26, 0.295]} tipOffset={[-0.035, -0.14]} material={material.hair} tipMaterial={material.hairLight} />

        <SteppedSpike position={[-0.27, 2.21, -0.04]} width={0.35} depth={0.34} lean={[-0.11, -0.025]} steps={4} material={material.hairShade} highlight={material.hair} />
        <SteppedSpike position={[0.27, 2.21, -0.04]} width={0.35} depth={0.34} lean={[0.11, -0.025]} steps={4} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[-0.055, 2.26, -0.12]} width={0.34} depth={0.34} lean={[-0.025, -0.025]} steps={6} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[0.17, 2.25, -0.07]} width={0.31} depth={0.31} lean={[0.06, -0.01]} steps={5} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[-0.17, 2.23, 0.06]} width={0.26} depth={0.27} lean={[-0.05, 0.035]} steps={5} material={material.hair} highlight={material.hairLight} />
        <SteppedSpike position={[0.055, 2.24, 0.09]} width={0.24} depth={0.26} lean={[0.035, 0.025]} steps={5} material={material.hairLight} highlight={material.hair} />
        <SteppedSpike position={[0, 2.22, -0.28]} width={0.3} depth={0.28} lean={[0, -0.08]} steps={4} material={material.hairShade} highlight={material.hair} />
      </group>
    </group>
  );
}
