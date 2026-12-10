import { create } from 'zustand';
import { isHeroOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';

export const ARENA_WINS_REQUIRED = 100;
const PROGRESS_KEY = 'louisblox-arena-victories-v1';

type SavedProgress = { wins: number; matches: string[] };

function readProgress(): SavedProgress {
  try {
    const value = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null');
    return {
      wins: typeof value?.wins === 'number' && Number.isFinite(value.wins) ? Math.max(0, Math.floor(value.wins)) : 0,
      matches: Array.isArray(value?.matches) ? value.matches.filter((match: unknown): match is string => typeof match === 'string').slice(-256) : [],
    };
  } catch {
    return { wins: 0, matches: [] };
  }
}

function saveProgress(progress: SavedProgress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
  }
}

export const useArenaStore = create<SavedProgress & { recordVictory: (match: string) => void }>((set, get) => ({
  ...readProgress(),
  recordVictory: (match) => {
    const state = get();
    if (!match || state.matches.includes(match)) return;
    const progress = { wins: state.wins + 1, matches: [...state.matches, match].slice(-256) };
    saveProgress(progress);
    set(progress);
  },
}));

export function isHeroOutfitUnlocked(kind: OutfitKind) {
  if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '::1')) return true;
  return !isHeroOutfitKind(kind) || useArenaStore.getState().wins >= ARENA_WINS_REQUIRED;
}
