import { useEffect, useMemo } from 'react';
import { CanvasTexture, NearestFilter, SRGBColorSpace } from 'three';
import { PixelPart } from './ItemModel';
import { PARIS_STREET_SIGN_TEXT } from '../game/extraBlocks';
import { cleanSignTextSize, DEFAULT_SIGN_TEXT_SIZE } from '../game/voxel';

function createParisSignTexture(text: string, textSize: number) {
  const scale = cleanSignTextSize(textSize) / DEFAULT_SIGN_TEXT_SIZE;
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const district = (lines.length > 1 ? lines[0] : '4th arrondissement').toLocaleUpperCase('en-US');
  const street = (lines.length > 1 ? lines.slice(1).join(' ') : lines[0] || 'Peace Street').toLocaleUpperCase('en-US');
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 104;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#164a72';
  context.fillRect(0, 0, 256, 104);
  context.strokeStyle = '#eef4e9';
  context.lineWidth = 3;
  context.strokeRect(3, 3, 250, 98);
  context.strokeStyle = '#0a304e';
  context.lineWidth = 2;
  context.strokeRect(8, 8, 240, 88);
  context.fillStyle = '#123f63';
  context.fillRect(10, 10, 236, 23);
  context.fillStyle = '#f4f7ef';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `bold ${Math.min(23, 15 * scale)}px monospace`;
  context.fillText(district, 128, 22, 230);
  let size = Math.min(72, 27 * scale);
  context.font = `bold ${size}px monospace`;
  while (context.measureText(street).width > 232 && size > 11 * scale) {
    size -= 1;
    context.font = `bold ${size}px monospace`;
  }
  context.fillText(street, 128, 66, 232);
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const parisSignTextures = new Map<string, { texture: CanvasTexture; references: number }>();

function useParisSignTexture(text: string, textSize: number) {
  const size = cleanSignTextSize(textSize);
  const key = `${size}:${text}`;
  const cached = useMemo(() => {
    const value = parisSignTextures.get(key) ?? { texture: createParisSignTexture(text, size), references: 0 };
    value.references += 1;
    parisSignTextures.set(key, value);
    return value;
  }, [key]);
  useEffect(() => () => {
    const current = parisSignTextures.get(key);
    if (!current) return;
    current.references -= 1;
    if (current.references > 0) return;
    current.texture.dispose();
    parisSignTextures.delete(key);
  }, [key]);
  return cached.texture;
}

export function ParisStreetSignModel({ text = PARIS_STREET_SIGN_TEXT, textSize = DEFAULT_SIGN_TEXT_SIZE, held = false }: { text?: string; textSize?: number; held?: boolean }) {
  const texture = useParisSignTexture(text, textSize);
  return (
    <group name="paris-street-sign" scale={held ? 0.65 : 1}>
      <PixelPart position={[0, 0.5, 0]} size={[1, 0.7, 0.06]} color="#183e32" />
      <mesh name="paris-street-plaque" position={[0, 0.5, 0.033]}>
        <planeGeometry args={[0.96, 0.66]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}
