import { useEffect } from 'react';
import { chooseBattleTeam, clearBattle, respawnAtBase, useBattleStore } from '../game/battle';
import { world } from '../game/world';
import { isIndividualBattleTeam } from '../game/battleArena';
import { clearInput, requestPlay } from '../game/input';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { useGameStore } from '../game/store';
import { useCharacterStore } from '../game/characterStore';
import { isWarriorArena, warriorTeamForOutfit } from '../game/warriorArena';
import type { WarriorOutfit } from '../game/warriorArena';
import { MatchResultActions } from './MatchResultActions';
import { translate } from '../game/language';
import gokuUrl from '../../assets/avatars/outfits/models/saiyan.png';
import zafirUrl from '../../assets/avatars/outfits/models/vegeta.png';
import gohanUrl from '../../assets/avatars/outfits/models/goku.png';
import roseUrl from '../../assets/avatars/outfits/models/rose.png';
import { WarriorSelectionMessage } from './WarriorSelectionMessage';

const warriors = [
  { outfit: 'saiyan' as const, name: 'Goku', image: gokuUrl },
  { outfit: 'vegeta' as const, name: 'Prince Zafir', image: zafirUrl },
  { outfit: 'goku' as const, name: 'Gohan', image: gohanUrl },
  { outfit: 'rose' as const, name: 'Rose Nocturne', image: roseUrl },
];

export function WarriorHud() {
  const mode = useGameStore((state) => state.mode);
  const enabled = useMultiplayerStore((state) => state.enabled);
  const status = useMultiplayerStore((state) => state.status);
  const players = useMultiplayerStore((state) => state.players);
  const team = useBattleStore((state) => state.team);
  const ready = useBattleStore((state) => state.ready);
  const teams = useBattleStore((state) => state.teams);
  const playerScores = useBattleStore((state) => state.playerScores);
  const playerNames = useBattleStore((state) => state.names);
  const localPlayerId = useBattleStore((state) => state.localPlayerId);
  const deadUntil = useBattleStore((state) => state.deadUntil);
  const winner = useBattleStore((state) => state.winner);
  const setOutfit = useCharacterStore((state) => state.setOutfit);
  const arena = isWarriorArena();
  useEffect(() => {
    if (!arena || mode !== 'play' || team || enabled && (status !== 'online' || !ready)) return;
    clearInput();
    if (document.pointerLockElement) document.exitPointerLock();
    useGameStore.getState().setMode('pause');
  }, [arena, enabled, status, team, mode, ready]);
  if (!arena) return null;
  const select = (outfit: WarriorOutfit) => {
    const nextTeam = warriorTeamForOutfit(outfit);
    if (!nextTeam || Object.entries(teams).some(([playerId, value]) => playerId !== localPlayerId && value === nextTeam)) return;
    if (!enabled) {
      useBattleStore.setState({ team: nextTeam, teams: { [localPlayerId ?? 'solo']: nextTeam } });
      setOutfit(outfit);
      respawnAtBase(world, nextTeam);
      void requestPlay();
      return;
    }
    if (chooseBattleTeam(nextTeam)) {
      setOutfit(outfit);
      void requestPlay();
    }
  };
  const current = warriors.find((warrior) => warriorTeamForOutfit(warrior.outfit) === team);
  const ranking = Object.entries(teams).map(([playerId, playerTeam]) => ({
    playerId,
    playerTeam,
    kills: playerScores[playerId] ?? 0,
    name: playerId === localPlayerId ? translate('Toi', 'You') : playerNames[playerId] ?? translate('Joueur', 'Player'),
    warrior: warriors.find((warrior) => warriorTeamForOutfit(warrior.outfit) === playerTeam)?.name ?? '',
  })).sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name));
  const taken = warriors.filter((warrior) => Object.entries(teams).some(([playerId, value]) => playerId !== localPlayerId && value === warriorTeamForOutfit(warrior.outfit))).map((warrior) => warrior.outfit);
  const unavailable = taken.length === warriors.length;
  const leaveLobby = () => {
    clearBattle();
    useMultiplayerStore.getState().setEnabled(false);
    useGameStore.getState().setMode('menu');
  };
  return <>
    <div className="battle-scoreboard free-for-all warrior-scoreboard" aria-label={translate('Score de l’arène des guerriers', 'Warrior arena score')}>
      <strong>{translate('ARÈNE DES GUERRIERS', 'WARRIOR ARENA')}</strong>
      <span>{players.length}/4 · {current?.name ?? translate('Choisis ton guerrier', 'Choose your warrior')}</span>
      {team && <ol className="battle-ranking">{ranking.map((player) => <li key={player.playerId} className={player.playerId === localPlayerId ? 'self' : ''}>{player.name} · {player.warrior} · {player.kills}</li>)}</ol>}
    </div>
    {!team && <div className="battle-team-picker warrior-picker">
      {ready || !enabled ? <>
        <WarriorSelectionMessage taken={taken} unavailable={unavailable} onLeave={leaveLobby} />
        {!unavailable && <>
          <strong>{translate('Choisis ton guerrier', 'Choose your warrior')}</strong>
          <span>{translate('Un personnage différent par joueur · 4 joueurs maximum', 'A different character for each player · up to 4 players')}</span>
          <div className="warrior-choice-grid">
            {warriors.map((warrior) => {
              const warriorTeam = warriorTeamForOutfit(warrior.outfit)!;
              const taken = Object.entries(teams).some(([playerId, value]) => playerId !== localPlayerId && value === warriorTeam);
              return <button key={warrior.outfit} type="button" disabled={taken} aria-pressed={false} onClick={() => select(warrior.outfit)} title={taken ? translate('Ce personnage est déjà choisi', 'This character is already taken') : warrior.name}>
                <img src={warrior.image} alt={warrior.name} />
                <strong>{warrior.name}</strong>
                <small>{taken ? translate('Déjà pris', 'Taken') : translate('Disponible', 'Available')}</small>
              </button>;
            })}
          </div>
          <small>{translate('Double-espace : voler · O : feu · U : rafale · V : nova · Y : pluie de feu', 'Double Space: fly · O: fire · U: burst · V: nova · Y: fire rain')}</small>
        </>}
      </> : <strong role="status">{translate('Préparation de l’arène…', 'Preparing arena…')}</strong>}
    </div>}
    {deadUntil > 0 && <div className="battle-death">{translate('Éliminé !', 'Eliminated!')}<span>{translate('Réapparition dans ton alcôve…', 'Respawning in your alcove…')}</span></div>}
    {winner && <div className="pirate-winner">{isIndividualBattleTeam(winner) ? `${playerNames[winner.slice(5)] ?? translate('un joueur', 'a player')} wins!` : translate('Victoire !', 'Victory!')}<MatchResultActions /></div>}
  </>;
}
