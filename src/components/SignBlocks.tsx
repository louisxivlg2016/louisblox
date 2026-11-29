import { useEffect, useMemo } from 'react';
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import { BlockKind, cleanSignTextSize, DEFAULT_SIGN_TEXT_SIZE } from '../game/voxel';
import type { Voxel } from '../game/voxel';
import { facingYaw } from '../game/extraBlocks';
import { wallMount } from '../game/wallMount';
import { PixelPart } from './ItemModel';
import { ParisStreetSignModel } from './ParisStreetSign';
import { DecorationCulling } from './DecorationCulling';

function createSignTexture(text: string, textSize: number) {
  const size = cleanSignTextSize(textSize);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#bb925b';
  context.fillRect(0, 0, 256, 160);
  context.fillStyle = '#a77d47';
  for (let y = 12; y < 160; y += 32) {
    for (let x = (y % 64) + 4; x < 256; x += 58) context.fillRect(x, y, 26, 3);
  }
  const maxChars = Math.max(4, Math.floor(400 / size));
  const lineHeight = size * 1.2;
  const maxLines = Math.max(1, Math.floor(150 / lineHeight));
  const lines = text.split('\n').flatMap((line) => {
    if (!line) return [''];
    const parts: string[] = [];
    for (let index = 0; index < line.length; index += maxChars) parts.push(line.slice(index, index + maxChars));
    return parts;
  }).slice(0, maxLines);
  context.fillStyle = '#30251c';
  context.font = `bold ${size}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  lines.forEach((line, index) => context.fillText(line, 128, 80 + (index - (lines.length - 1) / 2) * lineHeight, 244));
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const signTextures = new Map<string, { texture: CanvasTexture; references: number }>();

function useSignTexture(text: string, textSize: number) {
  const size = cleanSignTextSize(textSize);
  const key = `${size}:${text}`;
  const cached = useMemo(() => {
    const value = signTextures.get(key) ?? { texture: createSignTexture(text, size), references: 0 };
    value.references += 1;
    signTextures.set(key, value);
    return value;
  }, [key]);
  useEffect(() => () => {
    const current = signTextures.get(key);
    if (!current) return;
    current.references -= 1;
    if (current.references > 0) return;
    current.texture.dispose();
    signTextures.delete(key);
  }, [key]);
  return cached.texture;
}

export function SignModel({ text = '', textSize = DEFAULT_SIGN_TEXT_SIZE, wallMounted = false }: { text?: string; textSize?: number; wallMounted?: boolean }) {
  const texture = useSignTexture(text, textSize);
  return (
    <group>
      {!wallMounted && <PixelPart position={[0, -0.17, 0]} size={[0.13, 0.66, 0.13]} color="#765035" />}
      <PixelPart position={[0, 0.3, 0]} size={[1, 0.66, 0.12]} color="#bb925b" />
      <mesh name="sign-plaque" position={[0, 0.3, 0.066]}>
        <planeGeometry args={[0.96, 0.62]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function SignBlocks({ blocks, blockIndex }: { blocks: Voxel[]; blockIndex: ReadonlyMap<string, Voxel> }) {
  return <DecorationCulling distance={45}>{blocks.map((block) => {
    const mount = wallMount(blockIndex, block, facingYaw(block.facing));
    const scale = 0.6 * cleanSignTextSize(block.textSize) / DEFAULT_SIGN_TEXT_SIZE;
    return <group key={`${block.x},${block.y},${block.z}`} position={[block.x - Math.sin(mount.rotation) * mount.offset, block.y - 0.5, block.z - Math.cos(mount.rotation) * mount.offset]} rotation={[0, mount.rotation, 0]} scale={scale} userData={{ wallMounted: mount.mounted }}>{block.kind === BlockKind.ParisStreetSign ? <ParisStreetSignModel text={block.text} textSize={block.textSize} /> : <SignModel text={block.text ?? ''} textSize={block.textSize} wallMounted={mount.mounted} />}</group>;
  })}</DecorationCulling>;
}
