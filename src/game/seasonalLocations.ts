export const HALLOWEEN_CANDY_HOUSES = [
  [-44, -54], [-22, -54], [22, -54], [44, -54], [-38, -14], [38, -14], [-54, 8], [54, 8], [-22, 38], [22, 38],
] as const;
export const EASTER_EGGS = [
  [-34,9,-45],[-22,9,-35],[29,9,-42],[37,9,-30],[-45,9,-7],[-31,9,1],[35,9,-3],[47,9,6],
  [-28,9,35],[-37,9,42],[28,9,34],[37,9,45],[-9,9,-46],[11,9,-51],[-52,9,27],[52,9,-28],
  [-5,9,5],[9,9,-7],[-16,9,18],[18,9,18],[-48,9,-45],[49,9,45],[-9,9,52],[12,9,43],
] as const;
export type RaceHoliday = 'easter' | 'halloween';
export function holidayItems(mode: RaceHoliday) {
  return mode === 'easter' ? EASTER_EGGS.map(([x,y,z],i)=>({id:`egg-${i+1}`,x,y,z})) : HALLOWEEN_CANDY_HOUSES.map(([x,z],i)=>({id:`candy-${i+1}`,x,y:8.51,z:z+6}));
}
