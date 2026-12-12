import { Suspense, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box3, Vector3 } from 'three';
import type { Group } from 'three';
import { useGLTF } from '@react-three/drei';
import giftUrl from '../../assets/models/christmas-gift.glb';
import { CHRISTMAS_GIFT_HOUSES, christmasHouseId, restartChristmasDelivery, useChristmasDeliveryStore } from '../game/christmasDelivery';
import { world } from '../game/world';
import { translate } from '../game/language';

function GiftModel() {
  const { scene } = useGLTF(giftUrl);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    const box = new Box3().setFromObject(clone);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    const scale = 0.9 / Math.max(size.x, size.y, size.z);
    clone.scale.multiplyScalar(scale);
    clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    return clone;
  }, [scene]);
  return <primitive object={model} />;
}

function Gift() {
  return <Suspense fallback={null}><GiftModel /></Suspense>;
}

function GiftMarker({ x, z, index }: { x: number; z: number; index: number }) {
  const delivered = useChristmasDeliveryStore((state) => state.delivered.includes(christmasHouseId(index)));
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.position.y = 8.9 + Math.sin(clock.elapsedTime * 2 + index) * 0.12;
  });
  if (delivered) return null;
  return <group ref={group} name={`christmas-gift-${christmasHouseId(index)}`} position={[x, 8.9, z]}>
    <Gift />
    <mesh position={[0, 1.35, 0]}><boxGeometry args={[0.08, 1.8, 0.08]} /><meshBasicMaterial color="#ffe680" /></mesh>
  </group>;
}

export function ChristmasGiftMarkers() {
  return <>
    {CHRISTMAS_GIFT_HOUSES.map(([x, z], index) => <GiftMarker key={christmasHouseId(index)} x={x} z={z + 5} index={index} />)}
    {[[-3, 2], [3, 2], [-2, 4], [2, -3], [-4, -1], [4, -1]].map(([x, z], index) => <group key={index} position={[x, 8.1, z]} rotation={[0, index * 0.8, 0]}><Gift /></group>)}
  </>;
}

export function ChristmasDeliveryCounter() {
  const delivered = useChristmasDeliveryStore((state) => state.delivered.length);
  const remaining = useChristmasDeliveryStore(state => state.remainingSeconds);
  const status = useChristmasDeliveryStore(state => state.status);
  const time = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  return <div className="christmas-delivery-counter" role="status">{translate(`Cadeaux livrés : ${Math.min(delivered, 10)}/10`, `Gifts delivered: ${Math.min(delivered, 10)}/10`, `Regalos entregados: ${Math.min(delivered, 10)}/10`)} · <span data-christmas-timer>{time}</span>
    {status === 'lost' && <strong>{translate('Temps écoulé', 'Time is up', 'Tiempo agotado')}</strong>}
    {(status === 'lost' || status === 'won') && <button type="button" onClick={() => restartChristmasDelivery(world)}>{translate('Nouvelle tournée', 'New round', 'Nueva ronda')}</button>}
  </div>;
}
