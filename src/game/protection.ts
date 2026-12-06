import { create } from 'zustand';
import { playerIdentity } from './playerIdentity';
import { useGameStore } from './store';
import { useMultiplayerStore } from './multiplayerStore';
import { BlockKind } from './voxel';
import { translate } from './language';
import { nearestVillageAt } from './villages';

export type WorldProtection = {
  ownerId: string;
  centerX: number;
  centerZ: number;
  radius: 500;
  enabled: boolean;
  allowedPlayerIds: string[];
  allowedPlayersOnly?: boolean;
  canBreak?: boolean;
  canPlace?: boolean;
  allowDestructiveFire?: boolean;
  allowCampfire?: boolean;
  allowFloodingWater?: boolean;
  allowCalmWater?: boolean;
  bannedPlayerIds?: string[];
  bannedPlayerNames?: Record<string, string>;
};

export const useProtectionStore = create<{
  protection: WorldProtection | null;
  setProtection: (protection: WorldProtection | null) => void;
}>((set) => ({
  protection: null,
  setProtection: (protection) => set({ protection }),
}));

let socket: WebSocket | null = null;

export function setProtectionSocket(next: WebSocket | null) {
  socket = next;
}

export function newProtection(ownerId = playerIdentity()): WorldProtection {
  return { ownerId, centerX: 0, centerZ: 0, radius: 500, enabled: true, allowedPlayerIds: [ownerId], allowedPlayersOnly: false, canBreak: false, canPlace: false, allowDestructiveFire: true, allowCampfire: true, allowFloodingWater: true, allowCalmWater: true, bannedPlayerIds: [] };
}

export function isWorldProtection(value: unknown): value is WorldProtection {
  if (!value || typeof value !== 'object') return false;
  const data = value as Record<string, unknown>;
  return typeof data.ownerId === 'string' && data.ownerId.length > 0 && data.ownerId.length <= 80
    && typeof data.centerX === 'number' && Number.isFinite(data.centerX)
    && typeof data.centerZ === 'number' && Number.isFinite(data.centerZ)
    && data.radius === 500 && typeof data.enabled === 'boolean'
    && Array.isArray(data.allowedPlayerIds) && data.allowedPlayerIds.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 80)
    && (data.allowedPlayersOnly === undefined || typeof data.allowedPlayersOnly === 'boolean')
    && (data.canBreak === undefined || typeof data.canBreak === 'boolean')
    && (data.canPlace === undefined || typeof data.canPlace === 'boolean')
    && (data.allowDestructiveFire === undefined || typeof data.allowDestructiveFire === 'boolean')
    && (data.allowCampfire === undefined || typeof data.allowCampfire === 'boolean')
    && (data.allowFloodingWater === undefined || typeof data.allowFloodingWater === 'boolean')
    && (data.allowCalmWater === undefined || typeof data.allowCalmWater === 'boolean')
    && (data.bannedPlayerIds === undefined || Array.isArray(data.bannedPlayerIds) && data.bannedPlayerIds.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 80))
    && (data.bannedPlayerNames === undefined || data.bannedPlayerNames !== null && typeof data.bannedPlayerNames === 'object' && Object.entries(data.bannedPlayerNames).every(([id, name]) => id.length > 0 && id.length <= 80 && typeof name === 'string' && name.length <= 24));
}

export function applyProtection(value: unknown) {
  if (isWorldProtection(value)) useProtectionStore.getState().setProtection(value);
}

export function canManageProtection() {
  const protection = useProtectionStore.getState().protection;
  return Boolean(protection && protection.ownerId === playerIdentity());
}

export function updateProtection(change: { enabled?: boolean; allowedPlayerIds?: string[]; allowedPlayersOnly?: boolean; canBreak?: boolean; canPlace?: boolean; allowDestructiveFire?: boolean; allowCampfire?: boolean; allowFloodingWater?: boolean; allowCalmWater?: boolean; bannedPlayerIds?: string[] }) {
  const current = useProtectionStore.getState().protection;
  if (!current || !canManageProtection()) return false;
  const protection: WorldProtection = {
    ...current,
    enabled: change.enabled ?? current.enabled,
    allowedPlayerIds: [...new Set([current.ownerId, ...(change.allowedPlayerIds ?? current.allowedPlayerIds)])].slice(0, 50),
    allowedPlayersOnly: change.allowedPlayersOnly ?? current.allowedPlayersOnly ?? false,
    canBreak: change.canBreak ?? current.canBreak ?? false,
    canPlace: change.canPlace ?? current.canPlace ?? false,
    allowDestructiveFire: change.allowDestructiveFire ?? current.allowDestructiveFire !== false,
    allowCampfire: change.allowCampfire ?? current.allowCampfire !== false,
    allowFloodingWater: change.allowFloodingWater ?? current.allowFloodingWater !== false,
    allowCalmWater: change.allowCalmWater ?? current.allowCalmWater !== false,
    bannedPlayerIds: change.bannedPlayerIds ?? current.bannedPlayerIds ?? [],
  };
  useProtectionStore.getState().setProtection(protection);
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'protection', protection }));
  return true;
}

export function banPlayer(targetId: string) {
  if (!canManageProtection() || targetId === playerIdentity()) return false;
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify({ type: 'moderation-ban', targetId }));
  return true;
}

export function unbanPlayer(targetId: string) {
  if (!canManageProtection() || targetId === playerIdentity()) return false;
  if (socket?.readyState !== WebSocket.OPEN) return false;
  socket.send(JSON.stringify({ type: 'moderation-unban', targetId }));
  return true;
}

export function allowsBlockCategory(protection: WorldProtection, kind: BlockKind) {
  if (kind === BlockKind.Wildfire) return protection.allowDestructiveFire !== false;
  if (kind === BlockKind.Campfire) return protection.allowCampfire !== false;
  if (kind === BlockKind.Water) return protection.allowFloodingWater !== false;
  if (kind === BlockKind.CalmWater) return protection.allowCalmWater !== false;
  return true;
}

export function placeProtectionBlock(x: number, z: number) {
  const current = useProtectionStore.getState().protection;
  if (current && current.ownerId !== playerIdentity()) {
    useGameStore.getState().setNotice(translate('Seul le propriétaire peut déplacer le bloc de protection.', 'Only the owner can move the protection block.'));
    return false;
  }
  const protection = current ? { ...current, centerX: x, centerZ: z, enabled: true } : { ...newProtection(), centerX: x, centerZ: z };
  useProtectionStore.getState().setProtection(protection);
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'protection', protection }));
  useGameStore.getState().setNotice(translate('Territoire d’1 km protégé. Choisis les joueurs autorisés dans les réglages.', '1 km territory protected. Choose allowed players in Settings.'));
  return true;
}

export function canEditAt(x: number, z: number, action: 'break' | 'place' | 'interact' = 'interact', kind?: BlockKind, seed?: number) {
  const mode = useGameStore.getState().gameplayMode;
  if (mode === 'survival' && action !== 'place' && seed !== undefined && nearestVillageAt(x, z, seed, 40)) {
    useGameStore.getState().setNotice(translate('Tu ne peux rien prendre dans un village en Survie.', 'You cannot take anything from a village in Survival.'));
    return false;
  }
  if (mode === 'pirates') return true;
  if (mode === 'football') return false;
  if (mode === 'maze') return true;
  const protection = useProtectionStore.getState().protection;
  if (!protection?.enabled) return true;
  if (protection.ownerId === playerIdentity()) return true;
  if (!useMultiplayerStore.getState().enabled && Math.hypot(x - protection.centerX, z - protection.centerZ) <= protection.radius) return true;
  if (Math.hypot(x - protection.centerX, z - protection.centerZ) > protection.radius) return true;
  if (protection.bannedPlayerIds?.includes(playerIdentity())) {
    useGameStore.getState().setNotice(translate('Tu as été exclu de ce monde. Le créateur peut te réadmettre.', 'You have been banned from this world. The owner can readmit you.'));
    return false;
  }
  if (protection.allowedPlayerIds.includes(playerIdentity())) return true;
  if (action === 'break' && protection.canBreak === false) {
    useGameStore.getState().setNotice(translate('Le créateur a désactivé la destruction des blocs.', 'The owner disabled block breaking.'));
    return false;
  }
  if (action === 'place' && protection.canPlace === false) {
    useGameStore.getState().setNotice(translate('Le créateur a désactivé la pose de blocs.', 'The owner disabled block placement.'));
    return false;
  }
  if (action === 'break' && protection.canBreak === true) return true;
  if (action === 'place' && protection.canPlace === true && (kind === undefined || allowsBlockCategory(protection, kind))) return true;
  if (action === 'place' && kind !== undefined && protection.canPlace === true && !allowsBlockCategory(protection, kind)) {
    useGameStore.getState().setNotice(translate('Le créateur a désactivé cette catégorie de bloc.', 'The owner disabled this block category.'));
    return false;
  }
  if (action === 'interact') return true;
  useGameStore.getState().setNotice(translate('Territoire protégé : demande au propriétaire l’autorisation de construire ou détruire.', 'Protected territory: ask the owner for permission to build or break.'));
  return false;
}
