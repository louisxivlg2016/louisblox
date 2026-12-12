import { create } from 'zustand';
import type { World } from 'koota';
import { Player, PlayerBody, PlayerPosition, PlayerState, PlayerVelocity } from './traits';
import { useGameStore } from './store';
import { useSeasonalCoins } from './seasonalCoins';
import { chunkCoordinate, loadChunk } from './chunks';
import { requestPlay } from './input';
import { translate } from './language';

export const CHRISTMAS_CITY_SPAWN = { x: 0, y: 8.51, z: 24 };
export const CHRISTMAS_GIFT_HOUSES = [
  [-36, -25], [36, -25], [-52, -14], [52, -14], [-36, -14],
  [36, -14], [-52, 8], [52, 8], [-36, 19], [36, 19],
] as const;

export function christmasHouseId(index: number) {
  return `house-${index + 1}`;
}

function readDelivered() {
  try {
    const value = JSON.parse(localStorage.getItem('louisblox-christmas-deliveries-v1') ?? '[]');
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
  } catch {
    return [];
  }
}

export const useChristmasDeliveryStore = create<{
  delivered: string[];
  introOpen: boolean;
  recordDelivery: (id: string) => void;
  restart: () => void;
  setIntroOpen: (open: boolean) => void;
}>((set, get) => ({
  delivered: readDelivered(),
  introOpen: false,
  recordDelivery: (id) => {
    if (!CHRISTMAS_GIFT_HOUSES.some((_, index) => christmasHouseId(index) === id) || get().delivered.includes(id)) return;
    const delivered = [...get().delivered, id];
    try {
      localStorage.setItem('louisblox-christmas-deliveries-v1', JSON.stringify(delivered));
    } catch {
    }
    set({ delivered });
    if (delivered.length >= CHRISTMAS_GIFT_HOUSES.length) {
      useSeasonalCoins.getState().rewardWin('christmas');
      useGameStore.getState().setNotice(translate('Mission réussie : 10 cadeaux livrés ! +15 pièces de Noël !', 'Mission complete: 10 gifts delivered! +15 Christmas coins!', '¡Misión cumplida: 10 regalos entregados! ¡+15 monedas de Navidad!'));
    } else {
      useGameStore.getState().setNotice(translate(`Cadeau livré : ${delivered.length}/10 maisons.`, `Gift delivered: ${delivered.length}/10 houses.`, `Regalo entregado: ${delivered.length}/10 casas.`));
    }
  },
  restart: () => {
    if (get().delivered.length < CHRISTMAS_GIFT_HOUSES.length) return;
    try { localStorage.setItem('louisblox-christmas-deliveries-v1', '[]'); } catch {}
    set({ delivered: [] });
  },
  setIntroOpen: (introOpen) => set({ introOpen }),
}));

export function beginChristmasIntro() {
  useChristmasDeliveryStore.getState().setIntroOpen(true);
}

export function continueChristmasIntro(world: World) {
  const cx = chunkCoordinate(CHRISTMAS_CITY_SPAWN.x);
  const cz = chunkCoordinate(CHRISTMAS_CITY_SPAWN.z);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) loadChunk(world, cx + dx, cz + dz);
  const player = world.queryFirst(Player);
  if (player) {
    player.get(PlayerPosition)?.set(CHRISTMAS_CITY_SPAWN.x, CHRISTMAS_CITY_SPAWN.y, CHRISTMAS_CITY_SPAWN.z);
    player.get(PlayerBody)?.value?.setTranslation(CHRISTMAS_CITY_SPAWN, true);
    player.get(PlayerVelocity)?.set(0, 0, 0);
    player.set(PlayerState, { grounded: true, flying: false, yaw: 0, pitch: 0, parachuting: false });
  }
  useChristmasDeliveryStore.getState().setIntroOpen(false);
  void requestPlay();
}

export function deliverChristmasGift(world: World) {
  const position = world.queryFirst(Player)?.get(PlayerPosition);
  if (!position) return false;
  const store = useChristmasDeliveryStore.getState();
  if (store.introOpen) return false;
  let closest = -1;
  let distance = Infinity;
  CHRISTMAS_GIFT_HOUSES.forEach(([x, z], index) => {
    const next = Math.hypot(position.x - x, position.z - (z + 5));
    if (next < distance) {
      closest = index;
      distance = next;
    }
  });
  if (closest < 0 || distance > 4.5) return false;
  const id = christmasHouseId(closest);
  if (store.delivered.includes(id)) {
    useGameStore.getState().setNotice(translate('Cette maison a déjà reçu son cadeau.', 'This house already received its gift.', 'Esta casa ya recibió su regalo.'));
    return true;
  }
  store.recordDelivery(id);
  return true;
}
