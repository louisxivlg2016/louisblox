import { useEffect, useState } from 'react';
import { translate } from '../game/language';
import royalsUrl from '../../assets/loading/royals.webp';
import jobsUrl from '../../assets/loading/jobs.webp';
import charactersUrl from '../../assets/loading/characters.webp';

const images = [royalsUrl, jobsUrl, charactersUrl];

export function WorldLoadingOverlay({ multiplayer }: { multiplayer: boolean }) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % images.length), 2000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="world-loading-overlay" role="status" aria-live="polite" data-world-loading>
      <img key={images[index]} className="world-loading-image" src={images[index]} alt={translate('Personnages de LouisBlox', 'LouisBlox characters')} />
      <div className="world-loading-shade" />
      <div className="world-loading-content">
        <strong>LOUISBLOX</strong>
        <span>{multiplayer ? translate('Création du monde et connexion au salon…', 'Creating the world and connecting to the room…') : translate('Chargement du monde…', 'Loading the world…', 'Cargando el mundo…')}</span>
        <div className="world-loading-dots" aria-hidden="true">{images.map((_, dot) => <i key={dot} className={dot === index ? 'active' : ''} />)}</div>
      </div>
    </div>
  );
}
