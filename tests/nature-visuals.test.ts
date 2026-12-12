import { expect, test } from 'bun:test';
import { createWorld } from 'koota';
import { BlockKind, voxelKey } from '../src/game/voxel';
import { oakCrown } from '../src/game/oakTree';
import { weatheredRuinTemplate } from '../src/game/ruins';
import { constructionTemplate } from '../src/game/constructionTemplates';
import { addVoxel, getBlockIndex, loadLevel } from '../src/game/chunks';
import { waterSystem } from '../src/game/systems/waterSystem';
import { useGameStore } from '../src/game/store';
import { dropBlock } from '../src/game/droppedItems';
import { DroppedItem } from '../src/game/traits';

test('oak crown has three narrowing solid tiers and leaves its trunk intact', () => {
  const blocks: Array<{ x: number; y: number; z: number; kind: number }> = [];
  oakCrown(0, 4, 0, (x, y, z, kind) => blocks.push({ x, y, z, kind }));
  expect(blocks.filter(b => b.y === 4).length).toBe(24);
  expect(blocks.filter(b => b.y === 5).length).toBe(9);
  expect(blocks.filter(b => b.y === 6).length).toBe(4);
  expect(blocks.some(b => b.x === 0 && b.z === 0 && b.y === 4)).toBe(false);
});

test('natural ruins keep their identity, have supported vines and deterministic damage without altering building templates', () => {
  for (const type of ['church', 'palace', 'fort'] as const) {
    const original = constructionTemplate(type === 'fort' ? 'fortress' : type);
    const before = JSON.stringify(original);
    const ruined = weatheredRuinTemplate(type, 73421);
    const masonry = ruined.filter(b => b.kind !== BlockKind.JungleVine);
    expect(masonry.length).toBeLessThan(original.length * .99);
    expect(masonry.length).toBeGreaterThan(original.length * .5);
    expect(JSON.stringify(original)).toBe(before);
    expect(weatheredRuinTemplate(type, 73421)).toEqual(ruined);
    const index = new Set(masonry.map(b => voxelKey(b.x, b.y, b.z)));
    const vines = ruined.filter(b => b.kind === BlockKind.JungleVine);
    expect(vines.length).toBeGreaterThan(0);
    for (const b of vines) expect([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz]) => index.has(voxelKey(b.x + dx, b.y, b.z + dz)))).toBe(true);
  }
});

test('calm water remains confined even beside air; oak logs still supply crafting wood', () => {
  useGameStore.setState({ gameplayMode: 'creative', worldTemplate: 'nature', mode: 'menu' });
  const world = createWorld(); loadLevel(world);
  try {
    addVoxel(world, 0, 90, 0, BlockKind.CalmWater);
    const blocks = getBlockIndex(world);
    const size = blocks.size;
    for (let tick = 0; tick < 40; tick++) waterSystem(world, .36);
    expect(blocks.size).toBe(size);
    expect(blocks.has(voxelKey(0, 89, 0))).toBe(false);
    expect(blocks.get(voxelKey(0, 90, 0))?.kind).toBe(BlockKind.CalmWater);
    dropBlock(world, { x: 0, y: 90, z: 0, kind: BlockKind.OakLog });
    expect(world.queryFirst(DroppedItem)?.get(DroppedItem)?.kind).toBe(BlockKind.Wood);
  } finally { world.destroy(); }
});
