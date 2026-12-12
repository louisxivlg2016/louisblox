import { Suspense, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Box3, Group, Vector3 } from 'three';
import eggUrl from '../../assets/models/easter-egg.glb';
import { EASTER_EGGS } from '../game/seasonalLocations';
import { useSeasonalRace } from '../game/seasonalRaceClient';
import { FullCharacterGlb } from './FullCharacterGlb';
import { world } from '../game/world';
import { Player, PlayerPosition } from '../game/traits';

function Eggs() {
 const {scene}=useGLTF(eggUrl),claimed=useSeasonalRace(state=>state.race?.claimed);
 const eggs=useMemo(()=>EASTER_EGGS.map(()=>{const clone=scene.clone(true),box=new Box3().setFromObject(clone),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3()),scale=.8/size.y;clone.scale.setScalar(scale);clone.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);return clone;}),[scene]);
 return <>{EASTER_EGGS.map(([x,y,z],i)=>claimed?.[`egg-${i+1}`]?null:<group key={i} name={`easter-egg-${i+1}`} position={[x,y-.45,z]} rotation={[0,i*1.7,0]}><primitive object={eggs[i]}/></group>)}</>;
}
export function EasterVillage(){
 const farmer=useRef<Group>(null);
 useFrame(()=>{const p=world.queryFirst(Player)?.get(PlayerPosition);if(p&&farmer.current)farmer.current.rotation.y=Math.atan2(p.x-7,p.z-25)+Math.PI;});
 return <Suspense fallback={null}><Eggs/><group ref={farmer} position={[7,8.51,25]}><FullCharacterGlb outfit="farmer" remote moving={false} airborne={false}/></group></Suspense>;
}
