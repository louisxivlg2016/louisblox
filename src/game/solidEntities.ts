import type { World } from 'koota';
import { useHeistLifeStore } from './heistLife';
import { useRoleplayLifeStore } from './roleplayLife';
import { Trader, TraderPosition, Vehicle, VehiclePosition } from './traits';

type Position = { x: number; y: number; z: number };

function blocked(next: Position, previous: Position, other: Position, radius: number, vertical: number) {
  if (Math.abs(next.y - other.y) > vertical) return false;
  const nextDistance = (next.x - other.x) ** 2 + (next.z - other.z) ** 2;
  if (nextDistance >= radius * radius) return false;
  const previousDistance = (previous.x - other.x) ** 2 + (previous.z - other.z) ** 2;
  return previousDistance >= nextDistance;
}

export function keepOutOfSolidEntities(world: World, next: Position, previous: Position) {
  const people = [
    ...world.query(Trader, TraderPosition).map((entity) => ({ position: entity.get(TraderPosition)!, radius: 0.85 })),
    ...useHeistLifeStore.getState().citizens.map((citizen) => ({ position: citizen, radius: 0.85 })),
    ...useRoleplayLifeStore.getState().npcs.map((npc) => ({ position: npc, radius: 0.85 })),
  ];
  for (const person of people) {
    if (!blocked(next, previous, person.position, person.radius, 2.1)) continue;
    next.x = previous.x;
    next.z = previous.z;
    break;
  }
  for (const entity of world.query(Vehicle, VehiclePosition)) {
    const other = entity.get(VehiclePosition)!;
    if (!blocked(next, previous, other, 1.65, 2.6)) continue;
    next.x = previous.x;
    next.z = previous.z;
    break;
  }
}
