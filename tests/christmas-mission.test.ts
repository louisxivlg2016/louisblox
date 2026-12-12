import { expect, test } from 'bun:test';
import { beginChristmasIntro, startChristmasDelivery, tickChristmasDelivery, useChristmasDeliveryStore, christmasHouseId } from '../src/game/christmasDelivery';
import { useGameStore } from '../src/game/store';
import { useSeasonalCoins } from '../src/game/seasonalCoins';
import { generateChristmasChunk } from '../src/game/christmas';
import { BlockKind, voxelKey } from '../src/game/voxel';

test('Christmas gifts are ready before the clock starts; deliveries consume one gift and reward only once', () => {
  beginChristmasIntro();
  expect(useGameStore.getState().hotbarSlots[0]).toBe('christmas_gift');
  expect(useGameStore.getState().itemCounts.christmas_gift).toBe(10);
  const state=useChristmasDeliveryStore;
  expect(state.getState().deadline).toBeNull();
  tickChristmasDelivery(Date.now()+600000);
  expect(state.getState().remainingSeconds).toBe(300);
  state.getState().recordDelivery(christmasHouseId(0));
  expect(state.getState().delivered.length).toBe(0);
  startChristmasDelivery();
  const before=useSeasonalCoins.getState().balances.christmas;
  for(let i=0;i<10;i++) {state.getState().recordDelivery(christmasHouseId(i));state.getState().recordDelivery(christmasHouseId(i));}
  expect(state.getState().status).toBe('won');
  expect(useGameStore.getState().itemCounts.christmas_gift).toBe(0);
  expect(useSeasonalCoins.getState().balances.christmas).toBe(before+15);
  state.getState().recordDelivery(christmasHouseId(0));
  expect(useSeasonalCoins.getState().balances.christmas).toBe(before+15);
});

test('time limit prevents late deliveries and restarting restores the 10 gifts', () => {
  beginChristmasIntro(); startChristmasDelivery(1000);
  tickChristmasDelivery(301000);
  expect(useChristmasDeliveryStore.getState().status).toBe('lost');
  expect(useChristmasDeliveryStore.getState().remainingSeconds).toBe(0);
  useChristmasDeliveryStore.getState().recordDelivery(christmasHouseId(0));
  expect(useChristmasDeliveryStore.getState().delivered.length).toBe(0);
  beginChristmasIntro();
  expect(useChristmasDeliveryStore.getState().status).toBe('ready');
  expect(useGameStore.getState().itemCounts.christmas_gift).toBe(10);
});

test('hill path and village gate have continuous ground and standing headroom', () => {
  const blocks=new Map();
  for(let cx=-1;cx<=1;cx++)for(let cz=3;cz<=5;cz++)for(const b of generateChristmasChunk(cx,cz).blocks)blocks.set(voxelKey(b.x,b.y,b.z),b);
  const route:Array<[number,number]>=[[0,84],[0,85],[0,86]];
  for(let x=1;x<=14;x++)route.push([x,86]);
  for(let z=85;z>=65;z--)route.push([14,z]);
  for(let x=13;x>=0;x--)route.push([x,65]);
  for(let z=64;z>=60;z--)route.push([0,z]);
  let previous=19;
  for(const [x,z] of route){
    let floor=-1;
    for(let y=7;y<=Math.min(20,previous+1);y++)if(blocks.has(voxelKey(x,y,z)))floor=y;
    expect(floor).toBeGreaterThanOrEqual(7);
    expect(Math.abs(floor-previous)).toBeLessThanOrEqual(1);
    expect(blocks.has(voxelKey(x,floor+1,z))).toBe(false);
    expect(blocks.has(voxelKey(x,floor+2,z))).toBe(false);
    previous=floor;
  }
  const tree=[];for(let cx=-1;cx<=0;cx++)for(let cz=-1;cz<=0;cz++)tree.push(...generateChristmasChunk(cx,cz).blocks.filter(b=>Math.abs(b.x)<=6&&Math.abs(b.z)<=6&&b.y>=10));
  expect(tree.some(b=>b.kind===BlockKind.PineLeaves)).toBe(true);
  expect(tree.some(b=>b.kind===BlockKind.Snow)).toBe(false);
});
