import { BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';
import type { GeneratedChunk } from './levels';

export const EASTER_SPAWN = {x:0,y:8.51,z:27};
let village: Map<string,Voxel[]> | undefined;
function buildVillage() {
 const blocks=new Map<string,Voxel>();
 const put=(x:number,y:number,z:number,kind:BlockKind,facing?:Voxel['facing'])=>blocks.set(voxelKey(x,y,z),{x,y,z,kind,facing});
 for(let x=-63;x<=63;x++)for(let z=-63;z<=63;z++){
  put(x,6,z,BlockKind.Stone);put(x,7,z,BlockKind.Dirt);
  const road=Math.abs(x)<=3||Math.abs(z)<=3||Math.abs(z-27)<=2;
  put(x,8,z,road?BlockKind.GrayBrick:BlockKind.Grass);
  if(Math.abs(x)===63||Math.abs(z)===63){for(let y=9;y<=16;y++)put(x,y,z,y===16?BlockKind.SlabBeigeBrick:BlockKind.BeigeBrick);if((x+z)%5===0)put(x,17,z,BlockKind.Leaves);}
 }
 for(const cx of [-32,32])for(const cz of [-38,-4,38]){
  for(let x=-7;x<=7;x++)for(let z=-6;z<=6;z++){
   put(cx+x,8,cz+z,BlockKind.OakPlanks);
   if(Math.abs(x)!==7&&Math.abs(z)!==6)continue;
   for(let y=9;y<=15;y++){
    const door=z===6&&x===0&&y<=11;if(door)continue;
    const timber=Math.abs(x)===7&&Math.abs(z)===6||y===12||y===15||x%4===0;
    const window=!timber&&y>=10&&y<=11;
    put(cx+x,y,cz+z,timber?BlockKind.Wood:window?BlockKind.GlassLightBlue:BlockKind.BeigeBrick);
   }
  }
  put(cx,9,cz+6,BlockKind.DoorBrown,'north');
  for(let x=-8;x<=8;x++)for(let z=-7;z<=7;z++)put(cx+x,16+Math.floor((8-Math.abs(x))*.65),cz+z,BlockKind.OakPlanks);
  for(let x=-8;x<=8;x++)for(const z of [-6,6])for(let y=16;y<16+Math.floor((8-Math.abs(x))*.65);y++)put(cx+x,y,cz+z,BlockKind.BeigeBrick);
  for(const side of [-1,1]){put(cx+side*3,9,cz+7,BlockKind.Leaves);put(cx+side*3,10,cz+7,BlockKind.Corn);put(cx+side*6,11,cz+7,BlockKind.Lantern);}
  put(cx-5,9,cz-4,BlockKind.Chest);put(cx+4,9,cz-4,BlockKind.StairOak,'south');
 }
 for(const [x,z] of [[-49,-32],[48,-14],[-16,-49],[17,-38],[-48,17],[49,31],[-14,44],[16,51]]){
  for(let y=9;y<=13;y++)put(x,y,z,BlockKind.Wood);
  for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)for(let dy=0;dy<=2;dy++)if(Math.abs(dx)+Math.abs(dz)+dy<6)put(x+dx,13+dy,z+dz,BlockKind.Leaves);
 }
 // Hedges, raised flower beds and a covered well hide eggs without trapping them.
 for(const x of [-16,16])for(let z=10;z<=22;z++)if(z!==17&&z!==18)put(x,9,z,BlockKind.Leaves);
 for(const z of [-49,49])for(let x=-12;x<=12;x++)if(Math.abs(x)>4)put(x,9,z,BlockKind.Leaves);
 for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){
  if(Math.max(Math.abs(dx),Math.abs(dz))===2)put(dx,9,dz,BlockKind.GrayBrick);
  else put(dx,8,dz,BlockKind.CalmWater);
  put(dx,13,dz,BlockKind.OakPlanks);
 }
 for(const x of [-2,2])for(let y=10;y<=12;y++)put(x,y,0,BlockKind.Wood);
 const chunks=new Map<string,Voxel[]>();for(const b of blocks.values()){const key=`${Math.floor(b.x/16)},${Math.floor(b.z/16)}`;if(!chunks.has(key))chunks.set(key,[]);chunks.get(key)!.push(b);}return chunks;
}
export function generateEasterChunk(cx:number,cz:number):GeneratedChunk {
 village??=buildVillage();return {blocks:(village.get(`${cx},${cz}`)??[]).map(b=>({...b})),water:[]};
}
