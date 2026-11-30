import type { Entity, World } from 'koota';
import { spawnAnimal } from './animals';
import { nearestRuinOfType } from './ruins';
import type { RuinType } from './ruins';
import { useGameStore } from './store';
import { AnimalHealth, AnimalHome, RuinBoss, RuinMonster, RuinMonsterCombat } from './traits';

const TYPES: RuinType[] = ['church', 'palace', 'fort'];
const GUARDIAN_OFFSETS = [[-4, 3], [4, -3], [-4, -3]] as const;
const BOSS_OFFSETS: Record<RuinType, number> = { church: 24, palace: 7, fort: 9 };

export function spawnRuinMonsters(world: World, cx: number, cz: number, seed: number) {
  if (useGameStore.getState().gameplayMode !== 'survival') return [];
  const entities: Entity[] = [];
  for (const type of TYPES) {
    const site = nearestRuinOfType(cx * 16 + 8, cz * 16 + 8, seed, type);
    const spawn = (x: number, z: number, id: string, boss: boolean, index: number) => {
      if (Math.floor(x / 16) !== cx || Math.floor(z / 16) !== cz) return;
      const entity = spawnAnimal(world, 'zombie', x, site.baseY + 0.51, z, seed + index, id, true);
      if (!entity || entity.has(RuinMonster)) {
        if (entity) entities.push(entity);
        return;
      }
      entity.add(RuinMonster);
      entity.set(AnimalHome, { x: site.x, y: site.baseY, z: site.z, radius: type === 'church' ? 30 : type === 'palace' ? 16 : 18 });
      if (boss) entity.add(RuinBoss, RuinMonsterCombat());
      entity.set(AnimalHealth, { value: boss ? 30 : 12 });
      entities.push(entity);
    };
    for (const [index, [offsetX, offsetZ]] of GUARDIAN_OFFSETS.entries()) spawn(site.x + offsetX, site.z + offsetZ, `ruin-guardian:${type}:${site.x}:${site.z}:${index}`, false, index);
    spawn(site.x, site.z + BOSS_OFFSETS[type], `ruin-boss:${type}:${site.x}:${site.z}`, true, 10);
  }
  return entities;
}
