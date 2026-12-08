import { CHRISTMAS_OUTFIT_PRICES, useChristmasStore } from '../game/christmasRewards';
import { useCharacterStore } from '../game/characterStore';
import { requestPlay } from '../game/input';
import { translate } from '../game/language';
import { useGameStore } from '../game/store';
import type { OutfitKind } from '../game/outfits';
import { OUTFITS } from '../game/outfits';
import snowmanUrl from '../../assets/avatars/outfits/models/snowman.png';
import elfUrl from '../../assets/avatars/outfits/models/elf.png';
import reindeerUrl from '../../assets/avatars/outfits/models/reindeer.png';
import santaUrl from '../../assets/avatars/outfits/models/santa.png';

const rewards = [
  { kind: 'snowman' as const, image: snowmanUrl },
  { kind: 'elf' as const, image: elfUrl },
  { kind: 'reindeer' as const, image: reindeerUrl },
  { kind: 'santa' as const, image: santaUrl },
];

export function ChristmasRewardsPanel() {
  const open = useChristmasStore((state) => state.open);
  const giftClaimed = useChristmasStore((state) => state.giftClaimed);
  const unlocked = useChristmasStore((state) => state.unlocked);
  const purchases = useChristmasStore((state) => state.purchases);
  const sales = useChristmasStore((state) => state.sales);
  const sleighDriven = useChristmasStore((state) => state.sleighDriven);
  const setOpen = useChristmasStore((state) => state.setOpen);
  const claimWelcomeGift = useChristmasStore((state) => state.claimWelcomeGift);
  const unlockOutfit = useChristmasStore((state) => state.unlockOutfit);
  const setOutfit = useCharacterStore((state) => state.setOutfit);
  const coins = useGameStore((state) => state.coins);
  const mode = useGameStore((state) => state.mode);
  if (!open) return null;
  const close = () => {
    setOpen(false);
    if (mode !== 'menu') void requestPlay();
  };
  const claimGift = () => {
    if (claimWelcomeGift()) setOutfit('snowman');
  };
  const unlock = (kind: OutfitKind) => {
    if (unlocked.includes(kind) || unlockOutfit(kind)) setOutfit(kind);
  };
  return <div className="menu-backdrop christmas-rewards-backdrop">
    <section className="menu-panel christmas-rewards-panel" role="dialog" aria-modal="true" aria-label={translate('Cadeaux de Noël', 'Christmas gifts', 'Regalos de Navidad')}>
      <button type="button" className="secondary-button christmas-rewards-close" onClick={close}>{translate('Fermer', 'Close', 'Cerrar')}</button>
      <h2>{translate('Cadeaux de Noël', 'Christmas gifts', 'Regalos de Navidad')}</h2>
      <p>{translate('Gagne des costumes et des pièces dans le Village de Noël. Les costumes sont disponibles du 1er au 26 décembre.', 'Earn costumes and coins in Christmas Village. Costumes are available from December 1 to December 26.', 'Gana disfraces y monedas en el Pueblo de Navidad. Los disfraces están disponibles del 1 al 26 de diciembre.')}</p>
      <strong className="christmas-coins">{translate(`${coins} pièces de Noël`, `${coins} Christmas coins`, `${coins} monedas de Navidad`)}</strong>
      <div className="christmas-welcome-gift">
        <div><strong>{translate('Cadeau de bienvenue du sapin', 'Welcome gift from the tree', 'Regalo de bienvenida del árbol')}</strong><span>{translate('50 pièces + le costume Bonhomme de neige', '50 coins + the Snowman costume', '50 monedas + el disfraz de Muñeco de nieve')}</span></div>
        <button type="button" className="primary-button" disabled={giftClaimed} onClick={claimGift}>{giftClaimed ? translate('Cadeau reçu', 'Gift claimed', 'Regalo recibido') : translate('Ouvrir le cadeau', 'Open gift', 'Abrir regalo')}</button>
      </div>
      <div className="christmas-mission-list">
        <h3>{translate('Missions du Village', 'Village missions', 'Misiones del Pueblo')}</h3>
        <div className={unlocked.includes('elf') ? 'complete' : ''}><span>{translate('Acheter 2 objets dans les commerces', 'Buy 2 items from the shops', 'Compra 2 objetos en las tiendas')}</span><strong>{unlocked.includes('elf') ? translate('Lutin débloqué', 'Elf unlocked', 'Elfo desbloqueado') : `${Math.min(purchases, 2)}/2`}</strong></div>
        <div className={unlocked.includes('santa') ? 'complete' : ''}><span>{translate('Vendre 3 objets dans les commerces', 'Sell 3 items to the shops', 'Vende 3 objetos en las tiendas')}</span><strong>{unlocked.includes('santa') ? translate('Père Noël débloqué', 'Santa unlocked', 'Papá Noel desbloqueado') : `${Math.min(sales, 3)}/3`}</strong></div>
        <div className={sleighDriven ? 'complete' : ''}><span>{translate('Conduire le traîneau', 'Drive the sleigh', 'Conduce el trineo')}</span><strong>{sleighDriven ? translate('Renne débloqué', 'Reindeer unlocked', 'Reno desbloqueado') : '0/1'}</strong></div>
      </div>
      <div className="christmas-reward-grid">
        {rewards.map(({ kind, image }) => {
          const owned = unlocked.includes(kind);
          const price = CHRISTMAS_OUTFIT_PRICES[kind] ?? 0;
          return <div className="christmas-reward-card" key={kind} data-christmas-reward={kind}>
            <img src={image} alt={OUTFITS()[kind].name} />
            <strong>{OUTFITS()[kind].name}</strong>
            <span>{owned ? translate('Costume débloqué', 'Costume unlocked', 'Disfraz desbloqueado') : translate(`${price} pièces`, `${price} coins`, `${price} monedas`)}</span>
            <button type="button" className="primary-button" onClick={() => unlock(kind)}>{owned ? translate('Porter', 'Wear', 'Usar') : translate('Débloquer', 'Unlock', 'Desbloquear')}</button>
          </div>;
        })}
      </div>
    </section>
  </div>;
}
