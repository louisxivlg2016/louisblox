import { BlockKind } from './voxel';
import { getItemMeta, selectionInfo } from './items';
import type { SelectedKind } from './items';
import { GALLERY_ITEM_MAP, isGalleryItem } from './galleryCatalog';
import { isCarpet, isGlass, isPainting, isSlab, isStair, isThinPlank, isTrafficSign, slabSource, stairSource } from './extraBlocks';
import { changeInventory, inventoryCount } from './inventory';
import { useGameStore } from './store';
import { translate } from './language';

export type Recipe = {
  output: SelectedKind;
  count: number;
  ingredients: Array<{ kind: SelectedKind; count: number }>;
};

const recipe = (output: SelectedKind, count: number, ingredients: Array<[SelectedKind, number]>): Recipe => ({
  output,
  count,
  ingredients: ingredients.map(([kind, amount]) => ({ kind, count: amount })),
});

function materialFor(name: string): BlockKind {
  const value = name.toLowerCase();
  if (value.includes('diamond') || value.includes('moonstone') || value.includes('lunite')) return BlockKind.DiamondOre;
  if (value.includes('gold')) return BlockKind.GoldOre;
  if (value.includes('iron') || value.includes('steel') || value.includes('knight') || value.includes('military')) return BlockKind.IronOre;
  if (value.includes('stone')) return BlockKind.Stone;
  return BlockKind.Wood;
}

function blockRecipe(kind: BlockKind): Recipe | null {
  if (kind === BlockKind.OakLog) return recipe(kind, 1, [[BlockKind.Wood, 1]]);
  if (isCarpet(kind)) {
    const concrete = (BlockKind.ConcreteWhite + kind - BlockKind.CarpetWhite) as BlockKind;
    return recipe(kind, 3, [['wool', 2], [concrete, 1]]);
  }
  if (isStair(kind)) return recipe(kind, 4, [[stairSource(kind) as BlockKind, 1]]);
  if (isSlab(kind)) return recipe(kind, 6, [[slabSource(kind) as BlockKind, 1]]);
  if (isThinPlank(kind)) {
    if (kind === BlockKind.ThinPlanksOak) return recipe(kind, 6, [[BlockKind.OakPlanks, 1]]);
    const concrete = (BlockKind.ConcreteWhite + kind - BlockKind.ThinPlanksWhite) as BlockKind;
    return recipe(kind, 6, [[BlockKind.OakPlanks, 1], [concrete, 1]]);
  }
  if (kind === BlockKind.OakPlanks || kind === BlockKind.PinePlanks || kind === BlockKind.AutumnPlanks) return recipe(kind, 4, [[BlockKind.Wood, 1]]);
  if (kind >= BlockKind.DoorWhite && kind <= BlockKind.DoorBlack) return recipe(kind, 1, [[BlockKind.OakPlanks, 4]]);
  if (kind >= BlockKind.TrapdoorWhite && kind <= BlockKind.TrapdoorBlack) return recipe(kind, 1, [[BlockKind.OakPlanks, 3]]);
  if (kind >= BlockKind.TrapdoorIron && kind <= BlockKind.TrapdoorCopper) {
    const material = kind === BlockKind.TrapdoorGold ? BlockKind.GoldOre : BlockKind.IronOre;
    return recipe(kind, 1, [[material, 2]]);
  }
  if (kind >= BlockKind.Bed && kind <= BlockKind.BedBlack) return recipe(kind, 1, [[BlockKind.OakPlanks, 4], ['wool', 3]]);
  if (kind >= BlockKind.BeigeBrick && kind <= BlockKind.GrayBrick) return recipe(kind, 1, [[BlockKind.Stone, 3]]);
  if (kind === BlockKind.RedBrick) return recipe(kind, 1, [[BlockKind.Stone, 3], [BlockKind.ConcreteRed, 1]]);
  if (kind >= BlockKind.ConcreteWhite && kind <= BlockKind.ConcreteBlack) return recipe(kind, 1, [[BlockKind.Stone, 2], [BlockKind.Sand, 1]]);
  if (isGlass(kind)) {
    if (kind === BlockKind.Glass) return recipe(kind, 1, [[BlockKind.Sand, 2], [BlockKind.CoalOre, 1]]);
    const concrete = (BlockKind.ConcreteWhite + kind - BlockKind.GlassWhite) as BlockKind;
    return recipe(kind, 2, [[BlockKind.Glass, 1], [concrete, 1]]);
  }
  if (kind === BlockKind.ProtectionBlock) return recipe(kind, 1, [[BlockKind.Stone, 8], [BlockKind.IronOre, 2], [BlockKind.GoldOre, 1]]);
  if (kind === BlockKind.Chest) return recipe(kind, 1, [[BlockKind.OakPlanks, 6], [BlockKind.IronOre, 1]]);
  if (kind === BlockKind.Furnace) return recipe(kind, 1, [[BlockKind.Stone, 12]]);
  if (kind === BlockKind.Sign) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['stick', 1]]);
  if (kind === BlockKind.ParisStreetSign) return recipe(kind, 1, [[BlockKind.IronOre, 2], [BlockKind.ConcreteBlue, 1], ['stick', 1]]);
  if (isTrafficSign(kind)) return recipe(kind, 1, [[BlockKind.OakPlanks, 1], [BlockKind.IronOre, 1], ['stick', 1]]);
  if (kind === BlockKind.TrafficLight) return recipe(kind, 1, [[BlockKind.IronOre, 3], ['circuit', 1], [BlockKind.GlassRed, 1], [BlockKind.GlassYellow, 1], [BlockKind.ConcreteLime, 1]]);
  if (isPainting(kind)) {
    if (kind === BlockKind.PaintingCustom) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 2]]);
    if (kind === BlockKind.DrawingPainting) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 2], [BlockKind.CoalOre, 1]]);
    if (kind === BlockKind.PaintingCastle) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.ConcreteLightBlue, 1]]);
    if (kind === BlockKind.PaintingSunset) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.ConcreteOrange, 1]]);
    if (kind === BlockKind.PaintingKing) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.GoldOre, 1]]);
    if (kind === BlockKind.PaintingCat) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.ConcretePink, 1]]);
    if (kind === BlockKind.PaintingForest) return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.Leaves, 2]]);
    return recipe(kind, 1, [[BlockKind.OakPlanks, 2], ['wool', 1], [BlockKind.ConcretePurple, 1], [BlockKind.ConcreteMagenta, 1]]);
  }
  if (kind === BlockKind.Ladder) return recipe(kind, 2, [['stick', 3]]);
  if (kind === BlockKind.Rail) return recipe(kind, 4, [[BlockKind.IronOre, 3], ['stick', 2]]);
  if (kind === BlockKind.Candle) return recipe(kind, 1, [[BlockKind.CoalOre, 1], ['stick', 1]]);
  if (kind === BlockKind.Lantern) return recipe(kind, 1, [[BlockKind.IronOre, 3], [BlockKind.Candle, 1]]);
  if (kind === BlockKind.ModernCeilingLight) return recipe(kind, 1, [[BlockKind.IronOre, 3], [BlockKind.Glass, 2], ['circuit', 1]]);
  if (kind === BlockKind.Radio) return recipe(kind, 1, [[BlockKind.IronOre, 4], [BlockKind.OakPlanks, 3], ['circuit', 1]]);
  if (kind === BlockKind.Tnt) return recipe(kind, 1, [[BlockKind.CoalOre, 4], [BlockKind.Sand, 4]]);
  if (kind === BlockKind.Campfire) return recipe(kind, 1, [[BlockKind.Wood, 3], [BlockKind.CoalOre, 2]]);
  if (kind === BlockKind.Wildfire) return recipe(kind, 1, [[BlockKind.CoalOre, 3], [BlockKind.Wood, 2]]);
  if (kind >= BlockKind.Corn && kind <= BlockKind.Watermelon) return recipe(kind, 1, [[BlockKind.Wheat, 1]]);
  return null;
}

export function recipeFor(kind: SelectedKind): Recipe | null {
  if (typeof kind === 'number') return blockRecipe(kind);
  if (kind === 'hand') return null;
  if (kind === 'bucket' || kind === 'empty_bucket') return recipe(kind, 1, [[BlockKind.IronOre, 4]]);
  if (kind === 'paint_cleaning_bucket') return recipe(kind, 1, [['bucket', 1], ['wool', 2]]);
  if (kind === 'shears') return recipe(kind, 1, [[BlockKind.IronOre, 3]]);
  if (kind === 'rubber') return recipe(kind, 2, [[BlockKind.JungleLeaves, 3], [BlockKind.CoalOre, 1]]);
  if (kind === 'circuit') return recipe(kind, 1, [[BlockKind.GoldOre, 2], [BlockKind.IronOre, 2], [BlockKind.CoalOre, 1]]);
  if (kind === 'engine') return recipe(kind, 1, [[BlockKind.IronOre, 8], ['circuit', 2], [BlockKind.CoalOre, 2]]);
  if (kind === 'wheel') return recipe(kind, 1, [['rubber', 3], [BlockKind.IronOre, 2]]);
  if (kind === 'battery') return recipe(kind, 1, [[BlockKind.GoldOre, 2], [BlockKind.IronOre, 2], ['circuit', 1]]);
  if (kind === 'stick') return recipe('stick', 4, [[BlockKind.OakPlanks, 2]]);
  if (kind === 'bread') return recipe('bread', 1, [[BlockKind.Wheat, 4]]);
  if (kind === 'cake') return recipe('cake', 1, [['bread', 2], [BlockKind.Wheat, 2], ['milk', 1]]);
  const meta = getItemMeta(kind);
  const shape = meta.shape ?? meta.category;
  const material = materialFor(meta.name);
  if (isGalleryItem(kind)) {
    const category = GALLERY_ITEM_MAP[kind].category;
    if (category === 'Mob Spawn Orbs') return recipe(kind, 1, [[BlockKind.DiamondOre, 3], [BlockKind.Leaves, 4]]);
    if (category === 'Mob Spawners') return recipe(kind, 1, [[BlockKind.Stone, 8], [BlockKind.IronOre, 4], [BlockKind.DiamondOre, 3]]);
    if (category === 'RPGs and Explosives') return recipe(kind, 1, [[BlockKind.IronOre, 8], [BlockKind.DiamondOre, 2], [BlockKind.Wood, 4]]);
    if (category === 'Bedwars Lucky Items' || category === 'Paintball Items') return recipe(kind, 1, [[BlockKind.IronOre, 6], [BlockKind.GoldOre, 2], [BlockKind.OakPlanks, 4]]);
  }
  if (meta.category === 'sword') return recipe(kind, 1, [[material, 3], ['stick', 2]]);
  if (meta.category === 'pickaxe') return recipe(kind, 1, [[material, 4], ['stick', 3]]);
  if (meta.category === 'shovel') return recipe(kind, 1, [[material, 2], ['stick', 2]]);
  if (meta.category === 'armor') return recipe(kind, 1, [[material, 6]]);
  if (meta.category === 'bow') return recipe(kind, 1, [['stick', 4], ['wool', 2]]);
  if (kind === 'rifle_auto') return recipe(kind, 1, [[BlockKind.IronOre, 8], ['circuit', 1], [BlockKind.Wood, 2]]);
  if (meta.category === 'gun') return recipe(kind, 1, [[BlockKind.IronOre, 4], ['circuit', 1], [BlockKind.Wood, 1]]);
  if (kind === 'parachute') return recipe(kind, 1, [['wool', 6], ['stick', 3]]);
  if (meta.category === 'saddle') return recipe(kind, 1, [['wool', 4], [BlockKind.IronOre, 2], ['stick', 1]]);
  if (meta.category === 'vehicle') {
    if (kind === 'boat' || shape === 'boat') return recipe(kind, 1, [[BlockKind.OakPlanks, 8], ['stick', 2]]);
    if (kind === 'plane') return recipe(kind, 1, [['engine', 3], ['wheel', 4], ['battery', 2], [BlockKind.IronOre, 20], [BlockKind.Glass, 6], ['rubber', 4]]);
    if (kind === 'train' || kind === 'metro') return recipe(kind, 1, [['engine', 3], ['wheel', 6], ['battery', 2], [BlockKind.IronOre, 24], [BlockKind.Rail, 16]]);
    if (shape === 'hovercraft') return recipe(kind, 1, [['engine', 2], ['rubber', 6], [BlockKind.IronOre, 8], [BlockKind.OakPlanks, 6]]);
    if (kind === 'carriage') return recipe(kind, 1, [['wheel', 4], [BlockKind.OakPlanks, 10], [BlockKind.IronOre, 4]]);
    if (kind === 'cannon') return recipe(kind, 1, [['wheel', 2], [BlockKind.IronOre, 12], [BlockKind.OakPlanks, 6], [BlockKind.CoalOre, 2]]);
    return recipe(kind, 1, [['engine', 2], ['wheel', 4], ['battery', 2], [BlockKind.IronOre, 14], [BlockKind.Glass, 4], ['rubber', 4]]);
  }
  if (!isGalleryItem(kind)) return null;
  if (shape === 'hoe') return recipe(kind, 1, [[material, 3], ['stick', 2]]);
  if (shape === 'shears') return recipe(kind, 1, [[BlockKind.IronOre, 3]]);
  if (shape === 'fishing_rod') return recipe(kind, 1, [['stick', 4], ['wool', 2]]);
  if (shape === 'compass') return recipe(kind, 1, [[BlockKind.IronOre, 3], [BlockKind.DiamondOre, 1]]);
  if (shape === 'clock') return recipe(kind, 1, [[BlockKind.GoldOre, 3], [BlockKind.IronOre, 1]]);
  if (shape === 'map') return recipe(kind, 1, [[BlockKind.Wheat, 3], [BlockKind.Leaves, 2], ['stick', 1]]);
  if (shape === 'book') return recipe(kind, 1, [[BlockKind.Wheat, 4], [BlockKind.Leaves, 2], ['stick', 1]]);
  if (shape === 'bone_meal') return recipe(kind, 1, [[BlockKind.Leaves, 3]]);
  if (shape === 'updraft') return recipe(kind, 1, [[BlockKind.DiamondOre, 1], [BlockKind.Leaves, 3]]);
  if (shape === 'snowdash') return recipe(kind, 1, [[BlockKind.Snow, 3]]);
  if (shape === 'hang_glider') return recipe(kind, 1, [['wool', 4], ['stick', 3]]);
  if (shape === 'plant' || shape === 'flower' || shape === 'mushroom') return recipe(kind, 1, [[BlockKind.Leaves, 1]]);
  if (shape === 'seed') return recipe(kind, 1, [[BlockKind.Wheat, 1]]);
  if (shape === 'bowl') return recipe(kind, 1, [[BlockKind.Wheat, 2]]);
  if (shape === 'potion') return recipe(kind, 1, [[BlockKind.Glass, 1], [BlockKind.Leaves, 2], [BlockKind.CoalOre, 1]]);
  if (shape === 'splash_potion') return recipe(kind, 1, [[BlockKind.Glass, 1], [BlockKind.Leaves, 2], [BlockKind.CoalOre, 2]]);
  if (shape === 'arrow_potion') return recipe(kind, 1, [[BlockKind.Glass, 1], [BlockKind.Leaves, 2], ['stick', 1]]);
  if (shape === 'firecracker' || shape === 'bomb') return recipe(kind, 1, [[BlockKind.CoalOre, 3], [BlockKind.Sand, 3]]);
  if (shape === 'pebble' || shape === 'ball') return recipe(kind, 1, [[shape === 'ball' ? BlockKind.Snow : BlockKind.Stone, 1]]);
  if (shape === 'arrow') return recipe(kind, 1, [['stick', 1], [BlockKind.Stone, 1], [BlockKind.Leaves, 1]]);
  if (shape === 'ammo') return recipe(kind, 1, [[BlockKind.IronOre, 2], [BlockKind.CoalOre, 1]]);
  if (shape === 'bed') return recipe(kind, 1, [[BlockKind.OakPlanks, 4], ['wool', 3]]);
  if (shape === 'pod') return recipe(kind, 1, [['wool', 3]]);
  if (shape === 'banner' || shape === 'arrow_sign') return recipe(kind, 1, [[BlockKind.OakPlanks, 3], ['stick', 1]]);
  if (shape === 'spawn_orb') return recipe(kind, 1, [[BlockKind.DiamondOre, 1], [BlockKind.Leaves, 2]]);
  if (shape === 'spawner') return recipe(kind, 1, [[BlockKind.Stone, 4], [BlockKind.DiamondOre, 1]]);
  if (shape === 'catcher') return recipe(kind, 1, [[BlockKind.IronOre, 2], ['wool', 2]]);
  if (shape === 'ice_bridge') return recipe(kind, 1, [[BlockKind.Ice, 3]]);
  if (shape === 'tower') return recipe(kind, 1, [[BlockKind.Stone, 4]]);
  if (shape === 'balloon') return recipe(kind, 1, [['wool', 3], ['stick', 2]]);
  if (shape === 'stick') return recipe(kind, 1, [[BlockKind.Wood, 1]]);
  return null;
}

export function craftRecipe(kind: SelectedKind) {
  const selected = recipeFor(kind);
  if (!selected) return false;
  const store = useGameStore.getState();
  const missing = selected.ingredients.filter((ingredient) => inventoryCount(ingredient.kind, store) < ingredient.count);
  if (missing.length > 0) {
    store.setNotice(`Il manque : ${missing.map((ingredient) => `${ingredient.count} ${selectionInfo(ingredient.kind).name}`).join(', ')}.`);
    return false;
  }
  for (const ingredient of selected.ingredients) changeInventory(ingredient.kind, -ingredient.count);
  changeInventory(selected.output, selected.count);
  store.setNotice(translate(`${selectionInfo(selected.output).name} fabriqué.`, `${selectionInfo(selected.output).name} crafted.`));
  return true;
}
