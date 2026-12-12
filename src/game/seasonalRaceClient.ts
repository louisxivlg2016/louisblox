import { create } from 'zustand';
import type { World } from 'koota';
import { Player, PlayerPosition } from './traits';
import { useGameStore } from './store';
import { useMultiplayerStore } from './multiplayerStore';
import { playerIdentity } from './playerIdentity';
import { holidayItems } from './seasonalLocations';
import { SeasonalRace } from './seasonalRaceRules';
import type { SeasonalRaceSnapshot } from './seasonalRaceRules';
import { useSeasonalCoins } from './seasonalCoins';
import { translate } from './language';
const awarded = new Set<string>();
let socket:WebSocket|null=null,solo:SeasonalRace|null=null,lastSync=0;
export const useSeasonalRace=create<{race:SeasonalRaceSnapshot|null}>(()=>({race:null}));
export function setSeasonalSocket(value:WebSocket|null){socket=value;}
export function clearSeasonalRace(){solo=null;useSeasonalRace.setState({race:null});}
function accept(race:SeasonalRaceSnapshot){
 useSeasonalRace.setState({race:{...race,claimed:{...race.claimed},scores:{...race.scores}}});
 if(!race.finished||!race.winners.includes(playerIdentity()))return;
 const key=`louisblox-seasonal-win-${race.id}`;if(awarded.has(key))return;try{if(localStorage.getItem(key))return;localStorage.setItem(key,'true');}catch{}
 awarded.add(key);
 useSeasonalCoins.getState().rewardWin(race.holiday);
 useGameStore.getState().setNotice(translate('Victoire ! +15 pièces de cette fête.', 'You won! +15 holiday coins.', '¡Victoria! +15 monedas de esta fiesta.'));
}
export function receiveSeasonalRace(data:unknown){
 const race=data as SeasonalRaceSnapshot;if(!race||race.type!=='seasonal-race')return false;
 if(!['easter','halloween'].includes(race.holiday)||typeof race.id!=='string'||!Number.isFinite(race.endsAt)||typeof race.finished!=='boolean'||!race.claimed||!race.scores||!race.names||!Array.isArray(race.winners))return true;
 if(useGameStore.getState().gameplayMode===race.holiday)accept(race);return true;
}
export function tickSeasonalRace(){
 const mode=useGameStore.getState().gameplayMode;if(mode!=='easter'&&mode!=='halloween')return;
 if(useMultiplayerStore.getState().enabled){if(!useSeasonalRace.getState().race&&socket?.readyState===1&&Date.now()-lastSync>1000){lastSync=Date.now();socket.send(JSON.stringify({type:'seasonal-state'}));}return;}
 if(!solo||solo.state.holiday!==mode){solo=new SeasonalRace(mode);accept(solo.state);}
 if(solo.tick())accept(solo.state);
}
export function restartSeasonalRace(){
 const mode=useGameStore.getState().gameplayMode;if(mode!=='easter'&&mode!=='halloween'||!useSeasonalRace.getState().race?.finished)return;
 if(useMultiplayerStore.getState().enabled){socket?.send(JSON.stringify({type:'seasonal-restart'}));return;}
 solo=new SeasonalRace(mode);accept(solo.state);
}
export function collectSeasonalItem(world:World){
 const mode=useGameStore.getState().gameplayMode;if(mode!=='easter'&&mode!=='halloween')return false;
 const p=world.queryFirst(Player)?.get(PlayerPosition);if(!p)return false;
 const race=useSeasonalRace.getState().race;
 const target=holidayItems(mode).filter(item=>!race?.claimed[item.id]).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y,p.z-a.z)-Math.hypot(p.x-b.x,p.y-b.y,p.z-b.z))[0];
 if(!target||Math.hypot(p.x-target.x,p.y-target.y,p.z-target.z)>4)return false;
 if(useMultiplayerStore.getState().enabled){if(socket?.readyState===1)socket.send(JSON.stringify({type:'seasonal-claim',id:target.id}));return true;}
 tickSeasonalRace();if(solo?.claim(playerIdentity(),useMultiplayerStore.getState().playerName,target.id,p))accept(solo.state);return true;
}
