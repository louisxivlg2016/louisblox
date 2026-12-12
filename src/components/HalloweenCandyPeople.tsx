import { useSeasonalRace } from '../game/seasonalRaceClient';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { world } from '../game/world';
import { Player, PlayerPosition } from '../game/traits';
import { FullCharacterGlb } from './FullCharacterGlb';
import type { FullCharacterModel } from './FullCharacterGlb';
import { HALLOWEEN_CANDY_HOUSES, useHalloweenCandyStore } from '../game/halloweenCandy';
import { translate } from '../game/language';

const outfits: FullCharacterModel[] = ['pumpkin', 'witch', 'vampire', 'mummy'];

function CandyPerson({ x, z, index }: { x: number; z: number; index: number }) {
  const group = useRef<Group>(null);
  const collected = useSeasonalRace((state) => Boolean(state.race?.claimed[`candy-${index + 1}`]));
  useFrame(() => {
    const player = world.queryFirst(Player)?.get(PlayerPosition);
    if (group.current && player) group.current.rotation.y = Math.atan2(player.x - x, player.z - (z + 6)) + Math.PI;
  });
  return <group ref={group} name={`halloween-candy-${index + 1}`} position={[x, 8.51, z + 6]}>
    <FullCharacterGlb outfit={outfits[index % outfits.length]} remote moving={false} airborne={false} />
    {!collected && <mesh position={[0, 2.1, 0]}><boxGeometry args={[0.16, 0.65, 0.16]} /><meshBasicMaterial color="#ffe680" /></mesh>}
  </group>;
}

export function HalloweenCandyPeople() {
  return <>{HALLOWEEN_CANDY_HOUSES.map(([x, z], index) => <CandyPerson key={index} x={x} z={z} index={index} />)}</>;
}

export function HalloweenCandyCounter() {
  const collected = useHalloweenCandyStore((state) => state.collected.length);
  return <div className="christmas-delivery-counter halloween-candy-counter" role="status">{translate(`Bonbons : ${Math.min(collected, 10)}/10`, `Candy: ${Math.min(collected, 10)}/10`, `Caramelos: ${Math.min(collected, 10)}/10`)}</div>;
}
