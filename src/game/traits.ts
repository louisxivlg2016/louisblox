import { trait } from 'koota';
import { Vector3 } from 'three';
import type { RapierCollider, RapierRigidBody } from '@react-three/rapier';
import type { MountKind, VehicleKind } from './vehicleTypes';

export const Player = trait();
export const PlayerPosition = trait(() => new Vector3());
export const PlayerVelocity = trait(() => new Vector3());
export const PlayerBody = trait(() => ({ value: null as RapierRigidBody | null }));
export const PlayerCollider = trait(() => ({ value: null as RapierCollider | null }));
export const PlayerMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const PlayerState = trait({ grounded: false, flying: false, yaw: 0, pitch: 0, parachuting: false });
export const PlayerHealth = trait({ value: 10, max: 10, absorbed: 0 });

export const BlockTarget = trait(() => ({
  position: new Vector3(),
  normal: new Vector3(0, 1, 0),
  visible: false,
  miningKey: '',
  miningProgress: 0,
}));
export const TargetMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const PlacementMesh = trait(() => ({ value: null as import('three').Object3D | null }));

export const Chunk = trait({ x: 0, z: 0, revision: 0 });
export const ChunkData = trait(() => ({
  blocks: [] as import('./voxel').Voxel[],
  water: [] as import('./levels').WaterTile[],
  animals: [] as import('koota').Entity[],
  fish: [] as import('koota').Entity[],
  bombs: [] as import('koota').Entity[],
  saplings: [] as import('koota').Entity[],
}));

export const Bomb = trait({ fuse: 3 });
export const BombPosition = trait(() => new Vector3());
export const Fire = trait({ kind: 105 as 105 | 106, age: 0, spreadIn: 2, generation: 0 });
export const FirePosition = trait(() => new Vector3());
export const Sapling = trait({ kind: 0 as import('./voxel').BlockKind, age: 0 });
export const SaplingPosition = trait(() => new Vector3());
export const Explosion = trait(() => ({ time: 0.45, maxTime: 0.45 } as { time: number; maxTime: number; paintColor?: string; paintNormal?: Vector3; paintFrom?: Vector3; paintTo?: Vector3; paintWidth?: number; effect?: 'smoke' | 'firework'; color?: string }));
export const ExplosionPosition = trait(() => new Vector3());
export const ExplosionMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const ExplosionMaterial = trait(() => ({ value: null as import('three').MeshBasicMaterial | null }));

export const Animal = trait({ kind: '' as import('./animals').AnimalKind });
export const AnimalId = trait(() => '');
export const AnimalHealth = trait({ value: 3 });
export const AnimalHit = trait({ time: 0, panic: 0, flashed: false, attackIn: 0, fireIn: 0, deathIn: 0 });
export const AnimalPosition = trait(() => new Vector3());
export const AnimalMotion = trait({ yaw: 0, displayYaw: 0, turnIn: 0, phase: 0, running: false, speed: 0.5, idle: 0, velocityY: 0, grounded: true, avoid: 0, climbTarget: null as number | null, hunting: false, sightIn: 0 });
export const AnimalMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const AnimalTame = trait({ tamed: false, ownerId: null as string | null, giftDay: 0, baby: false, babyBorn: false, breedingEnabled: false, friendship: 1, happiness: 100, lastFedAt: 0 });
export const AnimalRest = trait({ sleeping: false, birthRestUntil: null as number | null });
export const AnimalLove = trait({ time: 0 });
export const AnimalHome = trait({ x: 0, y: 0, z: 0, radius: 1.25 });
export const AnimalCompanionship = trait({ attention: 0, adviceAt: 0, shelterX: null as number | null, shelterZ: null as number | null });
export const RuinMonster = trait();
export const RuinBoss = trait();
export const RuinMonsterCombat = trait({ nextAttackAt: 0, attackIndex: 0, enragedUntil: 0, attack: 'idle' as 'idle' | 'fireball' | 'burst' | 'nova' | 'shockwave' | 'rain', attackUntil: 0 });
export const RuinFireball = trait({ time: 0, damage: 2, owner: 'monster' as 'monster' | 'player' });
export const RuinFireballPosition = trait(() => new Vector3());
export const RuinFireballVelocity = trait(() => new Vector3());
export const RuinFireballMesh = trait(() => ({ value: null as import('three').Object3D | null }));

export const Trader = trait({ homeX: 0, homeZ: 0, targetX: 0, targetZ: 0, destinationX: null as number | null, destinationZ: null as number | null, detourX: null as number | null, detourZ: null as number | null, detourIn: 0, arrived: false, phase: 0, walking: true, following: false, villager: false, health: 5, panic: 0, fireIn: 0, bedX: null as number | null, bedY: null as number | null, bedZ: null as number | null, sleeping: false, restaurantInvited: false, restaurantMeal: null as 'going' | 'eating' | null, restaurantMealTime: 0, restaurantMessage: '', restaurantStep: 0, bedDoorReached: false, watchman: false, survivor: false, attackIn: 0 });
export const TraderPosition = trait(() => new Vector3());
export const TraderMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const Ghost = trait({ phase: 0 });
export const GhostPosition = trait(() => new Vector3());
export const GhostMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const CamelLeash = trait(() => ({ trader: null as import('koota').Entity | null, order: 0 }));

export const Fish = trait({ kind: '' as import('./fish').FishKind });
export const FishId = trait(() => '');
export const FishPosition = trait(() => new Vector3());
export const FishMotion = trait({ yaw: 0, turnIn: 0, phase: 0, speed: 0.8, age: 0 });
export const FishMesh = trait(() => ({ value: null as import('three').Object3D | null }));

export const MeatDrop = trait({ kind: '' as import('./animals').AnimalKind });
export const MeatDropPosition = trait(() => new Vector3());
export const MeatDropMotion = trait({ age: 0, baseY: 0 });
export const MeatDropMesh = trait(() => ({ value: null as import('three').Object3D | null }));

export const PlayerMount = trait(() => ({ vehicle: null as import('koota').Entity | null, kind: null as MountKind | null, role: 'driver' as 'driver' | 'passenger', seat: 0, landing: false, cabinPosition: null as Vector3 | null }));
export const Vehicle = trait({ id: '', color: '#d63935', kind: 'car' as VehicleKind });
export const VehiclePosition = trait(() => new Vector3());
export const VehicleMotion = trait({ speed: 0, yaw: 0, mounted: false, routeTime: 0, homeX: 0, homeY: 0, homeZ: 0, homeYaw: 0, radioEnabled: false, radioTrack: 0, velocityY: 0, remote: false, remoteX: 0, remoteY: 0, remoteZ: 0, remoteYaw: 0 });
export const VehicleMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const VehicleHealth = trait({ value: 3, max: 3 });
export const HorseRider = trait({ saddled: false, mounted: false, passenger: false, speed: 0, velocityY: 0, grounded: true });
export const Projectile = trait({ id: '', kind: 'arrow' as 'arrow' | 'bullet' | 'bomb', life: 8, damage: 1, remote: false, hostile: false, color: undefined as string | undefined, effect: undefined as 'smoke' | 'firework' | undefined });
export const ProjectilePosition = trait(() => new Vector3());
export const ProjectileVelocity = trait(() => new Vector3());
export const ProjectileMesh = trait(() => ({ value: null as import('three').Object3D | null }));
export const Sleep = trait({ remaining: 2.4, total: 2.4, x: 0, y: 0, z: 0, yaw: 0 });

export const Environment = trait(() => ({
  elapsed: 0,
  dayProgress: 0.38,
  weather: 'clear' as 'clear' | 'rain' | 'snow',
  biome: 'prairie' as import('./levels').Biome,
  uiTimer: 0,
  saveTimer: 0,
  roofY: 100000,
}));
export const RainMaterial = trait(() => ({ value: null as import('three').ShaderMaterial | null }));
export const SnowMaterial = trait(() => ({ value: null as import('three').ShaderMaterial | null }));

export const DroppedItem = trait({ kind: 'hand' as import('./items').SelectedKind, age: 0, mined: false });
export const DroppedItemId = trait(() => '' as string);
export const DroppedItemPosition = trait(() => new Vector3());
export const DroppedItemVelocity = trait(() => new Vector3());
