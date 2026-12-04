import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { Mesh, MeshPhysicalMaterial, MeshStandardMaterial, NearestFilter, Vector3 } from 'three';
import type { Material } from 'three';
import type { Entity } from 'koota';
import type { Group } from 'three';
import { AnimalMesh, AnimalMotion, AnimalPosition, Trader } from '../game/traits';
import { createCharacterRig } from '../game/characterRig';
import type { AnimalKind } from '../game/animals';
import cowUrl from '../../assets/models/reference-cow.glb';
import chickenUrl from '../../assets/models/reference-chicken.glb';
import sheepUrl from '../../assets/models/reference-sheep.glb';
import pigUrl from '../../assets/models/reference-pig.glb';
import horseUrl from '../../assets/models/reference-horse.glb';
import camelUrl from '../../assets/models/reference-camel.glb';
import duckUrl from '../../assets/models/reference-duck.glb';
import wolfUrl from '../../assets/models/reference-wolf.glb';
import snowWolfUrl from '../../assets/models/reference-snowWolf.glb';
import bearUrl from '../../assets/models/reference-bear.glb';
import snowBearUrl from '../../assets/models/reference-snowBear.glb';
import deerUrl from '../../assets/models/reference-deer.glb';
import snowDeerUrl from '../../assets/models/reference-snowDeer.glb';
import singeUrl from '../../assets/models/reference-singe.glb';
import ocelotUrl from '../../assets/models/reference-ocelot.glb';
import girafeUrl from '../../assets/models/reference-girafe.glb';
import elephantUrl from '../../assets/models/reference-elephant.glb';
import traderUrl from '../../assets/models/full-trader.glb';
import militaryUrl from '../../assets/models/full-military.glb';
import { ItemModel } from './ItemModel';

const hunyuanAnimals = { cow: cowUrl, chicken: chickenUrl, sheep: sheepUrl, pig: pigUrl, horse: horseUrl, camel: camelUrl, duck: duckUrl, wolf: wolfUrl, snowWolf: snowWolfUrl, bear: bearUrl, snowBear: snowBearUrl, deer: deerUrl, snowDeer: snowDeerUrl, monkey: singeUrl, ocelot: ocelotUrl, giraffe: girafeUrl, elephant: elephantUrl };
for (const model of [...Object.values(hunyuanAnimals), traderUrl]) useGLTF.preload(model);

export function matteAnimalMaterial(material: Material) {
  if (!(material instanceof MeshStandardMaterial)) return;
  material.roughness = 1;
  material.metalness = 0;
  material.emissive.set('#000000');
  material.emissiveIntensity = 0;
  if (material instanceof MeshPhysicalMaterial) {
    material.specularIntensity = 0;
    material.specularColor.set('#000000');
  }
  material.needsUpdate = true;
}

function useAnimalLegs(entity: Entity, bird = false, yawOffset = 0, legAxis: 'x' | 'z' = 'x', amplitude = 1) {
  const renderPosition = useRef<Vector3 | null>(null);
  const previousPosition = useRef<Vector3 | null>(null);
  const renderYaw = useRef<number | null>(null);
  const phase = useRef(0);
  const moving = useRef(false);
  useFrame((_, delta) => {
    const position = entity.get(AnimalPosition);
    const motion = entity.get(AnimalMotion);
    const mesh = entity.get(AnimalMesh)?.value;
    if (position && mesh) {
      const moved = previousPosition.current ? Math.hypot(position.x - previousPosition.current.x, position.z - previousPosition.current.z) : 0;
      moving.current = moved > 0.0005;
      if (renderYaw.current === null) renderYaw.current = motion?.displayYaw ?? 0;
      if (moving.current && previousPosition.current) {
        const movementYaw = Math.atan2(position.x - previousPosition.current.x, position.z - previousPosition.current.z);
        renderYaw.current = movementYaw;
        if (motion) motion.displayYaw = movementYaw;
      }
      if (!previousPosition.current) previousPosition.current = position.clone();
      else previousPosition.current.copy(position);
      const smoothing = 1 - Math.exp(-delta * 30);
      if (!renderPosition.current || renderPosition.current.distanceToSquared(position) > 16) renderPosition.current = position.clone();
      renderPosition.current.lerp(position, smoothing);
      mesh.position.copy(renderPosition.current);
      mesh.userData.actualSpeed = delta > 0 ? moved / delta : 0;
      mesh.rotation.y = (renderYaw.current ?? 0) + yawOffset;
    }
    if (moving.current) phase.current += delta * (bird ? 10 : 8) * (motion?.running ? 1.5 : 1);
    const swing = moving.current ? Math.sin(phase.current) * (bird ? 0.42 : motion?.running ? 0.75 : 0.56) * amplitude : 0;
    for (let index = 0; index < 4; index += 1) {
      const leg = mesh?.getObjectByName(`animal-leg-${index}`);
      if (!leg) continue;
      const target = swing * (index === 0 || index === 3 ? 1 : -1);
      if (legAxis === 'z') {
        leg.rotation.x = 0;
        leg.rotation.z += (target - leg.rotation.z) * (1 - Math.exp(-delta * 12));
      } else {
        leg.rotation.z = 0;
        leg.rotation.x += (target - leg.rotation.x) * (1 - Math.exp(-delta * 12));
      }
    }
  });
}

function HunyuanAnimal({ entity, kind }: { entity: Entity; kind: keyof typeof hunyuanAnimals }) {
  const { scene } = useGLTF(hunyuanAnimals[kind]);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.material = Array.isArray(object.material) ? object.material.map((material) => material.clone()) : object.material.clone();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        matteAnimalMaterial(material);
        if (!material.map) continue;
        material.map.magFilter = NearestFilter;
        material.map.minFilter = NearestFilter;
        material.map.generateMipmaps = false;
        material.map.needsUpdate = true;
      }
    });
    clone.quaternion.identity();
    const yawOffset = kind === 'giraffe' ? Math.PI / 2 : kind === 'monkey' || kind === 'ocelot' || kind === 'bear' || kind === 'snowBear' || kind === 'wolf' || kind === 'snowWolf' ? Math.PI : 0;
    clone.rotation.y = yawOffset;
    if (kind === 'camel') clone.position.y += 0.72;
    return clone;
  }, [scene, kind]);
  useAnimalLegs(entity, kind === 'chicken' || kind === 'duck', 0, kind === 'giraffe' ? 'z' : 'x', kind === 'ocelot' ? 1.5 : 1);
  return <group name={`reference-${kind}`} userData={{ source: 'Hunyuan' }}><primitive object={model} /></group>;
}

export function ReferenceAnimal({ entity, kind }: { entity: Entity; kind: AnimalKind }) {
  if (kind in hunyuanAnimals) return <HunyuanAnimal entity={entity} kind={kind as keyof typeof hunyuanAnimals} />;
  return null;
}

type TraderRig = { leftArm?: Group; rightArm?: Group; leftLeg?: Group; rightLeg?: Group; leftLowerLeg?: Group; rightLowerLeg?: Group };

export function ReferenceTrader({ entity }: { entity: Entity }) {
  const survivor = entity.get(Trader)?.survivor === true;
  const { scene: traderScene } = useGLTF(traderUrl);
  const { scene: militaryScene } = useGLTF(militaryUrl);
  const character = useMemo(() => {
    const model = createCharacterRig(survivor ? militaryScene : traderScene, survivor ? 'military' : 'explorer', 1);
    const rig = model.userData.rig as TraderRig;
    if (rig.leftLeg) rig.leftLeg.name = 'trader-left-leg';
    if (rig.rightLeg) rig.rightLeg.name = 'trader-right-leg';
    rig.leftArm?.rotation.set(0, 0, 0);
    rig.rightArm?.rotation.set(0, 0, 0);
    return model;
  }, [militaryScene, survivor, traderScene]);
  const rig = character.userData.rig as TraderRig;
  const group = useRef<Group>(null);
  const phase = useRef(0);
  useFrame((_, delta) => {
    const trader = entity.get(Trader);
    const sitting = trader?.restaurantMeal === 'eating';
    if (group.current) group.current.position.y = sitting ? -0.45 : 0;
    rig.leftArm?.rotation.set(sitting || survivor ? -0.85 : 0, 0, 0);
    rig.rightArm?.rotation.set(sitting || survivor ? -0.85 : 0, 0, 0);
    if (trader?.walking) phase.current += delta * 6;
    const swing = trader?.walking ? Math.sin(phase.current) * 0.42 : 0;
    if (rig.leftLeg) rig.leftLeg.rotation.x = sitting ? Math.PI / 2 : swing;
    if (rig.rightLeg) rig.rightLeg.rotation.x = sitting ? Math.PI / 2 : -swing;
    if (rig.leftLowerLeg) rig.leftLowerLeg.rotation.x = sitting ? -Math.PI / 2 : trader?.walking ? -Math.max(0, Math.sin(phase.current)) * 0.5 : 0;
    if (rig.rightLowerLeg) rig.rightLowerLeg.rotation.x = sitting ? -Math.PI / 2 : trader?.walking ? -Math.max(0, -Math.sin(phase.current)) * 0.5 : 0;
  });
  return <group ref={group} name={survivor ? 'reference-survivor' : 'reference-trader'} userData={{ source: 'Hunyuan' }}>
    <primitive object={character} />
    {survivor && <group name="survivor-rifle" position={[0.3, 1.2, 0.48]} rotation={[0, Math.PI, 0]} scale={0.55}><ItemModel kind="rifle_auto" held /></group>}
  </group>;
}
