import { create } from 'zustand';
import { isChristmasOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';
import { isChristmasAvailable } from './worldMode';
import { useGameStore } from './store';
import { translate } from './language';

const UNLOCKED_KEY = 'louisblox-christmas-outfits-v1';
const GIFT_KEY = 'louisblox-christmas-welcome-gift-v1';
const MISSION_KEY = 'louisblox-christmas-missions-v1';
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

function readMissions() {
  try {
    const value = JSON.parse(localStorage.getItem(MISSION_KEY) ?? '{}');
    return { purchases: typeof value.purchases === 'number' ? value.purchases : 0, sales: typeof value.sales === 'number' ? value.sales : 0, sleighDriven: value.sleighDriven === true };
  } catch {
    return { purchases: 0, sales: 0, sleighDriven: false };
  }
}

function saveMissions(value: { purchases: number; sales: number; sleighDriven: boolean }) {
  try {
    localStorage.setItem(MISSION_KEY, JSON.stringify(value));
  } catch {
  }
}

type ChristmasStore = {
  open: boolean;
  giftClaimed: boolean;
  unlocked: OutfitKind[];
  purchases: number;
  sales: number;
  sleighDriven: boolean;
  setOpen: (open: boolean) => void;
  claimWelcomeGift: () => boolean;
  unlockOutfit: (kind: OutfitKind) => boolean;
  recordPurchase: (count: number) => void;
  recordSale: (count: number) => void;
  recordSleighRide: () => void;
};

export const useChristmasStore = create<ChristmasStore>((set, get) => ({
  open: false,
  giftClaimed: readGiftClaimed(),
  unlocked: readUnlocked(),
  ...readMissions(),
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
  recordPurchase: (count) => {
    if (useGameStore.getState().gameplayMode !== 'christmas') return;
    const purchases = get().purchases + Math.max(1, Math.floor(count));
    set({ purchases });
    saveMissions({ purchases, sales: get().sales, sleighDriven: get().sleighDriven });
    if (purchases >= 2) {
      const unlocked = [...new Set([...get().unlocked, 'elf' as const])];
      saveUnlocked(unlocked);
      set({ unlocked });
    }
  },
  recordSale: (count) => {
    if (useGameStore.getState().gameplayMode !== 'christmas') return;
    const sales = get().sales + Math.max(1, Math.floor(count));
    set({ sales });
    saveMissions({ purchases: get().purchases, sales, sleighDriven: get().sleighDriven });
    if (sales >= 3) {
      const unlocked = [...new Set([...get().unlocked, 'santa' as const])];
      saveUnlocked(unlocked);
      set({ unlocked });
    }
  },
  recordSleighRide: () => {
    if (useGameStore.getState().gameplayMode !== 'christmas' || get().sleighDriven) return;
    set({ sleighDriven: true });
    saveMissions({ purchases: get().purchases, sales: get().sales, sleighDriven: true });
    const unlocked = [...new Set([...get().unlocked, 'reindeer' as const])];
    saveUnlocked(unlocked);
    set({ unlocked });
  },
}));

export function isChristmasOutfitUnlocked(kind: OutfitKind) {
  if (typeof location !== 'undefined' && (location.hostname === 'localhost' || location.hostname === '127.0.0.1' || location.hostname === '::1')) return true;
  return !isChristmasOutfitKind(kind) || useChristmasStore.getState().unlocked.includes(kind);
}
