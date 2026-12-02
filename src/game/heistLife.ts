import { create } from 'zustand';
import type { World } from 'koota';
import { Vector3 } from 'three';
import { getBlockIndex } from './chunks';
import { spawnVehicle } from './vehicles';
import { moveVoxelCharacter } from './systems/collisionSystem';
import { Player, PlayerPosition, Vehicle, VehicleMotion, VehiclePosition } from './traits';
import { useGameStore } from './store';
import { raycastVoxel } from './voxel';
import { translate } from './language';

export type HeistCitizen = { id: string; kind: 'pedestrian' | 'police'; outfit: 'princess' | 'explorer' | 'worker' | 'trader' | 'police'; x: number; y: number; z: number; yaw: number; waypoint: number; health: number };
type PoliceCar = { id: string; x: number; y: number; z: number; yaw: number };
const initial = () => ({
  citizens: [
    { id: 'citizen-1', kind: 'pedestrian', outfit: 'princess', x: -20, y: 7.51, z: 0, yaw: 0, waypoint: 0, health: 5 },
    { id: 'citizen-2', kind: 'pedestrian', outfit: 'explorer', x: 20, y: 7.51, z: 0, yaw: 2, waypoint: 1, health: 5 },
    { id: 'citizen-3', kind: 'pedestrian', outfit: 'worker', x: 0, y: 7.51, z: -20, yaw: 1, waypoint: 2, health: 5 },
    { id: 'citizen-4', kind: 'pedestrian', outfit: 'trader', x: 0, y: 7.51, z: 20, yaw: 3, waypoint: 3, health: 5 },
  ] as HeistCitizen[],
  policeCar: null as PoliceCar | null,
  nextPoliceAt: Date.now() + 20000,
  spawnedCars: 0,
  wantedUntil: 0,
  lastCarArrestAt: 0,
});
export const useHeistLifeStore = create<ReturnType<typeof initial>>(() => initial());
export function clearHeistLife() {
  useHeistLifeStore.setState(initial());
}

const route = [{ x: -20, z: 0 }, { x: 20, z: 0 }, { x: 0, z: -20 }, { x: 0, z: 20 }];
const destination = { x: 35, z: -12 };

function isInPrison(point: { x: number; y: number; z: number }) {
  return point.y >= 6 && point.x >= 24 && point.x <= 46 && point.z >= 33 && point.z <= 52;
}

export function alertHeistPolice() {
  useHeistLifeStore.setState({ wantedUntil: Date.now() + 15000 });
}

export function findHeistPoliceTarget(world: World, origin: Vector3, direction: Vector3, maxDistance: number) {
  let closest = maxDistance;
  let target: { id: string; distance: number } | null = null;
  for (const citizen of useHeistLifeStore.getState().citizens) {
    if (citizen.kind !== 'police' || citizen.health <= 0) continue;
    const offset = new Vector3(citizen.x, citizen.y + 1.05, citizen.z).sub(origin);
    const distance = offset.dot(direction);
    if (distance < 0 || distance >= closest || offset.lengthSq() - distance * distance > 0.85 * 0.85) continue;
    const obstruction = raycastVoxel(getBlockIndex(world), origin, direction, distance);
    if (obstruction && obstruction.distance < distance - 0.4) continue;
    closest = distance;
    target = { id: citizen.id, distance };
  }
  return target;
}

export function damageHeistPolice(id: string, amount: number) {
  const state = useHeistLifeStore.getState();
  const citizen = state.citizens.find((entry) => entry.id === id && entry.kind === 'police');
  if (!citizen) return false;
  citizen.health = Math.max(0, citizen.health - Math.max(1, Math.floor(amount)));
  alertHeistPolice();
  if (citizen.health <= 0) {
    useHeistLifeStore.setState({ citizens: state.citizens.filter((entry) => entry.id !== id) });
    useGameStore.getState().setNotice(translate('Policier neutralisé !', 'Police officer neutralized!'));
  } else useGameStore.getState().setNotice(translate(`Policier touché · ${citizen.health}/5`, `Police officer hit · ${citizen.health}/5`));
  return true;
}

function move(world: World, citizen: HeistCitizen, target: { x: number; z: number }, dt: number, speed: number) {
  const dx = target.x - citizen.x;
  const dz = target.z - citizen.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.2) return true;
  const position = new Vector3(citizen.x, citizen.y, citizen.z);
  moveVoxelCharacter(getBlockIndex(world), position, { x: dx / distance * speed * dt, y: 0, z: dz / distance * speed * dt }, false);
  citizen.x = position.x;
  citizen.y = position.y;
  citizen.z = position.z;
  citizen.yaw = Math.atan2(dx, dz);
  return false;
}

export function heistLifeSystem(world: World, dt: number) {
  const state = useHeistLifeStore.getState();
  const player = world.queryFirst(Player)?.get(PlayerPosition);
  if (!player) return;
  const now = Date.now();
  if (now >= state.nextPoliceAt && !state.policeCar && state.spawnedCars < 4) {
    const id = crypto.randomUUID();
    spawnVehicle(world, 'police', 48, 7.51, 3, '#315d9b', Math.PI / 2, id);
    useHeistLifeStore.setState({ policeCar: { id, x: 48, y: 7.51, z: 3, yaw: Math.PI / 2 }, nextPoliceAt: now + 20000, spawnedCars: state.spawnedCars + 1 });
  }
  const car = useHeistLifeStore.getState().policeCar;
  if (car) {
    const vehicle = world.query(Vehicle).find((entity) => entity.get(Vehicle)?.id === car.id);
    const playerInPrison = isInPrison(player);
    const target = Date.now() < state.wantedUntil && !playerInPrison ? player : destination;
    const dx = target.x - car.x;
    const dz = target.z - car.z;
    const distance = Math.hypot(dx, dz);
    car.yaw = Math.atan2(-dx, -dz);
    const step = Math.min(distance, dt * 10);
    const nextX = car.x + dx / Math.max(distance, 0.001) * step;
    const nextZ = car.z + dz / Math.max(distance, 0.001) * step;
    if (!isInPrison({ x: nextX, y: car.y, z: nextZ }) || isInPrison(car)) {
      car.x = nextX;
      car.z = nextZ;
    }
    if (vehicle) {
      vehicle.get(VehiclePosition)!.set(car.x, car.y, car.z);
      vehicle.set(VehicleMotion, { yaw: car.yaw, speed: distance > 0.3 ? 10 : 0 });
    }
    if (Date.now() < state.wantedUntil && !playerInPrison && distance < 2.5 && now >= state.lastCarArrestAt) {
      useHeistLifeStore.setState({ lastCarArrestAt: now + 5000 });
      window.dispatchEvent(new CustomEvent('louisblox:police-car-arrest'));
    }
    if (distance < 0.3) {
      useHeistLifeStore.setState((current) => ({
        policeCar: null,
        citizens: [...current.citizens,
          { id: `police-${now}-1`, kind: 'police', outfit: 'police', x: 34, y: 7.51, z: -11, yaw: 0, waypoint: 0, health: 5 },
          { id: `police-${now}-2`, kind: 'police', outfit: 'police', x: 36, y: 7.51, z: -11, yaw: 0, waypoint: 0, health: 5 },
        ],
      }));
    }
  }
  const wanted = Date.now() < state.wantedUntil;
  for (const citizen of useHeistLifeStore.getState().citizens) {
    if (wanted && citizen.kind === 'police' && Math.hypot(player.x - citizen.x, player.z - citizen.z) < 30) {
      move(world, citizen, player, dt, 5.5);
      continue;
    }
    const target = route[citizen.waypoint % route.length];
    if (move(world, citizen, target, dt, citizen.kind === 'police' ? 3.8 : 1.3)) citizen.waypoint = (citizen.waypoint + 1) % route.length;
  }
}
