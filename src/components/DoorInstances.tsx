import { EXTRA_BLOCK_META, facingYaw, isMetalTrapdoor, isSmallTrapdoor, isTrapdoor } from '../game/extraBlocks';
import type { ExtraBlockKind } from '../game/extraBlocks';
import type { Voxel } from '../game/voxel';
import { wallMount } from '../game/wallMount';
import { PixelPart } from './ItemModel';

export function DoorInstances({ blocks, blockIndex }: { blocks: Voxel[]; blockIndex?: ReadonlyMap<string, Voxel> }) {
  return (
    <>
      {blocks.map((block) => {
        const trapdoor = isTrapdoor(block.kind);
        const color = EXTRA_BLOCK_META[block.kind as ExtraBlockKind].color;
        const facing = trapdoor ? -facingYaw(block.facing) : facingYaw(block.facing);
        if (trapdoor) {
          const small = isSmallTrapdoor(block.kind);
          const handleColor = isMetalTrapdoor(block.kind) ? '#e3e9ec' : '#d8b85c';
          let mount = blockIndex ? wallMount(blockIndex, block, facing) : { rotation: facing, offset: 0, mounted: false };
          if (blockIndex && !mount.mounted) for (const rotation of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
            const candidate = wallMount(blockIndex, block, rotation);
            if (!candidate.mounted) continue;
            mount = candidate;
            break;
          }
          const offset = small && mount.mounted ? 0.25 : 0;
          const openAngle = (mount.mounted ? !block.open : block.open) ? Math.PI / 2 : 0;
          return (
            <group key={`${block.x},${block.y},${block.z}`} position={[block.x + Math.sin(mount.rotation) * offset, small ? block.y : block.y - 0.42, block.z + Math.cos(mount.rotation) * offset]} rotation={[0, mount.rotation, 0]} scale={small ? 0.5 : 1} userData={{ wallMounted: mount.mounted }}>
              <group position={[0, 0, 0.43]} rotation={[openAngle, 0, 0]}>
                <group position={[0, 0, -0.43]}>
                  <PixelPart position={[0, 0, 0]} size={[0.92, 0.14, 0.92]} color={color} />
                  <PixelPart position={[0, 0.08, -0.26]} size={[0.62, 0.035, 0.6]} color={color} />
                  <PixelPart position={[0, 0.08, 0.26]} size={[0.62, 0.035, 0.6]} color={color} />
                  <PixelPart position={[0.28, 0.11, -0.26]} size={[0.1, 0.1, 0.1]} color={handleColor} />
                  <PixelPart position={[0.28, -0.11, -0.26]} size={[0.1, 0.1, 0.1]} color={handleColor} />
                </group>
              </group>
            </group>
          );
        }
        return (
          <group key={`${block.x},${block.y},${block.z}`} position={[block.x, block.y + 0.49, block.z]} rotation={[0, facing, 0]}>
            <group position={[-0.47, 0, 0]} rotation={[0, block.open ? -Math.PI / 2 : 0, 0]}>
              <group position={[0.47, 0, 0]}>
                <PixelPart position={[0, 0, 0]} size={[1, 1.96, 0.14]} color={color} />
                <PixelPart position={[0, 0.45, -0.08]} size={[0.6, 0.49, 0.035]} color={color} />
                <PixelPart position={[0, -0.36, -0.08]} size={[0.6, 0.49, 0.035]} color={color} />
                <PixelPart position={[0, 0.45, 0.08]} size={[0.6, 0.49, 0.035]} color={color} />
                <PixelPart position={[0, -0.36, 0.08]} size={[0.6, 0.49, 0.035]} color={color} />
                <PixelPart position={[0.3, -0.04, -0.13]} size={[0.1, 0.12, 0.1]} color="#d8b85c" />
                <PixelPart position={[0.3, -0.04, 0.13]} size={[0.1, 0.12, 0.1]} color="#d8b85c" />
              </group>
            </group>
          </group>
        );
      })}
    </>
  );
}
