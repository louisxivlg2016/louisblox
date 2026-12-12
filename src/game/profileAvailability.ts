import { isEasterOutfitUnlocked } from './easterRewards';
import { isChristmasOutfitKind, isHalloweenOutfitKind, isHeroOutfitKind } from './outfits';
import type { OutfitKind } from './outfits';
import { isChristmasOutfitUnlocked } from './christmasRewards';
import { isHalloweenOutfitUnlocked } from './halloweenRewards';
import { isHeroOutfitUnlocked } from './arenaProgress';

export function isProfileAvatarAvailable(kind: OutfitKind) {
  if (isHeroOutfitKind(kind)) return isHeroOutfitUnlocked(kind);
  if (isChristmasOutfitKind(kind)) return isChristmasOutfitUnlocked(kind);
  if (isHalloweenOutfitKind(kind)) return isHalloweenOutfitUnlocked(kind);
  return isEasterOutfitUnlocked(kind);
}
