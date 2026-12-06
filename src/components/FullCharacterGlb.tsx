import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPortal, useFrame } from '@react-three/fiber';
import { Box3, Mesh, Vector3 } from 'three';
import { hideCharacterHair } from '../game/characterAppearance';
import type { Object3D } from 'three';
import { animateCharacterRig, createCharacterRig, recolorCharacterRig } from '../game/characterRig';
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
import snowmanUrl from '../../assets/models/full-snowman.glb';
import elfUrl from '../../assets/models/full-elf.glb';
import reindeerUrl from '../../assets/models/full-reindeer.glb';
import santaUrl from '../../assets/models/full-santa.glb';
import { PoliceSunglasses } from './PoliceSunglasses';
import { PixelPart } from './ItemModel';
import { createHeadIdle } from '../game/headIdle';
import { appearanceHairColor, appearanceSkinColor } from '../game/appearance';

export type FullCharacterModel = Exclude<OutfitKind, 'default'> | 'classic-girl' | 'classic-boy';
const models: Partial<Record<FullCharacterModel, string>> = { king: kingUrl, military: militaryUrl, knight: knightUrl, explorer: explorerUrl, princess: princessUrl, louis14: louis14Url, louis15: louis15Url, pirate: pirateUrl, corsair: corsairUrl, footballer: footballerUrl, worker: workerUrl, miner: minerUrl, thief: thiefUrl, diver: diverUrl, delivery: deliveryUrl, firefighter: firefighterUrl, police: policeUrl, soldier: soldierUrl, 'classic-girl': classicGirlUrl, 'classic-boy': classicBoyUrl, trader: traderUrl, saiyan: saiyanUrl, vegeta: vegetaUrl, goku: gokuUrl, rose: roseUrl, snowman: snowmanUrl, elf: elfUrl, reindeer: reindeerUrl, santa: santaUrl };
const characterCache = new Map<string, Object3D>();

function cloneCharacter(source: Object3D) {
  const userData = source.userData;
  const rig = userData.rig as Record<string, Object3D | undefined> | undefined;
  const appearancePieces = userData.appearancePieces;
  source.userData = { ...userData, rig: undefined, appearancePieces: undefined };
  const clone = source.clone(true);
  source.userData = userData;
  clone.userData.appearancePieces = appearancePieces;
  if (rig) clone.userData.rig = Object.fromEntries(Object.entries(rig).map(([part, object]) => [part, object ? clone.getObjectByName(object.name) : undefined]));
  return clone;
}

function cachedCharacter(key: string, create: () => Object3D) {
  const cached = characterCache.get(key);
  if (cached) {
    characterCache.delete(key);
    characterCache.set(key, cached);
    return cloneCharacter(cached);
  }
  const character = create();
  characterCache.set(key, character);
  if (characterCache.size > 12) characterCache.delete(characterCache.keys().next().value!);
  return cloneCharacter(character);
}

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
  const scale = (outfit === 'elf' ? 1.45 : 2.05) / fullCharacterHeights[outfit];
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
    const cacheKey = JSON.stringify([outfit, scale, Boolean(headAccessory), hideHair]);
    const character = cachedCharacter(cacheKey, () => createCharacterRig(source, outfit, scale, undefined, hideHair));
    recolorCharacterRig(character, appearance);
    return character;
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

export function FirstPersonArmGlb({ outfit, side, appearance }: { outfit: FullCharacterModel; side: 'left' | 'right'; appearance?: CharacterAppearance }) {
  const { scene } = useGLTF(models[outfit] ?? explorerUrl);
  const arm = useMemo(() => {
    const cacheKey = JSON.stringify(['first-person', outfit]);
    const character = cachedCharacter(cacheKey, () => createCharacterRig(scene, outfit, 1));
    recolorCharacterRig(character, appearance);
    const source = character.getObjectByName(`${side}-arm`);
    const clone = (source ?? character).clone(true);
    clone.name = `first-person-${side}-arm`;
    clone.position.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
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
    clone.scale.setScalar(armHeight > 0 ? 0.52 / armHeight : 0.65);
    clone.scale.x *= 1.35;
    clone.scale.z *= 1.35;
    clone.position.set(side === 'left' ? -0.43 : 0.42, -0.32, -0.66);
    clone.rotation.set(-0.35, side === 'left' ? -0.086 : 0.084, Math.PI + (side === 'left' ? -0.215 : 0.21));
    return clone;
  }, [scene, outfit, side, appearance]);
  return <primitive object={arm} />;
}
