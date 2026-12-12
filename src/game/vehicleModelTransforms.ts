import { Box3, Vector3 } from 'three';
import type { Object3D } from 'three';

// The Hunyuan city car faces +X. Fit it into the existing car footprint without
// stretching the body or wheels; previews and the driven car share this pose.
export function fitBlueCityCar(model: Object3D) {
  model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const scale = Math.min(2.6 / Math.max(size.x, .001), 2.2 / Math.max(size.y, .001), 4.8 / Math.max(size.z, .001));
  const center = bounds.getCenter(new Vector3()).multiplyScalar(scale);
  model.scale.setScalar(scale);
  model.position.set(-center.x, -bounds.min.y * scale, -center.z);
  model.updateMatrixWorld(true);
}
