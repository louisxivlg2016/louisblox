import { create } from 'zustand';

export type Holiday = 'christmas' | 'halloween' | 'easter';
export const HOLIDAY_WIN_REWARD = 15;
export const HOLIDAY_OUTFIT_PRICE = 100;
const KEY = 'louisblox-seasonal-coins-v1';
type Balances = Record<Holiday, number>;
function readBalances(): Balances {
  const balances: Balances = { christmas: 0, halloween: 0, easter: 0 };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    for (const holiday of Object.keys(balances) as Holiday[]) {
      if (Number.isSafeInteger(saved?.[holiday]) && saved[holiday] >= 0) balances[holiday] = saved[holiday];
    }
  } catch {}
  return balances;
}
function persist(balances: Balances) {
  try { localStorage.setItem(KEY, JSON.stringify(balances)); } catch {}
}
export const useSeasonalCoins = create<{
  balances: Balances;
  rewardWin: (holiday: Holiday) => void;
  buyOutfit: (holiday: Holiday) => boolean;
}>((set, get) => ({
  balances: readBalances(),
  rewardWin: (holiday) => {
    const balances = { ...get().balances, [holiday]: get().balances[holiday] + HOLIDAY_WIN_REWARD };
    persist(balances); set({ balances });
  },
  buyOutfit: (holiday) => {
    if (get().balances[holiday] < HOLIDAY_OUTFIT_PRICE) return false;
    const balances = { ...get().balances, [holiday]: get().balances[holiday] - HOLIDAY_OUTFIT_PRICE };
    persist(balances); set({ balances }); return true;
  },
}));
