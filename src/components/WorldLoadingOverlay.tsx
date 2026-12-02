import { translate } from '../game/language';

export function WorldLoadingOverlay({ multiplayer, image, name, alt }: { multiplayer: boolean; image?: string; name?: string; alt?: string }) {
  return (
    <div className="world-loading-overlay" role="status" aria-live="polite" data-world-loading>
      <div className="world-loading-shade" />
      <div className="world-loading-content">
        <strong>LOUISBLOX</strong>
        {image && <img className="world-loading-mode-image" src={image} alt={alt ?? name ?? ''} />}
        {name && <span className="world-loading-mode-name">{name}</span>}
        <span>{multiplayer ? translate('Connexion au salon et chargement des blocs souterrains…', 'Connecting to the room and loading underground blocks…', 'Conectando con la sala y cargando los bloques subterráneos…') : translate('Chargement du monde et des blocs souterrains…', 'Loading the world and underground blocks…', 'Cargando el mundo y los bloques subterráneos…')}</span>
        <div className="world-loading-dots" aria-hidden="true"><i className="active" /><i className="active" /><i className="active" /></div>
      </div>
    </div>
  );
}
