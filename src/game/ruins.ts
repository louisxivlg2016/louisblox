import { BlockKind } from './voxel';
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
      for (let y = site.baseY + layout.groundOffset + 1; y <= Math.max(ground, site.baseY + layout.height + 2); y += 1) remove(x, y, z);
      for (let y = ground + 1; y < site.baseY; y += 1) put(x, y, z, BlockKind.Dirt);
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

function buildStructure(site: RuinSite, put: Put, remove: Remove) {
  const layout = layouts[site.type];
  foundation(site, put, remove);
  const ground = site.baseY + layout.groundOffset;
  for (const block of structureTemplate(site.type)) {
    const x = site.x + block.x;
    const y = ground + block.y;
    const z = site.z + block.z;
    // Localised collapses leave readable walls and arches, rather than random pinholes.
    const bounds = boundsFor(site.type, site.x, site.z);
    const breachX = site.seed % 2 === 0 ? bounds.minX + 2 : bounds.maxX - 2;
    const breachZ = site.z + 8;
    const distance = Math.hypot((x - breachX) / 1.2, z - breachZ);
    const brokenTop = 5 + Math.floor(hash(x, 0, z, site.seed + 71) * 3);
    if (distance < 5 && y > ground + brokenTop) continue;
    const roofGap = Math.hypot(x - site.x + 3, (z - site.z - 14) * 0.8) < 5;
    if (roofGap && y > ground + 14) continue;
    if (y > ground + 12 && distance < 7 && hash(x, y, z, site.seed + 71) < 0.12) continue;
    put(x, y, z, block.kind, true, block.growth, block.facing, block.text);
  }
}

function vines(site: RuinSite, put: Put) {
  const bounds = boundsFor(site.type, site.x, site.z);
  for (let y = 1; y <= 3; y += 1) {
    for (let x = bounds.minX; x <= bounds.maxX; x += 1) {
      if (hash(x, y, site.z, site.seed + 91) > 0.86) {
        put(x, site.baseY + y, bounds.minZ - 1, BlockKind.Leaves, false);
        put(x, site.baseY + y, bounds.maxZ + 1, BlockKind.Leaves, false);
      }
    }
    for (let z = bounds.minZ; z <= bounds.maxZ; z += 1) {
      if (hash(site.x, y, z, site.seed + 93) > 0.86) {
        put(bounds.minX - 1, site.baseY + y, z, BlockKind.Leaves, false);
        put(bounds.maxX + 1, site.baseY + y, z, BlockKind.Leaves, false);
      }
    }
  }
}

function rubble(site: RuinSite, put: Put) {
  const bounds = boundsFor(site.type, site.x, site.z);
  for (let x = bounds.minX + 1; x < bounds.maxX; x += 1) {
    for (let z = bounds.minZ + 1; z < bounds.maxZ; z += 1) {
      if (hash(x, site.baseY, z, site.seed + 19) > 0.94) put(x, site.baseY + 1, z, (x + z) % 3 === 0 ? BlockKind.SlabStone : BlockKind.GrayBrick, false);
    }
  }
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
      vines(site, put);
      rubble(site, put);
    }
  }
}
