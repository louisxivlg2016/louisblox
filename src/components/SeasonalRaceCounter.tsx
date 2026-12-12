import { useEffect, useState } from 'react';
import { useSeasonalRace, restartSeasonalRace } from '../game/seasonalRaceClient';
import { playerIdentity } from '../game/playerIdentity';
import { translate } from '../game/language';
import { useGameStore } from '../game/store';
export function SeasonalRaceCounter(){
 const race=useSeasonalRace(state=>state.race),mode=useGameStore(state=>state.gameplayMode);
 const [now,setNow]=useState(Date.now());useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
 const seconds=Math.max(0,Math.min(180,Math.ceil(((race?.endsAt??now)-now)/1000))),score=race?.scores[playerIdentity()]??0;
 const label=mode==='easter'?translate('Œufs','Eggs','Huevos'):translate('Bonbons','Candy','Caramelos');
 const leaders=Object.entries(race?.scores??{}).sort((a,b)=>b[1]-a[1]).slice(0,5);
 return <section className="seasonal-race-counter" aria-label={translate('Classement de la fête','Holiday scoreboard','Clasificación de la fiesta')}>
  <strong>{label} : {score} · {race?.finished?translate('Terminé','Finished','Terminado'):`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`}</strong>
  <small>{translate('Approche-toi puis touche Interagir / E.','Get close, then tap Interact / E.','Acércate y pulsa Interactuar / E.')}</small>
  {leaders.map(([id,n])=><span key={id}>{race?.names[id]??id.slice(0,8)} : {n}</span>)}
  {race?.finished&&<><strong>{race.winners.includes(playerIdentity())?translate('Victoire ! +15 pièces','You won! +15 coins','¡Victoria! +15 monedas'):translate('Manche terminée','Round finished','Ronda terminada')}</strong><button onClick={restartSeasonalRace}>{translate('Nouvelle manche','New round','Nueva ronda')}</button></>}
 </section>;
}
