import { holidayItems } from './seasonalLocations';
import type { RaceHoliday } from './seasonalLocations';
export type SeasonalRaceSnapshot = {type:'seasonal-race';holiday:RaceHoliday;id:string;endsAt:number;finished:boolean;claimed:Record<string,string>;scores:Record<string,number>;names:Record<string,string>;winners:string[]};
export class SeasonalRace {
 state:SeasonalRaceSnapshot;
 constructor(holiday:RaceHoliday,now=Date.now()) {this.state={type:'seasonal-race',holiday,id:crypto.randomUUID(),endsAt:now+180000,finished:false,claimed:{},scores:{},names:{},winners:[]};}
 tick(now=Date.now()) {if(this.state.finished||now<this.state.endsAt&&Object.keys(this.state.claimed).length<holidayItems(this.state.holiday).length)return false;this.state.finished=true;const best=Math.max(0,...Object.values(this.state.scores));this.state.winners=best>0?Object.keys(this.state.scores).filter(id=>this.state.scores[id]===best):[];return true;}
 claim(playerId:string,name:string,id:string,position:{x:number;y:number;z:number},now=Date.now()) {
  this.tick(now);const target=holidayItems(this.state.holiday).find(item=>item.id===id);
  if(this.state.finished||!target||Object.hasOwn(this.state.claimed,id)||![position.x,position.y,position.z].every(Number.isFinite)||Math.hypot(position.x-target.x,position.y-target.y,position.z-target.z)>4)return false;
  this.state.claimed[id]=playerId;this.state.scores[playerId]=(this.state.scores[playerId]??0)+1;this.state.names[playerId]=name.slice(0,24);this.tick(now);return true;
 }
}
