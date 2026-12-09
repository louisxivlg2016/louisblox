import { useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import pumpkinUrl from '../../assets/models/full-pumpkin.glb';
import witchUrl from '../../assets/models/full-witch.glb';
import vampireUrl from '../../assets/models/full-vampire.glb';
import mummyUrl from '../../assets/models/full-mummy.glb';

export function HalloweenAssetsPreloader({ onReady }: { onReady: () => void }) {
  useGLTF(pumpkinUrl);
  useGLTF(witchUrl);
  useGLTF(vampireUrl);
  useGLTF(mummyUrl);
  useEffect(() => { onReady(); }, [onReady]);
  return null;
}
