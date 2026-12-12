import { WorldPointLight } from './WorldLights';
import { Suspense, useLayoutEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Box3, Color, InstancedMesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, Vector3 } from 'three';
import type { Group } from 'three';
import { SkeletonUtils } from 'three-stdlib';
import { BlockKind } from '../game/voxel';
import type { Voxel } from '../game/voxel';
import { PixelPart } from './ItemModel';
import { blockGeometry, blockMaterials } from '../game/textures';
import redFireUrl from '../../assets/models/red-fire.glb';
import hunyuanFireUrl from '../../assets/models/hunyuan-fire.glb';
import { DecorationCulling } from './DecorationCulling';

const flameOrange = new MeshBasicMaterial({ color: '#ff9b28' });
const flameYellow = new MeshBasicMaterial({ color: '#ffe890' });
const wildfireOrange = new MeshBasicMaterial({ color: '#ef4925' });
const wildfireYellow = new MeshBasicMaterial({ color: '#ffb12b' });

export function BombModel() {
  return <mesh position={[0, 0.5, 0]} args={[blockGeometry, blockMaterials[BlockKind.Tnt]]} />;
}

type CandlePart = { position: [number, number, number]; size: [number, number, number]; color: string };
const candleParts: CandlePart[] = [
  { position: [0, 0.05, 0], size: [0.58, 0.1, 0.58], color: '#a9803d' },
  { position: [0, 0.14, 0], size: [0.42, 0.09, 0.42], color: '#d0a755' },
  { position: [0, 0.26, 0], size: [0.15, 0.18, 0.15], color: '#c2994e' },
  { position: [0.24, 0.25, 0], size: [0.08, 0.2, 0.1], color: '#c2994e' },
  { position: [0.18, 0.34, 0], size: [0.18, 0.07, 0.1], color: '#d0a755' },
  { position: [0, 0.58, 0], size: [0.25, 0.56, 0.25], color: '#f0dfad' },
  { position: [0, 0.875, 0], size: [0.27, 0.05, 0.27], color: '#fff0c9' },
  { position: [-0.132, 0.69, 0], size: [0.035, 0.23, 0.11], color: '#e4cc96' },
  { position: [0, 0.94, 0], size: [0.035, 0.1, 0.035], color: '#4a3829' },
];
const candleFlames: CandlePart[] = [
  { position: [0, 1.075, 0], size: [0.14, 0.2, 0.14], color: '#ff9b28' },
  { position: [0, 1.065, -0.075], size: [0.07, 0.13, 0.035], color: '#ffe890' },
  { position: [0, 1.205, 0], size: [0.06, 0.07, 0.06], color: '#ff9b28' },
];
const candleSolidMaterial = new MeshLambertMaterial({ color: '#ffffff' });
const candleFlameMaterial = new MeshBasicMaterial({ color: '#ffffff' });

export function CandleModel({ withLight = true }: { withLight?: boolean }) {
  return (
    <group>
      {candleParts.map((part, index) => <PixelPart key={index} position={part.position} size={part.size} color={part.color} />)}
      {candleFlames.map((part, index) => <mesh key={index} position={part.position} material={index === 1 ? flameYellow : flameOrange}><boxGeometry args={part.size} /></mesh>)}
      {withLight && <WorldPointLight position={[0, 1.08, 0]} color="#ffbd62" intensity={1.4} distance={8} decay={2} />}
    </group>
  );
}

function CandleInstances({ blocks }: { blocks: Voxel[] }) {
  const solid = useRef<InstancedMesh>(null);
  const flames = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    for (const [mesh, parts] of [[solid.current, candleParts], [flames.current, candleFlames]] as const) {
      if (!mesh) continue;
      const transform = new Object3D();
      const color = new Color();
      let index = 0;
      for (const block of blocks) for (const part of parts) {
        transform.position.set(block.x + part.position[0], block.y - 0.5 + part.position[1], block.z + part.position[2]);
        transform.scale.set(...part.size);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
        mesh.setColorAt(index, color.set(part.color));
        index += 1;
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [blocks]);
  if (blocks.length === 0) return null;
  return <>
    <instancedMesh ref={solid} args={[undefined, undefined, blocks.length * candleParts.length]} material={candleSolidMaterial}><boxGeometry /></instancedMesh>
    <instancedMesh ref={flames} args={[undefined, undefined, blocks.length * candleFlames.length]} material={candleFlameMaterial}><boxGeometry /></instancedMesh>
  </>;
}

function HeldRedFire({ withLight, url }: { withLight: boolean; url: string }) {
  const { scene } = useGLTF(url);
  const { model, center, minY, height } = useMemo(() => {
    const model = SkeletonUtils.clone(scene);
    const bounds = new Box3().setFromObject(model);
    const center = bounds.getCenter(new Vector3());
    return { model, center, minY: bounds.min.y, height: Math.max(0.01, bounds.max.y - bounds.min.y) };
  }, [scene]);
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const scale = Math.min(3, 1.2 + clock.elapsedTime / 20) / height;
    group.current.scale.set(scale, scale, scale);
  });
  return (
    <group ref={group} name="red-fire-held" scale={1.2 / height}>
      <primitive object={model} position={[-center.x, -minY, -center.z]} dispose={null} />
      {withLight && <WorldPointLight position={[0, 0.65, 0]} color="#ff632e" intensity={2.6} distance={13} decay={2} />}
    </group>
  );
}

export function CampfireModel({ destructive = false, withLight = true }: { destructive?: boolean; withLight?: boolean }) {
  const outerFlame = destructive ? wildfireOrange : flameOrange;
  const innerFlame = destructive ? wildfireYellow : flameYellow;
  const flamesRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!flamesRef.current) return;
    const scale = Math.min(3, 1.2 + clock.elapsedTime / 20);
    flamesRef.current.scale.set(scale, scale, scale);
  });
  const flames = (
    <group ref={flamesRef}>
      <mesh position={[0, 0.35, 0]} material={outerFlame}><boxGeometry args={[0.26, 0.38, 0.26]} /></mesh>
      <mesh position={[0, 0.42, -0.02]} material={innerFlame}><boxGeometry args={[0.13, 0.3, 0.13]} /></mesh>
      <mesh position={[0, 0.62, 0]} material={outerFlame}><boxGeometry args={[0.12, 0.16, 0.12]} /></mesh>
      {withLight && <WorldPointLight position={[0, 0.65, 0]} color={destructive ? '#ff632e' : '#ff9b45'} intensity={destructive ? 2.6 : 1.8} distance={destructive ? 13 : 9} decay={2} />}
    </group>
  );
  return <Suspense fallback={flames}><HeldRedFire withLight={withLight} url={destructive ? hunyuanFireUrl : redFireUrl} /></Suspense>;
}

export function SpecialBlocks({ kind, blocks }: { kind: BlockKind; blocks: Voxel[] }) {
  return (
    <DecorationCulling distance={60}>
      {kind === BlockKind.Candle ? <CandleInstances blocks={blocks} /> : blocks.map((block) => (
        <group key={`${block.x},${block.y},${block.z}`} position={[block.x, block.y - 0.5, block.z]}>
          <CampfireModel destructive={kind === BlockKind.Wildfire} />
        </group>
      ))}
    </DecorationCulling>
  );
}
