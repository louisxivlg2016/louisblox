import { create } from 'zustand';
import { useCharacterStore } from './characterStore';
import { useGameStore } from './store';
import { isWarriorArena } from './warriorArena';

function initialActive() {
  try {
    return localStorage.getItem('louisblox-saiyan') === 'true';
  } catch {
    return false;
  }
}

export const useSaiyanStore = create<{ active: boolean }>(() => ({ active: initialActive() }));

export function hasGoldenWarrior() {
  return useSaiyanStore.getState().active && useCharacterStore.getState().outfit === 'saiyan';
}

export function hasFlyingWarrior() {
  const outfit = useCharacterStore.getState().outfit;
  return hasGoldenWarrior() || outfit === 'goku' || outfit === 'vegeta' || outfit === 'rose';
}

export function hasFireWarrior() {
  const outfit = useCharacterStore.getState().outfit;
  return hasGoldenWarrior() || isWarriorArena() && (outfit === 'saiyan' || outfit === 'goku' || outfit === 'vegeta' || outfit === 'rose');
}

export function activateSaiyan() {
  if (useSaiyanStore.getState().active) return;
  try {
    localStorage.setItem('louisblox-saiyan', 'true');
  } catch {
  }
  useSaiyanStore.setState({ active: true });
  useCharacterStore.getState().setOutfit('saiyan');
  useGameStore.getState().setNotice('Transformation dorée : pouvoirs de feu débloqués ! Double-espace pour voler.');
}
