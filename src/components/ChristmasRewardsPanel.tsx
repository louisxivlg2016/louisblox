import { useEasterStore } from '../game/easterRewards';
import { useSeasonalRace, restartSeasonalRace } from '../game/seasonalRaceClient';
import { playerIdentity } from '../game/playerIdentity';
import { useChristmasStore } from '../game/christmasRewards';
import { world } from '../game/world';
import { restartChristmasDelivery, useChristmasDeliveryStore } from '../game/christmasDelivery';
import { useHalloweenStore } from '../game/halloweenRewards';
import { useSeasonalCoins, HOLIDAY_OUTFIT_PRICE } from '../game/seasonalCoins';
import { useCharacterStore } from '../game/characterStore';
import { requestPlay } from '../game/input';
import { translate } from '../game/language';
import { useGameStore } from '../game/store';
import type { OutfitKind } from '../game/outfits';
import { OUTFITS } from '../game/outfits';
import { ProfileAvatar } from './ProfileAvatar';

export function ChristmasRewardsPanel() {
  const open = useChristmasStore((state) => state.open);
  const christmasUnlocked = useChristmasStore((state) => state.unlocked);
  const halloweenUnlocked = useHalloweenStore((state) => state.unlocked);
  const delivered = useChristmasDeliveryStore((state) => state.delivered.length);
  const race = useSeasonalRace(state => state.race);
  const easterUnlocked = useEasterStore(state => state.unlocked);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const mode = useGameStore((state) => state.mode);
  const holiday = gameplayMode === 'easter' ? 'easter' : gameplayMode === 'halloween' ? 'halloween' : 'christmas';
  const coins = useSeasonalCoins((state) => state.balances[holiday]);
  if (!open) return null;
  const halloween = holiday === 'halloween';
  const easter = holiday === 'easter';
  const racing = easter || halloween;
  const unlocked = easter ? easterUnlocked : halloween ? halloweenUnlocked : christmasUnlocked;
  const rewards: OutfitKind[] = easter ? ['bunny', 'farmer', 'egg-costume'] : halloween ? ['pumpkin', 'witch', 'vampire', 'mummy'] : ['snowman', 'elf', 'reindeer', 'santa'];
  const progress = racing ? race?.scores[playerIdentity()] ?? 0 : delivered;
  const target = easter ? 24 : 10;
  const complete = racing ? race?.finished : progress >= 10;
  const coinName = easter ? translate('pièces de Pâques', 'Easter coins', 'monedas de Pascua') : halloween ? translate('pièces d’Halloween', 'Halloween coins', 'monedas de Halloween') : translate('pièces de Noël', 'Christmas coins', 'monedas de Navidad');
  const title = easter ? translate('Récompenses de Pâques', 'Easter rewards', 'Recompensas de Pascua') : halloween ? translate('Récompenses d’Halloween', 'Halloween rewards', 'Recompensas de Halloween') : translate('Cadeaux de Noël', 'Christmas gifts', 'Regalos de Navidad');
  const close = () => {
    useChristmasStore.getState().setOpen(false);
    if (mode !== 'menu') void requestPlay();
  };
  const unlock = (kind: OutfitKind) => {
    const buy = easter ? useEasterStore.getState().unlockOutfit : halloween ? useHalloweenStore.getState().unlockOutfit : useChristmasStore.getState().unlockOutfit;
    if (unlocked.includes(kind) || buy(kind)) useCharacterStore.getState().setOutfit(kind);
  };
  const restart = () => {
    if (racing) restartSeasonalRace();
    else restartChristmasDelivery(world);
    close();
  };
  return <div className="menu-backdrop christmas-rewards-backdrop">
    <section className="menu-panel christmas-rewards-panel" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="secondary-button christmas-rewards-close" onClick={close}>{translate('Fermer', 'Close', 'Cerrar')}</button>
      <h2>{title}</h2>
      <p>{translate('Chaque victoire rapporte 15 pièces. Échange 100 pièces contre le costume de ton choix. Chaque fête a sa propre monnaie.', 'Each win earns 15 coins. Exchange 100 coins for a costume of your choice. Each holiday has its own currency.', 'Cada victoria da 15 monedas. Cambia 100 monedas por el disfraz que elijas. Cada fiesta tiene su propia moneda.')}</p>
      <strong className="christmas-coins">{coins} {coinName}</strong>
      <div className="christmas-mission-list">
        <h3>{translate('Ta mission', 'Your mission', 'Tu misión')}</h3>
        <div className={complete ? 'complete' : ''}>
          <span>{easter ? translate('Trouver les œufs cachés dans le village', 'Find the eggs hidden in the village', 'Encuentra los huevos escondidos en el pueblo') : halloween ? translate('Demander des bonbons aux 10 habitants', 'Ask the 10 villagers for candy', 'Pide caramelos a los 10 habitantes') : translate('Livrer 10 cadeaux dans les maisons indiquées', 'Deliver 10 gifts to the marked houses', 'Entrega 10 regalos en las casas indicadas')}</span>
          <strong>{progress}/{target}</strong>
        </div>
        {complete && <button className="primary-button" onClick={restart}>{translate('Nouvelle tournée', 'New round', 'Nueva ronda')}</button>}
      </div>
      <div className="christmas-reward-grid">
        {rewards.map((kind) => {
          const owned = unlocked.includes(kind);
          return <div className="christmas-reward-card" key={kind} data-christmas-reward={kind}>
            <ProfileAvatar kind={kind} size={112} preview />
            <strong>{OUTFITS()[kind].name}</strong>
            <span>{owned ? translate('Costume débloqué', 'Costume unlocked', 'Disfraz desbloqueado') : `${HOLIDAY_OUTFIT_PRICE} ${coinName}`}</span>
            <button type="button" className="primary-button" disabled={!owned && coins < HOLIDAY_OUTFIT_PRICE} onClick={() => unlock(kind)}>{owned ? translate('Porter', 'Wear', 'Usar') : translate('Débloquer', 'Unlock', 'Desbloquear')}</button>
          </div>;
        })}
      </div>
    </section>
  </div>;
}
