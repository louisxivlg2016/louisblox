import { generatePirateChunk, pirateSpawn } from '../src/game/pirates';
import { generatePirateFortressChunk, pirateFortressSpawn } from '../src/game/pirateFortress';
import { BlockKind } from '../src/game/voxel';
import { PIRATE_CHEST_OFFSETS } from '../src/game/pirateShipGeometry';
import type { PlayerAttachment } from './index';
import { DEFAULT_PIRATE_TEAMS, PIRATE_OBJECTIVES, PIRATE_TEAMS, isPirateTeam } from '../src/game/pirateTeams';
import type { PirateTeam } from '../src/game/pirateTeams';

type PirateKit = 'defender' | 'gunner' | 'raider';
type Team = PirateTeam;
type HitKind = 'bullet' | 'rifle' | 'arrow' | 'bomb' | 'melee';
type PlayerSocket = { socket: WebSocket; attachment: PlayerAttachment };

type PirateRoom = {
  mode: () => string;
  template: () => string;
  players: () => PlayerSocket[];
  health: Map<string, number>;
  scores: Map<string, number>;
  hits: Map<string, number>;
  broadcast: (message: unknown) => void;
  broadcastBattle: () => void;
  setEdit: (key: string, value: number | null) => void;
  getEdit: (key: string) => unknown;
  save: () => Promise<void>;
};

const objectives = PIRATE_OBJECTIVES;
const prices: Record<string, number> = { sword_diamond: 12, bow: 6, pistol_bomb: 10, Tnt: 5, OakPlanks: 3, apple: 2, parachute: 20, mystery: 500 };
const mysteryRewards = [
  { item: 'sword_diamond', amount: 1 },
  { item: 'bow', amount: 1 },
  { item: 'pistol_bomb', amount: 1 },
  { item: 'Tnt', amount: 3 },
  { item: 'OakPlanks', amount: 8 },
  { item: 'parachute', amount: 1 },
  { item: 'pickaxe_diamond', amount: 1 },
] as const;

export class PirateEngine {
  private kits = new Map<string, PirateKit>();
  private coins = new Map<string, number>();
  private objectives: Record<Team, number> = { red: 6, blue: 6, green: 6, yellow: 6 };
  private activeTeams = new Set<Team>(DEFAULT_PIRATE_TEAMS);
  private wallHits = new Map<string, number>();
  private eliminated = new Set<string>();
  private winner: Team | null = null;
  private coinsAt = 0;

  constructor(private room: PirateRoom) {}

  reset() {
    this.kits.clear();
    this.coins.clear();
    this.objectives = { red: 6, blue: 6, green: 6, yellow: 6 };
    this.activeTeams = new Set(DEFAULT_PIRATE_TEAMS);
    this.wallHits.clear();
    this.eliminated.clear();
    this.winner = null;
    this.coinsAt = 0;
  }

  restore(value: unknown) {
    if (!value || typeof value !== 'object') return;
    const state = value as { kits?: Array<[string, PirateKit]>; coins?: Array<[string, number]>; objectives?: Record<Team, number>; activeTeams?: unknown[]; eliminated?: string[]; winner?: Team; coinsAt?: number; wallHits?: Array<[string, number]> };
    this.wallHits = new Map(state.wallHits ?? []);
    this.kits = new Map(state.kits ?? []);
    this.coins = new Map(state.coins ?? []);
    if (state.objectives) this.objectives = { red: Math.max(0, state.objectives.red ?? 6), blue: Math.max(0, state.objectives.blue ?? 6), green: Math.max(0, state.objectives.green ?? 6), yellow: Math.max(0, state.objectives.yellow ?? 6) };
    this.activeTeams = new Set(Array.isArray(state.activeTeams) ? state.activeTeams.filter(isPirateTeam) : DEFAULT_PIRATE_TEAMS);
    if (this.activeTeams.size === 0) this.activeTeams = new Set(DEFAULT_PIRATE_TEAMS);
    this.eliminated = new Set(state.eliminated ?? []);
    this.winner = state.winner === 'red' || state.winner === 'blue' ? state.winner : null;
    this.coinsAt = state.coinsAt ?? 0;
  }

  snapshot() {
    return { kits: [...this.kits], coins: [...this.coins], objectives: this.objectives, activeTeams: PIRATE_TEAMS.filter((team) => this.activeTeams.has(team)), eliminated: [...this.eliminated], winner: this.winner, coinsAt: this.coinsAt, wallHits: [...this.wallHits] };
  }

  message() {
    return { type: 'pirates-state', ...this.snapshot(), prices };
  }

  private update() {
    this.room.broadcast(this.message());
  }

  chooseTeam(player: PlayerAttachment, requested: unknown): Team | null {
    if (this.room.mode() !== 'pirates') return null;
    if (isPirateTeam(requested)) {
      this.activeTeams.add(requested);
      this.update();
      void this.room.save();
      return requested;
    }
    if (requested !== 'auto') return null;
    const counts: Record<Team, number> = { red: 0, blue: 0, green: 0, yellow: 0 };
    for (const { attachment } of this.room.players()) {
      if (attachment.playerId !== player.playerId && isPirateTeam(attachment.team)) counts[attachment.team] += 1;
    }
    const selected = PIRATE_TEAMS.reduce((best, team) => counts[team] < counts[best] ? team : best, 'red' as Team);
    this.activeTeams.add(selected);
    this.update();
    return selected;
  }

  private eliminate(target: PlayerSocket, killerName: string, killer?: PlayerAttachment) {
    const player = target.attachment;
    if (player.team !== 'red' && player.team !== 'blue') return;
    const team = player.team;
    this.room.health.set(player.playerId, 0);
    if (killer) {
      this.room.scores.set(killer.playerId, (this.room.scores.get(killer.playerId) ?? 0) + 1);
      this.coins.set(killer.playerId, (this.coins.get(killer.playerId) ?? 0) + 10);
    }
    this.room.broadcast({ type: 'battle-elimination', messageId: crypto.randomUUID(), killerName, victimName: player.name, killerId: killer?.playerId, victimId: player.playerId });
    if (this.objectives[team] > 0) {
      this.room.health.set(player.playerId, 10);
      target.socket.send(JSON.stringify({ type: 'battle-respawn', team, position: this.room.template() === 'fortress' ? pirateFortressSpawn(team) : pirateSpawn(team) }));
    } else {
      this.eliminated.add(player.playerId);
      target.socket.send(JSON.stringify({ type: 'pirates-final-death', playerId: player.playerId }));
    }
    this.checkVictory();
    this.room.broadcastBattle();
    this.update();
  }

  private checkVictory() {
    if (this.winner) return;
    const players = this.room.players();
    const remaining = PIRATE_TEAMS.filter((team) => this.activeTeams.has(team)).filter((team) => {
      if (this.objectives[team] > 0) return true;
      return players.some(({ attachment }) => attachment.team === team && !this.eliminated.has(attachment.playerId));
    });
    if (remaining.length !== 1) return;
    this.winner = remaining[0];
    for (const { attachment } of players) {
      if (attachment.team === this.winner) this.coins.set(attachment.playerId, (this.coins.get(attachment.playerId) ?? 0) + 100);
    }
  }

  hit(attacker: PlayerAttachment, targetId: unknown, kind: unknown) {
    if (this.room.mode() !== 'pirates' || !attacker.team || !attacker.state || (kind !== 'bullet' && kind !== 'rifle' && kind !== 'arrow' && kind !== 'bomb' && kind !== 'melee')) return;
    const now = Date.now();
    if (now - (this.room.hits.get(attacker.playerId) ?? 0) < (kind === 'bomb' ? 0 : kind === 'rifle' ? 80 : 150)) return;
    const target = this.room.players().find(({ attachment }) => attachment.playerId === targetId);
    if (!target || !target.attachment.team || !target.attachment.state || target.attachment.team === attacker.team || target.attachment.state.effects?.includes('invisibility')) return;
    const distance = Math.hypot(target.attachment.state.x - attacker.state.x, target.attachment.state.y - attacker.state.y, target.attachment.state.z - attacker.state.z);
    if (distance > (kind === 'melee' ? 6 : 90)) return;
    this.room.hits.set(attacker.playerId, now);
    const base = kind === 'bomb' ? 1 : kind === 'melee' || kind === 'rifle' ? 2 : 1;
    const attack = (attacker.state.effects?.includes('strength') ? 2 : 1) * (attacker.state.effects?.includes('weakness') ? 0.5 : 1);
    const defence = target.attachment.state.effects?.includes('defence') ? 0.5 : 1;
    const damage = Math.max(1, Math.round(base * attack * defence));
    const remaining = Math.max(0, (this.room.health.get(target.attachment.playerId) ?? 10) - damage);
    if (remaining > 0) {
      this.room.health.set(target.attachment.playerId, remaining);
      this.room.broadcastBattle();
      return;
    }
    this.eliminate(target, attacker.name, attacker);
  }

  damageObjective(attacker: PlayerAttachment, kind: unknown, impact?: { x: number; y: number; z: number }) {
    const point = impact ?? attacker.state;
    if (this.room.mode() !== 'pirates' || !isPirateTeam(attacker.team) || !point || (kind !== 'melee' && kind !== 'cannon')) return;
    const team = PIRATE_TEAMS.filter((candidate) => this.activeTeams.has(candidate) && candidate !== attacker.team && this.objectives[candidate] > 0).sort((a, b) => Math.hypot(point.x - objectives[a].x, point.y - objectives[a].y, point.z - objectives[a].z) - Math.hypot(point.x - objectives[b].x, point.y - objectives[b].y, point.z - objectives[b].z))[0];
    if (!team) return;
    const objective = objectives[team];
    const distance = Math.hypot(point.x - objective.x, point.y - objective.y, point.z - objective.z);
    if (distance > (impact ? 2 : kind === 'melee' ? 6 : 90)) return;
    const exactChest = impact && PIRATE_CHEST_OFFSETS.some(([dx, dy, dz]) => objective.x + dx === impact.x && objective.y + dy === impact.y && objective.z + dz === impact.z);
    if (kind === 'melee' && !exactChest) return;
    const chest = exactChest ? [impact!.x - objective.x, impact!.y - objective.y, impact!.z - objective.z] : PIRATE_CHEST_OFFSETS[6 - this.objectives[team]];
    if (chest) {
      const key = `${objective.x + chest[0]},${objective.y + chest[1]},${objective.z + chest[2]}`;
      if (this.room.getEdit(key) === null) return;
      this.room.setEdit(key, null);
      this.room.broadcast({ type: 'edits', edits: [[key, null]] });
    }
    this.objectives[team] -= 1;
    void this.room.save();
    this.update();
  }

  explode(position: { x: number; y: number; z: number }) {
    if (this.room.mode() !== 'pirates') return;
    const radius = 1.6;
    if (this.room.template() === 'fortress') {
      const edits = new Map<string, null>();
      for (let cx = Math.floor((position.x - radius + 8) / 16); cx <= Math.floor((position.x + radius + 8) / 16); cx++) {
        for (let cz = Math.floor((position.z - radius + 8) / 16); cz <= Math.floor((position.z + radius + 8) / 16); cz++) {
          for (const block of generatePirateFortressChunk(cx, cz).blocks) {
            if (block.kind !== BlockKind.GrayBrick && block.kind !== BlockKind.Stone || Math.hypot(block.x - position.x, block.y - position.y, block.z - position.z) > radius) continue;
            const key = `${block.x},${block.y},${block.z}`;
            const count = (this.wallHits.get(key) ?? 0) + 1;
            if (count >= 20) {
              edits.set(key, null);
              this.wallHits.delete(key);
            } else this.wallHits.set(key, count);
          }
        }
      }
      for (const [key, value] of edits) this.room.setEdit(key, value);
      if (edits.size > 0) this.room.broadcast({ type: 'edits', edits: [...edits] });
      void this.room.save();
      this.update();
      return;
    }
    const edits = new Map<string, null>();
    for (let cx = Math.floor((position.x - radius + 8) / 16); cx <= Math.floor((position.x + radius + 8) / 16); cx++) {
      for (let cz = Math.floor((position.z - radius + 8) / 16); cz <= Math.floor((position.z + radius + 8) / 16); cz++) {
        for (const block of generatePirateChunk(cx, cz, [...this.activeTeams]).blocks) {
          if (block.kind === BlockKind.Sand || block.kind === BlockKind.Water || block.kind === BlockKind.Chest) continue;
          if (Math.hypot(block.x - position.x, block.y - position.y, block.z - position.z) > radius) continue;
          edits.set(`${block.x},${block.y},${block.z}`, null);
        }
      }
    }
    if (edits.size === 0) return;
    for (const [key, value] of edits) this.room.setEdit(key, value);
    this.room.broadcast({ type: 'edits', edits: [...edits] });
    void this.room.save();
  }

  tick(player: PlayerAttachment) {
    if (this.room.mode() !== 'pirates' || !player.state || !player.team) return;
    if (player.state.y < 4.45 && !this.eliminated.has(player.playerId)) {
      const socket = this.room.players().find(({ attachment }) => attachment.playerId === player.playerId);
      if (socket) this.eliminate(socket, 'Ocean');
    }
    const now = Date.now();
    if (now - this.coinsAt < 30000) return;
    this.coinsAt = now;
    for (const { attachment } of this.room.players()) this.coins.set(attachment.playerId, (this.coins.get(attachment.playerId) ?? 0) + 1);
    this.update();
  }

  leave(playerId: string) {
    const attachment = this.room.players().find(({ attachment: player }) => player.playerId === playerId)?.attachment;
    if (attachment?.team === 'red' || attachment?.team === 'blue') {
      if (this.objectives[attachment.team] === 0) this.eliminated.add(playerId);
      this.checkVictory();
    }
    this.kits.delete(playerId);
    this.coins.delete(playerId);
    this.update();
  }

  handle(socket: WebSocket, player: PlayerAttachment, data: Record<string, unknown>) {
    if (this.room.mode() !== 'pirates') return false;
    if (data.type === 'pirates-kit') {
      if (data.kit !== 'defender' && data.kit !== 'gunner' && data.kit !== 'raider') return true;
      this.kits.set(player.playerId, data.kit);
      this.room.health.set(player.playerId, 10);
      socket.send(JSON.stringify({ type: 'pirates-loadout', kit: data.kit }));
      this.update();
      return true;
    }
    if (data.type === 'pirates-objective') {
      const position = data.position && typeof data.position === 'object' ? data.position as Record<string, unknown> : undefined;
      const impact = position && ['x', 'y', 'z'].every((axis) => typeof position[axis] === 'number' && Number.isFinite(position[axis])) ? { x: position.x as number, y: position.y as number, z: position.z as number } : undefined;
      this.damageObjective(player, data.kind, impact);
      return true;
    }
    if (data.type === 'pirates-buy') {
      const item = typeof data.item === 'string' ? data.item : '';
      const cost = prices[item];
      const coins = this.coins.get(player.playerId) ?? 0;
      if (!cost || coins < cost) return true;
      this.coins.set(player.playerId, coins - cost);
      const random = new Uint32Array(1);
      crypto.getRandomValues(random);
      const reward = item === 'mystery' ? mysteryRewards[random[0] % mysteryRewards.length] : { item, amount: 1 };
      socket.send(JSON.stringify({ type: 'pirates-inventory', item: reward.item, amount: reward.amount, coins: this.coins.get(player.playerId) }));
      this.update();
      return true;
    }
    return false;
  }
}
