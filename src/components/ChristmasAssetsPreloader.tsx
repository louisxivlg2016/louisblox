import { useEffect } from 'react';
import { useGLTF } from '@react-three/drei';
import sleighUrl from '../../assets/models/full-sleigh.glb';
import snowmanUrl from '../../assets/models/full-snowman.glb';
import elfUrl from '../../assets/models/full-elf.glb';
import reindeerUrl from '../../assets/models/full-reindeer.glb';
import santaUrl from '../../assets/models/full-santa.glb';

export function ChristmasAssetsPreloader({ onReady }: { onReady: () => void }) {
  useGLTF(sleighUrl);
  useGLTF(snowmanUrl);
  useGLTF(elfUrl);
  useGLTF(reindeerUrl);
  useGLTF(santaUrl);
  useEffect(() => { onReady(); }, [onReady]);
  return null;
}
