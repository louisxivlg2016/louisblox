import { BlockKind, voxelKey } from './voxel';
import { churchBlocks } from './churches';
import type { Voxel } from './voxel';
import type { GeneratedChunk } from './levels';
import { CITY_CENTER_LIMIT, CITY_LIMIT } from './worldMode';
import { generateCountrysideChunk } from './countryside';
import { writeChurch } from './constructionTemplates';
import { HISTORIC_CAPITALS, historicCapitalAt, writeHistoricLandmark } from './historicCapitals';
import { writeParisBuilding, writeParisMetro } from './parisArchitecture';
import { writeModernTower } from './modernTower';

const GROUND = 5;
const BLOCK_SIZE = 48;

export const CITY_SPAWN = { x: 3, y: GROUND + 0.51, z: 0 };

function hash(x: number, z: number, seed: number) {
  let value = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

export function generateCityChunk(cx: number, cz: number, seed: number, modern: boolean): GeneratedChunk {
  if (!modern && Math.max(Math.abs(cx * 16 + 8), Math.abs(cz * 16 + 8)) > CITY_CENTER_LIMIT) return generateCountrysideChunk(cx, cz, seed);
  const blocks = new Map<string, Voxel>();
  const water: Array<{ x: number; z: number }> = [];
  const minX = cx * 16;
  const minZ = cz * 16;
  const put = (x: number, y: number, z: number, kind: BlockKind, facing?: Voxel['facing'], open?: boolean, growth?: number, text?: string) => {
    if (x < minX || x >= minX + 16 || z < minZ || z >= minZ + 16) return;
    if (Math.abs(x) > CITY_LIMIT || Math.abs(z) > CITY_LIMIT) return;
    blocks.set(voxelKey(x, y, z), { x, y, z, kind, ...(facing ? { facing } : {}), ...(open !== undefined ? { open } : {}), ...(growth !== undefined ? { growth } : {}), ...(text !== undefined ? { text } : {}) });
  };
  const addWater = (x: number, z: number) => {
    if (x >= minX && x < minX + 16 && z >= minZ && z < minZ + 16 && Math.abs(x) <= CITY_LIMIT && Math.abs(z) <= CITY_LIMIT) water.push({ x, z });
  };

  for (let x = minX; x < minX + 16; x++) {
    for (let z = minZ; z < minZ + 16; z++) {
      if (Math.abs(x) > CITY_LIMIT || Math.abs(z) > CITY_LIMIT) continue;
      const cellX = ((x % BLOCK_SIZE) + BLOCK_SIZE) % BLOCK_SIZE;
      const cellZ = ((z % BLOCK_SIZE) + BLOCK_SIZE) % BLOCK_SIZE;
      const road = cellX < 8 || cellZ < 8;
      const sea = modern && z >= 208;
      const beach = modern && z >= 144;
      const surface = road ? modern ? BlockKind.ConcreteBlack : hash(x, z, seed + 43) > 0.82 ? BlockKind.Stone : BlockKind.GrayBrick : modern ? BlockKind.ConcreteLightGray : BlockKind.BeigeBrick;
      for (let y = 0; y <= GROUND; y++) {
        const kind = y === 0 ? BlockKind.Bedrock : sea && y === GROUND ? BlockKind.CalmWater : (sea || beach) && y >= GROUND - 1 ? BlockKind.Sand : y === GROUND ? surface : BlockKind.Stone;
        put(x, y, z, kind);
      }
      if (sea) addWater(x, z);
      const treeRow = !modern && ((cellX === 10 || cellX === 40) && ((z % 12) + 12) % 12 === 0 || (cellZ === 10 || cellZ === 40) && ((x % 12) + 12) % 12 === 0);
      const buildingCenterX = Math.floor(x / BLOCK_SIZE) * BLOCK_SIZE + 28;
      const buildingCenterZ = Math.floor(z / BLOCK_SIZE) * BLOCK_SIZE + 28;
      const insideBuildingLot = Math.abs(x - buildingCenterX) <= 14 && Math.abs(z - buildingCenterZ) <= 14;
      if (treeRow && !insideBuildingLot) {
        for (let y = GROUND + 1; y <= GROUND + 3; y++) put(x, y, z, BlockKind.Wood);
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) put(x + dx, GROUND + 4, z + dz, BlockKind.Leaves);
        put(x, GROUND + 5, z, BlockKind.Leaves);
      }
    }
  }

  const firstX = Math.floor(minX / BLOCK_SIZE) - 1;
  const firstZ = Math.floor(minZ / BLOCK_SIZE) - 1;
  for (let bx = firstX; bx <= firstX + 2; bx++) {
    for (let bz = firstZ; bz <= firstZ + 2; bz++) {
      const centerX = bx * BLOCK_SIZE + 28;
      const centerZ = bz * BLOCK_SIZE + 28;
      const capital = modern ? null : historicCapitalAt(centerX, centerZ);
      const intersectionX = bx * BLOCK_SIZE;
      const intersectionZ = bz * BLOCK_SIZE;
      if (!modern || intersectionZ < 144) {
        put(intersectionX + 9, GROUND + 1, intersectionZ + 9, BlockKind.StopSign, 'south');
        put(intersectionX - 9, GROUND + 1, intersectionZ - 9, BlockKind.YieldSign, 'north');
        put(intersectionX + 9, GROUND + 1, intersectionZ - 9, BlockKind.SpeedLimitSign, 'east');
        put(intersectionX - 9, GROUND + 1, intersectionZ + 9, BlockKind.PedestrianSign, 'west');
        put(intersectionX + 10, GROUND + 1, intersectionZ + 10, BlockKind.OneWaySign, 'south');
        put(intersectionX - 10, GROUND + 1, intersectionZ - 10, BlockKind.ParkingSign, 'north');
        if ((bx + bz) % 2 === 0) {
          put(intersectionX + 10, GROUND + 1, intersectionZ - 10, BlockKind.NoEntrySign, 'east');
          put(intersectionX - 10, GROUND + 1, intersectionZ + 10, BlockKind.DirectionSign, 'west');
        } else {
          put(intersectionX + 10, GROUND + 1, intersectionZ - 10, BlockKind.RoundaboutSign, 'east');
          put(intersectionX - 10, GROUND + 1, intersectionZ + 10, BlockKind.PrioritySign, 'west');
        }
        const streets = (capital ?? HISTORIC_CAPITALS[0]).streets;
        const streetName = streets[Math.abs(bx + bz) % streets.length];
        blocks.set(voxelKey(intersectionX + 8, GROUND + 1, intersectionZ + 8), { x: intersectionX + 8, y: GROUND + 1, z: intersectionZ + 8, kind: BlockKind.ParisStreetSign, facing: 'south', text: streetName });
        blocks.set(voxelKey(intersectionX + 18, GROUND + 1, intersectionZ + 18), { x: intersectionX + 18, y: GROUND + 1, z: intersectionZ + 18, kind: BlockKind.ParisStreetSign, facing: 'north', text: streetName });
      }
      const landmark = !modern && capital && capital.bx === bx && capital.bz === bz;
      if (landmark && capital && capital.id !== 'paris') {
        writeHistoricLandmark((x, y, z, kind, facing) => put(x, y, z, kind, facing), capital, centerX, GROUND, centerZ);
        continue;
      }
      const church = modern && bx === 0 && bz === 0 || !modern && capital?.id === 'paris' && (bx === 0 && bz === -1 || (Math.abs(bx) % 9 === 0 && Math.abs(bz) % 9 === 0 && (bx !== 0 || bz !== 0)));
      if (church) {
        if (modern) for (const block of churchBlocks(centerX, centerZ, GROUND + 1)) put(block.x, block.y, block.z, block.kind, block.facing, block.open);
        else writeChurch((x, y, z, kind, options) => put(x, y, z, kind, options?.facing), centerX, GROUND, centerZ);
        continue;
      }
      if (modern && centerZ >= 96) {
        if (centerZ === 124 || centerZ === 172) {
          const halfX = 7;
          const halfZ = 5;
          for (let x = centerX - halfX; x <= centerX + halfX; x++) {
            for (let z = centerZ - halfZ; z <= centerZ + halfZ; z++) {
              put(x, GROUND + 1, z, BlockKind.OakPlanks);
              put(x, GROUND + 6, z, BlockKind.ConcreteLightGray);
              put(x, GROUND + 10, z, BlockKind.ConcreteLightGray);
              const edgeX = Math.abs(x - centerX) === halfX;
              const edgeZ = Math.abs(z - centerZ) === halfZ;
              if (!edgeX && !edgeZ) continue;
              for (let y = GROUND + 2; y <= GROUND + 9; y++) {
                const doorway = z === centerZ + halfZ && x === centerX && y <= GROUND + 3;
                if (doorway) continue;
                const frame = edgeX && edgeZ || y === GROUND + 6 || y === GROUND + 9;
                const window = (edgeX ? z : x) % 3 !== 0;
                put(x, y, z, frame ? BlockKind.ConcreteWhite : window ? BlockKind.Glass : BlockKind.ConcreteWhite);
              }
            }
          }
          put(centerX, GROUND + 2, centerZ + halfZ, BlockKind.DoorWhite, 'north', false);
          for (let x = centerX - 4; x <= centerX + 4; x++) {
            for (let z = centerZ + 9; z <= centerZ + 14; z++) {
              put(x, GROUND - 1, z, BlockKind.CalmWater);
              put(x, GROUND, z, BlockKind.CalmWater);
              addWater(x, z);
            }
          }
          for (let x = centerX - 5; x <= centerX + 5; x++) {
            for (const z of [centerZ + 8, centerZ + 15]) for (const y of [GROUND - 1, GROUND]) put(x, y, z, BlockKind.ConcreteWhite);
          }
          for (let z = centerZ + 9; z <= centerZ + 14; z++) {
            for (const x of [centerX - 5, centerX + 5]) for (const y of [GROUND - 1, GROUND]) put(x, y, z, BlockKind.ConcreteWhite);
          }
          for (const side of [-1, 1]) {
            const palmX = centerX + side * 10;
            const palmZ = centerZ + 5;
            for (let y = GROUND + 1; y <= GROUND + 5; y++) put(palmX, y, palmZ, BlockKind.Wood);
            for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) if (Math.abs(dx) + Math.abs(dz) <= 2) put(palmX + dx, GROUND + 6, palmZ + dz, BlockKind.Leaves);
          }
          for (let tier = 0; tier < 4; tier++) {
            for (let x = centerX - halfX + tier; x <= centerX + halfX - tier; x++) for (let z = centerZ - halfZ + tier; z <= centerZ + halfZ - tier; z++) {
              if (tier === 3 || Math.abs(x - centerX) === halfX - tier || Math.abs(z - centerZ) === halfZ - tier) put(x, GROUND + 11 + tier, z, BlockKind.ConcreteRed);
            }
          }
          for (let x = centerX - 4; x <= centerX + 4; x++) {
            put(x, GROUND + 6, centerZ - halfZ - 1, BlockKind.ConcreteWhite);
            put(x, GROUND + 7, centerZ - halfZ - 1, BlockKind.GlassBlue);
          }
          for (const x of [centerX - 5, centerX + 5]) for (let y = GROUND + 2; y <= GROUND + 5; y++) put(x, y, centerZ - halfZ - 1, BlockKind.ConcreteWhite);
          for (let x = centerX - 8; x <= centerX + 8; x++) {
            if (Math.abs(x - centerX) <= 1) continue;
            put(x, GROUND + 1, centerZ - halfZ - 3, BlockKind.Leaves);
            if (x % 2 === 0) put(x, GROUND + 2, centerZ - halfZ - 3, BlockKind.Leaves);
          }
          for (const side of [-1, 1]) {
            put(centerX + side * 7, GROUND + 1, centerZ + 10, BlockKind.OakPlanks);
            put(centerX + side * 7, GROUND + 2, centerZ + 10, BlockKind.ConcreteWhite);
            put(centerX + side * 7, GROUND + 1, centerZ + 11, BlockKind.OakPlanks);
          }
          for (let z = centerZ - halfZ - 5; z <= centerZ - halfZ; z++) for (let x = centerX - 1; x <= centerX + 1; x++) put(x, GROUND, z, BlockKind.GrayBrick);
        }
        continue;
      }
      const variation = hash(bx, bz, seed);
      if (variation < 0.07) continue;
      const half = modern && variation < 0.35 ? 9 : 11;
      const floors = modern ? variation < 0.35 ? 8 + Math.floor(variation * 4) : 12 + Math.floor(variation * 8) : Math.max(2, 3 + Math.floor(variation * 3) + (capital?.floorBonus ?? 0));
      const height = GROUND + floors * 4;
      const wall = modern ? BlockKind.Glass : variation < 0.5 ? capital?.wall ?? BlockKind.BeigeBrick : capital?.secondWall ?? BlockKind.WhiteBrick;
      const accent = modern ? BlockKind.Glass : capital?.window ?? BlockKind.Glass;
      if (modern) {
        writeModernTower(put, centerX, GROUND, centerZ);
        continue;
      }
      if (!modern && capital?.id === 'paris') {
        writeParisBuilding(put, centerX, GROUND, centerZ, half);
        if (bx === 0 && bz === 0) writeParisMetro(put, (x, y, z) => blocks.delete(voxelKey(x, y, z)), centerX, GROUND, centerZ + half + 3);
        continue;
      }
      for (let x = centerX - half; x <= centerX + half; x++) {
        for (let z = centerZ - half; z <= centerZ + half; z++) {
          const edgeX = Math.abs(x - centerX) === half;
          const edgeZ = Math.abs(z - centerZ) === half;
          if (!edgeX && !edgeZ) continue;
          for (let y = GROUND + 1; y < height; y++) {
            const localY = y - GROUND - 1;
            const doorway = z === centerZ - half && Math.abs(x - centerX) <= 1 && y <= GROUND + 3;
            if (doorway) continue;
            const facade = ((edgeX ? z : x) - centerX + half);
            const window = localY % 4 >= 1 && facade % 3 !== 0;
            const foundation = localY === 0;
            const stoneBand = !modern && (localY % 4 === 0 || edgeX && edgeZ || facade % 3 === 0);
            const frame = modern && (localY % 4 === 0 || facade % 6 === 0);
            const modernWindow = hash(x + y * 31, z - y * 17, seed + 88) > 0.86 ? BlockKind.GlassYellow : hash(x + y * 31, z - y * 17, seed + 89) > 0.5 ? BlockKind.GlassBlue : BlockKind.GlassLightBlue;
            put(x, y, z, modern ? frame ? BlockKind.ConcreteGray : modernWindow : foundation ? BlockKind.GrayBrick : stoneBand ? BlockKind.BeigeBrick : window ? accent : wall);
          }
        }
      }
      for (let y = GROUND + 2; y < height; y += 4) {
        for (let offset = -half + 2; offset <= half - 2; offset += 4) {
          if (modern) {
            for (const side of [-1, 1]) {
              put(centerX + offset, y, centerZ + side * (half + 1), BlockKind.ConcreteLightGray);
              put(centerX + offset, y + 1, centerZ + side * (half + 1), BlockKind.GlassBlue);
              put(centerX + side * (half + 1), y, centerZ + offset, BlockKind.ConcreteLightGray);
              put(centerX + side * (half + 1), y + 1, centerZ + offset, BlockKind.GlassBlue);
            }
          } else {
            put(centerX + offset, y, centerZ - half - 1, BlockKind.ConcreteLightGray);
            put(centerX + offset, y + 1, centerZ - half - 1, BlockKind.ConcreteBlack);
            put(centerX + offset - 1, y + 1, centerZ - half - 1, BlockKind.ConcreteBlack);
            put(centerX + offset + 1, y + 1, centerZ - half - 1, BlockKind.ConcreteBlack);
          }
        }
      }
      if (modern) {
        for (let dx = -3; dx <= 3; dx += 1) for (let dz = -2; dz <= 1; dz += 1) put(centerX + dx, GROUND + 4, centerZ - half + dz, BlockKind.ConcreteGray);
        for (const offset of [-6, 5]) {
          put(centerX + offset, height + 1, centerZ + 3, BlockKind.ConcreteGray);
          put(centerX + offset, height + 2, centerZ + 3, BlockKind.ConcreteLightGray);
          put(centerX + offset + 1, height + 1, centerZ + 3, BlockKind.ConcreteGray);
        }
        for (let offset = -4; offset <= 4; offset += 2) put(centerX + offset, height + 1, centerZ - 4, BlockKind.GlassBlue);
      } else {
        for (let offset = -half + 2; offset <= half - 2; offset += 4) {
          put(centerX + offset, GROUND + 4, centerZ - half - 1, offset % 8 === 0 ? BlockKind.ConcreteRed : BlockKind.ConcreteGreen);
          put(centerX + offset, GROUND + 5, centerZ - half - 1, BlockKind.ConcreteWhite);
        }
        for (const offset of [-8, -3, 3, 8]) for (let y = height + 3; y <= height + 5; y++) put(centerX + offset, y, centerZ + 4, BlockKind.GrayBrick);
        for (const offset of [-7, 0, 7]) {
          put(centerX + offset, height + 1, centerZ - half + 2, BlockKind.BeigeBrick);
          put(centerX + offset, height + 2, centerZ - half + 2, BlockKind.GlassBlue);
          put(centerX + offset, height + 3, centerZ - half + 2, BlockKind.ConcreteBlack);
        }
      }
      put(centerX, GROUND + 1, centerZ - half, modern ? BlockKind.DoorWhite : BlockKind.DoorBrown, 'south', false);
      put(centerX, GROUND + 3, centerZ - half, wall);
      for (const side of [-1, 1]) for (let y = GROUND + 1; y <= GROUND + 3; y++) put(centerX + side, y, centerZ - half, wall);
      if (modern) {
        for (let x = centerX - half; x <= centerX + half; x++) {
          for (let z = centerZ - half; z <= centerZ + half; z++) put(x, height, z, accent);
        }
        const tiers = variation < 0.35 ? 1 : 3;
        for (let tier = 0; tier < tiers; tier++) {
          const radius = Math.max(2, 7 - tier * 2);
          const base = height + tier * 4;
          for (let x = centerX - radius; x <= centerX + radius; x++) {
            for (let z = centerZ - radius; z <= centerZ + radius; z++) {
              put(x, base, z, accent);
              if (Math.abs(x - centerX) !== radius && Math.abs(z - centerZ) !== radius) continue;
              for (let y = base + 1; y <= base + 3; y++) put(x, y, z, accent);
            }
          }
        }
        for (let y = height + tiers * 4; y <= height + tiers * 4 + 5; y++) put(centerX, y, centerZ, BlockKind.IronOre);
        put(centerX, height + tiers * 4 + 6, centerZ, BlockKind.Candle);
      } else {
        for (let tier = 0; tier < 4; tier++) {
          const radius = half - tier;
          for (let x = centerX - radius; x <= centerX + radius; x++) {
            for (let z = centerZ - radius; z <= centerZ + radius; z++) {
              if (Math.abs(x - centerX) === radius || Math.abs(z - centerZ) === radius || tier === 3) put(x, height + tier, z, capital?.roof ?? BlockKind.ConcreteBlack);
            }
          }
        }
        for (const offset of [-6, 0, 6]) {
          put(centerX + offset, height + 1, centerZ - half + 1, BlockKind.WhiteBrick);
          put(centerX + offset, height + 2, centerZ - half + 1, BlockKind.Glass);
        }
        for (const offset of [-6, 6]) {
          for (let y = height + 3; y <= height + 5; y++) put(centerX + offset, y, centerZ + 4, BlockKind.GrayBrick);
        }
      }
    }
  }
  const marker = !modern ? HISTORIC_CAPITALS.find((capital) => Math.floor((capital.bx * BLOCK_SIZE + 2) / 16) === cx && Math.floor((capital.bz * BLOCK_SIZE + 2) / 16) === cz) : undefined;
  if (marker) {
    const x = marker.bx * BLOCK_SIZE + 2;
    const z = marker.bz * BLOCK_SIZE + 2;
    put(x, GROUND + 1, z, BlockKind.Wood);
    blocks.set(voxelKey(x, GROUND + 2, z), { x, y: GROUND + 2, z, kind: BlockKind.Sign, text: `${marker.name} · ${marker.landmark}` });
  }
  return { blocks: [...blocks.values()], water };
}
