import type { World } from 'koota';
import { Vector3 } from 'three';
import type { Camera } from 'three';
import { damageAnimal, findAnimalTarget, findTraderTarget } from '../combat';
import { damageTrader } from '../hazards';
import { findBattleTarget } from '../battleCombat';
import { requestBattleHit } from '../battle';
import { isMouseButtonDown, stopMining } from '../input';
import { getItemMeta, isAnimalPoison, isSword } from '../items';
import { useGalleryItem } from '../galleryActions';
import { hasInventory } from '../inventory';
import { useGameStore } from '../store';
import { Player, PlayerPosition } from '../traits';
import { damageHeistPolice, findHeistPoliceTarget } from '../heistLife';

const direction = new Vector3();
const origin = new Vector3();
const cooldowns = new WeakMap<World, number>();

export function animalCombatSystem(world: World, camera: Camera, dt: number, touchTaps = 0) {
  const cooldown = Math.max(0, (cooldowns.get(world) ?? 0) - dt);
  cooldowns.set(world, cooldown);
  const player = world.queryFirst(Player)?.get(PlayerPosition);
  const store = useGameStore.getState();
  const selected = store.selected;
  if (!hasInventory(selected, store)) return false;
  const attacking = touchTaps > 0 || isMouseButtonDown(0);
  if (!player || (!attacking && (typeof selected === 'number' || selected === 'hand' || !isSword(selected)))) return false;
  origin.copy(player);
  origin.y += 1.62;
  camera.getWorldDirection(direction);
  const enemy = findBattleTarget(world, origin, direction, 4.5);
  if (enemy) {
    if ((touchTaps > 0 || isMouseButtonDown(0)) && cooldown <= 0) {
      requestBattleHit(enemy.playerId, 'melee');
      cooldowns.set(world, typeof selected === 'string' ? getItemMeta(selected).cooldown ?? 0.35 : 0.35);
    }
    return true;
  }
  if (attacking && isAnimalPoison(selected)) {
    if (cooldown <= 0) {
      useGalleryItem(world, selected, origin, direction);
      cooldowns.set(world, 0.35);
    }
    return true;
  }
  const target = findAnimalTarget(world, origin, direction);
  const trader = findTraderTarget(world, origin, direction);
  const damage = typeof selected === 'string' ? getItemMeta(selected).damage ?? 1 : 1;
  if (trader && (!target || trader.distance < target.distance)) {
    if ((touchTaps > 0 || isMouseButtonDown(0) && cooldown <= 0) && damageTrader(world, trader.entity, damage)) stopMining();
    if (touchTaps > 0 || isMouseButtonDown(0)) cooldowns.set(world, typeof selected === 'string' ? getItemMeta(selected).cooldown ?? 0.35 : 0.35);
    return true;
  }
  if (!target) {
    const policeTarget = findHeistPoliceTarget(world, origin, direction, 4.5);
    if (!policeTarget) return false;
    damageHeistPolice(policeTarget.id, damage);
    cooldowns.set(world, typeof selected === 'string' ? getItemMeta(selected).cooldown ?? 0.35 : 0.35);
    return true;
  }
  if (touchTaps > 0) {
    if (damageAnimal(world, target.entity, damage, player, true)) stopMining();
    cooldowns.set(world, 0.35);
  } else if (isMouseButtonDown(0) && cooldown <= 0) {
    if (damageAnimal(world, target.entity, damage, player, true)) stopMining();
    cooldowns.set(world, typeof selected === 'string' ? getItemMeta(selected).cooldown ?? 0.35 : 0.35);
  }
  return true;
}
