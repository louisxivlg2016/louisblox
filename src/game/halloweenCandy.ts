import { create } from 'zustand';
import type { World } from 'koota';
import { Player, PlayerPosition } from './traits';
import { useGameStore } from './store';
import { useSeasonalCoins } from './seasonalCoins';
import { translate } from './language';

export const HALLOWEEN_CANDY_HOUSES = [
  [-44, -54], [-22, -54], [22, -54], [44, -54],
  [-38, -14], [38, -14], [-54, 8], [54, 8], [-22, 38], [22, 38],
] as const;

function readCollected() {
  try {
    const value = JSON.parse(localStorage.getItem('louisblox-halloween-candy-v1') ?? '[]');
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

export const useHalloweenCandyStore = create<{
  collected: string[];
  collect: (id: string) => void;
  restart: () => void;
}>((set, get) => ({
  collected: readCollected(),
  collect: (id) => {
    if (!HALLOWEEN_CANDY_HOUSES.some((_, index) => `candy-${index + 1}` === id) || get().collected.includes(id)) return;
    const collected = [...get().collected, id];
    try {
      localStorage.setItem('louisblox-halloween-candy-v1', JSON.stringify(collected));
    } catch {
    }
    set({ collected });
    if (collected.length === HALLOWEEN_CANDY_HOUSES.length) useSeasonalCoins.getState().rewardWin('halloween');
    useGameStore.getState().setNotice(collected.length >= HALLOWEEN_CANDY_HOUSES.length
      ? translate('Tournée terminée : 10 bonbons ! +15 pièces d’Halloween !', 'Round complete: 10 candies! +15 Halloween coins!', '¡Ronda completada: 10 caramelos! ¡+15 monedas de Halloween!')
      : translate(`Un bonbon ! Total : ${collected.length}/10`, `One candy! Total: ${collected.length}/10`, `¡Un caramelo! Total: ${collected.length}/10`));
  },
  restart: () => {
    if (get().collected.length < HALLOWEEN_CANDY_HOUSES.length) return;
    try { localStorage.setItem('louisblox-halloween-candy-v1', '[]'); } catch {}
    set({ collected: [] });
  },
}));

export function collectHalloweenCandy(world: World) {
  const position = world.queryFirst(Player)?.get(PlayerPosition);
  if (!position) return false;
  const store = useHalloweenCandyStore.getState();
  let closest = -1;
  let distance = Infinity;
  HALLOWEEN_CANDY_HOUSES.forEach(([x, z], index) => {
    const next = Math.hypot(position.x - x, position.z - (z + 6));
    if (next < distance) {
      closest = index;
      distance = next;
    }
  });
  if (closest < 0 || distance > 4.5) return false;
  const id = `candy-${closest + 1}`;
  if (store.collected.includes(id)) return true;
  store.collect(id);
  return true;
}
