import { create } from 'zustand';
import { isChristmasOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';
import { isChristmasAvailable } from './worldMode';
import { useGameStore } from './store';
import { translate } from './language';

const UNLOCKED_KEY = 'louisblox-christmas-outfits-v1';
const GIFT_KEY = 'louisblox-christmas-welcome-gift-v1';
export const CHRISTMAS_OUTFIT_PRICES: Partial<Record<OutfitKind, number>> = { snowman: 40, elf: 60, reindeer: 80, santa: 100 };

function readUnlocked(): OutfitKind[] {
  try {
    const value = JSON.parse(localStorage.getItem(UNLOCKED_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((kind): kind is OutfitKind => typeof kind === 'string' && isChristmasOutfitKind(kind as OutfitKind)) : [];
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

function readGiftClaimed() {
  try {
    return localStorage.getItem(GIFT_KEY) === 'true';
  } catch {
    return false;
  }
}

type ChristmasStore = {
  open: boolean;
  giftClaimed: boolean;
  unlocked: OutfitKind[];
  setOpen: (open: boolean) => void;
  claimWelcomeGift: () => boolean;
  unlockOutfit: (kind: OutfitKind) => boolean;
};

export const useChristmasStore = create<ChristmasStore>((set, get) => ({
  open: false,
  giftClaimed: readGiftClaimed(),
  unlocked: readUnlocked(),
  setOpen: (open) => set({ open }),
  claimWelcomeGift: () => {
    if (get().giftClaimed || !isChristmasAvailable()) return false;
    try {
      localStorage.setItem(GIFT_KEY, 'true');
    } catch {
    }
    const unlocked = [...new Set([...get().unlocked, 'snowman' as const])];
    saveUnlocked(unlocked);
    set({ giftClaimed: true, unlocked });
    useGameStore.getState().addCoins(50);
    return true;
  },
  unlockOutfit: (kind) => {
    if (!isChristmasAvailable() || !isChristmasOutfitKind(kind) || get().unlocked.includes(kind)) return false;
    const price = CHRISTMAS_OUTFIT_PRICES[kind] ?? 0;
    if (!useGameStore.getState().spendCoins(price)) {
      useGameStore.getState().setNotice(translate(`Il te faut ${price} pièces de Noël pour ce costume.`, `You need ${price} Christmas coins for this costume.`, `Necesitas ${price} monedas de Navidad para este disfraz.`));
      return false;
    }
    const unlocked = [...get().unlocked, kind];
    saveUnlocked(unlocked);
    set({ unlocked });
    return true;
  },
}));

export function isChristmasOutfitUnlocked(kind: OutfitKind) {
  return !isChristmasOutfitKind(kind) || useChristmasStore.getState().unlocked.includes(kind);
}
