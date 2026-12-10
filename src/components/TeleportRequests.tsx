import { useEffect, useState } from 'react';
import { requestPlay } from '../game/input';
import { BIOME_NAMES } from '../game/levels';
import type { Biome } from '../game/levels';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { useGameStore } from '../game/store';
import { teleportToBiome, teleportToRuin } from '../game/teleport';
import type { RuinType } from '../game/ruins';
import { requestPlayerTeleport, respondToTeleportRequest, useTeleportRequestStore } from '../game/teleportRequests';
import { world } from '../game/world';
import { MAX_HOMES, NO_HOMES, useHomeStore } from '../game/homes';
import type { Home } from '../game/homes';
import { teleportToFarm, teleportToHome, teleportToHorse, teleportToTrader, teleportToVillage } from '../game/teleport';
import { translate, useLanguageStore } from '../game/language';
import { sendFriendRequest, useFriendStore } from '../game/friends';
import { useCharacterStore } from '../game/characterStore';
import { historicCityDestinations } from '../game/historicCapitals';
import { allowsTeleport } from '../game/worldMode';

const DESTINATIONS: Biome[] = ['winter', 'autumn', 'forest', 'jungle', 'prairie', 'desert'];
const RUINS = (): Array<{ type: RuinType; name: string }> => [
  { type: 'church', name: translate('Église en ruines', 'Ruined church', 'Iglesia en ruinas') },
  { type: 'palace', name: translate('Palais en ruines', 'Ruined palace', 'Palacio en ruinas') },
  { type: 'fort', name: translate('Château fort en ruines', 'Ruined castle', 'Castillo en ruinas') },
];
const CITY_DESTINATIONS = () => ({
  modern: [
    { name: translate('Gratte-ciel de verre', 'Glass skyscraper', 'Rascacielos de cristal'), x: 28, y: 5.51, z: 0 },
    { name: translate('Villas avec piscine', 'Villas with pool', 'Villas con piscina'), x: 28, y: 5.51, z: 160 },
    { name: translate('Plage', 'Beach', 'Playa'), x: 28, y: 5.51, z: 195 },
  ],
  ancient: [
    { name: translate('Église', 'Church', 'Iglesia'), x: 28, y: 5.51, z: -56 },
    { name: translate('Quartier historique', 'Historic district', 'Barrio histórico'), x: 0, y: 5.51, z: 28 },
    { name: translate('Place centrale', 'Central square', 'Plaza central'), x: 0, y: 5.51, z: 0 },
    ...historicCityDestinations(),
  ],
}) as const;

export function TeleportPanel() {
  useLanguageStore((state) => state.language);
  const open = useGameStore((state) => state.teleportOpen);
  const setOpen = useGameStore((state) => state.setTeleportOpen);
  const enabled = useMultiplayerStore((state) => state.enabled);
  const online = useMultiplayerStore((state) => state.status === 'online');
  const players = useMultiplayerStore((state) => state.players);
  const outgoing = useTeleportRequestStore((state) => state.outgoing);
  const notice = useTeleportRequestStore((state) => state.notice);
  const onlinePlayers = useFriendStore((state) => state.onlinePlayers);
  const [inviteNotice, setInviteNotice] = useState('');
  const worldId = useGameStore((state) => state.worldId);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const worldTemplate = useGameStore((state) => state.worldTemplate);
  const homes = useHomeStore((state) => state.homes[worldId] ?? NO_HOMES);
  const setHomeOpen = useHomeStore((state) => state.setOpen);
  useEffect(() => {
    if (!allowsTeleport(gameplayMode)) setOpen(false);
  }, [gameplayMode, setOpen]);
  if (!open || !allowsTeleport(gameplayMode)) return null;
  const cityDestinationGroups = CITY_DESTINATIONS();
  const cityDestinations = gameplayMode === 'city-modern' ? cityDestinationGroups.modern : gameplayMode === 'city-ancient' ? cityDestinationGroups.ancient : null;

  const travel = (biome: Biome) => {
    teleportToBiome(world, biome);
    setOpen(false);
    void requestPlay();
  };
  const travelToRuin = (type: RuinType) => {
    teleportToRuin(world, type);
    setOpen(false);
    void requestPlay();
  };
  const travelToCity = (destination: { x: number; y: number; z: number }) => {
    teleportToHome(world, { ...destination, yaw: 0, pitch: 0 });
    setOpen(false);
    void requestPlay();
  };
  const travelHome = (home: Home) => {
    teleportToHome(world, home);
    setOpen(false);
    void requestPlay();
  };
  const travelToVillage = () => {
    if (!teleportToVillage(world)) return;
    setOpen(false);
    void requestPlay();
  };
  const travelToFarm = () => {
    if (!teleportToFarm(world)) return;
    setOpen(false);
    void requestPlay();
  };
  const travelToTrader = () => {
    if (!teleportToTrader(world)) return;
    setOpen(false);
    void requestPlay();
  };
  const travelToHorse = () => {
    if (!teleportToHorse(world)) return;
    setOpen(false);
    void requestPlay();
  };
  const manageHomes = () => {
    setOpen(false);
    setHomeOpen(true);
  };
  const invite = async (playerId: string, name: string) => {
    const profile = onlinePlayers.find((player) => player.playerId === playerId) ?? {
      playerId,
      name,
      room: useMultiplayerStore.getState().room,
      character: 'boy' as const,
      outfit: 'default' as const,
      wig: 'auto' as const,
      appearance: useCharacterStore.getState().appearance,
    };
    try {
      const delivered = await sendFriendRequest(profile);
      setInviteNotice(delivered ? translate(`Invitation envoyée à ${name}.`, `Invitation sent to ${name}.`, `Invitación enviada a ${name}.`) : translate(`Invitation enregistrée pour ${name}.`, `Invitation saved for ${name}.`, `Invitación guardada para ${name}.`));
    } catch {
      setInviteNotice(translate('Invitation impossible pour le moment.', 'Unable to send the invitation right now.', 'No se puede enviar la invitación en este momento.'));
    }
  };
  const close = () => {
    setOpen(false);
    void requestPlay();
  };

  return (
    <div className="teleport-panel">
      <div className="teleport-heading">
        <strong>{translate('Se téléporter', 'Teleport', 'Teletransportarse')}</strong>
        <button type="button" className="teleport-close" onPointerDown={(event) => { if (event.pointerType === 'touch') { event.preventDefault(); event.stopPropagation(); close(); } }} onClick={close} aria-label={translate('Fermer la téléportation', 'Close teleportation', 'Cerrar teletransporte')}>{translate('Fermer', 'Close', 'Cerrar')} <span aria-hidden="true">×</span></button>
      </div>
      {enabled && online && (
        <div className="player-teleport">
          <strong>{translate('Demander à rejoindre un joueur', 'Ask to join a player', 'Pedir unirse a un jugador')}</strong>
          {players.filter((player) => !player.self).length === 0 ? (
            <span className="teleport-empty">{translate('Aucun autre joueur dans ce salon.', 'No other players in this room.', 'No hay otros jugadores en esta sala.')}</span>
          ) : players.filter((player) => !player.self).map((player) => (
            <span key={player.playerId} className="player-teleport-actions">
              <button
                className="player-teleport-button"
                disabled={Boolean(outgoing)}
                onClick={() => requestPlayerTeleport(player.playerId, player.name)}
              >
                {outgoing?.playerId === player.playerId ? translate('Demande envoyée…', 'Request sent…', 'Solicitud enviada…') : translate(`Rejoindre ${player.name}`, `Join ${player.name}`, `Unirse a ${player.name}`)}
              </button>
              <button type="button" className="friend-add" onClick={() => void invite(player.playerId, player.name)}>{translate('Inviter', 'Invite', 'Invitar')}</button>
            </span>
          ))}
          {inviteNotice && <span className="teleport-request-status" role="status">{inviteNotice}</span>}
          {notice && <span className="teleport-request-status" role="status">{notice}</span>}
        </div>
      )}
      {(gameplayMode === 'city-ancient' || worldTemplate === 'nature') && <button type="button" data-teleport-village onClick={travelToVillage}>{translate('Petit village', 'Small village', 'Pueblo pequeño')}</button>}
      {(gameplayMode === 'city-ancient' || worldTemplate === 'nature') && <button type="button" data-teleport-farm onClick={travelToFarm}>{translate('Ferme', 'Farm', 'Granja')}</button>}
      {(gameplayMode === 'city-ancient' || worldTemplate === 'nature') && <button type="button" data-teleport-trader onClick={travelToTrader}>{translate('Marchand le plus proche', 'Nearest trader', 'Comerciante más cercano')}</button>}
      {(gameplayMode === 'city-ancient' || worldTemplate === 'nature') && <button type="button" data-teleport-horse onClick={travelToHorse}>{translate('Cheval le plus proche', 'Nearest horse', 'Caballo más cercano')}</button>}
      {cityDestinations ? cityDestinations.map((destination) => (
        <button key={destination.name} onClick={() => travelToCity(destination)}>{destination.name}</button>
      )) : <>
        {DESTINATIONS.map((biome) => (
          <button key={biome} onClick={() => travel(biome)}>{BIOME_NAMES()[biome]}</button>
        ))}
        {RUINS().map((ruin) => (
          <button key={ruin.type} onClick={() => travelToRuin(ruin.type)}>{ruin.name}</button>
        ))}
      </>}
      <div className="home-destinations">
        <strong>{translate('Mes maisons', 'My homes', 'Mis casas')} ({homes.length} / {MAX_HOMES})</strong>
        {homes.map((home) => <button key={home.id} className="home-destination" onClick={() => travelHome(home)}>{home.name}</button>)}
        <button className="home-manage-button" onClick={manageHomes}>{translate('Créer ou gérer mes maisons · M', 'Create or manage my homes · M', 'Crear o gestionar mis casas · M')}</button>
      </div>
      <button type="button" className="teleport-exit" onPointerDown={(event) => { if (event.pointerType === 'touch') { event.preventDefault(); event.stopPropagation(); close(); } }} onClick={close} aria-label={translate('Quitter la téléportation', 'Exit teleportation', 'Salir del teletransporte')}>{translate('Quitter la téléportation', 'Exit teleportation', 'Salir del teletransporte')} <span aria-hidden="true">×</span></button>
    </div>
  );
}

export function TeleportRequestDialog() {
  const incoming = useTeleportRequestStore((state) => state.incoming);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  if (!incoming || !allowsTeleport(gameplayMode)) return null;
  return (
    <div className="menu-backdrop teleport-request-backdrop">
      <section className="menu-panel teleport-request-panel" role="dialog" aria-modal="true" aria-labelledby="teleport-request-title">
        <p className="eyebrow">{translate('DEMANDE DE TÉLÉPORTATION', 'TELEPORT REQUEST', 'SOLICITUD DE TELETRANSPORTE')}</p>
        <h2 id="teleport-request-title">{incoming.name}</h2>
        <p>{translate('souhaite se téléporter jusqu’à toi.', 'wants to teleport to you.', 'quiere teletransportarse hasta ti.')}</p>
        <div className="teleport-request-actions">
          <button className="primary-button" onClick={() => respondToTeleportRequest(true)}>{translate('Accepter', 'Accept', 'Aceptar')}</button>
          <button className="secondary-button" onClick={() => respondToTeleportRequest(false)}>{translate('Refuser', 'Decline', 'Rechazar')}</button>
        </div>
      </section>
    </div>
  );
}
