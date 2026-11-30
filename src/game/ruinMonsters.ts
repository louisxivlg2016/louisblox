import type { World } from 'koota';
import { spawnAnimal } from './animals';
import { nearestRuinOfType } from './ruins';
import type { RuinType } from './ruins';
import { useGameStore } from './store';
import { AnimalHealth, RuinMonster, RuinMonsterCombat } from './traits';

const TYPES: RuinType[] = ['church', 'palace', 'fort'];
const OFFSETS = [[0, 0]] as const;

export function spawnRuinMonsters(world: World, cx: number, cz: number, seed: number) {
  if (useGameStore.getState().gameplayMode !== 'survival') return [];
  const entities = [];
  for (const type of TYPES) {
    const site = nearestRuinOfType(cx * 16 + 8, cz * 16 + 8, seed, type);
    for (const [index, [offsetX, offsetZ]] of OFFSETS.entries()) {
      const x = site.x + offsetX;
      const z = site.z + offsetZ;
      if (Math.floor(x / 16) !== cx || Math.floor(z / 16) !== cz) continue;
      const id = `ruin-monster:${type}:${site.x}:${site.z}:${index}`;
      const entity = spawnAnimal(world, 'zombie', x, site.baseY + 0.51, z, seed + index, id, true);
      if (!entity || entity.has(RuinMonster)) {
        if (entity) entities.push(entity);
        continue;
      }
      entity.add(RuinMonster, RuinMonsterCombat());
      entity.set(AnimalHealth, { value: 30 });
      entities.push(entity);
    }
  }
  return entities;
}
