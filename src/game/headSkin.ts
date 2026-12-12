import { Matrix4, Mesh, Quaternion, Sphere, Vector3 } from 'three';
import type { Box3, Object3D } from 'three';

type SkinBinding = { mesh: Mesh; rest: Float32Array; normals: Float32Array | null; weights: Float32Array; affected: number[]; toRoot: Matrix4; fromRoot: Matrix4 };
const bindings = new WeakMap<Object3D, { meshes: SkinBinding[]; rotation: Quaternion }>();
const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t); };

export function prepareHeadSkin(root: Object3D, head: Object3D, bounds: Box3, neck: number) {
  // Keep a continuous surface at the neck. The pivot drives accessories and skin
  // weights, rather than pulling whole triangles away from the shoulders.
  for (const mesh of [...head.children]) {
    if (!(mesh instanceof Mesh) || !mesh.name.startsWith('character-appearance-')) continue;
    mesh.position.add(head.position);
    root.add(mesh);
  }
  const neckY = bounds.min.y + (bounds.max.y - bounds.min.y) * neck;
  const offset = head.position.y - neckY;
  for (const child of head.children) child.position.y += offset;
  head.position.y = neckY;
  const cover = head.getObjectByName('head-neck-cover');
  if (cover) cover.visible = false;
  head.userData.skin = { floor: bounds.min.y, height: bounds.max.y - bounds.min.y, width: bounds.max.x - bounds.min.x, centerX: (bounds.min.x + bounds.max.x) / 2, neck };
}

export function updateHeadSkin(head: Object3D) {
  const settings = head.userData.skin;
  const root = head.parent;
  if (!settings || !root) return;
  let binding = bindings.get(head);
  const point = new Vector3();
  if (!binding) {
    const meshes: SkinBinding[] = [];
    // Bind in the neutral pose; only translation offsets separate the rig parts.
    root.traverse(object => {
      if (!(object instanceof Mesh) || !object.name.startsWith('character-appearance-')) return;
      const positions = object.geometry.getAttribute('position');
      // GLB accessors can be interleaved with UVs/normals; copy coordinates explicitly.
      const rest = new Float32Array(positions.count * 3);
      for (let i = 0; i < positions.count; i++) rest.set([positions.getX(i), positions.getY(i), positions.getZ(i)], i * 3);
      const normal = object.geometry.getAttribute('normal');
      const offset = new Vector3();
      for (let parent: Object3D | null = object; parent && parent !== root; parent = parent.parent) offset.add(parent.position);
      const toRoot = new Matrix4().makeTranslation(offset.x, offset.y, offset.z), fromRoot = toRoot.clone().invert();
      const weights = new Float32Array(positions.count);
      const affected: number[] = [];
      for (let i = 0; i < positions.count; i++) {
        point.fromArray(rest, i * 3).applyMatrix4(toRoot);
        const y = (point.y - settings.floor) / settings.height;
        const x = Math.abs(point.x - settings.centerX) / settings.width;
        const vertical = smooth((y - settings.neck + 0.06) / 0.14);
        const central = 1 - smooth((x - 0.17) / 0.13);
        const upper = smooth((y - settings.neck - 0.07) / 0.12);
        const weight = x >= 0.3 && y < settings.neck + 0.12 ? 0 : vertical * (central + (1 - central) * upper);
        weights[i] = weight;
        if (weight > 0) affected.push(i);
      }
      if (affected.length === 0) return;
      // Cached characters share their neutral geometry, never their deformation buffers.
      object.geometry = object.geometry.clone();
      const normals = normal ? new Float32Array(normal.count * 3) : null;
      if (normal && normals) for (let i = 0; i < normal.count; i++) normals.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
      // Rotation and its weighted blend stay inside this sphere about the neck.
      // This avoids rescanning every vertex for a new bounding sphere each frame.
      const center = head.position.clone().applyMatrix4(fromRoot);
      let radiusSquared = 0;
      for (let i = 0; i < positions.count; i++) radiusSquared = Math.max(radiusSquared, point.fromArray(rest, i * 3).distanceToSquared(center));
      object.geometry.boundingSphere = new Sphere(center, Math.sqrt(radiusSquared) + 0.0001);
      object.geometry.boundingBox = null;
      meshes.push({ mesh: object, rest, normals, weights, affected, toRoot, fromRoot });
    });
    binding = { meshes, rotation: new Quaternion(0, 0, 0, 0) };
    bindings.set(head, binding);
  }
  if (1 - Math.abs(binding.rotation.dot(head.quaternion)) < 1e-8) return;
  binding.rotation.copy(head.quaternion);
  const rotated = new Vector3(), normal = new Vector3();
  for (const { mesh, rest, normals, weights, affected, toRoot, fromRoot } of binding.meshes) {
    const positions = mesh.geometry.getAttribute('position'), targetNormals = mesh.geometry.getAttribute('normal');
    for (const i of affected) {
      const weight = weights[i];
      point.fromArray(rest, i * 3).applyMatrix4(toRoot);
      rotated.copy(point).sub(head.position).applyQuaternion(head.quaternion).add(head.position);
      point.lerp(rotated, weight).applyMatrix4(fromRoot);
      positions.setXYZ(i, point.x, point.y, point.z);
      if (normals && targetNormals) {
        normal.fromArray(normals, i * 3); rotated.copy(normal).applyQuaternion(head.quaternion);
        normal.lerp(rotated, weight).normalize();targetNormals.setXYZ(i, normal.x, normal.y, normal.z);
      }
    }
    positions.needsUpdate = true;
    if (targetNormals) targetNormals.needsUpdate = true;
  }
}

export function disposeHeadSkin(head: Object3D) {
  const binding = bindings.get(head);
  if (!binding) return;
  for (const { mesh } of binding.meshes) mesh.geometry.dispose();
  bindings.delete(head);
}
