import { create } from 'zustand';
import { useSeasonalCoins } from './seasonalCoins';
import { isHalloweenOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';
import { isHalloweenAvailable } from './worldMode';

const UNLOCKED_KEY = 'louisblox-halloween-outfits-v1';

function readUnlocked(): OutfitKind[] {
  try {
    const value = JSON.parse(localStorage.getItem(UNLOCKED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((kind): kind is OutfitKind => typeof kind === 'string' && isHalloweenOutfitKind(kind as OutfitKind)) : [];
  } catch {
    return [];
  }
}

function saveUnlocked(unlocked: OutfitKind[]) {
  try {
    localStorage.setItem(UNLOCKED_KEY, JSON.stringify(unlocked));
  } catch {
  }
}

export const useHalloweenStore = create<{ unlocked: OutfitKind[]; unlockOutfit: (kind: OutfitKind) => boolean }>((set, get) => ({
  unlocked: readUnlocked(),
  unlockOutfit: (kind) => {
    if (!isHalloweenOutfitKind(kind) || !isHalloweenAvailable() || get().unlocked.includes(kind)) return false;
    if (!useSeasonalCoins.getState().buyOutfit('halloween')) return false;
    const unlocked = [...get().unlocked, kind];
    saveUnlocked(unlocked);
    set({ unlocked });
    return true;
  },
}));

export function isHalloweenOutfitUnlocked(kind: OutfitKind) {
  if (!isHalloweenOutfitKind(kind)) return true;
  if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '::1')) return true;
  return useHalloweenStore.getState().unlocked.includes(kind);
}
