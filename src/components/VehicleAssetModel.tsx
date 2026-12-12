import { Suspense, useMemo } from 'react';
import { fitBlueCityCar } from '../game/vehicleModelTransforms';
import { useGLTF } from '@react-three/drei';
import { Box3, Mesh, NearestFilter, Vector3 } from 'three';
import raceCarUrl from '../../assets/models/raceCar.glb';
import blueCarUrl from '../../assets/models/blueCar.glb';
import airplaneUrl from '../../assets/models/airplane.glb';
import metroUrl from '../../assets/models/metro.glb';
import trainUrl from '../../assets/models/train.glb';
import policeCarUrl from '../../assets/models/police-car.glb';
import fireTruckUrl from '../../assets/models/fire-truck.glb';
import jeepUrl from '../../assets/models/reference-jeep.glb';
import carriageUrl from '../../assets/models/reference-carriage.glb';
import cannonUrl from '../../assets/models/reference-cannon.glb';
import sleighUrl from '../../assets/models/full-sleigh.glb';
import { METRO_LENGTH, PLANE_SCALE, TRAIN_LENGTH } from '../game/vehicleTypes';
import type { VehicleKind } from '../game/vehicleTypes';

const models = {
  raceCar: raceCarUrl,
  blueCar: blueCarUrl,
  airplane: airplaneUrl,
  train: trainUrl,
  metro: metroUrl,
  police: policeCarUrl,
  firetruck: fireTruckUrl,
  jeep: jeepUrl,
  carriage: carriageUrl,
  cannon: cannonUrl,
  sleigh: sleighUrl,
};

const dimensions = {
  raceCar: [2.6, 2.2, 4.8],
  blueCar: [2.6, 2.2, 4.8],
  airplane: [7.2 * PLANE_SCALE, 2.5 * PLANE_SCALE, 8.2 * PLANE_SCALE],
  train: [1.9, 2.4, TRAIN_LENGTH],
  metro: [2.2, 2.4, METRO_LENGTH],
} as const;

type AssetKind = Exclude<VehicleKind, 'boat'>;
type ModelKind = keyof typeof models;

function Asset({ kind, color, preview }: { kind: AssetKind; color: string; preview: boolean }) {
  const modelKind: ModelKind = kind === 'car' ? color.toLowerCase() === '#347cd0' ? 'blueCar' : 'raceCar' : kind === 'plane' ? 'airplane' : kind;
  const { scene } = useGLTF(models[modelKind]);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    clone.name = modelKind;
    clone.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.material = Array.isArray(object.material) ? object.material.map((material) => material.clone()) : object.material.clone();
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!material.map) continue;
        material.map.magFilter = NearestFilter;
        material.map.minFilter = NearestFilter;
        material.map.generateMipmaps = false;
        material.map.needsUpdate = true;
      }
    });
    if (modelKind === 'blueCar') {
      fitBlueCityCar(clone);
    } else if (modelKind === 'sleigh') {
      // Santa, the reindeer and the sleigh share one asset. Keep its native
      // dimensions and proportions; only center it and place it on the ground.
      const bounds = new Box3().setFromObject(clone);
      const center = bounds.getCenter(new Vector3());
      clone.position.set(-center.x, -bounds.min.y, -center.z);
    } else if (modelKind in dimensions) {
      const uniformScale = modelKind === 'metro' || modelKind === 'train';
      const targetLength = modelKind === 'train' ? TRAIN_LENGTH : METRO_LENGTH;
      if (modelKind === 'raceCar') clone.rotation.y = Math.PI / 2;
      if (modelKind === 'airplane') clone.rotation.y = -Math.PI / 2;
      const box = new Box3().setFromObject(clone);
      const size = box.getSize(new Vector3());
      const center = box.getCenter(new Vector3());
      const [width, height, length] = dimensions[modelKind as keyof typeof dimensions];
      const [localWidth, localLength] = uniformScale ? [length, width] : [width, length];
      clone.scale.set(uniformScale ? targetLength / Math.max(size.x, size.y, size.z, 0.001) : localWidth / Math.max(size.x, 0.001), uniformScale ? targetLength / Math.max(size.x, size.y, size.z, 0.001) : height / Math.max(size.y, 0.001), uniformScale ? targetLength / Math.max(size.x, size.y, size.z, 0.001) : localLength / Math.max(size.z, 0.001));
      center.multiply(clone.scale);
      if (uniformScale) {
        center.applyAxisAngle(new Vector3(0, 1, 0), Math.PI);
        clone.rotation.y = Math.PI;
      }
      clone.position.set(-center.x, -box.min.y * clone.scale.y, -center.z);
    } else {
      clone.rotation.y = modelKind === 'carriage' ? -Math.PI / 2 : modelKind === 'jeep' || modelKind === 'firetruck' || modelKind === 'police' ? Math.PI : Math.PI / 2;
      const bounds = new Box3().setFromObject(clone);
      const targetLength = modelKind === 'police' ? 4.8 : modelKind === 'firetruck' ? 6.5 : null;
      if (targetLength !== null) {
        const size = bounds.getSize(new Vector3());
        const center = bounds.getCenter(new Vector3());
        const scale = targetLength / Math.max(size.x, size.y, size.z, 0.001);
        clone.scale.set(modelKind === 'police' ? 2.1 / Math.max(size.x, 0.001) : scale, scale, scale);
        center.multiply(clone.scale).applyAxisAngle(new Vector3(0, 1, 0), clone.rotation.y);
        clone.position.set(-center.x, -bounds.min.y * scale, -center.z);
      } else {
        clone.position.y -= bounds.min.y;
      }
    }
    clone.updateMatrixWorld(true);
    return clone;
  }, [scene, modelKind]);
  const scale = useMemo(() => {
    if (!preview) return 1;
    const size = new Box3().setFromObject(model).getSize(new Vector3());
    return 3 / Math.max(size.x, size.y, size.z, 0.001);
  }, [model, preview]);
  return <group name={`${modelKind}-reference-model`} scale={scale}><primitive object={model} /></group>;
}

export function VehicleAssetModel({ kind, color, preview = false }: { kind: AssetKind; color: string; preview?: boolean }) {
  return <Suspense fallback={null}><Asset kind={kind} color={color} preview={preview} /></Suspense>;
}
