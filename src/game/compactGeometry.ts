import { BufferGeometry, Float32BufferAttribute } from 'three';

// Keep exactly the referenced vertices, in their original triangle order. A rig
// part must not upload (or deform) all the unused vertices of the entire body.
export function compactGeometry(source: BufferGeometry, indices: readonly number[]) {
  const vertices: number[] = [];
  const remap = new Map<number, number>();
  const compactIndices = indices.map(index => {
    let mapped = remap.get(index);
    if (mapped === undefined) {
      mapped = vertices.length;
      vertices.push(index);
      remap.set(index, mapped);
    }
    return mapped;
  });
  const result = new BufferGeometry();
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const values = new Float32Array(vertices.length * attribute.itemSize);
    for (let i = 0; i < vertices.length; i++) {
      for (let c = 0; c < attribute.itemSize; c++) values[i * attribute.itemSize + c] = attribute.getComponent(vertices[i], c);
    }
    result.setAttribute(name, new Float32BufferAttribute(values, attribute.itemSize));
  }
  return result.setIndex(compactIndices);
}
