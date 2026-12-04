import { Vector3 } from 'three';
import type { Camera } from 'three';

let camera: Camera | null = null;

export function setPlayerCamera(next: Camera) {
  camera = next;
}

export function playerCameraAim(fallback: Vector3, state: { yaw: number; pitch: number }) {
  if (camera) {
    const origin = camera.position.clone();
    const direction = camera.getWorldDirection(new Vector3()).normalize();
    origin.addScaledVector(direction, 0.8);
    return { origin, direction };
  }
  const direction = new Vector3(-Math.sin(state.yaw) * Math.cos(state.pitch), Math.sin(state.pitch), -Math.cos(state.yaw) * Math.cos(state.pitch)).normalize();
  const origin = fallback.clone().add(new Vector3(0, 1.62, 0)).addScaledVector(direction, 0.8);
  return { origin, direction };
}
