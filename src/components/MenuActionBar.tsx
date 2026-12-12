import multiplayerUrl from '../../assets/menu/multiplayer.webp';
import createWorldFrUrl from '../../assets/menu/create-world.webp';
import createWorldEnUrl from '../../assets/ui/english/create-a-world.webp';
import createWorldEsUrl from '../../assets/ui/spanish/crear-un-mundo.webp';
import profileFrUrl from '../../assets/menu/profile.webp';
import profileEnUrl from '../../assets/ui/english/profile.webp';
import profileEsUrl from '../../assets/ui/spanish/perfil.webp';
import { translate, useLanguageStore } from '../game/language';

export function MenuActionBar({ multiplayer, onMultiplayer, onCreate, onProfile, createDisabled = false }: { multiplayer: boolean; onMultiplayer: () => void; onCreate: () => void; onProfile: () => void; createDisabled?: boolean }) {
  useLanguageStore((state) => state.language);
  return (
    <nav className="menu-action-bar" aria-label={translate('Actions de jeu', 'Game actions')}>
      <button className={`menu-action-button ${multiplayer ? 'active' : ''}`} aria-label={translate('Jouer en multijoueur', 'Play multiplayer')} aria-pressed={multiplayer} onClick={onMultiplayer}><img src={multiplayerUrl} alt="" /><span className="menu-action-localized">{translate('MULTIJOUEUR', 'MULTIPLAYER', 'MULTIJUGADOR')}</span></button>
      <button className="menu-action-button" aria-label={translate('Créer un monde', 'Create a world')} onClick={onCreate} disabled={createDisabled}><img src={translate(createWorldFrUrl, createWorldEnUrl, createWorldEsUrl)} alt="" /></button>
      <button className="menu-action-button" aria-label={translate('Voir mon profil', 'View my profile')} onClick={onProfile}><img src={translate(profileFrUrl, profileEnUrl, profileEsUrl)} alt="" /></button>
    </nav>
  );
}
