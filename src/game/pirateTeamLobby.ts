import type { World } from 'koota';
import { chooseBattleTeam, useBattleStore } from './battle';
import { useMultiplayerStore } from './multiplayerStore';
import { PIRATE_LOBBY_PLATFORMS, PIRATE_LOBBY_SPAWN } from './pirateLobby';
import { choosePirateKit } from './piratesClient';
import { useGameStore } from './store';
import { Player, PlayerBody, PlayerPosition, PlayerState, PlayerVelocity } from './traits';

const arrivals = new WeakMap<World, number>();

export function pirateTeamLobbySystem(world: World) {
  const game = useGameStore.getState();
  const multiplayer = useMultiplayerStore.getState();
  const battle = useBattleStore.getState();
  if (game.gameplayMode !== 'pirates' || game.mode !== 'play' || battle.team || !multiplayer.enabled || multiplayer.status !== 'online' || !battle.ready) return;
  const player = world.queryFirst(Player);
  const position = player?.get(PlayerPosition);
  if (!player || !position) return;
  if (arrivals.get(world) !== game.generation) {
    arrivals.set(world, game.generation);
    if (Math.abs(position.x) > 11 || position.z < 27 || position.z > 45) {
      position.set(PIRATE_LOBBY_SPAWN.x, PIRATE_LOBBY_SPAWN.y, PIRATE_LOBBY_SPAWN.z);
      player.get(PlayerBody)?.value?.setTranslation(PIRATE_LOBBY_SPAWN, true);
      player.get(PlayerVelocity)?.set(0, 0, 0);
      player.set(PlayerState, { flying: false, grounded: false });
    }
  }
  if (multiplayer.players.length < 2) return;
  for (const platform of PIRATE_LOBBY_PLATFORMS) {
    if (game.worldTemplate === 'fortress' && platform.team !== 'red' && platform.team !== 'blue') continue;
    if (position.y < 8 || Math.abs(position.x - platform.x) > 1.5 || Math.abs(position.z - platform.z) > 1.5) continue;
    if (chooseBattleTeam(platform.team)) choosePirateKit();
    return;
  }
}
