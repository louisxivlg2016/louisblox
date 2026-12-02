import { create } from 'zustand';
import type { World as KootaWorld } from 'koota';
import { PIRATE_KITS, PIRATE_LOADOUT, PIRATE_OBJECTIVES } from './pirates';
import { activePirateTeams, DEFAULT_PIRATE_TEAMS, isPirateTeam, setActivePirateTeams } from './pirateTeams';
import type { PirateTeam } from './pirateTeams';
import type { PirateKit } from './pirates';
import { chooseBattleTeam, useBattleStore, respawnAtBase } from './battle';
import { useGameStore } from './store';
import { world } from './world';
import type { Vector3 } from 'three';
import { translate } from './language';
import { createWorldSave } from './save';
import { loadLevel } from './chunks';
import { useMultiplayerStore } from './multiplayerStore';

type PirateState = {
  kit: PirateKit | null;
  kits: Record<string, PirateKit>;
  coins: Record<string, number>;
  objectives: Record<PirateTeam, number>;
  activeTeams: PirateTeam[];
  eliminated: string[];
  winner: PirateTeam | null;
  prices: Record<string, number>;
};

const initial = { kit: null, kits: {}, coins: {}, objectives: { red: 6, blue: 6, green: 6, yellow: 6 }, activeTeams: [...DEFAULT_PIRATE_TEAMS], eliminated: [], winner: null, prices: {} };
export const usePirateStore = create<PirateState>(() => ({ ...initial, kits: {}, coins: {}, eliminated: [], prices: {} }));
let socket: WebSocket | null = null;
let preparedTeam: 'red' | 'blue' | null = null;
let kitRequestPending = false;
let activeTeamsRefreshTimer: number | undefined;

function refreshActiveTeamsWhenReady() {
  if (activeTeamsRefreshTimer !== undefined) return;
  const refresh = () => {
    activeTeamsRefreshTimer = undefined;
    const game = useGameStore.getState();
    if (!useMultiplayerStore.getState().worldReady || game.mode !== 'play' || !useBattleStore.getState().team || game.worldTemplate !== 'nature') {
      activeTeamsRefreshTimer = window.setTimeout(refresh, 100);
      return;
    }
    const saved = createWorldSave(world);
    if (saved) loadLevel(world, game.generation, saved);
  };
  activeTeamsRefreshTimer = window.setTimeout(refresh, 0);
}

export function setPirateSocket(next: WebSocket | null) {
  socket = next;
}

export function clearPirates() {
  socket = null;
  kitRequestPending = false;
  if (activeTeamsRefreshTimer !== undefined) window.clearTimeout(activeTeamsRefreshTimer);
  activeTeamsRefreshTimer = undefined;
  setActivePirateTeams(DEFAULT_PIRATE_TEAMS);
  usePirateStore.setState({ ...initial, kits: {}, coins: {}, eliminated: [], prices: {} });
}

function send(message: unknown) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
}

export function preparePirateTeam(team: 'red' | 'blue') {
  preparedTeam = team;
}

export function applyPreparedPirateTeam(world: KootaWorld) {
  if (!preparedTeam || useGameStore.getState().gameplayMode !== 'pirates') return false;
  const team = preparedTeam;
  preparedTeam = null;
  useBattleStore.setState({ team, ready: true });
  if (socket?.readyState === WebSocket.OPEN) chooseBattleTeam(team);
  choosePirateKit();
  return true;
}

export function choosePirateKit(_kit?: PirateKit) {
  const team = useBattleStore.getState().team;
  if (!team) return false;
  const loadout = PIRATE_LOADOUT;
  usePirateStore.setState({ kit: null });
  useGameStore.setState({ hotbarSlots: [...loadout], selected: loadout[0], selectedSlot: 0 });
  kitRequestPending = false;
  respawnAtBase(world, team);
  useGameStore.getState().setMode('play');
  return true;
}

export function requestPirateObjectiveHit(kind: 'melee' | 'cannon', position?: { x: number; y: number; z: number }) {
  send({ type: 'pirates-objective', kind, position });
}

export function buyPirateItem(item: string) {
  send({ type: 'pirates-buy', item });
}

export function receivePirateState(value: unknown) {
  if (!value || typeof value !== 'object') return;
  const data = value as Record<string, unknown>;
  const kits: Record<string, PirateKit> = {};
  if (Array.isArray(data.kits)) {
    for (const entry of data.kits) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || !(entry[1] in PIRATE_KITS())) continue;
      kits[entry[0]] = entry[1];
    }
  }
  const coins: Record<string, number> = {};
  if (Array.isArray(data.coins)) {
    for (const entry of data.coins) {
      if (Array.isArray(entry) && typeof entry[0] === 'string' && typeof entry[1] === 'number' && Number.isFinite(entry[1])) coins[entry[0]] = Math.max(0, Math.floor(entry[1]));
    }
  }
  const source = data.objectives && typeof data.objectives === 'object' ? data.objectives as Record<string, unknown> : {};
  const objectives = {
    red: typeof source.red === 'number' ? Math.max(0, source.red) : 6,
    blue: typeof source.blue === 'number' ? Math.max(0, source.blue) : 6,
    green: typeof source.green === 'number' ? Math.max(0, source.green) : 6,
    yellow: typeof source.yellow === 'number' ? Math.max(0, source.yellow) : 6,
  };
  const nextActiveTeams = Array.isArray(data.activeTeams) ? data.activeTeams.filter(isPirateTeam) : [...DEFAULT_PIRATE_TEAMS];
  const teamsChanged = nextActiveTeams.some((team) => !activePirateTeams().includes(team)) || activePirateTeams().some((team) => !nextActiveTeams.includes(team));
  const eliminated = Array.isArray(data.eliminated) ? data.eliminated.filter((id): id is string => typeof id === 'string') : [];
  const winner = isPirateTeam(data.winner) ? data.winner : null;
  const prices = data.prices && typeof data.prices === 'object' ? data.prices as Record<string, number> : {};
  const localId = useBattleStore.getState().localPlayerId;
  const previousKit = usePirateStore.getState().kit;
  const kit = localId ? kits[localId] ?? (kitRequestPending ? previousKit : null) : null;
  if (localId && kit) kitRequestPending = false;
  if (!previousKit && kit) {
    const loadout = PIRATE_LOADOUT;
    useGameStore.setState({ hotbarSlots: [...loadout], selected: loadout[0], selectedSlot: 0 });
  }
  setActivePirateTeams(nextActiveTeams);
  usePirateStore.setState({ kits, coins, objectives, activeTeams: [...nextActiveTeams], eliminated, winner, prices, kit });
  if (teamsChanged) refreshActiveTeamsWhenReady();
}

export function receivePirateInventory(value: unknown) {
  if (!value || typeof value !== 'object') return;
  const data = value as Record<string, unknown>;
  if (typeof data.item !== 'string' || typeof data.amount !== 'number' || !Number.isInteger(data.amount) || data.amount < 1 || data.amount > 64) return;
  const store = useGameStore.getState();
  const item = data.item as import('./items').ItemKind;
  store.setItemCount(item, (store.itemCounts[item] ?? 0) + data.amount);
  if (store.gameplayMode === 'pirates') {
    const selectedIndex = store.hotbarSlots[store.selectedSlot] === store.selected ? store.selectedSlot : Math.max(0, store.hotbarSlots.indexOf(store.selected));
    const hotbarSlots = [...store.hotbarSlots];
    hotbarSlots[selectedIndex] = item;
    useGameStore.setState({ hotbarSlots, selected: item, selectedSlot: selectedIndex });
  }
  const localId = useBattleStore.getState().localPlayerId;
  if (localId && typeof data.coins === 'number') usePirateStore.setState((state) => ({ coins: { ...state.coins, [localId]: Math.max(0, Math.floor(data.coins as number)) } }));
  const names: Record<string, string> = { pistol_bomb: translate('Lance-bombes', 'Bomb Launcher'), Tnt: 'TNT', OakPlanks: translate('Planches de bois', 'Wooden Planks'), pickaxe_diamond: translate('Pioche en diamant', 'Diamond Pickaxe'), parachute: 'Parachute', sword_diamond: translate('Épée en diamant', 'Diamond Sword'), bow: translate('Arc', 'Bow'), apple: translate('Pomme', 'Apple') };
  store.setNotice(translate(`${names[item] ?? item} ajouté à ta case sélectionnée.`, `${names[item] ?? item} added to your selected slot.`));
}

export function damagePirateObjectivesInRadius(position: Vector3, radius: number) {
  if (useGameStore.getState().gameplayMode !== 'pirates') return;
  const ownTeam = useBattleStore.getState().team;
  for (const team of activePirateTeams()) {
    if (team === ownTeam) continue;
    const objective = PIRATE_OBJECTIVES[team];
    if (Math.hypot(position.x - objective.x, position.y - objective.y, position.z - objective.z) > radius) continue;
    requestPirateObjectiveHit('cannon', position);
    return;
  }
}

export function isPirateEliminated() {
  const localId = useBattleStore.getState().localPlayerId;
  return localId !== null && usePirateStore.getState().eliminated.includes(localId);
}
