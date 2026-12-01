import { create } from 'zustand';
import { useCharacterStore } from './characterStore';
import { useGameStore } from './store';
import { world } from './world';
import { Player, PlayerState } from './traits';

function initialActive() {
  try {
    return localStorage.getItem('louisblox-saiyan') === 'true';
  } catch {
    return false;
  }
}

export const useSaiyanStore = create<{ active: boolean }>(() => ({ active: initialActive() }));

export function activateSaiyan() {
  try {
    localStorage.setItem('louisblox-saiyan', 'true');
  } catch {
  }
  useSaiyanStore.setState({ active: true });
  useCharacterStore.getState().setOutfit('saiyan');
  useGameStore.getState().setFlying(true);
  world.queryFirst(Player)?.set(PlayerState, { flying: true });
  useGameStore.getState().setNotice('Transformation dorée : aura, vol et boules de feu débloqués !');
}
