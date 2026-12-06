import { useEffect, useState } from 'react';
import { chooseBattleTeam, useBattleStore } from '../game/battle';
import { battleTeamColor } from '../game/battleArena';
import type { PirateTeam } from '../game/pirateTeams';
import { applyPreparedPirateTeam, buyPirateItem, isPirateEliminated, usePirateStore } from '../game/piratesClient';
import { world } from '../game/world';
import { PIRATE_SHOP } from '../game/pirates';
import { releasePointerForOverlay, requestPlay } from '../game/input';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { useGameStore } from '../game/store';
import { MatchResultActions } from './MatchResultActions';
import { MultiplayerWaitNotice } from './MultiplayerWaitNotice';
import { translate, useLanguageStore } from '../game/language';
import pirateShopButtonUrl from '../../assets/menu/pirate-shop-button.webp';
import defeatEnUrl from '../../assets/menu/english/defeat.jpeg';
import defaiteFrUrl from '../../assets/menu/defaite.jpeg';
import derrotaEsUrl from '../../assets/menu/spanish/derrota.jpeg';

export function PiratesHud() {
  const language = useLanguageStore((state) => state.language);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const mode = useGameStore((state) => state.mode);
  const worldTemplate = useGameStore((state) => state.worldTemplate);
  const enabled = useMultiplayerStore((state) => state.enabled);
  const status = useMultiplayerStore((state) => state.status);
  const players = useMultiplayerStore((state) => state.players);
  const team = useBattleStore((state) => state.team);
  const ready = useBattleStore((state) => state.ready);
  const localPlayerId = useBattleStore((state) => state.localPlayerId);
  const coins = usePirateStore((state) => state.coins);
  const objectives = usePirateStore((state) => state.objectives);
  const activeTeams = usePirateStore((state) => state.activeTeams);
  const health = useBattleStore((state) => state.health);
  const winner = usePirateStore((state) => state.winner);
  const [shopOpen, setShopOpen] = useState(false);
  useEffect(() => {
    if (gameplayMode === 'pirates') applyPreparedPirateTeam(world);
  }, [gameplayMode]);
  useEffect(() => {
    if (gameplayMode !== 'pirates' || mode !== 'play' || !winner) return;
    setShopOpen(false);
    releasePointerForOverlay();
  }, [gameplayMode, mode, winner]);
  useEffect(() => {
    if (gameplayMode !== 'pirates' || !shopOpen) return;
    releasePointerForOverlay();
    useGameStore.getState().setMode('pause');
  }, [gameplayMode, shopOpen]);
  useEffect(() => {
    if (gameplayMode !== 'pirates') return;
    const toggle = () => setShopOpen((current) => {
      if (current) void requestPlay();
      else {
        releasePointerForOverlay();
        useGameStore.getState().setMode('pause');
      }
      return !current;
    });
    window.addEventListener('louisblox:pirate-shop-toggle', toggle);
    return () => window.removeEventListener('louisblox:pirate-shop-toggle', toggle);
  }, [gameplayMode]);
  useEffect(() => {
    if (gameplayMode !== 'pirates' || !enabled || team || !ready || players.length >= 2) return;
    if (chooseBattleTeam('red')) void requestPlay();
  }, [gameplayMode, enabled, team, ready, players.length]);
  if (gameplayMode !== 'pirates' || !enabled) return null;
  const money = localPlayerId ? coins[localPlayerId] ?? 0 : 0;
  const lives = localPlayerId ? health[localPlayerId] ?? 10 : 10;
  const defeated = Boolean(worldTemplate === 'fortress' && winner && team && winner !== team);
  const teamNames: Record<PirateTeam, string> = { red: translate('rouge', 'red'), blue: translate('bleu', 'blue'), green: translate('vert', 'green'), yellow: translate('jaune', 'yellow') };
  return (
    <>
      <div className="battle-scoreboard pirate-scoreboard" aria-label={translate('Objectifs des bateaux', 'Ship objectives')}>
        {activeTeams.map((activeTeam) => <span key={activeTeam} style={{ color: battleTeamColor(activeTeam) }}>{teamNames[activeTeam]} · {objectives[activeTeam]}</span>)}<strong>{translate('TRÉSORS', 'TREASURES')}</strong><span className="pirate-coins">{translate('Or', 'Gold')} · {money}</span>{worldTemplate === 'fortress' && <span className="pirate-lives">{translate('Vies', 'Lives')} · {lives}/10</span>}
      </div>
      {!team && (!ready ? (
        <div className="battle-team-picker pirate-picker pirate-platform-hint" role="status"><strong>{translate('Préparation des navires…', 'Preparing ships…')}</strong></div>
      ) : players.length < 2 ? <MultiplayerWaitNotice active={!team && players.length < 2} /> : (
        <div className="battle-team-picker pirate-picker pirate-platform-hint" role="status">
          <strong>{translate('Choisis ton équipe dans la salle', 'Choose your team in the lobby')}</strong>
          <span>{worldTemplate === 'fortress' ? translate('Marche sur la plateforme rouge ou bleue.', 'Walk onto the red or blue platform.') : translate('Marche sur une plateforme rouge, bleue, verte ou jaune.', 'Walk onto a red, blue, green, or yellow platform.')}</span>
        </div>
      ))}
      {team && !winner && <button className="pirate-shop-toggle" aria-label={translate('Boutique pirate', 'Pirate shop')} onClick={() => { releasePointerForOverlay(); useGameStore.getState().setMode('pause'); setShopOpen(true); }}>{language === 'es' ? <span className="localized-button-text">TIENDA PIRATA</span> : <img src={pirateShopButtonUrl} alt="" />}</button>}
      {shopOpen && (
        <div className="pirate-shop-panel">
          <h2>{translate('Boutique pirate · {money} pièces', 'Pirate shop · {money} coins')}</h2>
          {PIRATE_SHOP().map((entry) => <button key={entry.item} disabled={money < entry.cost} onClick={() => buyPirateItem(entry.item)}>{entry.name} · {entry.cost} {translate('pièces', 'coins', 'monedas')}</button>)}
          <button className="primary-button" onClick={() => { setShopOpen(false); void requestPlay(); }}>{translate('Retour au navire', 'Return to ship')}</button>
        </div>
      )}
      {winner && (defeated ? <div className="pirate-defeat"><img src={translate(defaiteFrUrl, defeatEnUrl, derrotaEsUrl)} alt={translate('Défaite', 'Defeat', 'Derrota')} /><MatchResultActions /></div> : <div className="pirate-winner">{translate(`Victoire de l’équipage ${teamNames[winner]} !`, `The ${winner} crew wins!`, `¡La tripulación ${teamNames[winner]} gana!`)}<MatchResultActions /></div>)}
      {isPirateEliminated() && !winner && <div className="battle-death">{translate('Élimination définitive', 'Permanent elimination')}<span>{translate('Le trésor de ton équipage est détruit.', 'Your crew’s treasure has been destroyed.')}</span></div>}
    </>
  );
}
