import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';
import { useMazeCourseStore } from './mazeCourses';

export function mazeCourseLength(course: number) {
  return 65 + Math.max(0, Math.min(99, Math.floor(course))) * 2;
}

export function mazeCourseFinishZ(course: number) {
  return 158 - mazeCourseLength(course) + 1;
}

export function mazePlaygroundBounds(course = useMazeCourseStore.getState().index) {
  const finishZ = mazeCourseFinishZ(course);
  return { minX: 93.5, maxX: 162.5, minZ: finishZ - 6.5, maxZ: 162.5 };
}

export const MAZE_PLAYGROUND_BOUNDS = mazePlaygroundBounds(0);

export function mazePlaygroundSpawn(index = 0) {
  return { x: 122 + Math.abs(index) % 8 * 2, y: 8.51, z: 154 + Math.floor(Math.abs(index) / 8) % 3 * 2, yaw: 0 };
}

export function isMazePlaygroundChunk(cx: number, cz: number) {
  const bounds = mazePlaygroundBounds();
  return cx * CHUNK_SIZE + CHUNK_SIZE > bounds.minX && cx * CHUNK_SIZE < bounds.maxX && cz * CHUNK_SIZE + CHUNK_SIZE > bounds.minZ && cz * CHUNK_SIZE < bounds.maxZ;
}

function courseLanes(course: number) {
  const lanes = new Map<number, number>();
  const finishZ = mazeCourseFinishZ(course);
  const amplitude = Math.min(6, 2 + Math.floor(course / 20));
  let lane = 124;
  for (let z = 158; z >= finishZ + 6; z -= 1) {
    const target = z <= finishZ + 10 ? 128 : Math.max(121, Math.min(135, Math.round(128 + Math.sin(z * 0.29 + course * 1.7) * amplitude + Math.sin(z * 0.11 + course * 2.3) * 2)));
    lane += Math.max(-1, Math.min(1, target - lane));
    lanes.set(z, lane);
  }
  return lanes;
}

function lavaBands(course: number) {
  const count = Math.min(14, 2 + Math.floor(course / 8));
  const length = Math.min(9, 4 + Math.floor(course / 20));
  const first = 150;
  const last = mazeCourseFinishZ(course) + 12;
  const span = Math.max(count, first - last);
  const bands: Array<[number, number]> = [];
  for (let index = 0; index < count; index += 1) {
    const center = Math.round(first - (index + 1) * span / (count + 1));
    const start = center - Math.floor(length / 2);
    bands.push([start, start + length - 1]);
  }
  return bands;
}

function generateMazeVariant(cx: number, cz: number, course: number): GeneratedChunk {
  const blocks = new Map<string, Voxel>();
  const put = (x: number, y: number, z: number, kind: BlockKind, extra: Partial<Voxel> = {}) => blocks.set(voxelKey(x, y, z), { x, y, z, kind, ...extra });
  const colors = [BlockKind.ConcreteOrange, BlockKind.ConcreteYellow, BlockKind.ConcreteLime, BlockKind.ConcreteCyan, BlockKind.ConcretePurple, BlockKind.ConcretePink];
  const pathColor = colors[course % colors.length];
  const lanes = courseLanes(course);
  const finishZ = mazeCourseFinishZ(course);
  const bands = lavaBands(course);
  const pathWidth = course >= 50 ? 1 : 2;
  const inLava = (z: number) => z < 152 && bands.some(([start, end]) => z >= start && z <= end);

  for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x += 1) for (let z = cz * CHUNK_SIZE; z < (cz + 1) * CHUNK_SIZE; z += 1) {
    if (x < 93 || x > 163 || z < finishZ - 6 || z > 163) continue;
    const startPlatform = x >= 119 && x <= 137 && z >= 152 && z <= 160;
    const finishPlatform = x >= 120 && x <= 136 && z >= finishZ - 4 && z <= finishZ + 5;
    if (startPlatform) put(x, 8, z, z % 2 === 0 ? BlockKind.ConcreteWhite : BlockKind.ConcreteLightBlue);
    if (finishPlatform) put(x, 8, z, pathColor);
    if (x === 93 || x === 163 || z === 163 || z === finishZ - 6) for (let y = 9; y <= 11; y += 1) put(x, y, z, BlockKind.Stone);
    if (inLava(z) && x >= 119 && x <= 137) put(x, 8, z, BlockKind.Wildfire);
  }

  for (const [start, end] of bands) for (let z = start - 1; z <= end + 1; z += 2) {
    const x = lanes.get(z);
    if (x === undefined) continue;
    for (let dx = 0; dx < pathWidth; dx += 1) put(x + dx, 9, z, dx === 0 ? pathColor : BlockKind.ConcreteLightBlue);
  }

  const wallCount = Math.min(10, 2 + Math.floor(course / 10));
  const firstWall = 146;
  const lastWall = finishZ + 14;
  for (let index = 0; index < wallCount; index += 1) {
    const z = Math.round(firstWall - (index + 1) * (firstWall - lastWall) / (wallCount + 1));
    if (inLava(z)) continue;
    const gap = lanes.get(z);
    if (gap === undefined) continue;
    for (let x = 119; x <= 137; x += 1) {
      if (Math.abs(x - gap) <= 2) continue;
      for (let y = 9; y <= 11; y += 1) put(x, y, z, colors[(course + 2) % colors.length]);
    }
  }

  const obstacleStep = Math.max(1, 4 - Math.floor(course / 25));
  for (let z = finishZ + 10; z <= 146; z += obstacleStep) {
    if (inLava(z)) continue;
    const x = lanes.get(z);
    if (x === undefined) continue;
    for (let dx = 0; dx < pathWidth; dx += 1) put(x + dx, 9, z, colors[(course + z) % colors.length]);
  }

  for (const side of [-1, 1]) for (let z = finishZ + 12; z <= 140; z += 7) {
    if (inLava(z)) continue;
    const x = 128 + side * (8 + course % 3);
    if (Math.abs(x - lanes.get(z)!) <= 2) continue;
    for (let y = 9; y <= 10 + Math.min(3, Math.floor(course / 25)); y += 1) put(x, y, z, colors[(course + 3) % colors.length]);
  }

  for (let z = 158; z >= finishZ + 6; z -= 1) {
    if (inLava(z)) continue;
    const x = lanes.get(z)!;
    for (let dx = 0; dx < pathWidth; dx += 1) {
      if (!blocks.has(voxelKey(x + dx, 9, z))) put(x + dx, 8, z, z % 5 === 0 ? BlockKind.ConcreteWhite : pathColor);
    }
  }

  put(120, 9, 158, BlockKind.Sign, { text: `Parcours ${course + 1}/100 · ${mazeCourseLength(course)} blocs · Suis le chemin coloré jusqu'au gâteau !`, facing: 'north' });
  put(128, 9, finishZ, BlockKind.Food, { food: 'cake' });
  put(130, 9, finishZ, BlockKind.Sign, { text: `Sortie du parcours ${course + 1}`, facing: 'south' });
  return { blocks: [...blocks.values()], water: [] };
}

export function generateMazePlaygroundChunk(cx: number, cz: number): GeneratedChunk {
  return generateMazeVariant(cx, cz, useMazeCourseStore.getState().index);
}
