import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPortal, useFrame } from '@react-three/fiber';
import { Box3, BufferGeometry, Float32BufferAttribute, Group, Mesh, Vector3 } from 'three';
import { hideCharacterHair } from '../game/characterAppearance';
import type { Material, Object3D } from 'three';
import { animateCharacterRig, createCharacterRig } from '../game/characterRig';
import type { Ref, ReactNode } from 'react';
import { type OutfitKind, type WigSelection } from '../game/outfits';
import { world } from '../game/world';
import { useEatingStore } from '../game/eating';
import { Player, PlayerMount, PlayerState, PlayerVelocity } from '../game/traits';
import { canWalkInVehicle } from '../game/vehicleTypes';
import { fullCharacterHeights } from '../game/fullCharacters';
import type { EmoteKind } from '../game/emotes';
import type { CharacterAppearance } from '../game/appearance';
import kingUrl from '../../assets/models/full-king.glb';
import militaryUrl from '../../assets/models/full-military.glb';
import knightUrl from '../../assets/models/full-knight.glb';
import explorerUrl from '../../assets/models/full-explorer.glb';
import princessUrl from '../../assets/models/full-princess.glb';
import louis14Url from '../../assets/models/full-louis14.glb';
import louis15Url from '../../assets/models/full-louis15.glb';
import pirateUrl from '../../assets/models/full-pirate.glb';
import corsairUrl from '../../assets/models/full-corsair.glb';
import firefighterUrl from '../../assets/models/full-firefighter.glb';
import policeUrl from '../../assets/models/full-police.glb';
import soldierUrl from '../../assets/models/full-soldier.glb';
import classicGirlUrl from '../../assets/models/full-classic-girl.glb';
import classicBoyUrl from '../../assets/models/full-classic-boy.glb';
import traderUrl from '../../assets/models/full-trader.glb';
import footballerUrl from '../../assets/models/full-footballer.glb';
import workerUrl from '../../assets/models/full-worker.glb';
import minerUrl from '../../assets/models/full-miner.glb';
import thiefUrl from '../../assets/models/full-thief.glb';
import diverUrl from '../../assets/models/full-diver.glb';
import deliveryUrl from '../../assets/models/full-delivery.glb';
import vegetaUrl from '../../assets/models/full-vegeta.glb';
import gokuUrl from '../../assets/models/full-goku.glb';
import roseUrl from '../../assets/models/full-rose.glb';
import saiyanUrl from '../../assets/models/full-saiyan.glb';
import { PoliceSunglasses } from './PoliceSunglasses';
import { PixelPart } from './ItemModel';
import { createHeadIdle } from '../game/headIdle';
import { appearanceHairColor, appearanceSkinColor } from '../game/appearance';

export type FullCharacterModel = Exclude<OutfitKind, 'default'> | 'classic-girl' | 'classic-boy';
const models: Partial<Record<FullCharacterModel, string>> = { king: kingUrl, military: militaryUrl, knight: knightUrl, explorer: explorerUrl, princess: princessUrl, louis14: louis14Url, louis15: louis15Url, pirate: pirateUrl, corsair: corsairUrl, footballer: footballerUrl, worker: workerUrl, miner: minerUrl, thief: thiefUrl, diver: diverUrl, delivery: deliveryUrl, firefighter: firefighterUrl, police: policeUrl, soldier: soldierUrl, 'classic-girl': classicGirlUrl, 'classic-boy': classicBoyUrl, trader: traderUrl, saiyan: saiyanUrl, vegeta: vegetaUrl, goku: gokuUrl, rose: roseUrl };

export function hasFullCharacter(_outfit: OutfitKind, _wig: WigSelection = 'auto') {
  return true;
}

function Louis14FaceDetails({ appearance }: { appearance: CharacterAppearance }) {
  const hair = appearanceHairColor(appearance, 'boy');
  return <group>
    {[-1, 1].map((side) => <PixelPart key={`eye-${side}`} position={[side * 0.11, 0.21, 0.26]} size={[0.05, 0.04, 0.02]} color={appearance.eyeColor} />)}
    {[-1, 1].map((side) => <PixelPart key={`tip-${side}`} position={[side * 0.2, -0.15, 0.26]} size={[0.08, 0.25, 0.05]} color={hair} />)}
  </group>;
}

function ExplorerMouth({ appearance }: { appearance: CharacterAppearance }) {
  return <PixelPart position={[0, -0.052, 0.158]} size={[0.115, 0.045, 0.025]} color={appearance.originalSkinColor ? '#d8c5a5' : appearanceSkinColor(appearance, 'boy')} />;
}

function FullCharacter({ outfit, moving, airborne, remote = false, seated = false, emote = null, headRef, appearance, headAccessory, profileAvatar = 'pixel', hideHair = false, hasCostumeWig = false }: { outfit: FullCharacterModel; moving?: boolean; airborne?: boolean; remote?: boolean; seated?: boolean; emote?: EmoteKind | null; headRef?: Ref<Object3D>; appearance?: CharacterAppearance; headAccessory?: ReactNode; profileAvatar?: import('../game/avatar').ProfileAvatarKind; hideHair?: boolean; hasCostumeWig?: boolean }) {
  const group = useRef<Object3D>(null);
  const { scene } = useGLTF(models[outfit] ?? explorerUrl);
  const scale = 2.05 / fullCharacterHeights[outfit];
  const character = useMemo(() => {
    const source = scene.clone(true);
    if (headAccessory || hideHair) {
      const bounds = new Box3().setFromObject(source);
      source.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        const hidden = materials.map((material) => hideCharacterHair(material, object.geometry, bounds, hideHair));
        object.material = Array.isArray(object.material) ? hidden : hidden[0];
      });
    }
    if (outfit === 'soldier') {
      const sideHair: Object3D[] = [];
      source.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        if (materials.some((material) => material.name === 'soldier-back-hair')) sideHair.push(object);
      });
      for (const part of sideHair) part.removeFromParent();
    }
    return createCharacterRig(source, outfit, scale, appearance, hideHair);
  }, [scene, outfit, scale, appearance?.skinColor, appearance?.hairColor, appearance?.eyeColor, appearance?.eyebrowColor, appearance?.clothingColor, appearance?.originalHairColor, appearance?.originalSkinColor, headAccessory, hideHair]);
  const metadata = useMemo(() => ({ outfit: outfit.startsWith('classic-') ? 'default' : outfit, avatar: profileAvatar, source: 'Hunyuan', whole: true }), [outfit, profileAvatar]);
  const headIdle = useMemo(() => createHeadIdle(character), [character]);
  useEffect(() => () => { headIdle.dispose(); }, [headIdle]);
  const eating = useEatingStore((state) => remote ? null : state.eating);

  useEffect(() => {
    const head = character.userData.rig?.head as Object3D | undefined;
    if (typeof headRef === 'function') headRef(head ?? null);
    else if (headRef) headRef.current = head ?? null;
    return () => {
      if (typeof headRef === 'function') headRef(null);
      else if (headRef) headRef.current = null;
    };
  }, [character, headRef]);

  useFrame((_, delta) => {
    if (!group.current) return;
    const player = world.queryFirst(Player);
    const state = player?.get(PlayerState);
    const velocity = player?.get(PlayerVelocity);
    const mounted = player?.get(PlayerMount);
    const walkingCabin = Boolean(mounted?.kind && canWalkInVehicle(mounted.kind, mounted.role));
    const walking = moving ?? Boolean((!mounted?.vehicle || walkingCabin) && state?.grounded && !state.flying && velocity && Math.hypot(velocity.x, velocity.z) > 0.1);
    const jumping = airborne ?? Boolean(!state?.grounded || state?.flying || Math.abs(velocity?.y ?? 0) > 2);
    const name = jumping ? 'jump' : walking ? 'run' : 'idle';
    group.current.userData.clip = name;
    const sitting = seated || emote === 'sit' || Boolean(mounted?.vehicle && !walking);
    group.current.position.y = sitting ? -0.45 : 0;
    group.current.userData.gesture = sitting ? 'sit' : emote;
    animateCharacterRig(character, performance.now() / 1000, walking, jumping, sitting, Math.min(delta, 0.05), eating);
    headIdle.update(delta, false, false);
  });

  const head = character.userData.rig?.head as Object3D | undefined;
  return (
    <group ref={group} name="full-character" userData={metadata}>
      <primitive object={character} scale={scale} rotation={[0, Math.PI, 0]} />
      {headAccessory && head ? createPortal(<group name="costume-wig" position={[0, outfit === 'king' || outfit === 'soldier' ? -1.36 : -1.3, 0]}>{headAccessory}</group>, head) : null}
      {outfit === 'police' && head ? createPortal(<PoliceSunglasses />, head) : null}
      {outfit === 'explorer' && head && appearance ? createPortal(<ExplorerMouth appearance={appearance} />, head) : null}
      {outfit === 'louis14' && hasCostumeWig && head && appearance ? createPortal(<Louis14FaceDetails appearance={appearance} />, head) : null}
    </group>
  );
}

export function FullCharacterGlb(props: Parameters<typeof FullCharacter>[0]) {
  return <Suspense fallback={null}><FullCharacter {...props} /></Suspense>;
}

type ArmVertex = { position: Vector3; values: Record<string, number[]> };

function clipArmGeometry(source: BufferGeometry, minimum: Vector3, maximum: Vector3) {
  const position = source.getAttribute('position');
  const index = source.index;
  const attributes = Object.fromEntries(Object.keys(source.attributes).map((name) => [name, source.getAttribute(name)]));
  const output = Object.fromEntries(Object.entries(attributes).map(([name, attribute]) => [name, { values: [] as number[], itemSize: attribute.itemSize }]));
  const outputIndices: number[] = [];
  const read = (vertexIndex: number): ArmVertex => ({
    position: new Vector3().fromBufferAttribute(position, vertexIndex),
    values: Object.fromEntries(Object.entries(attributes).map(([name, attribute]) => [name, Array.from({ length: attribute.itemSize }, (_, component) => attribute.getComponent(vertexIndex, component))])),
  });
  const interpolate = (a: ArmVertex, b: ArmVertex, amount: number): ArmVertex => ({
    position: a.position.clone().lerp(b.position, amount),
    values: Object.fromEntries(Object.entries(a.values).map(([name, values]) => [name, values.map((value, component) => value + (b.values[name][component] - value) * amount)])),
  });
  const append = (vertex: ArmVertex) => {
    outputIndices.push(outputIndices.length);
    for (const [name, attribute] of Object.entries(output)) attribute.values.push(...vertex.values[name]);
  };
  const clip = (polygon: ArmVertex[], axis: 'x' | 'y', boundary: number, keepGreater: boolean) => {
    const result: ArmVertex[] = [];
    for (let corner = 0; corner < polygon.length; corner++) {
      const current = polygon[corner];
      const next = polygon[(corner + 1) % polygon.length];
      const currentValue = current.position[axis];
      const nextValue = next.position[axis];
      const currentInside = keepGreater ? currentValue >= boundary - 0.000001 : currentValue <= boundary + 0.000001;
      const nextInside = keepGreater ? nextValue >= boundary - 0.000001 : nextValue <= boundary + 0.000001;
      if (currentInside) result.push(current);
      if (currentInside !== nextInside && Math.abs(nextValue - currentValue) > 0.000001) result.push(interpolate(current, next, (boundary - currentValue) / (nextValue - currentValue)));
    }
    return result;
  };
  for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
    let polygon = [index?.getX(offset) ?? offset, index?.getX(offset + 1) ?? offset + 1, index?.getX(offset + 2) ?? offset + 2].map(read);
    polygon = clip(polygon, 'x', minimum.x, true);
    if (polygon.length > 2) polygon = clip(polygon, 'x', maximum.x, false);
    if (polygon.length > 2) polygon = clip(polygon, 'y', minimum.y, true);
    if (polygon.length > 2) polygon = clip(polygon, 'y', maximum.y, false);
    for (let corner = 1; polygon.length > 2 && corner < polygon.length - 1; corner++) {
      append(polygon[0]);
      append(polygon[corner]);
      append(polygon[corner + 1]);
    }
  }
  const result = new BufferGeometry();
  for (const [name, attribute] of Object.entries(output)) result.setAttribute(name, new Float32BufferAttribute(attribute.values, attribute.itemSize));
  result.setIndex(outputIndices);
  return result;
}

export function FirstPersonArmGlb({ outfit, side, appearance }: { outfit: FullCharacterModel; side: 'left' | 'right'; appearance?: CharacterAppearance }) {
  const { scene } = useGLTF(models[outfit] ?? explorerUrl);
  const arm = useMemo(() => {
    let clone: Object3D;
    if (outfit === 'saiyan') {
      const character = createCharacterRig(scene, outfit, 1);
      const source = character.getObjectByName(`${side}-arm`);
      clone = (source ?? character).clone(true);
      const sourceBounds = character.userData.sourceBounds as { min: number[]; max: number[] };
      const width = sourceBounds.max[0] - sourceBounds.min[0];
      const height = sourceBounds.max[1] - sourceBounds.min[1];
      clone.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const geometry = object.geometry.clone();
        const position = geometry.getAttribute('position');
        const index = geometry.index;
        const indices: number[] = [];
        for (let offset = 0; offset < (index?.count ?? position.count); offset += 3) {
          const a = index?.getX(offset) ?? offset;
          const b = index?.getX(offset + 1) ?? offset + 1;
          const c = index?.getX(offset + 2) ?? offset + 2;
          const x = (position.getX(a) + position.getX(b) + position.getX(c)) / 3;
          const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
          if (y >= -height * 0.54 && y <= -height * 0.05 && Math.abs(x) <= width * 0.34 && (side === 'left' ? x <= width * 0.08 : x >= -width * 0.08)) indices.push(a, b, c);
        }
        object.geometry = geometry.setIndex(indices);
        object.geometry.computeBoundingBox();
        object.geometry.computeBoundingSphere();
      });
    } else {
      clone = new Group();
      const character = createCharacterRig(scene, outfit, 1, appearance);
      let coloredMaterial: Material | undefined;
      character.traverse((object) => {
        if (!coloredMaterial && object instanceof Mesh && !Array.isArray(object.material)) coloredMaterial = object.material;
      });
      const source = scene.clone(true);
      source.updateMatrixWorld(true);
      const bounds = new Box3().setFromObject(source);
      const size = bounds.getSize(new Vector3());
      const upperHeight = outfit === 'vegeta' || outfit === 'goku' || outfit === 'rose' ? 0.62 : 0.68;
      const minimum = new Vector3(side === 'left' ? bounds.min.x : size.x * 0.22, bounds.min.y + size.y * 0.24, bounds.min.z);
      const maximum = new Vector3(side === 'left' ? -size.x * 0.22 : bounds.max.x, bounds.min.y + size.y * upperHeight, bounds.max.z);
      source.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const transformed = object.geometry.clone().applyMatrix4(object.matrixWorld);
        const geometry = clipArmGeometry(transformed, minimum, maximum);
        if (geometry.getAttribute('position').count === 0) return;
        const sourceMaterial = Array.isArray(object.material) ? object.material[0] : object.material;
        clone.add(new Mesh(geometry, coloredMaterial ?? sourceMaterial.clone()));
      });
    }
    clone.name = `first-person-${side}-arm`;
    clone.position.set(0, 0, 0);
    clone.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const materials = (Array.isArray(object.material) ? object.material : [object.material]).map((material) => {
        const clone = material.clone();
        clone.depthTest = false;
        clone.depthWrite = false;
        clone.fog = false;
        clone.transparent = true;
        clone.opacity = 1;
        return clone;
      });
      object.material = Array.isArray(object.material) ? materials : materials[0];
      object.frustumCulled = false;
      object.renderOrder = 10000;
    });
    const armBounds = new Box3().setFromObject(clone);
    const center = armBounds.getCenter(new Vector3());
    const armHeight = armBounds.getSize(new Vector3()).y;
    clone.traverse((object) => {
      if (object instanceof Mesh) object.geometry.translate(-center.x, -center.y, -center.z);
    });
    clone.scale.setScalar(armHeight > 0 ? 0.44 / armHeight : 0.65);
    clone.scale.x *= 1.22;
    clone.scale.z *= 1.22;
    clone.position.set(side === 'left' ? -0.43 : 0.42, -0.45, -0.72);
    clone.rotation.set(-0.35, side === 'left' ? -0.086 : 0.084, Math.PI + (side === 'left' ? -0.215 : 0.21));
    return clone;
  }, [scene, outfit, side, appearance]);
  return <primitive object={arm} />;
}
