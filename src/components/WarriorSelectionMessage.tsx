import { translate, useLanguageStore } from '../game/language';
import type { WarriorOutfit } from '../game/warriorArena';
import chooseFrUrl from '../../assets/menu/warrior-messages/choose-fr.webp';
import chooseEnUrl from '../../assets/menu/warrior-messages/choose-en.webp';
import chooseEsUrl from '../../assets/menu/warrior-messages/choose-es.webp';
import unavailableEnUrl from '../../assets/menu/warrior-messages/unavailable-en.webp';
import unavailableEsUrl from '../../assets/menu/warrior-messages/unavailable-es.webp';

const outfits: WarriorOutfit[] = ['saiyan', 'vegeta', 'goku', 'rose'];

export function WarriorSelectionMessage({ taken, unavailable, onLeave }: { taken: WarriorOutfit[]; unavailable: boolean; onLeave: () => void }) {
  const language = useLanguageStore((state) => state.language);
  const choose = language === 'fr' ? chooseFrUrl : language === 'es' ? chooseEsUrl : chooseEnUrl;
  const image = unavailable && language === 'en' ? unavailableEnUrl : unavailable && language === 'es' ? unavailableEsUrl : choose;
  const overlay = unavailable ? language === 'fr' : taken.length > 0;
  return <div className="warrior-selection-message" data-warrior-message={unavailable ? 'unavailable' : taken.length > 0 ? 'taken' : 'available'}>
    <img src={image} alt={unavailable ? translate('Ce salon n’est pas disponible pour le moment', 'This lobby is not available at the moment', 'Esta sala no está disponible por el momento') : taken.length > 0 ? translate('Tu ne peux pas prendre ce personnage, il est déjà utilisé', 'You cannot pick this character, it is already in use', 'No puedes elegir este personaje, ya está en uso') : translate('Tu peux prendre le personnage que tu veux', 'You can pick the character you want', 'Puedes elegir el personaje que quieras')} draggable={false} />
    {overlay && <div className="warrior-selection-overlay" aria-hidden="true">
      {outfits.filter((outfit) => taken.includes(outfit)).map((outfit) => <span key={outfit} className={`warrior-taken-lock warrior-lock-${outfits.indexOf(outfit) + 1}`} />)}
      <div className="warrior-selection-caption">
        <strong>{unavailable ? translate('Ce salon n’est pas disponible', 'This lobby is not available', 'Esta sala no está disponible') : translate('Tu ne peux pas prendre ce personnage', 'You cannot pick this character', 'No puedes elegir este personaje')}</strong>
        <span>{unavailable ? translate('Pour le moment', 'At the moment', 'Por el momento') : translate('Il est déjà utilisé', 'It is already in use', 'Ya está en uso')}</span>
      </div>
    </div>}
    {unavailable && <button type="button" className="secondary-button warrior-leave-lobby" onClick={onLeave}>{translate('Quitter le salon', 'Leave lobby', 'Salir de la sala')}</button>}
  </div>;
}
