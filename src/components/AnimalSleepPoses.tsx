import { useFrame } from '@react-three/fiber';
import { useQuery, useWorld } from 'koota/react';
import { Box3 } from 'three';
import { Animal, AnimalMesh, AnimalPosition, AnimalRest, AnimalTame, Sleep } from '../game/traits';
import { groundAt } from '../game/vehicles';

export function AnimalSleepPoses() {
  const world = useWorld();
  const animals = useQuery(Animal);
  useFrame(() => {
    const playerSleeping = world.queryFirst(Sleep) !== undefined;
    for (const entity of animals) {
      const mesh = entity.get(AnimalMesh)?.value;
      const position = entity.get(AnimalPosition);
      if (!mesh || !position) continue;
      const sleeping = entity.get(AnimalRest)?.sleeping || entity.get(AnimalTame)?.tamed && playerSleeping;
      mesh.rotation.z = sleeping ? Math.PI / 2 : 0;
      if (sleeping && !mesh.userData.wasSleeping) {
        const ground = groundAt(world, position.x, position.z, position.y + 0.2);
        mesh.userData.sleepOffset = ground - new Box3().setFromObject(mesh).min.y + 0.03;
      }
      if (sleeping || mesh.userData.wasSleeping) position.y = groundAt(world, position.x, position.z, position.y + 0.2) + (sleeping ? mesh.userData.sleepOffset ?? 0 : 0);
      mesh.position.copy(position);
      mesh.userData.wasSleeping = sleeping;
    }
  });
  return null;
}
