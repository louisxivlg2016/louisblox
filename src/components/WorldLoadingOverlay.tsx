import { useEffect, useState } from 'react';
import { translate } from '../game/language';

export function WorldLoadingOverlay({ multiplayer, image, images, name, alt }: { multiplayer: boolean; image?: string; images?: string[]; name?: string; alt?: string }) {
  const sources = images?.length ? images : image ? [image] : [];
  const sourceKey = sources.join('|');
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    setSlide(0);
    for (const source of sources) new Image().src = source;
    if (sources.length < 2) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % sources.length), 5);
    return () => window.clearInterval(timer);
  }, [sourceKey]);
  return (
    <div className="world-loading-overlay" role="status" aria-live="polite" data-world-loading>
      {sources.length > 0 && <img className="world-loading-mode-image" src={sources[slide % sources.length]} alt={alt ?? name ?? ''} />}
      <div className="world-loading-shade" />
      <div className="world-loading-content">
        <strong>LOUISBLOX</strong>
        {name && <span className="world-loading-mode-name">{name}</span>}
        <span>{multiplayer ? translate('Connexion au salon et chargement des blocs souterrains…', 'Connecting to the room and loading underground blocks…', 'Conectando con la sala y cargando los bloques subterráneos…') : translate('Chargement du monde et des blocs souterrains…', 'Loading the world and underground blocks…', 'Cargando el mundo y los bloques subterráneos…')}</span>
        <div className="world-loading-dots" aria-hidden="true"><i className="active" /><i className="active" /><i className="active" /></div>
      </div>
    </div>
  );
}
