import { expect, test } from 'bun:test';
import { createWorld } from 'koota';
import { Vector3 } from 'three';
import { ruinFireballSystem } from '../src/game/ruinMonsterAttacks';
import { generateChunk, heightAt, terrainBlockAt } from '../src/game/levels';
import { nearestRuinOfType, ruinHauntDetails, weatheredRuinTemplate } from '../src/game/ruins';
import { loadLevel, getBlockIndex, explodeVoxels, snapshotWorldEdits, removeVoxel } from '../src/game/chunks';
import type { WorldSave } from '../src/game/chunks';
import { useGameStore } from '../src/game/store';
import { BlockKind, voxelKey } from '../src/game/voxel';
import type { Voxel } from '../src/game/voxel';
import { Chunk, ChunkData, RuinFireball, RuinFireballPosition, RuinFireballVelocity } from '../src/game/traits';
import { fortressStairRoutes } from '../src/game/pirateFortress';
import { constructionTemplate } from '../src/game/constructionTemplates';
import { moveVoxelCharacter, canOccupyVoxelCharacter } from '../src/game/systems/collisionSystem';
import { writeParisBuilding } from '../src/game/parisArchitecture';
import { writeModernTower } from '../src/game/modernTower';
import { writeModernVilla } from '../src/game/modernVilla';

const seed = 73421;
const neighbors = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

test('mountain cliffs around excavated ruins are closed on all four sides, including chunk seams', () => {
  for (const type of ['fort','church','palace'] as const) {
    const site = nearestRuinOfType(1342,-1146,seed,type), b = ruinHauntDetails(site).bounds;
    const blocks = new Map<string,Voxel>();
    for (let cx=Math.floor((b.minX-1)/16);cx<=Math.floor((b.maxX+1)/16);cx++)
      for (let cz=Math.floor((b.minZ-1)/16);cz<=Math.floor((b.maxZ+1)/16);cz++)
        for(const block of generateChunk(cx,cz,seed).blocks) blocks.set(voxelKey(block.x,block.y,block.z),block);
    let cliffFaces=0;
    for(let x=b.minX-1;x<=b.maxX+1;x++) for(let z=b.minZ-1;z<=b.maxZ+1;z++) {
      if (x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ) {
        expect(blocks.has(voxelKey(x,site.baseY-1,z)), `foundation ${type} ${x},${z}`).toBe(true);
        continue;
      }
      if (x>b.minX-1&&x<b.maxX+1 || z>b.minZ-1&&z<b.maxZ+1) {
        for(let y=site.baseY;y<=heightAt(x,z,seed);y++) {
          expect(blocks.has(voxelKey(x,y,z)), `cliff ${type} ${x},${y},${z}`).toBe(true);cliffFaces++;
        }
      }
    }
    expect(cliffFaces).toBeGreaterThan(20);
  }
});

test('repeated fireball craters under a fortress retain solid walls and floor, including after save/reload', () => {
  useGameStore.setState({ gameplayMode:'creative', worldTemplate:'nature', mode:'menu' });
  const site=nearestRuinOfType(1342,-1146,seed,'fort');
  const save:WorldSave={version:5,generation:0,seed,gameplayMode:'creative',template:'nature',player:{x:site.x,y:site.baseY+2,z:site.z,yaw:0,pitch:0,flying:true},selected:'hand',apples:0,elapsed:0,edits:[]};
  const world=createWorld();
  try {
    loadLevel(world,0,save);
    // Straddle a chunk boundary and break the courtyard, then blast deeper.
    const x=Math.floor(site.x/16)*16, z=site.z+8;
    world.spawn(RuinFireball({owner:'player'}),RuinFireballPosition(new Vector3(x,site.baseY+3,z)),RuinFireballVelocity(new Vector3(0,-20,0)));
    ruinFireballSystem(world,.2);
    expect(world.query(RuinFireball).length).toBe(0);
    expect(getBlockIndex(world).has(voxelKey(x,site.baseY,z))).toBe(false);
    for(let depth=2;depth<9;depth+=2) expect(explodeVoxels(world,x,site.baseY-depth,z,1.35)).toBeGreaterThan(0);
    const check = () => {
      const index=getBlockIndex(world);
      const removed=new Set(snapshotWorldEdits(world).flatMap(([,edits])=>edits.filter(([,e])=>e===null).map(([key])=>key)));
      for(const key of removed) {
        const [x,y,z]=key.split(',').map(Number);
        for(const [dx,dy,dz] of neighbors) {
          const px=x+dx,py=y+dy,pz=z+dz, k=voxelKey(px,py,pz);
          if(py>site.baseY||removed.has(k)||!terrainBlockAt(px,py,pz,seed))continue;
          expect(index.has(k),`missing crater wall ${k}`).toBe(true);
        }
      }
      const rendered=new Set([...world.query(Chunk,ChunkData)].flatMap(e=>e.get(ChunkData)!.blocks.map(b=>voxelKey(b.x,b.y,b.z))));
      for(const key of index.keys())expect(rendered.has(key),`physics-only block ${key}`).toBe(true);
      for(const key of rendered)expect(index.has(key)).toBe(true);
      const p={x,y:site.baseY+1,z};
      for(let tick=0;tick<160;tick++)moveVoxelCharacter(index,p,{x:0,y:-.2,z:0},false);
      expect(p.y).toBeGreaterThan(site.baseY-12);
      expect(p.y).toBeLessThan(site.baseY);
      return index;
    };
    check();
    const edits=snapshotWorldEdits(world);
    loadLevel(world,0,{...save,edits});
    const index=check();
    const p={x,y:site.baseY-10,z};
    // Continue ordinary mining after the blast, without regenerating deleted blocks.
    const block=index.get(voxelKey(p.x,p.y,p.z));
    expect(block).toBeDefined();
    removeVoxel(world,{...p,block:block!,normal:{x:0,y:1,z:0},distance:0},true);
    expect(index.has(voxelKey(p.x,p.y-1,p.z))).toBe(true);
  } finally { world.destroy(); }
});

function walk(blocks:Map<string,Voxel>, route:Array<{x:number;y:number;z:number}>) {
  const position={...route[0],y:route[0].y+.5001};
  expect(canOccupyVoxelCharacter(blocks,position),`start ${JSON.stringify(position)}`).toBe(true);
  for (const target of route.slice(1)) {
    for(let tick=0;tick<180;tick++) {
      const dx=target.x-position.x,dz=target.z-position.z;
      const distance=Math.hypot(dx,dz);
      if(distance<.02&&Math.abs(position.y-(target.y+.5))<.12)break;
      const speed=Math.min(.08,distance);
      moveVoxelCharacter(blocks,position,{x:distance?dx/distance*speed:0,y:-.08,z:distance?dz/distance*speed:0},true);
    }
    expect(Math.hypot(position.x-target.x,position.z-target.z),`blocked before ${JSON.stringify(target)} at ${JSON.stringify(position)}`).toBeLessThan(.05);
    expect(Math.abs(position.y-target.y-.5),`height at ${JSON.stringify(target)}: ${position.y}`).toBeLessThan(.12);
  }
}

test('fortress spiral and rampart stairs can be walked up and down in complete buildings and ruins',()=>{
  for(const blocks of [constructionTemplate('fortress'),weatheredRuinTemplate('fort',seed)]) {
    const index=new Map(blocks.map(b=>[voxelKey(b.x,b.y,b.z),b]));
    for(const route of fortressStairRoutes()) { walk(index,route);walk(index,[...route].reverse()); }
  }
});

test('shared stairs reach every floor in Paris buildings, skyscrapers and villas',()=>{
  for(const [writer,rise,floors,ox,oz] of [[writeParisBuilding,4,5,0,0],[writeModernTower,6,9,0,0],[writeModernVilla,6,1,-4,-5]] as const) {
    const blocks=new Map<string,Voxel>();
    writer((x,y,z,kind,facing)=>blocks.set(voxelKey(x,y,z),{x,y,z,kind,facing}),0,0,0);
    for(let floor=0;floor<floors;floor++) {
      const route=[{x:ox-3,y:floor*rise,z:oz-3},{x:ox-2,y:floor*rise+1,z:oz-3}];
      for(let s=0;s<rise;s++)route.push({x:ox-1,y:floor*rise+s+1,z:oz-3+s});
      // Exit the flight sideways onto the floor; the opening extends ahead.
      route.push({x:ox-2,y:(floor+1)*rise,z:oz+rise-4},{x:ox-3,y:(floor+1)*rise,z:oz+rise-4});
      walk(blocks,route);walk(blocks,[...route].reverse());
    }
  }
});

test('palace stairs remain traversable in all five wings, including weathered ruins',()=>{
  for(const source of [constructionTemplate('palace'),weatheredRuinTemplate('palace',seed)]) {
    const blocks=new Map(source.map(b=>[voxelKey(b.x,b.y,b.z),b]));
    for(const wingX of [-25,-12,0,12,25]) for(let floor=0;floor<2;floor++) {
      const route=[{x:wingX-3,y:6+floor*6,z:-6},{x:wingX-2,y:7+floor*6,z:-6}];
      for(let s=0;s<6;s++) route.push({x:wingX-1,y:7+floor*6+s,z:-6+s});
      route.push({x:wingX-2,y:12+floor*6,z:-1},{x:wingX-3,y:12+floor*6,z:-1});
      walk(blocks,route);walk(blocks,[...route].reverse());
    }
  }
});
