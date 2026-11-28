import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { createPortal, useFrame } from '@react-three/fiber';
import { Box3, Mesh } from 'three';
import { hideCharacterHair, removeClassicBoyBand } from '../game/characterAppearance';
import type { Object3D } from 'three';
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
import { PoliceSunglasses } from './PoliceSunglasses';
import { createHeadIdle } from '../game/headIdle';

type FullCharacterModel = Exclude<OutfitKind, 'default'> | 'classic-girl' | 'classic-boy';
const models: Partial<Record<FullCharacterModel, string>> = { king: kingUrl, military: militaryUrl, knight: knightUrl, explorer: explorerUrl, princess: princessUrl, louis14: louis14Url, louis15: louis15Url, pirate: pirateUrl, corsair: corsairUrl, footballer: footballerUrl, worker: workerUrl, miner: minerUrl, thief: thiefUrl, diver: diverUrl, delivery: deliveryUrl, firefighter: firefighterUrl, police: policeUrl, soldier: soldierUrl, 'classic-girl': classicGirlUrl, 'classic-boy': classicBoyUrl, trader: traderUrl };

export function hasFullCharacter(_outfit: OutfitKind, _wig: WigSelection = 'auto') {
  return true;
}

function FullCharacter({ outfit, moving, airborne, remote = false, seated = false, emote = null, headRef, appearance, headAccessory, profileAvatar = 'pixel' }: { outfit: FullCharacterModel; moving?: boolean; airborne?: boolean; remote?: boolean; seated?: boolean; emote?: EmoteKind | null; headRef?: Ref<Object3D>; appearance?: CharacterAppearance; headAccessory?: ReactNode; profileAvatar?: import('../game/avatar').ProfileAvatarKind }) {
  const group = useRef<Object3D>(null);
  const previousLook = useRef<{ yaw: number; pitch: number } | null>(null);
  const { scene } = useGLTF(models[outfit] ?? explorerUrl);
  const scale = 2.05 / fullCharacterHeights[outfit];
  const character = useMemo(() => {
    const source = scene.clone(true);
    if (outfit === 'classic-boy') {
      const bounds = new Box3().setFromObject(source);
      source.traverse((object) => {
        if (object instanceof Mesh && !Array.isArray(object.material)) object.material = removeClassicBoyBand(object.material, object.geometry, bounds);
      });
    }
    if (headAccessory) {
      const bounds = new Box3().setFromObject(source);
      source.traverse((object) => {
        if (object instanceof Mesh && !Array.isArray(object.material)) object.material = hideCharacterHair(object.material, object.geometry, bounds);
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
    return createCharacterRig(source, outfit, scale, appearance);
  }, [scene, outfit, scale, appearance?.skinColor, appearance?.hairColor, appearance?.eyeColor, appearance?.eyebrowColor, appearance?.clothingColor, appearance?.originalHairColor, appearance?.originalSkinColor, headAccessory]);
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
    group.current.position.y = sitting ? -0.18 : 0;
    group.current.userData.gesture = sitting ? 'sit' : emote;
    const nodding = Boolean(state && previousLook.current && Math.abs(state.pitch - previousLook.current.pitch) > 0.0005);
    const swaying = Boolean(state && previousLook.current && Math.abs(state.yaw - previousLook.current.yaw) > 0.0005);
    if (state) previousLook.current = { yaw: state.yaw, pitch: state.pitch };
    animateCharacterRig(character, performance.now() / 1000, walking, jumping, sitting, Math.min(delta, 0.05), eating);
    headIdle.update(delta, nodding, swaying);
  });

  const head = character.userData.rig?.head as Object3D | undefined;
  return (
    <group ref={group} name="full-character" userData={metadata}>
      <primitive object={character} scale={scale} rotation={[0, Math.PI, 0]} />
      {headAccessory && head ? createPortal(<group name="costume-wig" position={[0, -1.3, 0]}>{headAccessory}</group>, head) : null}
      {outfit === 'police' && head ? createPortal(<PoliceSunglasses />, head) : null}
    </group>
  );
}

export function FullCharacterGlb(props: Parameters<typeof FullCharacter>[0]) {
  return <Suspense fallback={null}><FullCharacter {...props} /></Suspense>;
}
