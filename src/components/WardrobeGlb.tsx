import { Suspense, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, CanvasTexture, Color, Mesh, NearestFilter, SRGBColorSpace, Vector3 } from 'three';
import type { OutfitKind, WigKind } from '../game/outfits';
import type { CharacterAppearance } from '../game/appearance';
import wigLouis14Url from '../../assets/models/wig-louis14-v2.glb';
import wigLouis15Url from '../../assets/models/wig-louis15-v2.glb';
import kingUrl from '../../assets/models/costume-king-v2.glb';
import militaryUrl from '../../assets/models/costume-military-v2.glb';
import knightUrl from '../../assets/models/costume-knight-v2.glb';
import explorerUrl from '../../assets/models/costume-explorer-v2.glb';
import princessUrl from '../../assets/models/costume-princess-v2.glb';
import louis14Url from '../../assets/models/costume-louis14-v2.glb';
import louis15Url from '../../assets/models/costume-louis15-v2.glb';
import capeKingUrl from '../../assets/models/cape-king.glb';
import capeLouis14Url from '../../assets/models/cape-louis14.glb';

const wigModels: Record<WigKind, string> = { louis14: wigLouis14Url, louis15: wigLouis15Url };
const costumeModels: Partial<Record<OutfitKind, string>> = { king: kingUrl, military: militaryUrl, knight: knightUrl, explorer: explorerUrl, princess: princessUrl, louis14: louis14Url, louis15: louis15Url };

function colorWigMaterial(source: import('three').MeshStandardMaterial & { map?: import('three').Texture | null }, appearance: CharacterAppearance) {
  const material = source.clone();
  const image = material.map?.image as { width?: number; height?: number } | undefined;
  if (!material.map || !image?.width || !image.height) {
    material.color.set(appearance.hairColor);
    return material;
  }
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(material.map.image as CanvasImageSource, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const hair = new Color(appearance.hairColor).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  for (let index = 0; index < pixels.data.length; index += 4) {
    const brightness = (pixels.data[index] * 0.2126 + pixels.data[index + 1] * 0.7152 + pixels.data[index + 2] * 0.0722) / 255;
    const factor = 0.55 + brightness * 0.75;
    pixels.data[index] = Math.min(255, hair.r * 255 * factor);
    pixels.data[index + 1] = Math.min(255, hair.g * 255 * factor);
    pixels.data[index + 2] = Math.min(255, hair.b * 255 * factor);
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = material.map.colorSpace;
  texture.wrapS = material.map.wrapS;
  texture.wrapT = material.map.wrapT;
  texture.flipY = material.map.flipY;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  material.map = texture;
  material.needsUpdate = true;
  return material;
}

export function hasWardrobeModel(kind: OutfitKind) {
  return costumeModels[kind] !== undefined;
}

function Model({ url, width, height, depth, centerY, centerZ = 0, rotationY = Math.PI, tint = null, tintStrength = 0.65, appearance }: { url: string; width: number; height: number; depth: number; centerY: number; centerZ?: number; rotationY?: number; tint?: string | null; tintStrength?: number; appearance?: CharacterAppearance }) {
  const { scene } = useGLTF(url);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.name = 'wardrobe-model';
    const bounds = new Box3().setFromObject(clone);
    clone.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.material = Array.isArray(object.material)
        ? object.material.map((material) => appearance ? colorWigMaterial(material, appearance) : material.clone())
        : appearance ? colorWigMaterial(object.material, appearance) : object.material.clone();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (tint) material.color.lerp(new Color(tint), tintStrength);
        if (!material.map) continue;
        material.map.magFilter = NearestFilter;
        material.map.minFilter = NearestFilter;
        material.map.generateMipmaps = false;
        material.map.needsUpdate = true;
      }
    });
    clone.rotation.y = rotationY;
    const box = bounds;
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    clone.scale.set(width / Math.max(size.x, 0.001), height / Math.max(size.y, 0.001), depth / Math.max(size.z, 0.001));
    clone.position.set(-center.x * clone.scale.x, centerY - center.y * clone.scale.y, centerZ - center.z * clone.scale.z);
    return clone;
  }, [url, width, height, depth, centerY, centerZ, rotationY, tint, tintStrength, appearance]);
  return <primitive object={model} />;
}

export function WigGlb({ kind, appearance }: { kind: WigKind; appearance?: CharacterAppearance }) {
  const large = kind === 'louis14';
  return (
    <Suspense fallback={null}>
      <Model url={wigModels[kind]} rotationY={large ? Math.PI : 0} width={large ? 0.74 : 0.68} height={large ? 0.62 : 0.42} depth={large ? 0.7 : 0.66} centerY={large ? 1.5 : 1.45} centerZ={large ? -0.14 : -0.1} appearance={appearance} />
    </Suspense>
  );
}

export function CostumeGlb({ kind, color = null }: { kind: OutfitKind; color?: string | null }) {
  const url = costumeModels[kind];
  if (!url) return null;
  const shoulders = kind === 'knight' || kind === 'princess';
  return (
    <Suspense fallback={null}>
      <Model url={url} width={shoulders ? 0.94 : 0.7} height={shoulders ? 0.42 : 0.82} depth={0.44} centerY={shoulders ? 1.36 : 1.08} tint={color} />
    </Suspense>
  );
}

export function CapeGlb({ kind, color }: { kind: 'king' | 'louis14'; color: string }) {
  return (
    <Suspense fallback={null}>
      <Model url={kind === 'king' ? capeKingUrl : capeLouis14Url} width={0.74} height={1.06} depth={0.18} centerY={-0.44} tint={color} />
    </Suspense>
  );
}
