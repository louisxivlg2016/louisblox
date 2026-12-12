import { SeasonalRace } from '../src/game/seasonalRaceRules';
import { DurableObject } from 'cloudflare:workers';
import { json, parseAppearance, parseSocialPlayer } from './directory';
import type { Appearance, PlayerDirectory } from './directory';
import { PirateEngine } from './pirates';
import { FootballEngine } from './football';
import { MazeEngine } from './maze';
import { HeistEngine } from './heist';
import { isAnimalMount, isVehicleKind } from '../src/game/vehicleTypes';
import { BlockKind } from '../src/game/voxel';
import { cleanPaintingImage } from '../src/game/paintingImage';
import { sanitizeCustomWorld } from '../src/game/worldCode';
import { generatePirateChunk } from '../src/game/pirates';
import type { CustomWorldDefinition } from '../src/game/worldCode';
import type { MountKind, VehicleKind } from '../src/game/vehicleTypes';
export { PlayerDirectory } from './directory';

export type PlayerState = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bodyYaw?: number;
  pitch: number;
  flying: boolean;
  dead?: boolean;
  moving: boolean;
  airborne?: boolean;
  parachuting?: boolean;
  hasParachute?: boolean;
  mounted?: boolean;
  mountRole?: 'driver' | 'passenger';
  vehicleKind?: MountKind;
  vehicleId?: string;
  horse?: { id: string; x: number; y: number; z: number; yaw: number };
  emote?: 'sit' | 'lie' | 'wave' | null;
  selected?: string | number;
  effects?: string[];
};

type VoxelEdit = number | {
  kind: number;
  open?: boolean;
  growth?: number;
  items?: Array<string | number>;
  facing?: string;
  text?: string;
  textSize?: number;
  image?: string;
  paintingSize?: number;
  food?: string;
  meat?: string;
  protected?: boolean;
  shop?: { action: 'buy' | 'sell' | 'earn' | 'gift' | 'heal' | 'teleport' | 'effect' | 'checkpoint' | 'message' | 'trap'; item?: string | number; count?: number; price?: number; destination?: { x: number; y: number; z: number }; effect?: 'speed' | 'jump' | 'invisibility' };
  season?: string;
} | null;
type EditEntry = [string, VoxelEdit];
type GameplayMode = 'survival' | 'creative' | 'battle' | 'city-ancient' | 'city-modern' | 'pirates' | 'football' | 'maze' | 'heist' | 'delivery' | 'skyfall' | 'planet' | 'deep-dive' | 'roleplay' | 'christmas' | 'halloween' | 'easter';
type WorldTemplate = 'nature' | 'city-ancient' | 'city-modern' | 'custom' | 'fortress' | 'warrior-arena';
type BattleTeam = 'red' | 'blue' | 'green' | 'yellow' | `solo:${string}`;

function soloSpawn() {
  const angle = Math.random() * Math.PI * 2;
  const radius = 11 + Math.random() * 8;
  return { x: Math.round(Math.cos(angle) * radius * 10) / 10, y: 8.51, z: Math.round(Math.sin(angle) * radius * 10) / 10 };
}

function warriorSpawn(team: BattleTeam) {
  if (team === 'blue') return { x: 24, y: 8.51, z: 0 };
  if (team === 'green') return { x: 0, y: 8.51, z: 24 };
  if (team === 'yellow') return { x: -24, y: 8.51, z: 0 };
  return { x: 0, y: 8.51, z: -24 };
}
type WorldProtection = { ownerId: string; centerX: number; centerZ: number; radius: 500; enabled: boolean; allowedPlayerIds: string[]; allowedPlayersOnly?: boolean; canBreak?: boolean; canPlace?: boolean; allowDestructiveFire?: boolean; allowCampfire?: boolean; allowFloodingWater?: boolean; allowCalmWater?: boolean; bannedPlayerIds?: string[]; bannedPlayerNames?: Record<string, string> };
type TribeHome = { x: number; y: number; z: number; yaw: number; pitch: number };
type Tribe = { id: string; name: string; ownerId: string; members: Array<{ playerId: string; name: string }>; home?: TribeHome };
type StoredWorld = { seed: number | null; edits: EditEntry[]; gameplayMode?: GameplayMode; worldId?: string; worldName?: string; template?: WorldTemplate; customWorld?: CustomWorldDefinition; protection?: WorldProtection; tribes?: Tribe[]; pirates?: ReturnType<PirateEngine['snapshot']>; football?: ReturnType<FootballEngine['snapshot']>; maze?: ReturnType<MazeEngine['snapshot']>; heist?: ReturnType<HeistEngine['snapshot']>; deadAnimals?: string[]; deadTraders?: string[]; deathWorldId?: string; animalOwners?: Array<[string, string]>; storedAnimals?: string[] };

function isDeathId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 80;
}
type SharedVehicle = {
  id: string;
  kind: VehicleKind;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  driver: boolean;
  radioEnabled?: boolean;
  radioTrack?: number;
};

export type PlayerAttachment = {
  playerId: string;
  joinedAt: number;
  name: string;
  character: 'boy' | 'girl';
  outfit: string;
  wig: string;
  avatar?: string;
  appearance: Appearance;
  room: string;
  presenceAt: number;
  state: PlayerState | null;
  worldInitAccepted?: boolean;
  lastChatAt?: number;
  team?: BattleTeam;
  lastHealAt?: number;
  regenerationNextAt?: number;
  poisonNextAt?: number;
};

interface Env {
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  PLAYER_DIRECTORY: DurableObjectNamespace<PlayerDirectory>;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const facings = new Set(['north', 'south', 'east', 'west']);
const maxBlockKind = Math.max(...Object.values(BlockKind));
const outfits = new Set(['default', 'king', 'military', 'knight', 'explorer', 'princess', 'louis14', 'louis15', 'pirate', 'corsair', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'thief', 'diver', 'delivery', 'saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy', 'bunny', 'farmer', 'egg-costume']);
const wigs = new Set(['auto', 'none', 'louis14', 'louis15']);
const profileAvatars = new Set(['pixel', 'girl', 'girl-dark', 'girl-brown', 'girl-red', 'girl-black', 'boy', 'boy-dark', 'boy-brown', 'boy-red', 'boy-black', 'louis14', 'louis15', 'king', 'explorer', 'princess', 'knight', 'military', 'pirate', 'corsair', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'thief', 'diver', 'delivery', 'saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy', 'bunny', 'farmer', 'egg-costume']);
const potionEffects = new Set(['speed', 'slowness', 'jump', 'doubleJump', 'haste', 'strength', 'weakness', 'defence', 'regeneration', 'poison', 'invisibility', 'heatResistance', 'knockback']);

function parseHorse(value: unknown): PlayerState['horse'] {
  if (!value || typeof value !== 'object') return undefined;
  const horse = value as Record<string, unknown>;
  if (typeof horse.id !== 'string' || horse.id.length === 0 || horse.id.length > 80) return undefined;
  if (!['x', 'y', 'z', 'yaw'].every((key) => typeof horse[key] === 'number' && Number.isFinite(horse[key]))) return undefined;
  return { id: horse.id, x: horse.x as number, y: horse.y as number, z: horse.z as number, yaw: horse.yaw as number };
}

const animalKinds = new Set(['camel', 'cow', 'horse', 'pig', 'sheep', 'chicken', 'duck', 'bear', 'deer', 'wolf', 'snowWolf', 'snowBear', 'snowDeer', 'zombie', 'monkey', 'ocelot', 'giraffe', 'elephant']);
const fishKinds = new Set(['salmon', 'clownfish', 'blueTang']);

function parseAnimalSnapshots(value: unknown) {
  if (!Array.isArray(value) || value.length > 96) return null;
  const snapshots = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') return null;
    const data = entry as Record<string, unknown>;
    if (typeof data.id !== 'string' || data.id.length === 0 || data.id.length > 80 || !animalKinds.has(data.kind as string)) return null;
    if (!['x', 'y', 'z', 'yaw', 'health', 'speed'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]))) return null;
    if (data.running !== undefined && typeof data.running !== 'boolean') return null;
    if (data.saddled !== undefined && typeof data.saddled !== 'boolean') return null;
    if (data.tamed !== undefined && typeof data.tamed !== 'boolean') return null;
    if (data.ownerId !== undefined && (typeof data.ownerId !== 'string' || data.ownerId.length === 0 || data.ownerId.length > 80)) return null;
    if (data.stored !== undefined && typeof data.stored !== 'boolean') return null;
    if (data.baby !== undefined && typeof data.baby !== 'boolean') return null;
    if (['friendship', 'happiness', 'lastFedAt'].some((key) => data[key] !== undefined && (typeof data[key] !== 'number' || !Number.isFinite(data[key])))) return null;
    snapshots.push({ id: data.id, kind: data.kind, x: data.x, y: data.y, z: data.z, yaw: data.yaw, health: data.health, speed: data.speed, running: data.running === true, saddled: data.saddled === true, tamed: data.tamed === true, ownerId: data.ownerId as string | undefined, stored: data.stored === true, baby: data.baby === true, friendship: data.friendship as number | undefined, happiness: data.happiness as number | undefined, lastFedAt: data.lastFedAt as number | undefined });
  }
  return snapshots;
}

function parseFishSnapshots(value: unknown) {
  if (!Array.isArray(value) || value.length > 96) return null;
  const snapshots = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') return null;
    const data = entry as Record<string, unknown>;
    if (typeof data.id !== 'string' || data.id.length === 0 || data.id.length > 80 || !fishKinds.has(data.kind as string)) return null;
    if (!['x', 'y', 'z', 'yaw', 'age', 'phase', 'speed'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]))) return null;
    snapshots.push({ id: data.id, kind: data.kind, x: data.x, y: data.y, z: data.z, yaw: data.yaw, age: data.age, phase: data.phase, speed: data.speed });
  }
  return snapshots;
}

function parseState(value: unknown): PlayerState | null {
  if (!value || typeof value !== 'object') return null;
  const state = value as Record<string, unknown>;
  if (!['x', 'y', 'z', 'yaw', 'pitch'].every((key) => typeof state[key] === 'number' && Number.isFinite(state[key]))) return null;
  return {
    x: state.x as number,
    y: state.y as number,
    z: state.z as number,
    yaw: state.yaw as number,
    bodyYaw: typeof state.bodyYaw === 'number' && Number.isFinite(state.bodyYaw) ? state.bodyYaw : undefined,
    pitch: state.pitch as number,
    flying: state.flying === true,
    dead: state.dead === true,
    moving: state.moving === true,
    airborne: state.airborne === true,
    parachuting: state.parachuting === true,
    hasParachute: state.hasParachute === true,
    mounted: state.mounted === true,
    mountRole: state.mountRole === 'passenger' ? 'passenger' : state.mountRole === 'driver' ? 'driver' : undefined,
    vehicleKind: isVehicleKind(state.vehicleKind) || isAnimalMount(state.vehicleKind) ? state.vehicleKind : undefined,
    vehicleId: isVehicleKind(state.vehicleKind) && typeof state.vehicleId === 'string' && state.vehicleId.length > 0 && state.vehicleId.length <= 80 ? state.vehicleId : undefined,
    horse: isAnimalMount(state.vehicleKind) ? parseHorse(state.horse) : undefined,
    emote: state.emote === 'sit' || state.emote === 'lie' || state.emote === 'wave' ? state.emote : null,
    selected: typeof state.selected === 'string' && state.selected.length > 0 && state.selected.length <= 96
      ? state.selected
      : typeof state.selected === 'number' && Number.isInteger(state.selected) && state.selected >= 0 && state.selected <= maxBlockKind ? state.selected : undefined,
    effects: Array.isArray(state.effects) ? state.effects.filter((effect): effect is string => typeof effect === 'string' && potionEffects.has(effect)).slice(0, potionEffects.size) : undefined,
  };
}

function parseEdits(value: unknown): EditEntry[] | null {
  if (!Array.isArray(value) || value.length > 512) return null;
  const edits: EditEntry[] = [];
  for (const entry of value) {
    if (!Array.isArray(entry) || entry.length !== 2) return null;
    const [x, y, z] = String(entry[0]).split(',').map(Number);
    if (![x, y, z].every(Number.isInteger) || Math.abs(x) > 10000000 || Math.abs(z) > 10000000 || y < -256 || !Number.isSafeInteger(y)) return null;
    const key = `${x},${y},${z}`;
    const edit = entry[1];
    if (edit === null) {
      edits.push([key, null]);
      continue;
    }
    if (typeof edit === 'number') {
      if (!Number.isInteger(edit) || edit < 0 || edit > maxBlockKind) return null;
      edits.push([key, edit]);
      continue;
    }
    if (!edit || typeof edit !== 'object') return null;
    const data = edit as Record<string, unknown>;
    if (typeof data.kind !== 'number' || !Number.isInteger(data.kind) || data.kind < 0 || data.kind > maxBlockKind) return null;
    const result: Exclude<VoxelEdit, number | null> = { kind: data.kind };
    if (typeof data.open === 'boolean') result.open = data.open;
    if (typeof data.growth === 'number' && Number.isInteger(data.growth) && data.growth >= 0 && data.growth <= 16) result.growth = data.growth;
    if (typeof data.facing === 'string' && facings.has(data.facing)) result.facing = data.facing;
    if (typeof data.text === 'string') result.text = data.text.replace(/\r/g, '').slice(0, 120);
    if (typeof data.textSize === 'number' && [15, 20, 30, 60].includes(data.textSize)) result.textSize = data.textSize;
    const paintingImage = cleanPaintingImage(data.image);
    if (paintingImage) result.image = paintingImage;
    if (typeof data.paintingSize === 'number' && Number.isFinite(data.paintingSize) && data.paintingSize >= 0.5 && data.paintingSize <= 4 && Number.isInteger(data.paintingSize * 2)) result.paintingSize = data.paintingSize;
    if (typeof data.food === 'string' && data.food.length > 0 && data.food.length <= 96) result.food = data.food;
    if (typeof data.meat === 'string' && ['camel', 'cow', 'horse', 'pig', 'sheep', 'chicken', 'duck', 'bear', 'deer', 'wolf', 'snowWolf', 'snowBear', 'zombie'].includes(data.meat)) result.meat = data.meat;
    if (data.protected === true) result.protected = true;
    if (Array.isArray(data.items)) {
      result.items = data.items.slice(0, 64).filter((item): item is string | number => typeof item === 'string' && item.length <= 96 || typeof item === 'number' && Number.isFinite(item));
    }
    if (data.shop && typeof data.shop === 'object') {
      const shop = data.shop as Record<string, unknown>;
      const actionValid = ['buy', 'sell', 'earn', 'gift', 'heal', 'teleport', 'effect', 'checkpoint', 'message', 'trap', 'bomb', 'firework', 'day', 'night', 'weather', 'spawn'].includes(shop.action as string);
      const priceValid = ['teleport', 'gift', 'checkpoint', 'message', 'bomb', 'firework', 'day', 'night', 'weather', 'spawn'].includes(shop.action as string) || typeof shop.price === 'number' && Number.isInteger(shop.price) && shop.price >= 0 && shop.price <= 1000000;
      const itemValid = ['heal', 'teleport', 'earn', 'effect', 'checkpoint', 'message', 'trap', 'bomb', 'firework', 'day', 'night', 'weather', 'spawn'].includes(shop.action as string) || (typeof shop.item === 'string' || typeof shop.item === 'number') && typeof shop.count === 'number' && Number.isInteger(shop.count) && shop.count >= 1 && shop.count <= 999;
      const effectValid = shop.action !== 'effect' || shop.effect === 'speed' || shop.effect === 'jump' || shop.effect === 'invisibility';
      const destination = shop.destination as { x: unknown; y: unknown; z: unknown } | undefined;
      const destinationValid = shop.action !== 'teleport' || destination && [destination.x, destination.y, destination.z].every((value) => Number.isSafeInteger(value));
      const countValid = shop.action !== 'bomb' && shop.action !== 'firework' || typeof shop.count === 'number' && Number.isInteger(shop.count) && shop.count >= 1 && shop.count <= 10;
      const weatherValid = shop.action !== 'weather' || shop.weather === 'clear' || shop.weather === 'rain' || shop.weather === 'snow';
      const animalValid = shop.action !== 'spawn' || typeof shop.animal === 'string' && ['camel', 'cow', 'horse', 'pig', 'sheep', 'chicken', 'duck', 'bear', 'deer', 'wolf', 'snowWolf', 'snowBear', 'snowDeer', 'zombie', 'monkey', 'ocelot', 'giraffe', 'elephant'].includes(shop.animal);
      if (actionValid && priceValid && itemValid && effectValid && destinationValid && countValid && weatherValid && animalValid) result.shop = shop as Exclude<VoxelEdit, number | null>['shop'];
    }
    if (typeof data.season === 'string' && ['spring', 'summer', 'autumn', 'winter'].includes(data.season)) result.season = data.season;
    edits.push([key, result]);
  }
  return edits;
}

function parseVehicle(value: unknown): SharedVehicle | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  if (typeof data.id !== 'string' || data.id.length < 1 || data.id.length > 80) return null;
  if (!isVehicleKind(data.kind)) return null;
  if (typeof data.color !== 'string' || data.color.length < 1 || data.color.length > 32) return null;
  if (!['x', 'y', 'z', 'yaw'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]) && Math.abs(data[key] as number) <= 10000000)) return null;
  return {
    id: data.id,
    kind: data.kind,
    color: data.color,
    x: data.x as number,
    y: data.y as number,
    z: data.z as number,
    yaw: data.yaw as number,
    driver: data.driver === true,
    radioEnabled: data.radioEnabled === true,
    radioTrack: typeof data.radioTrack === 'number' && Number.isInteger(data.radioTrack) && data.radioTrack >= 0 && data.radioTrack < 1000 ? data.radioTrack : 0,
  };
}

function parseProjectile(value: unknown) {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  if (typeof data.id !== 'string' || data.id.length < 1 || data.id.length > 80) return null;
  if (data.kind !== 'arrow' && data.kind !== 'bullet' && data.kind !== 'bomb') return null;
  if (!['x', 'y', 'z'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]) && Math.abs(data[key] as number) <= 10000000)) return null;
  if (!['vx', 'vy', 'vz'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]) && Math.abs(data[key] as number) <= 10000)) return null;
  if (typeof data.life !== 'number' || !Number.isFinite(data.life) || data.life < 0 || data.life > 30) return null;
  if (typeof data.damage !== 'number' || !Number.isFinite(data.damage) || data.damage < 0 || data.damage > 100) return null;
  return {
    id: data.id,
    kind: data.kind,
    x: data.x as number,
    y: data.y as number,
    z: data.z as number,
    vx: data.vx as number,
    vy: data.vy as number,
    vz: data.vz as number,
    life: data.life,
    damage: data.damage,
    color: typeof data.color === 'string' && /^#[0-9a-f]{6}$/i.test(data.color) ? data.color : undefined,
    effect: data.effect === 'smoke' || data.effect === 'firework' ? data.effect : undefined,
  };
}

function parseExplosion(value: unknown) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object') return null;
  const position = value as Record<string, unknown>;
  if (!['x', 'y', 'z'].every((key) => typeof position[key] === 'number' && Number.isFinite(position[key]) && Math.abs(position[key] as number) <= 10000000)) return null;
  return { x: position.x as number, y: position.y as number, z: position.z as number, effect: position.effect === 'smoke' || position.effect === 'firework' ? position.effect : undefined, color: typeof position.color === 'string' && /^#[0-9a-f]{6}$/i.test(position.color) ? position.color : undefined };
}

function parsePaint(value: unknown) {
  const position = parseExplosion(value);
  if (position === undefined || position === null) return position;
  const data = value as Record<string, unknown>;
  if (!['nx', 'ny', 'nz'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]) && Math.abs(data[key] as number) <= 1)) return null;
  if (typeof data.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(data.color)) return null;
  const hasEnd = ['x2', 'y2', 'z2'].every((key) => typeof data[key] === 'number' && Number.isFinite(data[key]));
  return { ...position, nx: data.nx as number, ny: data.ny as number, nz: data.nz as number, color: data.color, ...(hasEnd ? { x2: data.x2 as number, y2: data.y2 as number, z2: data.z2 as number } : {}) };
}

function parseWorldProtection(value: unknown, ownerId: string): WorldProtection | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Record<string, unknown>;
  if (data.ownerId !== ownerId || typeof data.centerX !== 'number' || !Number.isFinite(data.centerX) || typeof data.centerZ !== 'number' || !Number.isFinite(data.centerZ) || data.radius !== 500 || typeof data.enabled !== 'boolean') return undefined;
  if (!Array.isArray(data.allowedPlayerIds) || data.allowedPlayerIds.some((id) => typeof id !== 'string' || id.length < 1 || id.length > 80)) return undefined;
  const banned = Array.isArray(data.bannedPlayerIds) ? data.bannedPlayerIds.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 80 && id !== ownerId).slice(0, 100) : [];
  const bannedPlayerNames: Record<string, string> = {};
  const savedNames = data.bannedPlayerNames && typeof data.bannedPlayerNames === 'object' ? data.bannedPlayerNames as Record<string, unknown> : {};
  for (const id of banned) {
    const name = savedNames[id];
    if (typeof name === 'string') bannedPlayerNames[id] = name.trim().slice(0, 24) || 'Player';
  }
  return {
    ownerId,
    centerX: data.centerX,
    centerZ: data.centerZ,
    radius: 500,
    enabled: data.enabled,
    allowedPlayerIds: [...new Set([ownerId, ...data.allowedPlayerIds])].slice(0, 50),
    allowedPlayersOnly: data.allowedPlayersOnly === true,
    canBreak: data.canBreak === true,
    canPlace: data.canPlace === true,
    allowDestructiveFire: data.allowDestructiveFire !== false,
    allowCampfire: data.allowCampfire !== false,
    allowFloodingWater: data.allowFloodingWater !== false,
    allowCalmWater: data.allowCalmWater !== false,
    bannedPlayerIds: banned,
    bannedPlayerNames,
  };
}

export class GameRoom extends DurableObject<Env> {
  private seasonalRace: SeasonalRace | null = null;
  private worldSeed: number | null = null;
  private worldId?: string;
  private protection?: WorldProtection;
  private worldEdits = new Map<string, VoxelEdit>();
  private vehicles = new Map<string, SharedVehicle>();
  private radioEnabled = false;
  private radioTrack = 0;
  private gameplayMode: GameplayMode = 'creative';
  private worldTemplate: WorldTemplate = 'nature';
  private customWorld?: CustomWorldDefinition;
  private battleHealth = new Map<string, number>();
  private battleScores = { red: 0, blue: 0 };
  private playerScores = new Map<string, number>();
  private battleHits = new Map<string, number>();
  private pirates = new PirateEngine({
    mode: () => this.gameplayMode,
    template: () => this.worldTemplate,
    players: () => this.ctx.getWebSockets().flatMap((socket) => {
      const attachment = this.attachment(socket);
      return attachment ? [{ socket, attachment }] : [];
    }),
    health: this.battleHealth,
    scores: this.playerScores,
    hits: this.battleHits,
    broadcast: (message) => this.broadcast(message),
    broadcastBattle: () => this.broadcastBattleState(),
    setEdit: (key, value) => this.worldEdits.set(key, value),
    getEdit: (key) => this.worldEdits.get(key),
    save: () => this.saveWorld(),
  });
  private football = new FootballEngine({
    mode: () => this.gameplayMode,
    players: () => this.ctx.getWebSockets().flatMap((socket) => {
      const attachment = this.attachment(socket);
      return attachment ? [{ socket, attachment }] : [];
    }),
    broadcast: (message) => this.broadcast(message),
    save: () => this.saveWorld(),
    owner: (playerId) => this.protection?.ownerId === playerId,
  });
  private maze = new MazeEngine({
    mode: () => this.gameplayMode,
    players: () => this.ctx.getWebSockets().flatMap((socket) => {
      const attachment = this.attachment(socket);
      return attachment ? [{ socket, attachment }] : [];
    }),
    broadcast: (message) => this.broadcast(message),
    owner: (playerId) => this.protection?.ownerId === playerId,
    barriers: (open) => {
      const edits = MazeEngine.barrierKeys.map((key): EditEntry => [key, open ? null : { kind: 63, open: false, facing: 'north' }]);
      for (const [key, value] of edits) this.worldEdits.set(key, value);
      this.broadcast({ type: 'edits', edits });
    },
    save: () => this.saveWorld(),
  });
  private heist = new HeistEngine({
    mode: () => this.gameplayMode,
    players: () => this.ctx.getWebSockets().flatMap((socket) => {
      const attachment = this.attachment(socket);
      return attachment ? [{ socket, attachment }] : [];
    }),
    broadcast: (message) => this.broadcast(message),
    save: () => this.saveWorld(),
  });
  private worldReady?: Promise<void>;

  private worldName?: string;
  private tribes: Tribe[] = [];
  private tribeInvitations = new Map<string, { tribeId: string; fromId: string }>();
  private deadAnimals = new Set<string>();
  private animalOwners = new Map<string, string>();
  private storedAnimals = new Set<string>();
  private deadTraders = new Set<string>();
  private deathWorldId?: string;

  private async ensureWorld() {
    this.worldReady ??= this.ctx.blockConcurrencyWhile(async () => {
      const stored = await this.ctx.storage.get<StoredWorld>('world-v1');
      this.worldSeed = stored?.seed ?? null;
      this.worldId = stored?.worldId;
      this.worldName = stored?.worldName;
      this.tribes = stored?.tribes ?? [];
      this.protection = stored?.protection;
      this.worldEdits = new Map(stored?.edits ?? []);
      this.gameplayMode = stored?.gameplayMode ?? 'creative';
      this.worldTemplate = stored?.template ?? (this.gameplayMode === 'city-ancient' || this.gameplayMode === 'city-modern' ? this.gameplayMode : 'nature');
      this.customWorld = this.worldTemplate === 'custom' ? sanitizeCustomWorld(stored?.customWorld) ?? undefined : undefined;
      this.deathWorldId = this.worldId;
      this.deadAnimals = new Set(stored?.deathWorldId === this.worldId ? (stored?.deadAnimals ?? []).filter(isDeathId) : []);
      this.animalOwners = new Map(stored?.deathWorldId === this.worldId ? (stored?.animalOwners ?? []).filter(([id, ownerId]) => isDeathId(id) && typeof ownerId === 'string' && ownerId.length > 0 && ownerId.length <= 80) : []);
      this.storedAnimals = new Set(stored?.deathWorldId === this.worldId ? (stored?.storedAnimals ?? []).filter(isDeathId) : []);
      this.deadTraders = new Set(stored?.deathWorldId === this.worldId ? (stored?.deadTraders ?? []).filter(isDeathId) : []);
      this.pirates.restore(stored?.pirates);
      this.football.restore(stored?.football);
      this.maze.restore(stored?.maze);
      this.heist.restore(stored?.heist);
    });
    await this.worldReady;
  }

  private worldSnapshot() {
    const edits = [...this.worldEdits].filter(([, edit]) => edit === null || (typeof edit === 'number' ? edit !== BlockKind.Water : edit.kind !== BlockKind.Water));
    return { type: 'world', seed: this.worldSeed, edits, gameplayMode: this.gameplayMode, worldId: this.worldId, worldName: this.worldName ?? this.worldId, template: this.worldTemplate, customWorld: this.customWorld, protection: this.protection, deadAnimals: [...this.deadAnimals], deadTraders: [...this.deadTraders] };
  }

  private publisherId?: string;
  private publisherName?: string;

  private async publishWorld(attachment?: PlayerAttachment) {
    const ownerId = this.protection?.ownerId ?? attachment?.playerId ?? this.publisherId;
    if (!ownerId) return;
    if (attachment) {
      this.publisherId = ownerId;
      if (attachment.playerId === ownerId) this.publisherName = attachment.name;
    }
    const directory = this.env.PLAYER_DIRECTORY.get(this.env.PLAYER_DIRECTORY.idFromName('global'));
    await directory.fetch('https://directory/world', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: this.worldId ?? attachment?.room ?? 'main-room', name: this.worldName ?? this.worldId ?? attachment?.room ?? 'main-room', ownerId, ownerName: this.publisherName ?? 'Creator', gameplayMode: this.gameplayMode, template: this.worldTemplate, thumbnail: this.worldTemplate === 'custom' ? this.customWorld?.images?.[0]?.url : undefined, players: this.ctx.getWebSockets().filter((socket) => socket.readyState === 1).length }),
    });
  }

  private saveTimer?: ReturnType<typeof setTimeout>;
  private publishTimer?: ReturnType<typeof setTimeout>;
  private pendingPublisher?: PlayerAttachment;

  private schedulePublishWorld() {
    if (this.publishTimer !== undefined) return;
    this.publishTimer = setTimeout(() => {
      this.publishTimer = undefined;
      const publisher = this.pendingPublisher;
      this.pendingPublisher = undefined;
      void this.publishWorld(publisher).catch(() => {});
    }, 30000);
  }

  private async flushWorldSave() {
    await this.ctx.storage.put('world-v1', { seed: this.worldSeed, edits: [...this.worldEdits], gameplayMode: this.gameplayMode, worldId: this.worldId, worldName: this.worldName, template: this.worldTemplate, customWorld: this.customWorld, protection: this.protection, tribes: this.tribes, pirates: this.pirates.snapshot(), football: this.football.snapshot(), maze: this.maze.snapshot(), heist: this.heist.snapshot(), deadAnimals: [...this.deadAnimals], deadTraders: [...this.deadTraders], deathWorldId: this.deathWorldId, animalOwners: [...this.animalOwners], storedAnimals: [...this.storedAnimals] } satisfies StoredWorld);
    this.schedulePublishWorld();
  }

  private async saveWorld(publisher?: PlayerAttachment) {
    if (publisher) this.pendingPublisher = publisher;
    if (this.saveTimer !== undefined) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = undefined;
      void this.flushWorldSave().catch(() => {});
    }, 1000);
  }

  private canEditAt(playerId: string, x: number, z: number, action: 'break' | 'place' | 'interact' = 'interact', kind?: number) {
    if (this.gameplayMode === 'pirates') return true;
    if (this.gameplayMode === 'football' || this.gameplayMode === 'maze') return false;
    const protection = this.protection;
    if (protection?.ownerId === playerId) return true;
    if (protection?.bannedPlayerIds?.includes(playerId)) return false;
    if (!protection?.enabled || Math.hypot(x - protection.centerX, z - protection.centerZ) > protection.radius) return true;
    if (protection.allowedPlayerIds.includes(playerId)) return true;
    if (action === 'break' && protection.canBreak !== true) return false;
    if (action === 'place' && protection.canPlace !== true) return false;
    if (action === 'break') return protection.canBreak === true;
    if (action === 'place') {
      if (protection.canPlace !== true) return false;
      if (kind === BlockKind.Wildfire) return protection.allowDestructiveFire !== false;
      if (kind === BlockKind.Campfire) return protection.allowCampfire !== false;
      if (kind === BlockKind.Water) return protection.allowFloodingWater !== false;
      if (kind === BlockKind.CalmWater) return protection.allowCalmWater !== false;
      return true;
    }
    return true;
  }

  private battleSnapshot(excludeId?: string) {
    const teams: Record<string, BattleTeam> = {};
    const health: Record<string, number> = {};
    const playerScores: Record<string, number> = {};
    const names: Record<string, string> = {};
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = this.attachment(ws);
      if (!attachment?.team || attachment.playerId === excludeId) continue;
      teams[attachment.playerId] = attachment.team;
      health[attachment.playerId] = this.battleHealth.get(attachment.playerId) ?? 10;
      playerScores[attachment.playerId] = this.playerScores.get(attachment.playerId) ?? 0;
      names[attachment.playerId] = attachment.name;
    }
    const soloWinner = [...this.playerScores.entries()].filter(([, score]) => score >= 3).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const winner = this.battleScores.red >= 3 ? 'red' : this.battleScores.blue >= 3 ? 'blue' : soloWinner ? `solo:${soloWinner}` : null;
    return { type: 'battle-state', teams, health, scores: this.battleScores, playerScores, names, winner };
  }

  private broadcastBattleState(excludeId?: string) {
    this.broadcast(this.battleSnapshot(excludeId));
  }

  private removeBattlePlayer(playerId: string) {
    this.maze.leave(playerId);
    this.battleHealth.delete(playerId);
    this.battleHits.delete(playerId);
    this.playerScores.delete(playerId);
    this.broadcastBattleState(playerId);
  }

  private async friendRequest(request: Request) {
    const url = new URL(request.url);
    try {
      const data = await request.json() as { targetId?: unknown; requestId?: unknown; from?: unknown };
      const from = parseSocialPlayer(data.from);
      if (!from || typeof data.targetId !== 'string') return json({ sent: false }, 400);
      const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : crypto.randomUUID();
      const type = url.pathname === '/friend-request' ? 'friend-request' : 'friend-accept';
      return json({ sent: this.sendToPlayer(data.targetId, { type, requestId, from }) });
    } catch {
      return json({ sent: false }, 400);
    }
  }

  private async deleteRoom() {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = this.attachment(ws);
      if (attachment) this.removePresence(attachment);
      try {
        ws.send(JSON.stringify({ type: 'room-deleted' }));
        ws.close(4004, 'room deleted');
      } catch {
        continue;
      }
    }
    if (this.saveTimer !== undefined) clearTimeout(this.saveTimer);
    if (this.publishTimer !== undefined) clearTimeout(this.publishTimer);
    this.saveTimer = undefined;
    this.publishTimer = undefined;
    this.pendingPublisher = undefined;
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.worldSeed = null;
    this.worldName = undefined;
    this.tribes = [];
    this.tribeInvitations.clear();
    this.protection = undefined;
    this.worldEdits.clear();
    this.vehicles.clear();
    this.deadAnimals.clear();
    this.animalOwners.clear();
    this.storedAnimals.clear();
    this.deadTraders.clear();
    this.deathWorldId = undefined;
    this.gameplayMode = 'creative';
    this.battleHealth.clear();
    this.battleHits.clear();
    this.battleScores = { red: 0, blue: 0 };
    this.playerScores.clear();
    this.pirates.reset();
    this.football.reset();
    this.maze.reset();
    this.worldReady = undefined;
    const directory = this.env.PLAYER_DIRECTORY.get(this.env.PLAYER_DIRECTORY.idFromName('global'));
    this.ctx.waitUntil(directory.fetch('https://directory/world', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: this.worldId ?? 'main-room' }) }));
    return json({ deleted: true });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/apple-gift') {
      try {
        const data = await request.json() as { targetId?: unknown; from?: unknown; name?: unknown };
        if (typeof data.from !== 'string' || data.from.length < 1 || data.from.length > 80 || typeof data.targetId !== 'string') return json({ sent: false }, 400);
        const name = typeof data.name === 'string' ? data.name.trim().slice(0, 24) || 'Player' : 'Player';
        return json({ sent: this.sendToPlayer(data.targetId, { type: 'apple-gift', from: data.from, name, count: 1 }) });
      } catch {
        return json({ sent: false }, 400);
      }
    }
    if (url.pathname === '/friend-request' || url.pathname === '/friend-accept') return this.friendRequest(request);
    if (url.pathname === '/room' && request.method === 'DELETE') return this.deleteRoom();
    if (url.pathname === '/room' && request.method === 'GET') {
      await this.ensureWorld();
      return json({ gameplayMode: this.worldSeed === null ? null : this.gameplayMode, players: this.ctx.getWebSockets().length });
    }
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426, headers: corsHeaders });
    }
    await this.ensureWorld();
    if (this.worldTemplate === 'warrior-arena' && this.ctx.getWebSockets().length >= 4) return new Response('Warrior arena is full (4 players maximum)', { status: 403, headers: corsHeaders });
    const [client, server] = Object.values(new WebSocketPair());
    const params = url.searchParams;
    const requestedPlayerId = params.get('playerId');
    const playerId = requestedPlayerId && /^[0-9a-f-]{36}$/.test(requestedPlayerId) ? requestedPlayerId : crypto.randomUUID();
    if (this.protection?.bannedPlayerIds?.includes(playerId)) return new Response('Banned from this world', { status: 403, headers: corsHeaders });
    if (this.protection?.allowedPlayersOnly && this.protection.ownerId !== playerId && !this.protection.allowedPlayerIds.includes(playerId)) return new Response('World entry restricted to selected players', { status: 403, headers: corsHeaders });
    const room = params.get('room')?.slice(0, 48) || 'main-room';
    const name = params.get('name')?.trim().slice(0, 24) || 'Player';
    const character = params.get('character') === 'girl' ? 'girl' : 'boy';
    const requestedOutfit = params.get('outfit') ?? 'default';
    const outfit = outfits.has(requestedOutfit) ? requestedOutfit : 'default';
    const requestedWig = params.get('wig') ?? 'auto';
    const wig = wigs.has(requestedWig) ? requestedWig : 'auto';
    const requestedAvatar = params.get('avatar') ?? 'pixel';
    const avatar = profileAvatars.has(requestedAvatar) ? requestedAvatar : 'pixel';
    let appearance: Appearance;
    try {
      appearance = parseAppearance(JSON.parse(params.get('appearance') ?? 'null'), character);
    } catch {
      appearance = parseAppearance(null, character);
    }
    const attachment: PlayerAttachment = { playerId, joinedAt: Date.now(), name, character, outfit, wig, avatar, appearance, room, presenceAt: 0, state: { x: 0, y: 8.51, z: 0, yaw: 0, pitch: 0, flying: false, moving: false } };
    server.serializeAttachment(attachment);
    this.ctx.acceptWebSocket(server);
    this.publishPresence(attachment);
    server.send(JSON.stringify({ type: 'join', playerId, name, character, outfit, wig, avatar, appearance, players: this.players(playerId) }));
    server.send(JSON.stringify(this.worldSnapshot()));
    server.send(JSON.stringify({ type: 'vehicles', vehicles: [...this.vehicles.values()] }));
    server.send(JSON.stringify({ type: 'radio', enabled: this.radioEnabled, trackIndex: this.radioTrack }));
    server.send(JSON.stringify(this.battleSnapshot()));
    if (this.seasonalRace) server.send(JSON.stringify(this.seasonalRace.state));
    server.send(JSON.stringify(this.tribeSnapshot()));
    const tribe = this.tribeWithPlayer(playerId);
    if (tribe?.home) server.send(JSON.stringify({ type: 'tribe-home-spawn', home: tribe.home }));
    if (this.gameplayMode === 'heist') server.send(JSON.stringify(this.heist.message()));
    if (this.gameplayMode === 'pirates') server.send(JSON.stringify(this.pirates.message()));
    if (this.gameplayMode === 'football') server.send(JSON.stringify(this.football.message()));
    if (this.gameplayMode === 'maze') {
      server.send(JSON.stringify(this.maze.message()));
      this.maze.join(attachment);
    }
    this.publishWorld(attachment);
    this.broadcast({ type: 'join', playerId, joinedAt: attachment.joinedAt, name, character, outfit, wig, avatar, appearance, state: null }, server);
    return new Response(null, { status: 101, webSocket: client, headers: corsHeaders });
  }

  private publishPresence(attachment: PlayerAttachment) {
    const now = Date.now();
    if (now - attachment.presenceAt < 60000) return;
    attachment.presenceAt = now;
    const directory = this.env.PLAYER_DIRECTORY.get(this.env.PLAYER_DIRECTORY.idFromName('global'));
    this.ctx.waitUntil(this.publishWorld(attachment));
    this.ctx.waitUntil(directory.fetch('https://directory/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: attachment.playerId,
        name: attachment.name,
        room: attachment.room,
        character: attachment.character,
        outfit: attachment.outfit,
        wig: attachment.wig,
        avatar: attachment.avatar ?? 'pixel',
        appearance: attachment.appearance,
        gameplayMode: this.gameplayMode,
        lastSeen: attachment.presenceAt,
      }),
    }));
  }

  private removePresence(attachment: PlayerAttachment) {
    const directory = this.env.PLAYER_DIRECTORY.get(this.env.PLAYER_DIRECTORY.idFromName('global'));
    this.ctx.waitUntil(directory.fetch('https://directory/presence', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: attachment.playerId }),
    }));
  }

  private attachment(ws: WebSocket): PlayerAttachment | null {
    const attachment = ws.deserializeAttachment() as PlayerAttachment | undefined;
    return attachment && typeof attachment.playerId === 'string' ? attachment : null;
  }

  private players(excludeId?: string) {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const attachment = this.attachment(ws);
      return attachment && attachment.playerId !== excludeId ? [attachment] : [];
    });
  }

  private isAnimalAuthority(playerId: string) {
    return this.players().map((player) => player.playerId).sort()[0] === playerId;
  }

  private broadcast(message: unknown, sender?: WebSocket) {
    const payload = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === sender || ws.readyState !== 1) continue;
      try {
        ws.send(payload);
      } catch {
        continue;
      }
    }
  }

  private sendToPlayer(playerId: string, message: unknown) {
    const payload = JSON.stringify(message);
    let sent = false;
    for (const ws of this.ctx.getWebSockets()) {
      if (this.attachment(ws)?.playerId !== playerId || ws.readyState !== 1) continue;
      try {
        ws.send(payload);
        sent = true;
      } catch {
        continue;
      }
    }
    return sent;
  }

  private tribeSnapshot() {
    return { type: 'tribe-state', tribes: this.tribes };
  }

  private tribeWithPlayer(playerId: string) {
    return this.tribes.find((tribe) => tribe.members.some((member) => member.playerId === playerId));
  }

  private async handleTribeMessage(ws: WebSocket, attachment: PlayerAttachment | null, type: string, data: Record<string, unknown>) {
    if (type === 'tribe-state') {
      ws.send(JSON.stringify(this.tribeSnapshot()));
      return;
    }
    if (!attachment) return;
    const fail = (message: string) => ws.send(JSON.stringify({ type: 'tribe-error', message }));
    if (type === 'tribe-create') {
      if (this.tribeWithPlayer(attachment.playerId)) return fail('You already belong to a tribe.');
      const name = typeof data.name === 'string' ? data.name.trim().slice(0, 24) : '';
      if (!name) return fail('Choose a name for your tribe.');
      this.tribes.push({ id: crypto.randomUUID(), name, ownerId: attachment.playerId, members: [{ playerId: attachment.playerId, name: attachment.name }] });
      await this.saveWorld();
      this.broadcast(this.tribeSnapshot());
      return;
    }
    if (type === 'tribe-home-create') {
      const tribe = this.tribeWithPlayer(attachment.playerId);
      if (!tribe || tribe.ownerId !== attachment.playerId) return fail('Only the leader can create the tribe home.');
      if (tribe.home) return fail('The tribe home already exists. You can teleport to it.');
      const state = attachment.state;
      if (!state) return fail('Move once before creating the home.');
      const centerX = Math.round(state.x);
      const centerZ = Math.round(state.z);
      const floorY = Math.round(state.y - 0.5);
      const home = { x: centerX, y: floorY + 0.51, z: centerZ + 1.5, yaw: Math.PI, pitch: 0 };
      const edits: EditEntry[] = [];
      const put = (x: number, y: number, z: number, kind: BlockKind, facing?: 'north' | 'south' | 'east' | 'west') => edits.push([`${x},${y},${z}`, { kind, facing }]);
      for (let x = centerX - 3; x <= centerX + 3; x++) {
        for (let z = centerZ - 3; z <= centerZ + 3; z++) {
          put(x, floorY, z, BlockKind.OakPlanks);
          put(x, floorY + 4, z, BlockKind.PinePlanks);
        }
      }
      for (let y = floorY + 1; y <= floorY + 3; y++) {
        for (let x = centerX - 3; x <= centerX + 3; x++) {
          for (let z = centerZ - 3; z <= centerZ + 3; z++) {
            if (Math.abs(x - centerX) !== 3 && Math.abs(z - centerZ) !== 3) continue;
            if (z === centerZ + 3 && x === centerX && y <= floorY + 2) continue;
            const window = y === floorY + 2 && (Math.abs(x - centerX) === 3 && Math.abs(z - centerZ) === 1 || Math.abs(z - centerZ) === 3 && Math.abs(x - centerX) === 1);
            put(x, y, z, window ? BlockKind.Glass : BlockKind.Wood);
          }
        }
      }
      put(centerX, floorY + 1, centerZ - 1, BlockKind.BedRed, 'south');
      for (const [key, edit] of edits) this.worldEdits.set(key, edit);
      tribe.home = home;
      await this.saveWorld();
      this.broadcast({ type: 'edits', edits });
      this.broadcast(this.tribeSnapshot());
      for (const member of tribe.members) this.sendToPlayer(member.playerId, { type: 'tribe-home-spawn', home });
      this.sendToPlayer(attachment.playerId, { type: 'tribe-notice', message: 'Your tribe home is built. Every member will arrive there.' });
      return;
    }
    if (type === 'tribe-home-teleport') {
      const tribe = this.tribeWithPlayer(attachment.playerId);
      if (!tribe?.home) return fail('The tribe does not have a home yet.');
      ws.send(JSON.stringify({ type: 'tribe-home-spawn', home: tribe.home }));
      return;
    }
    if (type === 'tribe-invite') {
      const tribe = this.tribeWithPlayer(attachment.playerId);
      if (!tribe || tribe.ownerId !== attachment.playerId) return fail('Only the tribe leader can invite players.');
      const targetId = typeof data.targetId === 'string' ? data.targetId : '';
      if (!targetId || targetId.length > 80 || targetId === attachment.playerId) return fail('This player cannot be invited.');
      const targetSocket = this.ctx.getWebSockets().find((socket) => this.attachment(socket)?.playerId === targetId);
      const target = targetSocket ? this.attachment(targetSocket) : null;
      if (!targetSocket || !target) return fail('This player is not connected to this room.');
      if (this.tribeWithPlayer(targetId)) return fail(`${target.name} already belongs to a tribe.`);
      this.tribeInvitations.set(targetId, { tribeId: tribe.id, fromId: attachment.playerId });
      targetSocket.send(JSON.stringify({ type: 'tribe-invite', tribe: { id: tribe.id, name: tribe.name, ownerId: tribe.ownerId, ownerName: attachment.name } }));
      ws.send(JSON.stringify({ type: 'tribe-notice', message: `Invitation sent to ${target.name}.` }));
      return;
    }
    if (type === 'tribe-accept') {
      const invitation = this.tribeInvitations.get(attachment.playerId);
      if (!invitation || invitation.tribeId !== data.tribeId) return fail('This invitation is no longer available.');
      const tribe = this.tribes.find((candidate) => candidate.id === invitation.tribeId);
      this.tribeInvitations.delete(attachment.playerId);
      if (!tribe) return fail('This tribe no longer exists.');
      if (this.tribeWithPlayer(attachment.playerId)) return fail('You already belong to a tribe.');
      tribe.members.push({ playerId: attachment.playerId, name: attachment.name });
      await this.saveWorld();
      this.broadcast(this.tribeSnapshot());
      ws.send(JSON.stringify({ type: 'tribe-notice', message: `You joined tribe ${tribe.name}.` }));
      if (tribe.home) ws.send(JSON.stringify({ type: 'tribe-home-spawn', home: tribe.home }));
      this.sendToPlayer(invitation.fromId, { type: 'tribe-notice', message: `${attachment.name} joined your tribe.` });
      return;
    }
    if (type === 'tribe-decline') {
      const invitation = this.tribeInvitations.get(attachment.playerId);
      if (invitation?.tribeId === data.tribeId) this.tribeInvitations.delete(attachment.playerId);
      ws.send(JSON.stringify({ type: 'tribe-notice', message: 'Invitation declined.' }));
      return;
    }
    if (type === 'tribe-leave') {
      const tribe = this.tribeWithPlayer(attachment.playerId);
      if (!tribe) return fail('You are not a member of any tribe.');
      if (tribe.ownerId === attachment.playerId) {
        this.tribes = this.tribes.filter((candidate) => candidate.id !== tribe.id);
        for (const [playerId, invitation] of this.tribeInvitations) if (invitation.tribeId === tribe.id) this.tribeInvitations.delete(playerId);
      } else {
        tribe.members = tribe.members.filter((member) => member.playerId !== attachment.playerId);
      }
      await this.saveWorld();
      this.broadcast(this.tribeSnapshot());
    }
  }

  private messageQueue: Promise<void> = Promise.resolve();

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    this.messageQueue = this.messageQueue.then(() => this.handleMessage(ws, message)).catch((error) => {
      console.error('WebSocket message error', error);
    });
    await this.messageQueue;
  }

  private async handleMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string' || message.length > 512000) return;
    let data: unknown;
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }
    if (!data || typeof data !== 'object') return;
    const type = (data as { type?: unknown }).type;
    await this.ensureWorld();
    if (typeof type === 'string' && type.startsWith('tribe-')) {
      await this.handleTribeMessage(ws, this.attachment(ws), type, data as Record<string, unknown>);
      return;
    }
    if (type === 'seasonal-claim' || type === 'seasonal-restart' || type === 'seasonal-state') {
      const mode = this.gameplayMode, player = this.attachment(ws);
      if ((mode !== 'easter' && mode !== 'halloween') || !player?.state) return;
      if (!this.seasonalRace || this.seasonalRace.state.holiday !== mode) this.seasonalRace = new SeasonalRace(mode);
      const race = this.seasonalRace;
      if (type === 'seasonal-state') { ws.send(JSON.stringify(race.state)); return; }
      if (type === 'seasonal-restart') {
        if (!race.state.finished) return;
        this.seasonalRace = new SeasonalRace(mode);
      } else {
        const id = (data as {id?:unknown}).id;
        if (typeof id !== 'string') return;
        race.claim(player.playerId, player.name, id, player.state);
      }
      this.broadcast(this.seasonalRace.state);
      return;
    }
    if (type === 'leave') {
      const attachment = this.attachment(ws);
      if (attachment) {
        this.removePresence(attachment);
        this.publishWorld();
        this.broadcast({ type: 'leave', playerId: attachment.playerId }, ws);
      }
      return;
    }
    if (type === 'radio') {
      const enabled = (data as { enabled?: unknown }).enabled;
      const trackIndex = (data as { trackIndex?: unknown }).trackIndex;
      if (!this.attachment(ws) || typeof enabled !== 'boolean' || typeof trackIndex !== 'number' || !Number.isInteger(trackIndex) || trackIndex < 0 || trackIndex > 54) return;
      this.radioEnabled = enabled;
      this.radioTrack = trackIndex;
      this.broadcast({ type: 'radio', enabled, trackIndex }, ws);
      return;
    }
    if (type === 'presence') {
      const attachment = this.attachment(ws);
      if (attachment) this.publishPresence(attachment);
      return;
    }
    if (type === 'battle-team') {
      const attachment = this.attachment(ws);
      const requestedTeam = (data as { team?: unknown }).team;
      const warriorArena = this.gameplayMode === 'battle' && this.worldTemplate === 'warrior-arena';
      if (!attachment || (this.gameplayMode !== 'battle' && this.gameplayMode !== 'pirates' && this.gameplayMode !== 'football') || (requestedTeam !== 'red' && requestedTeam !== 'blue' && requestedTeam !== 'green' && requestedTeam !== 'yellow' && requestedTeam !== 'solo' && requestedTeam !== 'auto') || (!warriorArena && this.gameplayMode !== 'pirates' && (requestedTeam === 'green' || requestedTeam === 'yellow')) || (warriorArena && (requestedTeam === 'solo' || requestedTeam === 'auto'))) return;
      let team: BattleTeam;
      if (this.gameplayMode === 'pirates') {
        const selected = this.pirates.chooseTeam(attachment, requestedTeam);
        if (!selected) return;
        team = selected;
      } else if (this.gameplayMode === 'football') {
        const selected = this.football.chooseTeam(attachment, requestedTeam);
        if (!selected) return;
        team = selected;
      } else {
        if (requestedTeam === 'auto') return;
        if (warriorArena) {
          if (this.players(attachment.playerId).some((player) => player.team === requestedTeam)) {
            ws.send(JSON.stringify({ type: 'warrior-denied' }));
            this.broadcastBattleState();
            return;
          }
          team = requestedTeam as 'red' | 'blue' | 'green' | 'yellow';
          attachment.outfit = requestedTeam === 'red' ? 'saiyan' : requestedTeam === 'blue' ? 'vegeta' : requestedTeam === 'green' ? 'goku' : 'rose';
          this.broadcast({ type: 'outfit', playerId: attachment.playerId, outfit: attachment.outfit });
        } else team = requestedTeam === 'solo' ? `solo:${attachment.playerId}` : requestedTeam;
      }
      const changed = attachment.team !== team;
      attachment.team = team;
      if (changed) {
        this.battleHealth.set(attachment.playerId, 10);
        attachment.lastHealAt = undefined;
        attachment.regenerationNextAt = undefined;
        attachment.poisonNextAt = undefined;
        if (attachment.state) attachment.state.effects = [];
      }
      ws.serializeAttachment(attachment);
      this.broadcastBattleState();
      return;
    }
    if (type === 'battle-heal') {
      const attachment = this.attachment(ws);
      const amount = (data as { amount?: unknown }).amount;
      if (this.gameplayMode !== 'battle' || !attachment?.team || typeof amount !== 'number' || !Number.isInteger(amount) || amount < -3 || amount > 6 || amount === 0) return;
      const now = Date.now();
      if (now - (attachment.lastHealAt ?? 0) < 2000) return;
      const current = this.battleHealth.get(attachment.playerId) ?? 10;
      const remaining = Math.max(1, Math.min(10, current + amount));
      if (remaining === current) return;
      attachment.lastHealAt = now;
      ws.serializeAttachment(attachment);
      this.battleHealth.set(attachment.playerId, remaining);
      this.broadcastBattleState();
      return;
    }
    if (type === 'battle-hit') {
      const attacker = this.attachment(ws);
      const targetId = (data as { targetId?: unknown }).targetId;
      const kind = (data as { kind?: unknown }).kind;
      if (this.gameplayMode === 'pirates') {
        if (attacker) this.pirates.hit(attacker, targetId, kind);
        return;
      }
      if (this.gameplayMode === 'heist') {
        if (!attacker || this.heist.roleOf(attacker.playerId) !== 'thief' || typeof targetId !== 'string') return;
        if (kind !== 'bullet' && kind !== 'rifle' && kind !== 'arrow' && kind !== 'bomb' && kind !== 'melee') return;
        const now = Date.now();
        if (now - (this.battleHits.get(attacker.playerId) ?? 0) < (kind === 'bomb' ? 0 : kind === 'rifle' ? 80 : 150)) return;
        const targetSocket = this.ctx.getWebSockets().find((socket) => this.attachment(socket)?.playerId === targetId);
        const target = targetSocket ? this.attachment(targetSocket) : null;
        if (!targetSocket || !target?.state || !attacker.state || this.heist.roleOf(targetId) !== 'guard') return;
        const distance = Math.hypot(target.state.x - attacker.state.x, target.state.y - attacker.state.y, target.state.z - attacker.state.z);
        if (distance > (kind === 'melee' ? 6 : 90)) return;
        this.battleHits.set(attacker.playerId, now);
        const damage = kind === 'bomb' ? 3 : kind === 'melee' || kind === 'rifle' ? 2 : 1;
        const remaining = Math.max(0, (this.battleHealth.get(targetId) ?? 10) - damage);
        if (remaining > 0) {
          this.battleHealth.set(targetId, remaining);
          this.broadcastBattleState();
          return;
        }
        this.battleHealth.set(targetId, 10);
        this.broadcastBattleState();
        targetSocket.send(JSON.stringify({ type: 'heist-taser' }));
        return;
      }
      if (this.gameplayMode !== 'battle' || !attacker?.team || typeof targetId !== 'string') return;
      if (kind !== 'bullet' && kind !== 'rifle' && kind !== 'arrow' && kind !== 'bomb' && kind !== 'melee' && kind !== 'fireball') return;
      const now = Date.now();
      if (now - (this.battleHits.get(attacker.playerId) ?? 0) < (kind === 'bomb' ? 0 : kind === 'rifle' ? 80 : 150)) return;
      const targetSocket = this.ctx.getWebSockets().find((socket) => this.attachment(socket)?.playerId === targetId);
      const target = targetSocket ? this.attachment(targetSocket) : null;
      if (!targetSocket || !target?.team || target.playerId === attacker.playerId || !target.state || !attacker.state) return;
      if (target.team === attacker.team || target.state.effects?.includes('invisibility')) return;
      const distance = Math.hypot(target.state.x - attacker.state.x, target.state.y - attacker.state.y, target.state.z - attacker.state.z);
      if (distance > (kind === 'melee' ? 6 : 90)) return;
      this.battleHits.set(attacker.playerId, now);
      const baseDamage = kind === 'bomb' ? 3 : kind === 'melee' || kind === 'rifle' || kind === 'fireball' ? 2 : 1;
      const attack = (attacker.state.effects?.includes('strength') ? 2 : 1) * (attacker.state.effects?.includes('weakness') ? 0.5 : 1);
      const defence = target.state.effects?.includes('defence') ? 0.5 : 1;
      const damage = Math.max(1, Math.round(baseDamage * attack * defence));
      const remaining = Math.max(0, (this.battleHealth.get(targetId) ?? 10) - damage);
      if (remaining > 0) {
        this.battleHealth.set(targetId, remaining);
        if (kind === 'melee' && attacker.state.effects?.includes('knockback')) {
          const x = target.state.x - attacker.state.x;
          const z = target.state.z - attacker.state.z;
          const length = Math.hypot(x, z) || 1;
          targetSocket.send(JSON.stringify({ type: 'battle-knockback', direction: { x: x / length, y: 4, z: z / length } }));
        }
        this.broadcastBattleState();
        return;
      }
      this.playerScores.set(attacker.playerId, (this.playerScores.get(attacker.playerId) ?? 0) + 1);
      if (attacker.team === 'red' || attacker.team === 'blue') this.battleScores[attacker.team] += 1;
      this.battleHealth.set(targetId, 10);
      this.broadcast({
        type: 'battle-elimination',
        messageId: crypto.randomUUID(),
        killerId: attacker.playerId,
        victimId: targetId,
        killerName: attacker.name,
        victimName: target.name,
      });
      const position = this.worldTemplate === 'warrior-arena' ? warriorSpawn(target.team) : target.team === 'red' ? { x: -16, y: 8.51, z: 0 } : target.team === 'blue' ? { x: 16, y: 8.51, z: 0 } : soloSpawn();
      target.state.effects = [];
      target.state.dead = true;
      target.regenerationNextAt = undefined;
      target.poisonNextAt = undefined;
      targetSocket.serializeAttachment(target);
      this.broadcast({ type: 'state', playerId: targetId, state: target.state });
      targetSocket.send(JSON.stringify({ type: 'battle-respawn', team: target.team, position }));
      this.broadcastBattleState();
      return;
    }
    if (typeof type === 'string' && type.startsWith('heist-')) {
      const attachment = this.attachment(ws);
      if (attachment) this.heist.handle(ws, attachment, data as Record<string, unknown>);
      return;
    }
    if (typeof type === 'string' && type.startsWith('football-')) {
      const attachment = this.attachment(ws);
      if (attachment) this.football.handle(attachment, data as Record<string, unknown>);
      return;
    }
    if (typeof type === 'string' && type.startsWith('maze-')) {
      const attachment = this.attachment(ws);
      if (attachment) this.maze.handle(attachment, data as Record<string, unknown>);
      return;
    }
    if (typeof type === 'string' && type.startsWith('pirates-')) {
      const attachment = this.attachment(ws);
      if (attachment) this.pirates.handle(ws, attachment, data as Record<string, unknown>);
      return;
    }
    if (type === 'chat') {
      const attachment = this.attachment(ws);
      const value = (data as { text?: unknown }).text;
      if (!attachment || typeof value !== 'string') return;
      const text = value.replace(/[\r\n\0]/g, ' ').trim().slice(0, 200);
      const sentAt = Date.now();
      if (!text || sentAt - (attachment.lastChatAt ?? 0) < 750) return;
      attachment.lastChatAt = sentAt;
      ws.serializeAttachment(attachment);
      this.broadcast({ type: 'chat', messageId: crypto.randomUUID(), playerId: attachment.playerId, name: attachment.name, text, sentAt });
      return;
    }
    if (type === 'teleport-request' || type === 'teleport-accept' || type === 'teleport-decline') {
      const attachment = this.attachment(ws);
      const targetId = (data as { targetId?: unknown }).targetId;
      const requestId = (data as { requestId?: unknown }).requestId;
      if (!attachment || typeof targetId !== 'string' || targetId.length > 80 || typeof requestId !== 'string' || requestId.length < 1 || requestId.length > 80) return;
      if (type === 'teleport-request') {
        if (targetId === attachment.playerId) return;
        const sent = this.sendToPlayer(targetId, { type, requestId, from: attachment.playerId, name: attachment.name });
        if (!sent) ws.send(JSON.stringify({ type: 'teleport-unavailable', requestId }));
        return;
      }
      if (type === 'teleport-accept') {
        if (!attachment.state) return;
        const { x, y, z } = attachment.state;
        this.sendToPlayer(targetId, { type, requestId, from: attachment.playerId, name: attachment.name, position: { x, y, z } });
        return;
      }
      this.sendToPlayer(targetId, { type, requestId, from: attachment.playerId, name: attachment.name });
      return;
    }
    if (type === 'dropped-item-spawn') {
      const item = (data as { item?: unknown }).item as { id?: unknown; kind?: unknown; x?: unknown; y?: unknown; z?: unknown; vx?: unknown; vy?: unknown; vz?: unknown } | undefined;
      if (!item || typeof item.id !== 'string' || item.id.length < 1 || item.id.length > 80 || typeof item.kind !== 'string' && typeof item.kind !== 'number' || ![item.x, item.y, item.z, item.vx, item.vy, item.vz].every((value) => typeof value === 'number' && Number.isFinite(value))) return;
      this.broadcast({ type, item }, ws);
      return;
    }
    if (type === 'dropped-item-pickup') {
      const id = (data as { id?: unknown }).id;
      if (typeof id !== 'string' || id.length < 1 || id.length > 80) return;
      this.broadcast({ type, id }, ws);
      return;
    }
    if (type === 'projectile-spawn' || type === 'projectile-state') {
      if (this.gameplayMode === 'football' || this.gameplayMode === 'maze') return;
      const projectile = parseProjectile((data as { projectile?: unknown }).projectile);
      if (projectile) this.broadcast({ type, projectile }, ws);
      return;
    }
    if (type === 'projectile-remove') {
      const projectileId = (data as { projectileId?: unknown }).projectileId;
      if (typeof projectileId !== 'string' || projectileId.length < 1 || projectileId.length > 80) return;
      const explosion = parseExplosion((data as { explosion?: unknown }).explosion);
      if (explosion === null) return;
      const paint = parsePaint((data as { paint?: unknown }).paint);
      if (paint === null) return;
      const attacker = this.attachment(ws);
      if (explosion && attacker && this.gameplayMode === 'pirates') {
        this.pirates.explode(explosion);
        this.pirates.damageObjective(attacker, 'cannon', explosion);
      }
      this.broadcast({ type, projectileId, explosion, paint }, ws);
      return;
    }
    if (type === 'vehicles-request') {
      ws.send(JSON.stringify({ type: 'vehicles', vehicles: [...this.vehicles.values()] }));
      return;
    }
    if (type === 'vehicle-spawn') {
      const vehicle = parseVehicle((data as { vehicle?: unknown }).vehicle);
      if (!vehicle) return;
      const existing = this.vehicles.get(vehicle.id);
      if (existing) {
        ws.send(JSON.stringify({ type: 'vehicle-state', vehicle: existing }));
        return;
      }
      this.vehicles.set(vehicle.id, vehicle);
      this.broadcast({ type, vehicle }, ws);
      return;
    }
    if (type === 'vehicle-state') {
      const vehicle = parseVehicle((data as { vehicle?: unknown }).vehicle);
      const playerId = this.attachment(ws)?.playerId;
      if (!vehicle || !playerId) return;
      const driverId = this.vehicleDrivers.get(vehicle.id);
      if (driverId && driverId !== playerId) {
        const current = this.vehicles.get(vehicle.id);
        if (!vehicle.driver && current && (vehicle.radioEnabled || current.radioEnabled)) {
          const shared = { ...current, radioEnabled: vehicle.radioEnabled, radioTrack: vehicle.radioTrack };
          this.vehicles.set(vehicle.id, shared);
          this.broadcast({ type, vehicle: shared }, ws);
        } else if (current) ws.send(JSON.stringify({ type: 'vehicle-state', vehicle: current }));
        return;
      }
      if (vehicle.driver) this.vehicleDrivers.set(vehicle.id, playerId);
      else this.vehicleDrivers.delete(vehicle.id);
      this.vehicles.set(vehicle.id, vehicle);
      this.broadcast({ type, vehicle }, ws);
      return;
    }
    if (type === 'vehicle-remove') {
      const vehicleId = (data as { vehicleId?: unknown }).vehicleId;
      if (typeof vehicleId !== 'string' || vehicleId.length > 80) return;
      this.vehicles.delete(vehicleId);
      this.vehicleDrivers.delete(vehicleId);
      this.broadcast({ type, vehicleId }, ws);
      return;
    }
    if (type === 'protection') {
      const attachment = this.attachment(ws);
      const current = this.protection;
      if (!attachment || current && current.ownerId !== attachment.playerId) return;
      const protection = parseWorldProtection((data as { protection?: unknown }).protection, attachment.playerId);
      if (!protection) return;
      this.protection = protection;
      await this.saveWorld();
      this.broadcast({ type: 'protection', protection: this.protection });
      return;
    }
    if (type === 'moderation-unban') {
      const attachment = this.attachment(ws);
      const targetId = (data as { targetId?: unknown }).targetId;
      if (!attachment || !this.protection || this.protection.ownerId !== attachment.playerId || typeof targetId !== 'string') return;
      this.protection.bannedPlayerIds = (this.protection.bannedPlayerIds ?? []).filter((id) => id !== targetId);
      if (this.protection.bannedPlayerNames) delete this.protection.bannedPlayerNames[targetId];
      await this.saveWorld();
      this.broadcast({ type: 'protection', protection: this.protection });
      return;
    }
    if (type === 'moderation-ban') {
      const attachment = this.attachment(ws);
      const targetId = (data as { targetId?: unknown }).targetId;
      if (!attachment || !this.protection || this.protection.ownerId !== attachment.playerId || typeof targetId !== 'string' || targetId === attachment.playerId) return;
      const target = this.ctx.getWebSockets().find((socket) => this.attachment(socket)?.playerId === targetId);
      const name = target ? this.attachment(target)?.name : undefined;
      this.protection.bannedPlayerIds = [...new Set([...(this.protection.bannedPlayerIds ?? []), targetId])].slice(0, 100);
      this.protection.bannedPlayerNames = { ...this.protection.bannedPlayerNames, [targetId]: name ?? this.protection.bannedPlayerNames?.[targetId] ?? 'Player' };
      await this.saveWorld();
      this.broadcast({ type: 'protection', protection: this.protection });
      if (target) {
        target.send(JSON.stringify({ type: 'banned', message: 'The owner banned you from this world. They can readmit you later.' }));
        target.close(4003, 'Banned by world owner');
        const targetAttachment = this.attachment(target);
        if (targetAttachment) this.removePresence(targetAttachment);
      }
      return;
    }
    if (type === 'world-init') {
      const attachment = this.attachment(ws);
      const seed = (data as { seed?: unknown }).seed;
      const edits = parseEdits((data as { edits?: unknown }).edits);
      if (!attachment || typeof seed !== 'number' || !Number.isSafeInteger(seed) || Math.abs(seed) > 1000000000 || !edits) return;
      const replace = this.worldSeed === null || (data as { force?: unknown }).force === true;
      if ((data as { force?: unknown }).force === true && this.protection && this.protection.ownerId !== attachment.playerId) {
        attachment.worldInitAccepted = false;
        ws.serializeAttachment(attachment);
        ws.send(JSON.stringify({ type: 'protection-denied' }));
        return;
      }
      attachment.worldInitAccepted = replace;
      ws.serializeAttachment(attachment);
      if (replace) {
        const newWorld = this.worldSeed === null;
        const worldId = (data as { worldId?: unknown }).worldId;
        const nextWorldId = typeof worldId === 'string' && worldId.length <= 80 ? worldId : undefined;
        if (nextWorldId !== this.worldId) {
          this.deadAnimals.clear();
          this.animalOwners.clear();
          this.storedAnimals.clear();
          this.deadTraders.clear();
        }
        this.worldId = nextWorldId;
        this.deathWorldId = nextWorldId;
        const worldName = (data as { worldName?: unknown }).worldName;
        this.worldName = typeof worldName === 'string' && worldName.trim() ? worldName.trim().slice(0, 48) : this.worldId ?? attachment.room;
        this.worldSeed = seed;
        this.worldEdits = new Map(edits);
        this.radioEnabled = false;
        this.radioTrack = 0;
        const mode = (data as { gameplayMode?: unknown }).gameplayMode;
        this.seasonalRace = null;
        this.gameplayMode = mode === 'survival' || mode === 'battle' || mode === 'city-ancient' || mode === 'city-modern' || mode === 'pirates' || mode === 'football' || mode === 'maze' || mode === 'heist' || mode === 'delivery' || mode === 'skyfall' || mode === 'planet' || mode === 'deep-dive' || mode === 'roleplay' || mode === 'christmas' || mode === 'halloween' || mode === 'easter' ? mode : 'creative';
        const template = (data as { template?: unknown }).template;
        this.worldTemplate = template === 'city-ancient' || template === 'city-modern' || template === 'custom' || template === 'fortress' || template === 'warrior-arena' ? template : 'nature';
        if (this.worldTemplate === 'custom') {
          const customWorld = sanitizeCustomWorld((data as { customWorld?: unknown }).customWorld);
          if (!customWorld) return;
          this.customWorld = customWorld;
        } else this.customWorld = undefined;
        if (this.gameplayMode === 'battle') this.protection = undefined;
        else if (newWorld && !this.protection) this.protection = parseWorldProtection((data as { protection?: unknown }).protection, attachment.playerId) ?? { ownerId: attachment.playerId, centerX: 0, centerZ: 0, radius: 500, enabled: true, allowedPlayerIds: [attachment.playerId], canBreak: false, canPlace: false, bannedPlayerIds: [] };
        if (this.gameplayMode === 'pirates') this.pirates.reset();
        if (this.gameplayMode === 'football') this.football.reset();
        if (this.gameplayMode === 'maze') this.maze.reset();
        if (this.gameplayMode === 'heist') this.heist.reset();
        if (this.gameplayMode === 'battle') {
          this.battleScores = { red: 0, blue: 0 };
          this.playerScores.clear();
          for (const playerId of this.battleHealth.keys()) this.battleHealth.set(playerId, 10);
        } else {
          this.battleHealth.clear();
        }
        this.battleHits.clear();
      }
      return;
    }
    if (type === 'world-init-edits') {
      const attachment = this.attachment(ws);
      if (!attachment?.worldInitAccepted) return;
      const edits = parseEdits((data as { edits?: unknown }).edits);
      if (!edits) return;
      for (const [position, edit] of edits) this.worldEdits.set(position, edit);
      return;
    }
    if (type === 'world-init-complete') {
      const attachment = this.attachment(ws);
      if (!attachment) return;
      if (attachment.worldInitAccepted) {
        await this.saveWorld(attachment);
        this.broadcastBattleState();
        if (this.gameplayMode === 'maze') this.maze.join(attachment);
      }
      attachment.worldInitAccepted = false;
      attachment.presenceAt = 0;
      this.publishPresence(attachment);
      ws.serializeAttachment(attachment);
      if ((data as { force?: unknown }).force === true) {
        this.vehicles.clear();
        this.broadcast({ type: 'vehicles', vehicles: [] });
        this.broadcast(this.worldSnapshot());
      } else {
        ws.send(JSON.stringify(this.worldSnapshot()));
      }
      return;
    }
    if (type === 'edits') {
      const attachment = this.attachment(ws);
      const edits = parseEdits((data as { edits?: unknown }).edits);
      if (!attachment || !edits || this.worldSeed === null) return;
      const permitted = edits.filter(([position, edit]) => {
        const [x, y, z] = position.split(',').map(Number);
        if (this.gameplayMode === 'pirates' && edit === null && Math.abs(x) <= 48 && Math.abs(z) <= 48) {
          const generated = generatePirateChunk(Math.floor((x + 0.5) / 16), Math.floor((z + 0.5) / 16)).blocks.find((block) => block.x === x && block.y === y && block.z === z);
          if (generated?.kind === BlockKind.Sand || generated?.kind === BlockKind.Water) {
            ws.send(JSON.stringify({ type: 'protection-denied', x, y, z }));
            return false;
          }
        }
        const customBlock = this.customWorld?.blocks.find((block) => block.x === x && block.y === y && block.z === z);
        const current = this.worldEdits.has(position) ? this.worldEdits.get(position) : customBlock ?? null;
        const protectedKind = typeof current === 'object' && current !== null && current.protected === true ? current.kind : null;
        const removesProtection = protectedKind !== null && (edit === null || typeof edit === 'number' || edit.kind !== protectedKind || edit.protected !== true);
        const addsProtection = protectedKind === null && typeof edit === 'object' && edit !== null && edit.protected === true && this.protection?.ownerId !== attachment.playerId;
        if (!removesProtection && !addsProtection && this.canEditAt(attachment.playerId, x, z, edit === null ? 'break' : 'place', edit === null ? undefined : typeof edit === 'number' ? edit : edit.kind)) return true;
        ws.send(JSON.stringify({ type: 'protection-denied', x, y, z }));
        return false;
      });
      if (permitted.length === 0) return;
      for (const [position, edit] of permitted) this.worldEdits.set(position, edit);
      await this.saveWorld();
      this.broadcast({ type: 'edits', edits: permitted }, ws);
      return;
    }
    if (type === 'outfit') {
      const attachment = this.attachment(ws);
      const outfit = (data as { outfit?: unknown }).outfit;
      if (!attachment || typeof outfit !== 'string' || !outfits.has(outfit) || this.worldTemplate === 'warrior-arena' && outfit !== attachment.outfit) return;
      attachment.outfit = outfit;
      ws.serializeAttachment(attachment);
      this.broadcast({ type: 'outfit', playerId: attachment.playerId, outfit }, ws);
      this.publishPresence(attachment);
      return;
    }
    if (type === 'profile-avatar') {
      const attachment = this.attachment(ws);
      const avatar = (data as { avatar?: unknown }).avatar;
      if (!attachment || typeof avatar !== 'string' || !profileAvatars.has(avatar)) return;
      attachment.avatar = avatar;
      ws.serializeAttachment(attachment);
      this.broadcast({ type: 'profile-avatar', playerId: attachment.playerId, avatar }, ws);
      this.publishPresence(attachment);
      return;
    }
    if (type === 'wig') {
      const attachment = this.attachment(ws);
      const wig = (data as { wig?: unknown }).wig;
      if (!attachment || typeof wig !== 'string' || !wigs.has(wig)) return;
      attachment.wig = wig;
      ws.serializeAttachment(attachment);
      this.broadcast({ type: 'wig', playerId: attachment.playerId, wig }, ws);
      this.publishPresence(attachment);
      return;
    }
    if (type === 'appearance') {
      const attachment = this.attachment(ws);
      if (!attachment) return;
      attachment.appearance = parseAppearance((data as { appearance?: unknown }).appearance, attachment.character);
      ws.serializeAttachment(attachment);
      this.broadcast({ type: 'appearance', playerId: attachment.playerId, appearance: attachment.appearance }, ws);
      this.publishPresence(attachment);
      return;
    }
    if (type === 'animal-death' || type === 'trader-death') {
      const id = (data as { id?: unknown }).id;
      const worldId = (data as { worldId?: unknown }).worldId;
      const attachment = this.attachment(ws);
      if (!attachment || !isDeathId(id) || (worldId !== undefined && worldId !== (this.worldId ?? attachment.room))) return;
      const deaths = type === 'animal-death' ? this.deadAnimals : this.deadTraders;
      if (deaths.has(id)) return;
      deaths.add(id);
      if (type === 'animal-death') {
        this.animalOwners.delete(id);
        this.storedAnimals.delete(id);
      }
      this.deathWorldId = this.worldId;
      this.broadcast({ type, id });
      await this.saveWorld();
      return;
    }
    if (type === 'animal-storage') {
      const animals = parseAnimalSnapshots([(data as { animal?: unknown }).animal]);
      const animal = animals?.[0];
      const attachment = this.attachment(ws);
      if (!animal || !attachment || animal.tamed !== true || animal.ownerId !== attachment.playerId || (animal.health as number) <= 0) return;
      const id = animal.id as string;
      const existingOwner = this.animalOwners.get(id);
      if (existingOwner && existingOwner !== attachment.playerId || this.deadAnimals.has(id)) return;
      this.animalOwners.set(id, attachment.playerId);
      const changed = animal.stored === true ? !this.storedAnimals.has(id) : this.storedAnimals.delete(id);
      if (animal.stored === true) this.storedAnimals.add(id);
      this.broadcast({ type: 'animal-storage', animal });
      if (changed) await this.saveWorld();
      return;
    }
    if (type === 'animal-spawn' || type === 'animal-tame') {
      const animals = parseAnimalSnapshots([(data as { animal?: unknown }).animal]);
      const animal = animals?.[0];
      if (!animal || (animal.health as number) <= 0 || this.deadAnimals.has(animal.id as string) || this.storedAnimals.has(animal.id as string)) return;
      const attachment = this.attachment(ws);
      const id = animal.id as string;
      const existingOwner = this.animalOwners.get(id);
      if (type === 'animal-tame' || animal.tamed === true || existingOwner !== undefined) {
        if (animal.tamed !== true || !attachment || animal.ownerId !== attachment.playerId || existingOwner && existingOwner !== attachment.playerId) return;
        const isNewOwner = existingOwner === undefined;
        this.animalOwners.set(id, attachment.playerId);
        animal.ownerId = existingOwner ?? attachment.playerId;
        this.broadcast({ type: 'animal-spawn', animal }, type === 'animal-tame' ? undefined : ws);
        if (isNewOwner) await this.saveWorld();
      } else this.broadcast({ type: 'animal-spawn', animal }, ws);
      return;
    }
    if (type === 'animal-state') {
      const attachment = this.attachment(ws);
      if (!attachment || !this.isAnimalAuthority(attachment.playerId)) return;
      const animals = parseAnimalSnapshots((data as { animals?: unknown }).animals);
      if (animals) {
        let ownersChanged = false;
        const living = animals.filter((animal) => (animal.health as number) > 0 && !this.deadAnimals.has(animal.id as string) && !this.storedAnimals.has(animal.id as string));
        for (const animal of living) {
          const id = animal.id as string;
          const ownerId = this.animalOwners.get(id);
          if (ownerId) {
            animal.tamed = true;
            animal.ownerId = ownerId;
          } else if (animal.tamed === true && animal.ownerId) {
            this.animalOwners.set(id, animal.ownerId as string);
            ownersChanged = true;
          }
        }
        if (living.length > 0) this.broadcast({ type: 'animal-state', animals: living }, ws);
        if (ownersChanged) await this.saveWorld();
      }
      return;
    }
    if (type === 'fish-state') {
      const fish = parseFishSnapshots((data as { fish?: unknown }).fish);
      if (fish) this.broadcast({ type: 'fish-state', fish }, ws);
      return;
    }
    if (type !== 'state') return;
    const state = parseState((data as { state?: unknown }).state);
    const attachment = this.attachment(ws);
    if (!state || !attachment) return;
    if (this.gameplayMode === 'football') this.football.constrainState(attachment, state);
    if (this.gameplayMode === 'maze') this.maze.constrainState(attachment, state);
    attachment.state = state;
    ws.serializeAttachment(attachment);
    if (this.gameplayMode === 'easter' || this.gameplayMode === 'halloween') {
      // Start a new round only when a loaded client requests seasonal-state.
      if (this.seasonalRace?.tick()) this.broadcast(this.seasonalRace.state);
    }
    if (this.gameplayMode === 'heist') this.heist.tick();
    if (this.gameplayMode === 'pirates') this.pirates.tick(attachment);
    if (this.gameplayMode === 'football') this.football.tick(attachment);
    if (this.gameplayMode === 'maze') this.maze.tick(attachment);
    if (this.gameplayMode === 'battle' && attachment.team) {
      const now = Date.now();
      let changed = false;
      for (const kind of ['regeneration', 'poison'] as const) {
        const key = kind === 'regeneration' ? 'regenerationNextAt' : 'poisonNextAt';
        if (!state.effects?.includes(kind)) {
          attachment[key] = undefined;
          continue;
        }
        if (now < (attachment[key] ?? 0)) continue;
        attachment[key] = now + 2000;
        const health = this.battleHealth.get(attachment.playerId) ?? 10;
        if (kind === 'regeneration' && health < 10) {
          this.battleHealth.set(attachment.playerId, health + 1);
          changed = true;
        } else if (kind === 'poison' && health > 1) {
          this.battleHealth.set(attachment.playerId, health - 1);
          changed = true;
        }
      }
      ws.serializeAttachment(attachment);
      if (changed) this.broadcastBattleState();
    }
    this.broadcast({ type: 'state', playerId: attachment.playerId, state }, ws);
    if (Date.now() - attachment.presenceAt > 60000) {
      this.publishPresence(attachment);
      this.publishWorld();
    }
  }

  private vehicleDrivers = new Map<string, string>();

  private releaseDriver(playerId: string, sender: WebSocket) {
    for (const [vehicleId, driverId] of this.vehicleDrivers) {
      if (driverId !== playerId) continue;
      const vehicle = this.vehicles.get(vehicleId);
      this.vehicleDrivers.delete(vehicleId);
      if (!vehicle) continue;
      vehicle.driver = false;
      this.broadcast({ type: 'vehicle-state', vehicle }, sender);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean) {
    const attachment = this.attachment(ws);
    if (attachment) {
      this.releaseDriver(attachment.playerId, ws);
      this.removeBattlePlayer(attachment.playerId);
      this.pirates.leave(attachment.playerId);
      this.removePresence(attachment);
      this.publishWorld();
      this.broadcast({ type: 'leave', playerId: attachment.playerId }, ws);
    }
  }

  async webSocketError(ws: WebSocket, error: unknown) {
    console.error('Multiplayer WebSocket error', error);
    const attachment = this.attachment(ws);
    if (attachment) {
      this.releaseDriver(attachment.playerId, ws);
      this.removeBattlePlayer(attachment.playerId);
      this.pirates.leave(attachment.playerId);
      this.removePresence(attachment);
      this.publishWorld();
      this.broadcast({ type: 'leave', playerId: attachment.playerId }, ws);
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    if (url.pathname === '/' || url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (url.pathname === '/players' || url.pathname === '/username' || url.pathname === '/presence' || url.pathname === '/friend-request' || url.pathname === '/friend-accept' || url.pathname === '/friend-requests' || url.pathname === '/apple-gift') {
      const id = env.PLAYER_DIRECTORY.idFromName('global');
      return env.PLAYER_DIRECTORY.get(id).fetch(request);
    }
    if (url.pathname === '/room' && (request.method === 'DELETE' || request.method === 'GET')) {
      const roomId = url.searchParams.get('room')?.slice(0, 48);
      if (!roomId) return new Response('Missing room', { status: 400, headers: corsHeaders });
      const response = await env.GAME_ROOM.get(env.GAME_ROOM.idFromName(roomId)).fetch(request);
      return new Response(response.body, { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    if (url.pathname === '/worlds') {
      const directory = env.PLAYER_DIRECTORY.get(env.PLAYER_DIRECTORY.idFromName('global'));
      const response = await directory.fetch(request);
      return new Response(response.body, { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    if (url.pathname === '/ws') {
      const roomId = url.searchParams.get('room') || 'main-room';
      const playerId = url.searchParams.get('playerId') ?? '';
      const name = url.searchParams.get('name')?.trim() || 'Player';
      if (!/^[0-9a-f-]{36}$/.test(playerId)) return json({ error: 'Identifiant joueur requis.' }, 400);
      const directory = env.PLAYER_DIRECTORY.get(env.PLAYER_DIRECTORY.idFromName('global'));
      const claim = await directory.fetch('https://directory/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId,
          name,
          room: roomId,
          character: url.searchParams.get('character'),
          outfit: url.searchParams.get('outfit'),
          wig: url.searchParams.get('wig'),
          appearance: parseAppearance(null),
        }),
      });
      if (!claim.ok) return new Response(claim.body, { status: claim.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      const id = env.GAME_ROOM.idFromName(roomId);
      return env.GAME_ROOM.get(id).fetch(request);
    }
    return new Response('Not found', { status: 404, headers: corsHeaders });
  },
};
