import { create } from 'zustand';
import { useSeasonalCoins } from './seasonalCoins';
import { isEasterOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';
import { isEasterAvailable } from './worldMode';
function read():OutfitKind[]{try{const list=JSON.parse(localStorage.getItem('louisblox-easter-outfits-v1')??'[]');return Array.isArray(list)?list.filter(isEasterOutfitKind):[];}catch{return [];}}
export const useEasterStore=create<{unlocked:OutfitKind[];unlockOutfit:(kind:OutfitKind)=>boolean}>((set,get)=>({unlocked:read(),unlockOutfit:kind=>{
 if(!isEasterOutfitKind(kind)||!isEasterAvailable()||get().unlocked.includes(kind)||!useSeasonalCoins.getState().buyOutfit('easter'))return false;
 const unlocked=[...get().unlocked,kind];try{localStorage.setItem('louisblox-easter-outfits-v1',JSON.stringify(unlocked));}catch{}
 set({unlocked});return true;
}}));
export const isEasterOutfitUnlocked=(kind:OutfitKind)=>!isEasterOutfitKind(kind)||useEasterStore.getState().unlocked.includes(kind);
