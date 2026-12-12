import { WorldPointLight } from './WorldLights';
import { Suspense } from 'react';
import { MeshBasicMaterial } from 'three';
import { BlockKind, voxelKey } from '../game/voxel';
import type { Voxel } from '../game/voxel';
import { PixelPart } from './ItemModel';
import { NormalStreetLampModel, ParisStreetLampModel } from './StreetLights';
import { EXTRA_BLOCK_META, facingYaw, isBed, isCeilingLight, isRail, isTrafficSign } from '../game/extraBlocks';
import { TrafficSignModel } from './TrafficSigns';
import { DecorationCulling } from './DecorationCulling';
import { wallMount } from '../game/wallMount';
import { ParisStreetSignModel } from './ParisStreetSign';
import { ChestGlb, FurnaceGlb } from './StorageModels';

const lanternGlow = new MeshBasicMaterial({ color: '#ffd47a' });
const modernLightGlow = new MeshBasicMaterial({ color: '#e6f8ff' });
const radioScreenGlow = new MeshBasicMaterial({ color: '#66e6dc' });

export function FurnaceModel({ variant = 0 }: { variant?: number }) {
  return <Suspense fallback={null}><FurnaceGlb variant={variant} /></Suspense>;
}

export function ChestModel({ variant = 0 }: { variant?: number }) {
  return <Suspense fallback={null}><ChestGlb variant={variant} /></Suspense>;
}

export function LadderModel() {
  return (
    <group>
      <PixelPart position={[-0.33, 0.48, -0.43]} size={[0.11, 0.96, 0.11]} color="#876039" />
      <PixelPart position={[0.33, 0.48, -0.43]} size={[0.11, 0.96, 0.11]} color="#876039" />
      {[0.14, 0.4, 0.66, 0.9].map((y) => <PixelPart key={y} position={[0, y, -0.43]} size={[0.72, 0.09, 0.1]} color="#b18a50" />)}
    </group>
  );
}

export function RailModel() {
  return (
    <group>
      {[-0.36, -0.12, 0.12, 0.36].map((z) => <PixelPart key={z} position={[0, 0.05, z]} size={[0.88, 0.08, 0.16]} color="#674b32" />)}
      <PixelPart position={[-0.24, 0.13, 0]} size={[0.08, 0.1, 0.94]} color="#a4afb7" />
      <PixelPart position={[0.24, 0.13, 0]} size={[0.08, 0.1, 0.94]} color="#a4afb7" />
    </group>
  );
}

export function BedModel({ kind }: { kind: BlockKind }) {
  const color = EXTRA_BLOCK_META[kind as keyof typeof EXTRA_BLOCK_META].color;
  return (
    <group scale={[1.12, 1, 1.35]}>
      <PixelPart position={[0, 0.14, 0]} size={[0.94, 0.22, 1.65]} color="#765035" />
      <PixelPart position={[0, 0.34, 0]} size={[0.88, 0.22, 1.55]} color="#e8e5d7" />
      <PixelPart position={[0, 0.51, 0.48]} size={[0.72, 0.14, 0.42]} color="#f7f4e8" />
      <PixelPart position={[0, 0.49, -0.28]} size={[0.9, 0.12, 0.94]} color={color} />
      <PixelPart position={[0, 0.57, 0.12]} size={[0.9, 0.08, 0.18]} color={color} />
      <PixelPart position={[-0.37, 0.06, -0.64]} size={[0.13, 0.13, 0.13]} color="#543a29" />
      <PixelPart position={[0.37, 0.06, -0.64]} size={[0.13, 0.13, 0.13]} color="#543a29" />
      <PixelPart position={[-0.37, 0.06, 0.64]} size={[0.13, 0.13, 0.13]} color="#543a29" />
      <PixelPart position={[0.37, 0.06, 0.64]} size={[0.13, 0.13, 0.13]} color="#543a29" />
    </group>
  );
}

export function TrafficLightModel() {
  return (
    <group name="traffic-light" scale={1.25}>
      <PixelPart position={[0, 0.05, 0]} size={[0.52, 0.1, 0.52]} color="#505961" />
      <group name="traffic-light-pole" position={[0, 0.95, 0]}>
        <PixelPart position={[0, 0, 0]} size={[0.14, 1.8, 0.14]} color="#75818a" />
      </group>
      <group position={[0, 0.6, 0]}>
        <PixelPart position={[0, 1.49, 0]} size={[0.46, 0.94, 0.36]} color="#272d32" />
        <PixelPart position={[0, 1.49, -0.19]} size={[0.38, 0.84, 0.035]} color="#151a1e" />
        {[[1.75, '#ff3028'], [1.49, '#76621b'], [1.23, '#194b29']].map(([y, color], index) => (
          <group key={y}>
            <PixelPart position={[0, Number(y) + 0.12, -0.23]} size={[0.31, 0.06, 0.14]} color="#111619" />
            {index === 0 ? (
              <mesh name="traffic-red-light" position={[0, Number(y), -0.225]}>
                <boxGeometry args={[0.23, 0.23, 0.06]} />
                <meshBasicMaterial color={color} />
              </mesh>
            ) : <PixelPart position={[0, Number(y), -0.225]} size={[0.23, 0.23, 0.06]} color={color as string} />}
          </group>
        ))}
        <PixelPart position={[0, 1.02, -0.12]} size={[0.18, 0.22, 0.1]} color="#c4a934" />
      </group>
    </group>
  );
}

export function LanternModel({ withLight = true, floor = false }: { withLight?: boolean; floor?: boolean }) {
  return (
    <group name="ceiling-lantern">
      {!floor && <PixelPart position={[0, 0.87, 0]} size={[0.08, 0.26, 0.08]} color="#4b4640" />}
      {!floor && <PixelPart position={[0, 0.73, 0]} size={[0.54, 0.08, 0.54]} color="#62594b" />}
      <PixelPart position={[0, 0.67, 0]} size={[0.44, 0.07, 0.44]} color="#3f3c37" />
      <mesh name="lantern-glow" position={[0, 0.42, 0]} material={lanternGlow}>
        <boxGeometry args={[0.34, 0.43, 0.34]} />
      </mesh>
      {[-0.22, 0.22].flatMap((x) => [-0.22, 0.22].map((z) => (
        <PixelPart key={`${x},${z}`} position={[x, 0.42, z]} size={[0.06, 0.49, 0.06]} color="#393a37" />
      )))}
      <PixelPart position={[0, 0.17, 0]} size={[0.54, 0.09, 0.54]} color="#62594b" />
      <PixelPart position={[0, 0.1, 0]} size={[0.38, 0.06, 0.38]} color="#3f3c37" />
      {withLight && <WorldPointLight name="lantern-light" position={[0, 0.4, 0]} color="#ffc56e" intensity={2.4} distance={12} decay={2} />}
    </group>
  );
}

export function ModernCeilingLightModel({ withLight = true }: { withLight?: boolean }) {
  return (
    <group name="modern-ceiling-light">
      <PixelPart position={[0, 0.96, 0]} size={[0.9, 0.08, 0.9]} color="#c7d1d8" />
      <PixelPart position={[0, 0.905, 0]} size={[0.8, 0.05, 0.8]} color="#f0f4f5" />
      <mesh name="modern-ceiling-light-panel" position={[0, 0.87, 0]} material={modernLightGlow}>
        <boxGeometry args={[0.68, 0.035, 0.68]} />
      </mesh>
      {withLight && <WorldPointLight name="modern-ceiling-light-source" position={[0, 0.68, 0]} color="#dff5ff" intensity={3} distance={14} decay={2} />}
    </group>
  );
}

export function RadioModel({ withLight = true }: { withLight?: boolean }) {
  return (
    <group name="radio-block">
      <PixelPart position={[0, 0.32, 0]} size={[0.94, 0.58, 0.54]} color="#70452e" />
      <PixelPart position={[0, 0.63, 0]} size={[0.98, 0.08, 0.58]} color="#d2a04e" />
      <PixelPart position={[0, 0.08, 0]} size={[0.98, 0.08, 0.58]} color="#3d2c28" />
      {[-0.29, 0.29].map((x) => (
        <group key={x} name="radio-speaker" position={[x, 0.3, -0.285]}>
          <PixelPart position={[0, 0, 0]} size={[0.3, 0.36, 0.055]} color="#25272c" />
          <PixelPart position={[0, 0, -0.032]} size={[0.21, 0.25, 0.035]} color="#59636b" />
          <PixelPart position={[0, 0, -0.055]} size={[0.1, 0.12, 0.025]} color="#171c22" />
        </group>
      ))}
      <PixelPart position={[0, 0.44, -0.29]} size={[0.25, 0.17, 0.045]} color="#17282d" />
      <mesh name="radio-screen" position={[0, 0.44, -0.318]} material={radioScreenGlow}><boxGeometry args={[0.2, 0.11, 0.018]} /></mesh>
      <PixelPart position={[0, 0.2, -0.3]} size={[0.22, 0.055, 0.04]} color="#d9b65c" />
      {[-0.07, 0, 0.07].map((x) => <PixelPart key={x} position={[x, 0.13, -0.305]} size={[0.035, 0.045, 0.035]} color={x === 0 ? '#d85a45' : '#d8d2b8'} />)}
      <PixelPart position={[0.34, 0.89, 0.05]} size={[0.045, 0.55, 0.045]} color="#c5ccd0" rotation={[0, 0, -0.28]} />
      <PixelPart position={[0.43, 1.15, 0.05]} size={[0.07, 0.07, 0.07]} color="#e4bd58" />
      {withLight && <WorldPointLight name="radio-screen-light" position={[0, 0.44, -0.42]} color="#66e6dc" intensity={0.45} distance={2.5} decay={2} />}
    </group>
  );
}

function ProtectionBlockModel() {
  return <group>
    <PixelPart position={[0, 0.5, 0]} size={[0.94, 0.94, 0.94]} color="#294d72" />
    {[-0.49, 0.49].map((z) => <group key={z}>
      <PixelPart position={[0, 0.62, z]} size={[0.5, 0.42, 0.04]} color="#e3bd32" />
      <PixelPart position={[0, 0.36, z]} size={[0.32, 0.16, 0.04]} color="#e3bd32" />
      <PixelPart position={[0, 0.59, z * 1.03]} size={[0.16, 0.2, 0.025]} color="#e8f4ff" />
    </group>)}
  </group>;
}

export function UtilityBlockModel({ kind, withLight = true, held = false, wallMounted = false, floor = false, variant = 0 }: { kind: BlockKind; withLight?: boolean; held?: boolean; wallMounted?: boolean; floor?: boolean; variant?: number }) {
  if (kind === BlockKind.ProtectionBlock) return <ProtectionBlockModel />;
  if (kind === BlockKind.SafeChest) return <ChestModel variant={1} />;
  if (kind === BlockKind.KitchenFurnace) return <FurnaceModel variant={1} />;
  return kind === BlockKind.Radio ? <RadioModel withLight={withLight} /> : kind === BlockKind.Lantern ? <LanternModel withLight={withLight} floor={floor} /> : kind === BlockKind.ModernCeilingLight ? <ModernCeilingLightModel withLight={withLight} /> : kind === BlockKind.ParisStreetSign ? <ParisStreetSignModel held={held} /> : isTrafficSign(kind) ? <Suspense fallback={null}><TrafficSignModel kind={kind} held={held} wallMounted={wallMounted} /></Suspense> : kind === BlockKind.ParisStreetLamp ? <ParisStreetLampModel lit={withLight} /> : kind === BlockKind.StreetLamp ? <NormalStreetLampModel lit={withLight} /> : kind === BlockKind.TrafficLight ? <TrafficLightModel /> : kind === BlockKind.Furnace ? <FurnaceModel variant={variant} /> : kind === BlockKind.Chest ? <ChestModel variant={variant} /> : isRail(kind) ? <RailModel /> : isBed(kind) ? <BedModel kind={kind} /> : <LadderModel />;
}

export function UtilityBlocks({ blocks, blockIndex }: { blocks: Voxel[]; blockIndex: ReadonlyMap<string, Voxel> }) {
  let lightCount = 0;
  return <DecorationCulling distance={45}>{blocks.map((block) => {
    const rail = isRail(block.kind);
    const oriented = block.kind === BlockKind.Ladder || block.kind === BlockKind.Radio || block.kind === BlockKind.TrafficLight || isTrafficSign(block.kind) || isBed(block.kind) || rail;
    const rotation = rail
      ? block.facing === 'east' || block.facing === 'west' ? Math.PI / 2 : 0
      : block.kind === BlockKind.Radio ? facingYaw(block.facing) + Math.PI
      : oriented ? facingYaw(block.facing) : 0;
    const mount = isTrafficSign(block.kind) ? wallMount(blockIndex, block, rotation) : { rotation, offset: 0, mounted: false };
    const floor = block.kind === BlockKind.Lantern && blockIndex.has(voxelKey(block.x, block.y - 1, block.z));
    const lamp = isCeilingLight(block.kind) || block.kind === BlockKind.StreetLamp || block.kind === BlockKind.ParisStreetLamp;
    const withLight = lamp && lightCount++ < 1;
    return <group key={`${block.x},${block.y},${block.z}`} position={[block.x - Math.sin(mount.rotation) * mount.offset, block.y - 0.5, block.z - Math.cos(mount.rotation) * mount.offset]} rotation={[0, mount.rotation, 0]} scale={isTrafficSign(block.kind) ? 0.6 : 1} userData={{ wallMounted: mount.mounted }}><UtilityBlockModel kind={block.kind} withLight={withLight} wallMounted={mount.mounted} floor={floor} variant={block.kind === BlockKind.Furnace ? Math.abs(block.x + block.y + block.z) % 3 : block.kind === BlockKind.Chest ? Math.abs(block.x + block.y + block.z) % 2 : 0} /></group>;
  })}</DecorationCulling>;
}
