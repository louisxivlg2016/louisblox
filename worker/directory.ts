import { DurableObject } from 'cloudflare:workers';
import { matchesSearch, normalizeSearch } from '../src/game/search';
import { isGameplayMode } from '../src/game/worldMode';
import type { GameplayMode } from '../src/game/worldMode';

export type Appearance = {
  skinColor: string;
  hairColor: string;
  eyeColor: string;
  eyebrowColor: string | null;
  clothingColor: string | null;
  hairStyle: 'short' | 'long';
  originalHairColor?: boolean;
  originalSkinColor?: boolean;
};

export type SocialPlayer = {
  playerId: string;
  name: string;
  room: string;
  character: 'boy' | 'girl';
  outfit: string;
  wig: string;
  avatar?: string;
  appearance: Appearance;
  gameplayMode?: GameplayMode;
  lastSeen?: number;
};

type Env = {
  GAME_ROOM: DurableObjectNamespace;
};

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

const color = (value: unknown) => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
const outfits = new Set(['default', 'king', 'military', 'knight', 'explorer', 'princess', 'louis14', 'louis15', 'pirate', 'corsair', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'thief', 'diver', 'delivery', 'saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy', 'bunny', 'farmer', 'egg-costume']);
const wigs = new Set(['auto', 'none', 'louis14', 'louis15']);
const avatars = new Set(['pixel', 'girl', 'girl-dark', 'girl-brown', 'girl-red', 'girl-black', 'boy', 'boy-dark', 'boy-brown', 'boy-red', 'boy-black', 'louis14', 'louis15', 'king', 'explorer', 'princess', 'knight', 'military', 'pirate', 'corsair', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'thief', 'diver', 'delivery', 'saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy', 'bunny', 'farmer', 'egg-costume']);

export function parseAppearance(value: unknown, character: 'boy' | 'girl' = 'boy'): Appearance {
  const data = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  return {
    skinColor: color(data.skinColor) ? data.skinColor as string : '#e7a0aa',
    hairColor: color(data.hairColor) ? data.hairColor as string : '#49382f',
    eyeColor: color(data.eyeColor) ? data.eyeColor as string : '#273b4b',
    eyebrowColor: data.eyebrowColor === null || color(data.eyebrowColor) ? data.eyebrowColor as string | null : null,
    clothingColor: data.clothingColor === null || color(data.clothingColor) ? data.clothingColor as string | null : null,
    hairStyle: data.hairStyle === 'long' || data.hairStyle === 'short' ? data.hairStyle : character === 'girl' ? 'long' : 'short',
    originalHairColor: data.originalHairColor === true,
    originalSkinColor: data.originalSkinColor === true,
  };
}

export function parseSocialPlayer(value: unknown): SocialPlayer | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  if (typeof data.playerId !== 'string' || data.playerId.length < 1 || data.playerId.length > 80) return null;
  if (typeof data.name !== 'string' || data.name.length < 1 || data.name.length > 24) return null;
  if (typeof data.room !== 'string' || data.room.length < 1 || data.room.length > 48) return null;
  const character = data.character === 'girl' ? 'girl' : 'boy';
  return {
    playerId: data.playerId,
    name: data.name,
    room: data.room,
    character,
    outfit: typeof data.outfit === 'string' && outfits.has(data.outfit) ? data.outfit : 'default',
    wig: typeof data.wig === 'string' && wigs.has(data.wig) ? data.wig : 'auto',
    avatar: typeof data.avatar === 'string' && avatars.has(data.avatar) ? data.avatar : 'pixel',
    appearance: parseAppearance(data.appearance, character),
    gameplayMode: isGameplayMode(data.gameplayMode) ? data.gameplayMode : undefined,
  };
}

type SharedWorld = { id: string; name: string; ownerId: string; ownerName: string; gameplayMode: string; template: string; thumbnail?: string; players: number; updatedAt: number };

type PendingInvitation = {
  kind: 'friend-request' | 'friend-accept';
  requestId: string;
  from: SocialPlayer;
  createdAt: number;
};

export class PlayerDirectory extends DurableObject<Env> {
  private knownPlayers = new Map<string, SocialPlayer>();
  private onlinePlayers = new Map<string, SocialPlayer>();
  private invitations = new Map<string, PendingInvitation[]>();
  private nameOwners = new Map<string, string>();
  private sharedWorlds = new Map<string, SharedWorld>();
  private ready?: Promise<void>;

  private async ensureReady() {
    this.ready ??= this.ctx.blockConcurrencyWhile(async () => {
      const [known, invitations, owners, worlds] = await Promise.all([
        this.ctx.storage.get<Array<[string, SocialPlayer]>>('known-v1'),
        this.ctx.storage.get<Array<[string, PendingInvitation[]]>>('invitations-v1'),
        this.ctx.storage.get<Array<[string, string]>>('names-v1'),
        this.ctx.storage.get<Array<[string, SharedWorld]>>('worlds-v1'),
      ]);
      try {
        this.knownPlayers = new Map((known ?? []).filter((entry) => Array.isArray(entry) && parseSocialPlayer(entry[1]) !== null));
        this.invitations = new Map((invitations ?? []).filter((entry) => Array.isArray(entry) && typeof entry[0] === 'string'));
        this.nameOwners = new Map((owners ?? []).filter((entry) => Array.isArray(entry) && typeof entry[0] === 'string'));
        this.sharedWorlds = new Map((worlds ?? []).filter((entry) => Array.isArray(entry) && typeof entry[0] === 'string'));
        for (const player of this.knownPlayers.values()) {
          const key = player.name.trim().toLocaleLowerCase();
          if (!this.nameOwners.has(key)) this.nameOwners.set(key, player.playerId);
        }
      } catch {
        this.knownPlayers = new Map();
        this.invitations = new Map();
        this.nameOwners = new Map();
        this.sharedWorlds = new Map();
      }
    });
    try {
      await this.ready;
    } catch {
      this.knownPlayers = new Map();
      this.invitations = new Map();
      this.nameOwners = new Map();
      this.sharedWorlds = new Map();
    }
  }

  private saveWorlds() {
    return this.ctx.storage.put('worlds-v1', [...this.sharedWorlds]);
  }

  private saveKnown() {
    return this.ctx.storage.put('known-v1', [...this.knownPlayers]);
  }

  private nameAvailable(name: string, playerId: string) {
    const normalized = name.trim().toLocaleLowerCase();
    if (!normalized || name.trim().length > 24) return false;
    const owner = this.nameOwners.get(normalized);
    return owner === undefined || owner === playerId;
  }

  private saveInvitations() {
    return this.ctx.storage.put('invitations-v1', [...this.invitations]);
  }

  private queue(targetId: string, kind: PendingInvitation['kind'], requestId: string, from: SocialPlayer) {
    const pending = this.invitations.get(targetId) ?? [];
    if (!pending.some((item) => item.kind === kind && item.requestId === requestId)) {
      pending.push({ kind, requestId, from, createdAt: Date.now() });
    }
    this.invitations.set(targetId, pending);
  }

  private async deliver(path: string, roomId: string, body: unknown) {
    try {
      const room = this.env.GAME_ROOM.get(this.env.GAME_ROOM.idFromName(roomId));
      const response = await room.fetch('https://room' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await response.json() as { sent?: boolean };
      return result.sent === true;
    } catch {
      return false;
    }
  }

  async fetch(request: Request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    await this.ensureReady();
    const now = Date.now();
    for (const [playerId, player] of this.onlinePlayers) {
      if ((player.lastSeen ?? 0) + 120000 < now) this.onlinePlayers.delete(playerId);
    }
    if (url.pathname === '/username' && request.method === 'GET') {
      const name = (url.searchParams.get('name') ?? '').trim();
      const playerId = url.searchParams.get('playerId') ?? '';
      if (!name || name.length > 24 || !playerId) return json({ available: false, error: 'Choose a username between 1 and 24 characters.' });
      const available = this.nameAvailable(name, playerId);
      return json({ available, error: available ? undefined : 'This username is already in use. Choose another one.' }, available ? 200 : 409);
    }
    if (url.pathname === '/players' && request.method === 'GET') {
      const query = normalizeSearch(url.searchParams.get('q') ?? '');
      const mode = url.searchParams.get('mode');
      const players = (isGameplayMode(mode)
        ? [...this.onlinePlayers.values()].filter((player) => player.gameplayMode === mode)
        : query
          ? [...this.knownPlayers.values()].filter((player) => matchesSearch(player.name, query))
          : [...this.onlinePlayers.values()]).filter((player) => typeof player.name === 'string');
      return json({
        players: players
          .map((player) => ({ ...player, online: this.onlinePlayers.has(player.playerId) }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      });
    }
    if (url.pathname === '/friend-requests' && request.method === 'GET') {
      const playerId = url.searchParams.get('playerId') ?? '';
      const requests = this.invitations.get(playerId) ?? [];
      this.invitations.delete(playerId);
      if (requests.length > 0) await this.saveInvitations();
      return json({ requests });
    }
    if (url.pathname === '/presence') {
      if (request.method === 'DELETE') {
        const data = await request.json() as { playerId?: unknown };
        if (typeof data.playerId === 'string') this.onlinePlayers.delete(data.playerId);
        return json({ ok: true });
      }
      if (request.method === 'POST') {
        const player = parseSocialPlayer(await request.json());
        if (!player) return json({ ok: false, error: 'Profil invalide.' }, 400);
        if (!this.nameAvailable(player.name, player.playerId)) return json({ ok: false, error: 'This username is already in use. Choose another one.' }, 409);
        const previous = this.knownPlayers.get(player.playerId);
        const renamed = previous !== undefined && previous.name !== player.name;
        if (previous && renamed) this.nameOwners.delete(previous.name.trim().toLocaleLowerCase());
        player.name = player.name.trim();
        const known = { ...player, lastSeen: undefined };
        const profileChanged = !previous || JSON.stringify({ ...previous, lastSeen: undefined }) !== JSON.stringify(known);
        this.nameOwners.set(player.name.toLocaleLowerCase(), player.playerId);
        this.knownPlayers.set(player.playerId, known);
        this.onlinePlayers.set(player.playerId, { ...player, lastSeen: now });
        const writes: Promise<unknown>[] = [];
        if (profileChanged) writes.push(this.saveKnown());
        if (!previous || renamed) writes.push(this.ctx.storage.put('names-v1', [...this.nameOwners]));
        await Promise.all(writes);
        return json({ ok: true });
      }
    }
    if (url.pathname === '/apple-gift' && request.method === 'POST') {
      const data = await request.json() as { targetId?: unknown; from?: unknown };
      const from = parseSocialPlayer(data.from);
      const target = typeof data.targetId === 'string' ? this.onlinePlayers.get(data.targetId) : undefined;
      if (!from || !target || target.playerId === from.playerId) return json({ sent: false, delivered: false });
      const delivered = await this.deliver('/apple-gift', target.room, { targetId: target.playerId, from: from.playerId, name: from.name, count: 1 });
      return json({ sent: true, delivered });
    }
    if ((url.pathname === '/friend-request' || url.pathname === '/friend-accept') && request.method === 'POST') {
      const data = await request.json() as { targetId?: unknown; requestId?: unknown; from?: unknown };
      const from = parseSocialPlayer(data.from);
      const target = typeof data.targetId === 'string' ? this.knownPlayers.get(data.targetId) : undefined;
      if (!from || !target || target.playerId === from.playerId) return json({ sent: false });
      const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : crypto.randomUUID();
      if (url.pathname === '/friend-accept') {
        const pending = (this.invitations.get(target.playerId) ?? []).filter((item) => !(item.kind === 'friend-request' && item.requestId === requestId));
        this.invitations.set(target.playerId, pending);
        this.queue(target.playerId, 'friend-accept', requestId, from);
      } else {
        this.queue(target.playerId, 'friend-request', requestId, from);
      }
      await this.saveInvitations();
      const delivered = await this.deliver(url.pathname, target.room, { targetId: target.playerId, requestId, from });
      return json({ sent: true, delivered });
    }
    if (url.pathname === '/worlds' && request.method === 'GET') {
      return json({ worlds: [...this.sharedWorlds.values()].filter((world) => world.updatedAt + 120000 >= now).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 100) });
    }
    if (url.pathname === '/world' && request.method === 'POST') {
      const data = await request.json() as Record<string, unknown>;
      if (typeof data.id !== 'string' || data.id.length < 1 || data.id.length > 80 || typeof data.ownerId !== 'string' || data.ownerId.length > 80 || typeof data.gameplayMode !== 'string') return json({ error: 'Invalid world' }, 400);
      const id = data.id;
      const world: SharedWorld = {
        id,
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 80) : id,
        ownerId: data.ownerId,
        ownerName: typeof data.ownerName === 'string' && data.ownerName.trim() ? data.ownerName.trim().slice(0, 24) : 'Creator',
        gameplayMode: data.gameplayMode,
        template: data.template === 'city-ancient' || data.template === 'city-modern' || data.template === 'custom' || data.template === 'fortress' ? data.template : 'nature',
        thumbnail: typeof data.thumbnail === 'string' && data.thumbnail.length <= 200000 && (/^https:\/\/[^\s"']+$/.test(data.thumbnail) || /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(data.thumbnail)) ? data.thumbnail : undefined,
        players: typeof data.players === 'number' && Number.isFinite(data.players) ? Math.max(0, Math.floor(data.players)) : 0,
        updatedAt: now,
      };
      this.sharedWorlds.set(id, world);
      await this.saveWorlds();
      return json({ ok: true });
    }
    if (url.pathname === '/world' && request.method === 'DELETE') {
      const data = await request.json() as { id?: unknown };
      if (typeof data.id !== 'string') return json({ error: 'Invalid world' }, 400);
      this.sharedWorlds.delete(data.id);
      await this.saveWorlds();
      return json({ deleted: true });
    }
    return json({ error: 'Not found' }, 404);
  }
}
