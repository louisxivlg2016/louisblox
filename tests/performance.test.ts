import { expect, test } from 'bun:test';
import { Box3, BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, InterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { BoundedCache } from '../src/game/boundedCache';
import { compactGeometry } from '../src/game/compactGeometry';
import { prepareHeadSkin, updateHeadSkin } from '../src/game/headSkin';
import { updateHeadLook, MAX_HEAD_YAW } from '../src/game/headLook';

test('bounded terrain cache agrees with FIFO through repeated saturation and overwrites', () => {
  const cache = new BoundedCache<number, number>(64), reference = new Map<number, number>();
  for (let i = 0; i < 20000; i++) {
    const key = i % 3 ? i % 127 : (i * 13) % 127;
    cache.set(key, i);reference.set(key, i);
    if (reference.size > 64) reference.delete(reference.keys().next().value!);
    expect(cache.size).toBe(reference.size);
    for (let n = 0; n < 127; n++) expect(cache.get(n)).toBe(reference.get(n));
  }
});

test('rig compaction preserves every triangle, UV and normal, including interleaved accessors', () => {
  const source = new BufferGeometry();
  const values = new Float32Array([0, 0, 0, 99, 1, 0, 0, 99, 0, 1, 0, 99, 7, 8, 9, 99]);
  source.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(values, 4), 3, 0));
  source.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, .5, .5], 2));
  const indices = [2, 0, 1, 1, 0, 2];
  const compact = compactGeometry(source, indices);
  expect(compact.attributes.position.count).toBe(3);
  expect(compact.index!.count).toBe(indices.length);
  for (let i = 0; i < indices.length; i++) for (const name of ['position', 'uv']) {
    for (let c = 0; c < source.attributes[name].itemSize; c++) expect(compact.attributes[name].getComponent(compact.index!.getX(i), c)).toBe(source.attributes[name].getComponent(indices[i], c));
  }
  expect(Array.from(values)).toEqual([0, 0, 0, 99, 1, 0, 0, 99, 0, 1, 0, 99, 7, 8, 9, 99]);
});

test('head deformation keeps shoulders fixed and every pose inside its conservative bounds', () => {
  const root = new Group(), head = new Group();root.add(head);head.position.y = 1.36;
  const mesh = new Mesh(new BoxGeometry(1, 2, .6, 4, 20, 2), new MeshBasicMaterial());
  mesh.name = 'character-appearance-test';mesh.position.y = 1;root.add(mesh);
  const neutral = mesh.geometry.attributes.position.array.slice();
  prepareHeadSkin(root, head, new Box3(new Vector3(-.5, 0, -.3), new Vector3(.5, 2, .3)), .68);
  for (let i = 0; i < 120; i++) updateHeadLook(head, 2, 1, 0, 1 / 60);
  expect(Math.abs(head.rotation.y - MAX_HEAD_YAW)).toBeLessThan(.001);
  const position = mesh.geometry.attributes.position, point = new Vector3();let moved = 0;
  for (let i = 0; i < position.count; i++) {
    if (neutral[i * 3 + 1] + 1 < 1.24 || Math.abs(neutral[i * 3]) >= .3 && neutral[i * 3 + 1] + 1 < 1.6) {
      for (let c = 0; c < 3; c++) expect(position.getComponent(i, c)).toBe(neutral[i * 3 + c]);
    } else if (Math.abs(position.getX(i) - neutral[i * 3]) > .001) moved++;
  }
  expect(moved).toBeGreaterThan(0);
  for (let i = 0; i < 60; i++) {
    head.rotation.set(Math.sin(i) * .9, Math.cos(i) * MAX_HEAD_YAW, 0);updateHeadSkin(head);
    for (let v = 0; v < position.count; v++) expect(mesh.geometry.boundingSphere!.containsPoint(point.fromBufferAttribute(position, v))).toBe(true);
  }
  head.rotation.set(0, 0, 0);updateHeadSkin(head);
  for (let i = 0; i < position.count; i++) for (let c = 0; c < 3; c++) expect(Math.abs(position.getComponent(i, c) - neutral[i * 3 + c])).toBeLessThan(.00001);
});

// The water simulation must find placed sources through the water index, even
// after replacing/removing blocks and loading a different world in the same ECS.
import { createWorld } from 'koota';
import { addVoxel, getBlockIndex, getBlockRevision, getWaterIndex, loadLevel, removeVoxel, setVoxelFloodSource } from '../src/game/chunks';
import { waterSystem } from '../src/game/systems/waterSystem';
import { BlockKind, voxelKey } from '../src/game/voxel';
import { useGameStore } from '../src/game/store';

test('indexed water still floods and terrain query revisions follow edits and world replacement', () => {
  useGameStore.setState({ gameplayMode: 'creative', worldTemplate: 'nature', mode: 'menu' });
  const world = createWorld();loadLevel(world);
  const oldIndex = getBlockIndex(world), before = getBlockRevision(world);
  const source = addVoxel(world, 0, 80, 0, BlockKind.Water, undefined, undefined, 0, undefined, undefined, false, true)!;
  setVoxelFloodSource(world, source, true, true);
  expect(getBlockRevision(world)).toBeGreaterThan(before);
  expect(getWaterIndex(world).get(voxelKey(0, 80, 0))).toBe(source);
  waterSystem(world, .36);
  expect(getWaterIndex(world).has(voxelKey(0, 79, 0))).toBe(true);
  const revision = getBlockRevision(world);
  removeVoxel(world, { block: source, x: 0, y: 80, z: 0, distance: 1, normal: { x: 0, y: 1, z: 0 } }, true);
  expect(getWaterIndex(world).has(voxelKey(0, 80, 0))).toBe(false);
  expect(getBlockRevision(world)).toBeGreaterThan(revision);
  loadLevel(world, 1);
  expect(getBlockIndex(world)).not.toBe(oldIndex);
  expect(getWaterIndex(world).has(voxelKey(0, 80, 0))).toBe(false);
  world.destroy();
});

import { listWorlds, writeWorldSave } from '../src/game/save';
import type { WorldSave } from '../src/game/chunks';

test('saving does not parse other worlds, preserves their photos and still rejects a newer revision', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map<string, string>(), reads: string[] = [];
  const storage = { getItem(key: string) { reads.push(key); return data.get(key) ?? null; }, setItem(key: string, value: string) { data.set(key, value); }, removeItem(key: string) { data.delete(key); }, key(index: number) { return [...data.keys()][index]; }, get length() { return data.size; } };
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const save = { version: 5, generation: 0, gameplayMode: 'creative', seed: 73421, selected: 0, apples: 0, elapsed: 0, player: { x: 0, y: 10, z: 0, yaw: 0, pitch: 0, flying: false }, edits: [] } as WorldSave;
    const thumbnail = 'data:image/jpeg;base64,AAAA';
    data.set('louisblox-worlds-v1', JSON.stringify([{ id: 'metadata-test', name: 'Test', updatedAt: 0 }, { id: 'other-world', name: 'Other', updatedAt: 0 }]));
    data.set('louisblox-world-other-world', JSON.stringify({ ...save, thumbnail }));
    expect(writeWorldSave('metadata-test', save, 'Test')).not.toBeNull();
    expect(reads).not.toContain('louisblox-world-other-world');
    expect(listWorlds().find(world => world.id === 'other-world')?.thumbnail).toBe(thumbnail);
    const newer = JSON.stringify({ ...save, revision: 999 });
    data.set('louisblox-world-metadata-test', newer);
    expect(writeWorldSave('metadata-test', save, 'Test')).toBeNull();
    expect(data.get('louisblox-world-metadata-test')).toBe(newer);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});
