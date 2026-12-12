import { fortressStairRoutes } from './pirateFortress';
import { isStair, isUpsideDownStair } from './extraBlocks';
import { BoundedCache } from './boundedCache';
import { BlockKind, voxelKey } from './voxel';
import { constructionTemplate } from './constructionTemplates';
import { heightAt, isDryAreaAt, SEA_LEVEL } from './levels';
import type { Voxel } from './voxel';

export type RuinType = 'church' | 'palace' | 'fort';
export type RuinSite = { type: RuinType; x: number; z: number; baseY: number; seed: number };
type Put = (x: number, y: number, z: number, kind: BlockKind, overwrite?: boolean, growth?: number, facing?: Voxel['facing'], text?: string) => void;
type Remove = (x: number, y: number, z: number) => void;

const layouts = {
  church: { width: 35, depth: 59, height: 44, ox: 50, oz: 50, centerZ: 4, groundOffset: 0, template: 'church', foundation: BlockKind.GrayBrick },
  palace: { width: 65, depth: 65, height: 55, ox: 150, oz: 150, centerZ: 14, groundOffset: 0, template: 'palace', foundation: BlockKind.Grass },
  fort: { width: 47, depth: 53, height: 40, ox: 150, oz: 50, centerZ: 2, groundOffset: -7, template: 'fortress', foundation: BlockKind.Stone },
} as const;
const RUIN_SPACING = 300;
const templateCache = new Map<RuinType, Voxel[]>();

function hash(x: number, y: number, z: number, seed: number) {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1442695041) + seed;
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function ruinTypeAt(cx: number, cz: number): RuinType {
  const types: RuinType[] = ['church', 'palace', 'fort'];
  return types[((cx - cz) % 3 + 3) % 3];
}

function boundsFor(type: RuinType, x: number, z: number) {
  const layout = layouts[type];
  const hx = Math.floor(layout.width / 2);
  const hz = Math.floor(layout.depth / 2);
  const centerZ = z + layout.centerZ;
  return { minX: x - hx, maxX: x + hx, minZ: centerZ - hz, maxZ: centerZ + hz };
}

const ruinSites = new Map<string, RuinSite>();

function siteFor(_type: RuinType, cx: number, cz: number, seed: number): RuinSite {
  const key = `${cx},${cz},${seed}`;
  const cached = ruinSites.get(key);
  if (cached) return cached;
  const type = ruinTypeAt(cx, cz);
  const layout = layouts[type];
  const originalX = cx * RUIN_SPACING + layout.ox + Math.floor(hash(cx, cz, type.length, seed) * 5) - 2;
  const originalZ = cz * RUIN_SPACING + layout.oz + Math.floor(hash(cx, cz, type.length + 31, seed) * 5) - 2;
  let x = originalX;
  let z = originalZ;
  search: for (let radius = 0; radius <= RUIN_SPACING; radius += 4) {
    const perimeter: Array<[number, number]> = radius === 0 ? [[0, 0]] : [];
    for (let offset = -radius; radius > 0 && offset <= radius; offset += 4) {
      perimeter.push([offset, -radius], [offset, radius]);
      if (Math.abs(offset) < radius) perimeter.push([-radius, offset], [radius, offset]);
    }
    for (const [dx, dz] of perimeter) {
      const candidateX = originalX + dx;
      const candidateZ = originalZ + dz;
      const bounds = boundsFor(type, candidateX, candidateZ);
      if (bounds.minX < cx * RUIN_SPACING || bounds.maxX >= (cx + 1) * RUIN_SPACING || bounds.minZ < cz * RUIN_SPACING || bounds.maxZ >= (cz + 1) * RUIN_SPACING) continue;
      if (!isDryAreaAt(bounds.minX, bounds.maxX, bounds.minZ, bounds.maxZ, seed)) continue;
      x = candidateX;
      z = candidateZ;
      break search;
    }
  }
  const bounds = boundsFor(type, x, z);
  const baseY = Math.max(SEA_LEVEL + 1, Math.min(...[
    [bounds.minX, bounds.minZ], [bounds.maxX, bounds.minZ], [bounds.minX, bounds.maxZ], [bounds.maxX, bounds.maxZ], [x, z],
  ].map(([px, pz]) => heightAt(px, pz, seed))));
  const site = { type, x, z, baseY, seed };
  if (ruinSites.size > 128) ruinSites.delete(ruinSites.keys().next().value!);
  ruinSites.set(key, site);
  return site;
}

export function nearestRuinOfType(x: number, z: number, seed: number, type: RuinType) {
  const cx = Math.floor(x / RUIN_SPACING);
  const cz = Math.floor(z / RUIN_SPACING);
  let nearest: (RuinSite & { distance: number }) | null = null;
  for (let dx = -2; dx <= 2; dx += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      const site = siteFor(type, cx + dx, cz + dz, seed);
      if (site.type !== type) continue;
      const distance = Math.hypot(site.x - x, site.z - z);
      if (!nearest || distance < nearest.distance) nearest = { ...site, distance };
    }
  }
  return nearest!;
}

export function nearestRuin(x: number, z: number, seed: number) {
  const cx = Math.floor(x / RUIN_SPACING);
  const cz = Math.floor(z / RUIN_SPACING);
  let nearest: (RuinSite & { distance: number }) | null = null;
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const site = siteFor('church', cx + dx, cz + dz, seed);
      const distance = Math.hypot(site.x - x, site.z - z);
      if (!nearest || distance < nearest.distance) nearest = { ...site, distance };
    }
  }
  return nearest!;
}

export function ruinHauntDetails(site: RuinSite) {
  const layout = layouts[site.type];
  return {
    bounds: boundsFor(site.type, site.x, site.z),
    ground: site.baseY + layout.groundOffset,
    doorZ: site.type === 'church' ? site.z - 22 : site.type === 'palace' ? site.z - 12 : site.z + 17,
    exitSign: site.type === 'fort' ? 1 : -1,
    label: site.type === 'church' ? 'église' : site.type === 'palace' ? 'palais' : 'château fort',
  } as const;
}

export function isInRuinFootprint(site: RuinSite, x: number, z: number, margin = 2) {
  const bounds = boundsFor(site.type, site.x, site.z);
  return x >= bounds.minX - margin && x <= bounds.maxX + margin && z >= bounds.minZ - margin && z <= bounds.maxZ + margin;
}

export function isInAnyRuinFootprint(x: number, z: number, seed: number, margin = 2) {
  return isInRuinFootprint(nearestRuin(x, z, seed), x, z, margin);
}

function foundation(site: RuinSite, put: Put, remove: Remove) {
  const layout = layouts[site.type];
  const bounds = boundsFor(site.type, site.x, site.z);
  for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 1) {
      const ground = heightAt(x, z, site.seed);
      for (let y = site.baseY + 1; y <= Math.max(ground, site.baseY + layout.height + 2); y += 1) remove(x, y, z);
      for (let y = Math.min(ground + 1, site.baseY - 1); y < site.baseY; y += 1) put(x, y, z, BlockKind.Dirt);
      put(x, site.baseY, z, layout.foundation);
    }
  }
}

function structureTemplate(type: RuinType) {
  const cached = templateCache.get(type);
  if (cached) return cached;
  const blocks = constructionTemplate(layouts[type].template);
  templateCache.set(type, blocks);
  return blocks;
}

const weatheredTemplates = new BoundedCache<string, Voxel[]>(12);

// Damage the natural ruins only; construction-menu buildings keep their complete template.
export function weatheredRuinTemplate(type: RuinType, seed: number): Voxel[] {
  const key = `${type}:${seed}`;
  const cached = weatheredTemplates.get(key);
  if (cached) return cached;
  const source = structureTemplate(type);
  const columns = new Map<string, number>();
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const block of source) {
    const column = `${block.x},${block.z}`;
    columns.set(column, Math.max(columns.get(column) ?? 0, block.y));
    minX = Math.min(minX, block.x); maxX = Math.max(maxX, block.x);
    minZ = Math.min(minZ, block.z); maxZ = Math.max(maxZ, block.z);
  }
  const paths = type === 'fort' ? fortressStairRoutes().flat() : source.filter(b => isStair(b.kind) && b.facing && !isUpsideDownStair(b));
  const passage = new Set(paths.flatMap(b => [1, 2, 3].map(dy => voxelKey(b.x, b.y + dy, b.z))));
  // Keep the landing beside each flight as well: an intact last step must not
  // lead straight into a collapsed floor. The remaining walls/roofs still erode.
  const pathBlocks = new Set(paths.flatMap(b => [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dz => voxelKey(b.x + dx, b.y, b.z + dz)))));
  const kept = new Map<string, Voxel>();
  const side = seed % 2 === 0 ? minX : maxX;
  for (const block of source) {
    const { x, y, z } = block;
    if (pathBlocks.has(voxelKey(x, y, z))) { kept.set(voxelKey(x, y, z), { ...block }); continue; }
    const columnTop = columns.get(`${x},${z}`)!;
    const edgeLoss = Math.floor(hash(Math.floor(x / 3), 0, Math.floor(z / 3), seed + 71) * 4);
    // Broad, connected collapsed sections extend through their roofs, so no ceiling floats above a breach.
    const breach = Math.hypot((x - side) / 1.25, z - (minZ + (maxZ - minZ) * .62));
    const secondBreach = Math.hypot((x - (side === minX ? maxX : minX)) / .9, z - (minZ + (maxZ - minZ) * .25));
    const brokenHeight = 4 + Math.floor(hash(Math.floor(x / 2), 0, Math.floor(z / 2), seed + 83) * 4);
    if (breach < 9 && y > brokenHeight || secondBreach < 6 && y > brokenHeight + 5) continue;
    const roofGap = Math.hypot(x + 3, (z - (minZ + maxZ) / 2) * .8) < 7;
    if (roofGap && y > 14) continue;
    if (columnTop > 10 && y > columnTop - edgeLoss) continue;
    kept.set(voxelKey(x, y, z), { ...block });
  }
  const masonry = new Set<BlockKind>([BlockKind.Stone, BlockKind.GrayBrick, BlockKind.BeigeBrick, BlockKind.WhiteBrick, BlockKind.ConcreteGray, BlockKind.ConcreteLightGray]);
  const vines: Voxel[] = [];
  for (const block of kept.values()) {
    if (block.y < 2 || !masonry.has(block.kind)) continue;
    // The same horizontal seed across a wall column makes hanging strips, not isolated green dots.
    if (hash(Math.floor(block.x / 2), 0, Math.floor(block.z / 2), seed + 91) < .78) continue;
    const top = columns.get(`${block.x},${block.z}`)!;
    if (block.y > top - 1 || block.y < Math.max(2, top - 7 - Math.floor(hash(block.x, 0, block.z, seed + 93) * 12))) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = block.x + dx, z = block.z + dz;
      if (!passage.has(voxelKey(x, block.y, z)) && !kept.has(voxelKey(x, block.y, z))) vines.push({ x, y: block.y, z, kind: BlockKind.JungleVine });
    }
  }
  for (const vine of vines) kept.set(voxelKey(vine.x, vine.y, vine.z), vine);
  const result = [...kept.values()];
  weatheredTemplates.set(key, result);
  return result;
}

function buildStructure(site: RuinSite, put: Put, remove: Remove) {
  foundation(site, put, remove);
  const ground = site.baseY + layouts[site.type].groundOffset;
  for (const block of weatheredRuinTemplate(site.type, site.seed)) {
    put(site.x + block.x, ground + block.y, site.z + block.z, block.kind, true, block.growth, block.facing, block.text);
  }
}

function rubble(site: RuinSite, put: Put) {
  const bounds = boundsFor(site.type, site.x, site.z);
  const routes = site.type === 'fort' ? fortressStairRoutes().flat() : structureTemplate(site.type).filter(b => isStair(b.kind));
  const clear = new Set(routes.flatMap(b => [-1, 0, 1].flatMap(dx => [-1, 0, 1].map(dz => `${site.x + b.x + dx},${site.z + b.z + dz}`))));
  for (let x = bounds.minX + 1; x < bounds.maxX; x += 1) {
    for (let z = bounds.minZ + 1; z < bounds.maxZ; z += 1) {
      if (Math.abs(x - site.x) <= 2 || clear.has(`${x},${z}`)) continue;
      if (hash(Math.floor(x / 2), site.baseY, Math.floor(z / 2), site.seed + 19) > 0.88 && hash(x, 0, z, site.seed + 21) > 0.35) put(x, site.baseY + 1, z, (x + z) % 3 === 0 ? BlockKind.SlabStone : BlockKind.GrayBrick, false);
    }
  }
}

// Include a one-column halo: an excavation can expose a cliff in the adjacent chunk.
export function ruinTerrainCutsForChunk(cx: number, cz: number, seed: number) {
  const cuts = new Map<string, number>();
  const minX = cx * 16 - 1, maxX = (cx + 1) * 16;
  const minZ = cz * 16 - 1, maxZ = (cz + 1) * 16;
  const cellX = Math.floor(cx * 16 / RUIN_SPACING), cellZ = Math.floor(cz * 16 / RUIN_SPACING);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const site = siteFor('church', cellX + dx, cellZ + dz, seed);
    const bounds = boundsFor(site.type, site.x, site.z);
    for (let x = Math.max(minX, bounds.minX); x <= Math.min(maxX, bounds.maxX); x++)
      for (let z = Math.max(minZ, bounds.minZ); z <= Math.min(maxZ, bounds.maxZ); z++)
        cuts.set(`${x},${z}`, site.baseY + 1);
  }
  return cuts;
}

export function generateRuinsForChunk(cx: number, cz: number, seed: number, put: Put, remove: Remove) {
  const cellX = Math.floor(cx * 16 / RUIN_SPACING);
  const cellZ = Math.floor(cz * 16 / RUIN_SPACING);
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dz = -1; dz <= 1; dz += 1) {
      const site = siteFor('church', cellX + dx, cellZ + dz, seed);
      const bounds = boundsFor(site.type, site.x, site.z);
      if (bounds.maxX < cx * 16 || bounds.minX >= (cx + 1) * 16 || bounds.maxZ < cz * 16 || bounds.minZ >= (cz + 1) * 16) continue;
      buildStructure(site, put, remove);
      rubble(site, put);
    }
  }
}
