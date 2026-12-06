import { Suspense, useEffect, useMemo, useRef } from 'react';
import { createPortal, useFrame, useThree } from '@react-three/fiber';
import type { Group, Texture } from 'three';
import { appearanceSkinColor } from '../game/appearance';
import { OUTFITS } from '../game/outfits';
import type { SelectedKind } from '../game/items';
import { useEatingStore } from '../game/eating';
import { CanvasTexture, Color, NearestFilter, SRGBColorSpace } from 'three';
import { useCharacterStore } from '../game/characterStore';
import type { MeshLambertMaterial } from 'three';
import { getItemMeta } from '../game/items';
import { useGameStore } from '../game/store';
import { blockGeometry, blockMaterials } from '../game/textures';
import { BlockKind } from '../game/voxel';
import { ItemModel, isWeaponItem, itemGripOffset } from './ItemModel';
import { BombModel, CandleModel, CampfireModel } from './SpecialBlocks';
import { UtilityBlockModel } from './UtilityBlocks';
import { isCarpet, isPainting, isSlab, isStair, isUtilityBlock, slabSource, stairSource } from '../game/extraBlocks';
import { StairModel } from './StairModel';
import { SlabModel } from './SlabModel';
import { PaintingModel } from './PaintingBlocks';
import { FirstPersonArmGlb } from './FullCharacterGlb';

function createSkinTexture(base: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 8;
  canvas.height = 8;
  const context = canvas.getContext('2d')!;
  const color = new Color(base);
  const colors = [color.getStyle(), color.clone().offsetHSL(0, 0, 0.04).getStyle(), color.clone().offsetHSL(0, 0, -0.04).getStyle(), color.clone().offsetHSL(0, 0, 0.08).getStyle()];
  for (let x = 0; x < 8; x += 1) {
    for (let y = 0; y < 8; y += 1) {
      context.fillStyle = colors[(x * 3 + y * 5) % colors.length];
      context.fillRect(x, y, 1, 1);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function SleevedArm({ x, skinTexture, clothingTexture, sleeveLength }: { x: number; skinTexture: Texture; clothingTexture: Texture; sleeveLength: number }) {
  const skinLength = 0.52 - sleeveLength;
  return <group position={[x, -0.45, -0.72]} rotation={[-0.35, x * 0.2, x * 0.5]}>
    <mesh position={[0, -0.26 + sleeveLength / 2, 0]} renderOrder={10} frustumCulled={false}>
      <boxGeometry args={[0.2, sleeveLength, 0.2]} />
      <meshLambertMaterial map={clothingTexture} depthTest={false} depthWrite={false} fog={false} transparent opacity={1} />
    </mesh>
    <mesh position={[0, 0.26 - skinLength / 2, 0]} renderOrder={10} frustumCulled={false}>
      <boxGeometry args={[0.2, skinLength, 0.2]} />
      <meshLambertMaterial map={skinTexture} depthTest={false} depthWrite={false} fog={false} transparent opacity={1} />
    </mesh>
  </group>;
}

function EatingHand({ kind, startedAt }: { kind: Exclude<SelectedKind, number>; startedAt: number }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    if (!group.current) return;
    const progress = Math.min(1, (performance.now() - startedAt) / 850);
    const bite = Math.sin(progress * Math.PI);
    group.current.position.set(0.36 - bite * 0.34, -0.3 + bite * 0.2, -0.78 + bite * 0.33);
    group.current.rotation.set(-bite * 0.75, 0.15, bite * 0.2);
  });
  return <group ref={group} name="eating-animation" scale={0.65}><ItemModel kind={kind} held /></group>;
}

export function Hands() {
  const camera = useThree((state) => state.camera);
  const scene = useThree((state) => state.scene);
  const selected = useGameStore((state) => state.selected);
  const eating = useEatingStore((state) => state.eating);
  const cameraMode = useGameStore((state) => state.cameraMode);
  const riding = useGameStore((state) => state.riding);
  const sleeping = useGameStore((state) => state.sleepProgress !== null);
  const equippedArmor = useGameStore((state) => state.equippedArmor);
  const shopOpen = useGameStore((state) => state.shopOpen);
  const appearance = useCharacterStore((state) => state.appearance);
  const character = useCharacterStore((state) => state.character);
  const outfit = useCharacterStore((state) => state.outfit);
  const skinColor = appearanceSkinColor(appearance, character);
  const clothingColor = equippedArmor ? getItemMeta(`armor_${equippedArmor}`).color : appearance.clothingColor ?? (outfit === 'default' && character === 'girl' ? '#625887' : OUTFITS()[outfit].body);
  const skinTexture = useMemo(() => createSkinTexture(skinColor), [skinColor]);
  const clothingTexture = useMemo(() => createSkinTexture(clothingColor), [clothingColor]);
  useEffect(() => () => {
    skinTexture.dispose();
    clothingTexture.dispose();
  }, [skinTexture, clothingTexture]);
  const selectedBlock = typeof selected === 'number' ? isStair(selected) ? stairSource(selected) as BlockKind : isSlab(selected) ? slabSource(selected) as BlockKind : selected : BlockKind.Grass;
  const heldMaterials = useMemo(() => blockMaterials[selectedBlock].map((material) => {
    const clone = material.clone() as MeshLambertMaterial;
    clone.fog = false;
    clone.transparent = true;
    clone.opacity = 1;
    clone.depthTest = false;
    clone.depthWrite = false;
    return clone;
  }), [selectedBlock]);
  useEffect(() => {
    scene.add(camera);
    return () => { scene.remove(camera); };
  }, [camera, scene]);
  useEffect(() => () => heldMaterials.forEach((material) => material.dispose()), [heldMaterials]);

  if (shopOpen || cameraMode !== 'first' || sleeping || riding !== null) return null;
  return createPortal(
    <>
      <group visible={!eating}>
      {(['left', 'right'] as const).map((side, index) => <Suspense key={side} fallback={<SleevedArm x={index === 0 ? -0.43 : 0.42} skinTexture={skinTexture} clothingTexture={clothingTexture} sleeveLength={outfit === 'footballer' ? 0.16 : 0.28} />}><FirstPersonArmGlb outfit={outfit === 'default' ? character === 'girl' ? 'classic-girl' : 'classic-boy' : outfit} side={side} appearance={appearance} /></Suspense>)}
      {typeof selected === 'number' ? (
        selected === BlockKind.Tnt || selected === BlockKind.Candle || selected === BlockKind.Campfire || selected === BlockKind.Wildfire ? (
          <group position={[0.46, -0.3, -1.04]} rotation={[0.08, 0.15, 0]} scale={0.32}>
            {selected === BlockKind.Tnt ? <BombModel /> : selected === BlockKind.Candle ? <CandleModel /> : <CampfireModel destructive={selected === BlockKind.Wildfire} />}
          </group>
        ) : isUtilityBlock(selected) ? (
          <group position={[0.46, -0.3, -1]} scale={0.32}><UtilityBlockModel kind={selected} withLight={false} held /></group>
        ) : isPainting(selected) ? (
          <group position={[0.46, -0.3, -1]} rotation={[0.08, 0.15, 0]} scale={0.42}><PaintingModel kind={selected} /></group>
        ) : isStair(selected) ? (
          <group position={[0.46, -0.28, -0.86]} rotation={[0.2, 0.55, 0.05]} scale={0.32}><StairModel kind={selected} materials={heldMaterials} renderOrder={11} followPlayer /></group>
        ) : isSlab(selected) ? (
          <group position={[0.46, -0.28, -0.86]} rotation={[0.2, 0.55, 0.05]} scale={0.32}><SlabModel kind={selected} materials={heldMaterials} followPlayer /></group>
        ) : isCarpet(selected) ? (
          <mesh args={[blockGeometry, heldMaterials]} position={[0.46, -0.28, -0.86]} rotation={[0.2, 0.55, 0.05]} scale={[0.32, 0.025, 0.32]} renderOrder={11} frustumCulled={false} />
        ) : (
          <mesh args={[blockGeometry, heldMaterials]} position={[0.46, -0.28, -0.86]} rotation={[0.2, 0.55, 0.05]} scale={0.16} renderOrder={11} frustumCulled={false} />
        )
      ) : (
        <group name="held-item" position={isWeaponItem(selected) ? [0.36, -0.58 - itemGripOffset(selected) * (getItemMeta(selected).category === 'vehicle' ? 0.1972 : 0.754) + (getItemMeta(selected).category === 'sword' ? 0.08 : -0.2), -0.78] : [0.46, -0.3, -1.02]} rotation={[0.08, 0.15, 0]} scale={getItemMeta(selected).category === 'vehicle' ? 0.34 : 1.3}>
          <ItemModel kind={selected} held />
        </group>
      )}
      </group>
      {eating && <EatingHand kind={eating.kind} startedAt={eating.startedAt} />}
    </>,
    camera,
  );
}
