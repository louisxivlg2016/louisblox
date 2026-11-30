import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useQuery } from 'koota/react';
import { AdditiveBlending, BoxGeometry, IcosahedronGeometry, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import { RuinFireball, RuinFireballPosition, RuinFireballVelocity } from '../game/traits';

const fireballGeometry = new IcosahedronGeometry(0.32, 1);
const coreMaterial = new MeshBasicMaterial({ color: '#ff8a00' });
const innerMaterial = new MeshBasicMaterial({ color: '#fff3a0' });
const glowMaterial = new MeshBasicMaterial({ color: '#ff9d00', transparent: true, opacity: 0.22, depthWrite: false, blending: AdditiveBlending });
const trailGeometry = new BoxGeometry(0.24, 0.24, 0.24);
const trailMaterials = [
  new MeshBasicMaterial({ color: '#ffb400', transparent: true, opacity: 0.67, depthWrite: false, blending: AdditiveBlending }),
  new MeshBasicMaterial({ color: '#ff5a00', transparent: true, opacity: 0.54, depthWrite: false, blending: AdditiveBlending }),
];
const MAX_FIREBALLS = 128;

export function RuinFireballs() {
  const entities = useQuery(RuinFireball);
  const core = useRef<InstancedMesh>(null);
  const inner = useRef<InstancedMesh>(null);
  const glow = useRef<InstancedMesh>(null);
  const firstTrail = useRef<InstancedMesh>(null);
  const secondTrail = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(({ clock }) => {
    const meshes = [core.current, inner.current, glow.current, firstTrail.current, secondTrail.current];
    for (const mesh of meshes) if (mesh) mesh.count = entities.length;
    for (const [index, entity] of entities.entries()) {
      const position = entity.get(RuinFireballPosition)!;
      const velocity = entity.get(RuinFireballVelocity)!;
      const pulse = 1 + Math.sin(clock.elapsedTime * 18 + Number(entity)) * 0.12;
      dummy.position.copy(position);
      dummy.lookAt(position.x + velocity.x, position.y + velocity.y, position.z + velocity.z);
      dummy.scale.setScalar(pulse);
      dummy.updateMatrix();
      core.current?.setMatrixAt(index, dummy.matrix);
      dummy.scale.setScalar(pulse * 0.58);
      dummy.updateMatrix();
      inner.current?.setMatrixAt(index, dummy.matrix);
      dummy.scale.setScalar(pulse * 1.65);
      dummy.updateMatrix();
      glow.current?.setMatrixAt(index, dummy.matrix);
      for (const [trailIndex, mesh] of [firstTrail.current, secondTrail.current].entries()) {
        const trail = trailIndex + 1;
        dummy.position.copy(position);
        dummy.lookAt(position.x + velocity.x, position.y + velocity.y, position.z + velocity.z);
        dummy.translateZ(-trail * 0.38);
        dummy.scale.setScalar(pulse * (1 - trail * 0.16));
        dummy.updateMatrix();
        mesh?.setMatrixAt(index, dummy.matrix);
      }
    }
    for (const mesh of meshes) if (mesh) mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group name="ruin-fireballs">
      <instancedMesh ref={core} args={[fireballGeometry, coreMaterial, MAX_FIREBALLS]} frustumCulled={false} />
      <instancedMesh ref={inner} args={[fireballGeometry, innerMaterial, MAX_FIREBALLS]} frustumCulled={false} />
      <instancedMesh ref={glow} args={[fireballGeometry, glowMaterial, MAX_FIREBALLS]} frustumCulled={false} />
      <instancedMesh ref={firstTrail} args={[trailGeometry, trailMaterials[0], MAX_FIREBALLS]} frustumCulled={false} />
      <instancedMesh ref={secondTrail} args={[trailGeometry, trailMaterials[1], MAX_FIREBALLS]} frustumCulled={false} />
    </group>
  );
}
