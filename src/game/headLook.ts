import { updateHeadSkin } from './headSkin';
import type { Object3D } from 'three';

export const MAX_HEAD_YAW = Math.PI * 0.38;
export const angleDifference = (target: number, current: number) => Math.atan2(Math.sin(target - current), Math.cos(target - current));

// Move only the existing neck pivot; the torso, shoulder pivots and mesh stay intact.
export function updateHeadLook(head: Object3D, yaw: number, pitch: number, bodyYaw: number, delta: number, fullCharacter = true) {
  const amount = 1 - Math.exp(-14 * Math.min(delta, 0.1));
  const targetYaw = Math.max(-MAX_HEAD_YAW, Math.min(MAX_HEAD_YAW, angleDifference(yaw, bodyYaw)));
  const targetPitch = Math.max(-0.9, Math.min(0.9, fullCharacter ? -pitch : pitch));
  head.rotation.order = 'YXZ';
  head.rotation.y += angleDifference(targetYaw, head.rotation.y) * amount;
  head.rotation.x += (targetPitch - head.rotation.x) * amount;
  head.rotation.z = 0;
  updateHeadSkin(head);
}
