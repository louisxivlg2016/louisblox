import { create } from 'zustand';
import type { World } from 'koota';
import { Player, PlayerBody, PlayerPosition, PlayerState, PlayerVelocity } from './traits';
import { useGameStore } from './store';
import { useSeasonalCoins } from './seasonalCoins';
import { chunkCoordinate, loadChunk } from './chunks';
import { releasePointerForGameplayControls, requestPlay } from './input';
import { translate } from './language';
import { CHRISTMAS_SPAWN } from './christmas';

export const CHRISTMAS_MISSION_SECONDS = 300;
export const CHRISTMAS_GIFT_HOUSES = [
  [-36, -25], [36, -25], [-52, -14], [52, -14], [-36, -14],
  [36, -14], [-52, 8], [52, 8], [-36, 19], [36, 19],
] as const;
export function christmasHouseId(index: number) { return `house-${index + 1}`; }

export const useChristmasDeliveryStore = create<{
  delivered: string[];
  introOpen: boolean;
  status: 'ready' | 'running' | 'won' | 'lost';
  deadline: number | null;
  remainingSeconds: number;
  recordDelivery: (id: string) => void;
  restart: () => void;
  setIntroOpen: (open: boolean) => void;
}>((set, get) => ({
  delivered: [], introOpen: false, status: 'ready', deadline: null, remainingSeconds: CHRISTMAS_MISSION_SECONDS,
  recordDelivery: (id) => {
    tickChristmasDelivery();
    const state = get();
    if (state.status !== 'running' || state.introOpen || !CHRISTMAS_GIFT_HOUSES.some((_, index) => christmasHouseId(index) === id) || state.delivered.includes(id)) return;
    const game = useGameStore.getState();
    if ((game.itemCounts.christmas_gift ?? 0) <= 0) return;
    const delivered = [...state.delivered, id];
    const won = delivered.length === CHRISTMAS_GIFT_HOUSES.length;
    set({ delivered, status: won ? 'won' : 'running' });
    useGameStore.setState({ itemCounts: { ...game.itemCounts, christmas_gift: CHRISTMAS_GIFT_HOUSES.length - delivered.length } });
    if (won) {
      useSeasonalCoins.getState().rewardWin('christmas');
      game.setNotice(translate('Mission réussie : 10 cadeaux livrés ! +15 pièces de Noël !', 'Mission complete: 10 gifts delivered! +15 Christmas coins!', '¡Misión cumplida: 10 regalos entregados! ¡+15 monedas de Navidad!'));
    } else game.setNotice(translate(`Cadeau livré : ${delivered.length}/10 maisons.`, `Gift delivered: ${delivered.length}/10 houses.`, `Regalo entregado: ${delivered.length}/10 casas.`));
  },
  restart: () => beginChristmasIntro(),
  setIntroOpen: (introOpen) => set({ introOpen }),
}));

export function beginChristmasIntro() {
  useChristmasDeliveryStore.setState({ delivered: [], introOpen: true, status: 'ready', deadline: null, remainingSeconds: CHRISTMAS_MISSION_SECONDS });
  useGameStore.setState(state => ({
    hotbarSlots: ['christmas_gift', 'hand', ...Array(8).fill(null)],
    selected: 'christmas_gift', selectedSlot: 0,
    itemCounts: { ...state.itemCounts, christmas_gift: CHRISTMAS_GIFT_HOUSES.length },
  }));
}

export function startChristmasDelivery(now = Date.now()) {
  if (useChristmasDeliveryStore.getState().status !== 'ready') return;
  useChristmasDeliveryStore.setState({ introOpen: false, status: 'running', deadline: now + CHRISTMAS_MISSION_SECONDS * 1000, remainingSeconds: CHRISTMAS_MISSION_SECONDS });
}

export function continueChristmasIntro(_world: World) {
  // Starting the mission never moves the player: they walk down from the cabin.
  startChristmasDelivery();
  void requestPlay();
}

export function restartChristmasDelivery(world: World) {
  const cx = chunkCoordinate(CHRISTMAS_SPAWN.x), cz = chunkCoordinate(CHRISTMAS_SPAWN.z);
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) loadChunk(world, cx + dx, cz + dz);
  const player = world.queryFirst(Player);
  player?.get(PlayerPosition)?.set(CHRISTMAS_SPAWN.x, CHRISTMAS_SPAWN.y, CHRISTMAS_SPAWN.z);
  player?.get(PlayerBody)?.value?.setTranslation(CHRISTMAS_SPAWN, true);
  player?.get(PlayerVelocity)?.set(0, 0, 0);
  player?.set(PlayerState, { grounded: true, flying: false, yaw: 0, pitch: 0, parachuting: false });
  beginChristmasIntro();
}

export function tickChristmasDelivery(now = Date.now()) {
  const state = useChristmasDeliveryStore.getState();
  if (state.status !== 'running' || state.deadline === null) return;
  const remainingSeconds = Math.max(0, Math.ceil((state.deadline - now) / 1000));
  if (remainingSeconds === state.remainingSeconds) return;
  useChristmasDeliveryStore.setState({ remainingSeconds, ...(remainingSeconds === 0 ? { status: 'lost' as const } : {}) });
  if (remainingSeconds === 0 && typeof document !== 'undefined') releasePointerForGameplayControls();
  if (remainingSeconds === 0) useGameStore.getState().setNotice(translate('Temps écoulé ! Recommence la tournée auprès du Père Noël.', 'Time is up! Start a new round with Santa.', '¡Se acabó el tiempo! Empieza otra ronda con Papá Noel.'));
}

export function deliverChristmasGift(world: World) {
  const position = world.queryFirst(Player)?.get(PlayerPosition);
  if (!position) return false;
  tickChristmasDelivery();
  const store = useChristmasDeliveryStore.getState();
  if (store.introOpen || store.status !== 'running') return false;
  let closest = -1, distance = Infinity;
  CHRISTMAS_GIFT_HOUSES.forEach(([x, z], index) => {
    const next = Math.hypot(position.x - x, position.z - (z + 5));
    if (next < distance) { closest = index; distance = next; }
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
