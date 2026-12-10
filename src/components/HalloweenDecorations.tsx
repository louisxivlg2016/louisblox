import { Object3D } from 'three';
import { HALLOWEEN_PUMPKINS } from '../game/halloween';

const transform = new Object3D();

export function HalloweenDecorations() {
  const count = HALLOWEEN_PUMPKINS.length;
  return <group name="halloween-pumpkins">
    <instancedMesh args={[undefined, undefined, count]} ref={(mesh) => {
      if (!mesh) return;
      HALLOWEEN_PUMPKINS.forEach(([x, y, z], index) => {
        transform.position.set(x, y, z);
        transform.scale.set(0.9, 0.82, 0.9);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }}><boxGeometry /><meshLambertMaterial color="#e87916" emissive="#6b2504" emissiveIntensity={0.35} transparent={false} opacity={1} depthWrite /></instancedMesh>
    <instancedMesh args={[undefined, undefined, count]} ref={(mesh) => {
      if (!mesh) return;
      HALLOWEEN_PUMPKINS.forEach(([x, y, z], index) => {
        transform.position.set(x, y + 0.53, z);
        transform.scale.set(0.16, 0.3, 0.16);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }}><boxGeometry /><meshLambertMaterial color="#3f722c" transparent={false} opacity={1} depthWrite /></instancedMesh>
    <instancedMesh args={[undefined, undefined, count * 8]} ref={(mesh) => {
      if (!mesh) return;
      let index = 0;
      for (const [x, y, z] of HALLOWEEN_PUMPKINS) for (const side of [-1, 1]) {
        for (const eye of [-1, 1]) {
          transform.position.set(x + eye * 0.21, y + 0.13, z + side * 0.456);
          transform.scale.set(0.17, 0.17, 0.025);
          transform.updateMatrix();
          mesh.setMatrixAt(index++, transform.matrix);
        }
        transform.position.set(x, y - 0.16, z + side * 0.456);
        transform.scale.set(0.47, 0.12, 0.025);
        transform.updateMatrix();
        mesh.setMatrixAt(index++, transform.matrix);
        transform.position.set(x + 0.17, y - 0.08, z + side * 0.456);
        transform.scale.set(0.1, 0.12, 0.025);
        transform.updateMatrix();
        mesh.setMatrixAt(index++, transform.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }}><boxGeometry /><meshBasicMaterial color="#ffe56b" transparent={false} opacity={1} depthWrite /></instancedMesh>
  </group>;
}
