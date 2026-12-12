import { useState } from 'react';
import { MenuDialog } from './MenuDialog';
import { ProfileAvatar, ProfilePhotoPicker } from './ProfileAvatar';
import { BoutiqueAvatarPreview } from './BoutiqueAvatarPreview';
import { useCharacterStore } from '../game/characterStore';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { useProfileStore } from '../game/profile';
import { useFriendStore } from '../game/friends';
import { OUTFITS } from '../game/outfits';
import { translate } from '../game/language';

function playtime(seconds: number) {
  if (seconds < 60) return `${Math.floor(seconds)} s`;
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
}

export function ProfileDialog({ onClose, onShop }: { onClose: () => void; onShop: () => void }) {
  const name = useMultiplayerStore((state) => state.playerName);
  const character = useCharacterStore((state) => state.character);
  const outfit = useCharacterStore((state) => state.outfit);
  const appearance = useCharacterStore((state) => state.appearance);
  const seconds = useProfileStore((state) => state.seconds);
  const createdAt = useProfileStore((state) => state.createdAt);
  const friendCount = useFriendStore((state) => state.friends.length);
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const createdLabel = new Date(createdAt).toLocaleDateString(translate('fr-FR', 'en-US', 'es-ES'), { day: 'numeric', month: 'short', year: 'numeric' });
  const currentOutfit = OUTFITS()[outfit];
  return (
    <MenuDialog title={translate('Mon profil', 'My profile', 'Mi perfil')} onClose={onClose} className="profile-dialog royal-profile">
      <header className="profile-heading">
        <span className="profile-eyebrow">LOUISBLOX</span>
        <h2>{translate('Mon profil', 'My profile', 'Mi perfil')}</h2>
        <p>{translate('Ton aventure, ton style.', 'Your adventure, your style.', 'Tu aventura, tu estilo.')}</p>
      </header>
      <div className="profile-layout">
        <div className="profile-information">
          <section className="profile-hero" aria-label={translate('Mon identité', 'My identity', 'Mi identidad')}>
            <button className="profile-portrait-edit" onClick={() => setChoosingPhoto(!choosingPhoto)} aria-label={translate('Changer ma photo', 'Change my photo', 'Cambiar mi foto')} aria-expanded={choosingPhoto} aria-controls="profile-portrait-gallery">
              <ProfileAvatar size={128} />
              <span aria-hidden="true">✎</span>
            </button>
            <div className="profile-player-name">
              <span className="profile-eyebrow">{translate('Bienvenue dans ton univers', 'Welcome to your world', 'Bienvenido a tu mundo')}</span>
              <h3>{name}</h3>
              <p>{translate('Prêt pour la prochaine aventure ?', 'Ready for your next adventure?', '¿Listo para tu próxima aventura?')}</p>
              <button className="profile-secondary-button" onClick={() => setChoosingPhoto(!choosingPhoto)} aria-expanded={choosingPhoto} aria-controls="profile-portrait-gallery">
                {choosingPhoto ? translate('Fermer les portraits', 'Close portraits', 'Cerrar retratos') : translate('Changer ma photo', 'Change my photo', 'Cambiar mi foto')}
              </button>
            </div>
          </section>
          {choosingPhoto && <section id="profile-portrait-gallery" className="profile-gallery" aria-label={translate('Mes portraits', 'My portraits', 'Mis retratos')}>
            <h3>{translate('Choisis ton portrait', 'Choose your portrait', 'Elige tu retrato')}</h3>
            <ProfilePhotoPicker onClose={() => setChoosingPhoto(false)} />
          </section>}
          <dl className="profile-stat-cards">
            <div><span aria-hidden="true">◷</span><dt>{translate('Temps de jeu', 'Playtime', 'Tiempo de juego')}</dt><dd>{playtime(seconds)}</dd></div>
            <div><span aria-hidden="true">♡</span><dt>{translate('Amis', 'Friends', 'Amigos')}</dt><dd>{friendCount}</dd></div>
            <div><span aria-hidden="true">✧</span><dt>{translate('Depuis le', 'Member since', 'Miembro desde')}</dt><dd className="profile-member-date">{createdLabel}</dd></div>
          </dl>
          <section className="profile-appearance" aria-labelledby="profile-appearance-title">
            <h3 id="profile-appearance-title">{translate('Mon style', 'My style', 'Mi estilo')}</h3>
            <dl className="profile-style-details">
              <div><dt>{translate('Personnage', 'Character', 'Personaje')}</dt><dd>{character === 'girl' ? translate('Fille', 'Girl', 'Chica') : translate('Garçon', 'Boy', 'Chico')}</dd></div>
              <div><dt>{translate('Coiffure', 'Hairstyle', 'Peinado')}</dt><dd>{appearance.hairStyle === 'long' ? translate('Cheveux longs', 'Long hair', 'Pelo largo') : translate('Cheveux courts', 'Short hair', 'Pelo corto')}</dd></div>
            </dl>
            <div className="profile-style-colors" aria-label={translate('Couleurs du personnage', 'Character colors', 'Colores del personaje')}>
              <span><i style={{ backgroundColor: appearance.hairColor }} />{translate('Cheveux', 'Hair', 'Pelo')}</span>
              <span><i style={{ backgroundColor: appearance.eyeColor }} />{translate('Yeux', 'Eyes', 'Ojos')}</span>
              <span><i style={{ backgroundColor: appearance.eyebrowColor ?? appearance.hairColor }} />{translate('Sourcils', 'Eyebrows', 'Cejas')}</span>
            </div>
          </section>
        </div>
        <section className="profile-showcase" aria-label={translate('Tenue actuelle en 3D', 'Current outfit in 3D', 'Traje actual en 3D')}>
          <div className="profile-showcase-heading"><svg className="profile-crown" viewBox="0 0 32 24" aria-hidden="true"><path d="M4 6l6 5 6-9 6 9 6-5-3 14H7L4 6Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8 23h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg><p className="profile-eyebrow">{translate('Mon personnage', 'My character', 'Mi personaje')}</p><h3>{currentOutfit.name}</h3></div>
          <BoutiqueAvatarPreview />
          <div className="profile-showcase-footer">
            <p>{currentOutfit.description}</p>
            <button className="profile-wardrobe-button" onClick={onShop}>{translate('Changer de tenue', 'Change outfit', 'Cambiar de traje')} <span aria-hidden="true">→</span></button>
          </div>
        </section>
      </div>
    </MenuDialog>
  );
}
