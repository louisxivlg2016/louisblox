import { getItemMeta, selectionInfo, storedAnimalIdFromSelection } from '../game/items';
import { companionAnimalName, storedAnimals } from '../game/taming';
import { world } from '../game/world';
import type { GalleryItemId, ItemKind, SelectedKind } from '../game/items';
import { BlockKind } from '../game/voxel';
import { isBed, isCarpet, isGlass, isPainting, isSlab, isSmallTrapdoor, isStair, isThinPlank, isTrafficSign, slabSource, stairSource } from '../game/extraBlocks';
import { drawPainting } from '../game/paintingArt';
import { getVitrailDesign, getVitrailIcon } from '../game/vitrailDesigns';
import { brickTexture, texture } from '../game/textures';
import { isReferenceFood, referenceFoodIcons } from './ReferenceFoodModel';
import redFireUrl from '../../assets/ui/red-fire.png';
import trafficLightUrl from '../../assets/ui/traffic-light.png';
import streetLampUrl from '../../assets/ui/street-lamp.png';
import parisStreetLampUrl from '../../assets/ui/paris-street-lamp.png';
import bedUrl from '../../assets/icons/items/bed.png';
import bedWhiteUrl from '../../assets/icons/items/bed-white.png';
import bedOrangeUrl from '../../assets/icons/items/bed-orange.png';
import bedMagentaUrl from '../../assets/icons/items/bed-magenta.png';
import bedLightBlueUrl from '../../assets/icons/items/bed-light-blue.png';
import bedYellowUrl from '../../assets/icons/items/bed-yellow.png';
import bedLimeUrl from '../../assets/icons/items/bed-lime.png';
import bedPinkUrl from '../../assets/icons/items/bed-pink.png';
import bedGrayUrl from '../../assets/icons/items/bed-gray.png';
import bedLightGrayUrl from '../../assets/icons/items/bed-light-gray.png';
import bedCyanUrl from '../../assets/icons/items/bed-cyan.png';
import bedPurpleUrl from '../../assets/icons/items/bed-purple.png';
import bedBlueUrl from '../../assets/icons/items/bed-blue.png';
import bedBrownUrl from '../../assets/icons/items/bed-brown.png';
import bedGreenUrl from '../../assets/icons/items/bed-green.png';
import bedRedUrl from '../../assets/icons/items/bed-red.png';
import bedBlackUrl from '../../assets/icons/items/bed-black.png';
import signUrl from '../../assets/icons/items/sign.png';

const bedIconUrls = [bedUrl, bedWhiteUrl, bedOrangeUrl, bedMagentaUrl, bedLightBlueUrl, bedYellowUrl, bedLimeUrl, bedPinkUrl, bedGrayUrl, bedLightGrayUrl, bedCyanUrl, bedPurpleUrl, bedBlueUrl, bedBrownUrl, bedGreenUrl, bedRedUrl, bedBlackUrl] as const;
import wheatCropIcon from '../../assets/crop-icons/wheat.png';
import carrotCropIcon from '../../assets/crop-icons/carrot.png';
import cornCropIcon from '../../assets/crop-icons/corn.png';
import tomatoCropIcon from '../../assets/crop-icons/tomato.png';
import extinguisherUrl from '../../son/extincteur.png';
import airplaneIconUrl from '../../assets/icons/vehicle-airplane.png';
import bayonetRifleIconUrl from '../../assets/icons/bayonet-rifle.png';
import raceCarIconUrl from '../../assets/icons/vehicle-race-car.png';
import blueCarIconUrl from '../../assets/icons/vehicle-blue-car.png';
import metroIconUrl from '../../assets/icons/vehicle-metro.png';
import trainIconUrl from '../../assets/icons/vehicle-train.png';
import fireTruckIconUrl from '../../assets/icons/vehicle-fire-truck.png';
import policeCarIconUrl from '../../assets/icons/vehicle-police-car.png';
import { translate } from '../game/language';
import { ITEM_ICON_ASSETS, RADIO_ICON_URL } from '../game/itemIconAssets';

const photoIcons: Partial<Record<ItemKind, string>> = {
  plane: airplaneIconUrl,
  rifle_flintlock: bayonetRifleIconUrl,
  car_red: raceCarIconUrl,
  car_blue: blueCarIconUrl,
  metro: metroIconUrl,
  train: trainIconUrl,
  firetruck: fireTruckIconUrl,
  police_car: policeCarIconUrl,
};

const cropIcons: Partial<Record<BlockKind, string>> = {
  [BlockKind.Wheat]: wheatCropIcon,
  [BlockKind.Carrot]: carrotCropIcon,
  [BlockKind.Corn]: cornCropIcon,
  [BlockKind.Tomato]: tomatoCropIcon,
};
const iconCache = new Map<BlockKind, string>();
const paintingIconCache = new Map<BlockKind, string>();
const trafficSignLabels: Partial<Record<BlockKind, { label: string; className?: string }>> = {
  [BlockKind.StopSign]: { label: 'STOP', className: 'stop' },
  [BlockKind.YieldSign]: { label: translate('CÉDEZ', 'YIELD') },
  [BlockKind.NoEntrySign]: { label: 'INTERDIT', className: 'no-entry' },
  [BlockKind.OneWaySign]: { label: 'UNIQUE' },
  [BlockKind.SpeedLimitSign]: { label: '50', className: 'speed' },
  [BlockKind.PedestrianSign]: { label: translate('PIÉTON', 'WALK') },
  [BlockKind.SchoolSign]: { label: translate('ÉCOLE', 'SCHOOL') },
  [BlockKind.ParkingSign]: { label: 'P', className: 'parking' },
  [BlockKind.DirectionSign]: { label: '➜', className: 'direction' },
  [BlockKind.DangerSign]: { label: '!', className: 'danger' },
  [BlockKind.RoundaboutSign]: { label: '↻' },
  [BlockKind.PrioritySign]: { label: '◆', className: 'priority' },
};

function blockIcon(kind: BlockKind) {
  const cached = iconCache.get(kind);
  if (cached) return cached;
  const brick = kind === BlockKind.BeigeBrick || kind === BlockKind.WhiteBrick || kind === BlockKind.GrayBrick || kind === BlockKind.RedBrick;
  const top = brick ? brickTexture(kind).image : texture(kind, 'top').image;
  const side = brick ? brickTexture(kind).image : texture(kind, 'side').image;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.setTransform(1.5, 0.5, -1.5, 0.5, 32, 4);
  context.drawImage(top, 0, 0);
  context.setTransform(1.5, 0.5, 0, 2, 8, 12);
  context.drawImage(side, 0, 0);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.save();
  context.beginPath();
  context.moveTo(8, 12);
  context.lineTo(32, 20);
  context.lineTo(32, 52);
  context.lineTo(8, 44);
  context.closePath();
  context.clip();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = 'rgba(0, 0, 0, 0.18)';
  context.fillRect(0, 0, 64, 64);
  context.restore();
  context.setTransform(1.5, -0.5, 0, 2, 32, 20);
  context.drawImage(side, 0, 0);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.save();
  context.beginPath();
  context.moveTo(32, 20);
  context.lineTo(56, 12);
  context.lineTo(56, 44);
  context.lineTo(32, 52);
  context.closePath();
  context.clip();
  context.globalCompositeOperation = 'multiply';
  context.fillStyle = 'rgba(0, 0, 0, 0.32)';
  context.fillRect(0, 0, 64, 64);
  context.restore();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.strokeStyle = 'rgba(0, 0, 0, 0.32)';
  context.beginPath();
  context.moveTo(32, 4);
  context.lineTo(56, 12);
  context.lineTo(56, 44);
  context.lineTo(32, 52);
  context.lineTo(8, 44);
  context.lineTo(8, 12);
  context.closePath();
  context.stroke();
  const url = canvas.toDataURL();
  iconCache.set(kind, url);
  return url;
}

function paintingIcon(kind: BlockKind) {
  const cached = paintingIconCache.get(kind);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  drawPainting(canvas.getContext('2d')!, kind);
  const url = canvas.toDataURL();
  paintingIconCache.set(kind, url);
  return url;
}

export function ItemIcon({ kind }: { kind: SelectedKind }) {
  const info = selectionInfo(kind);
  if (kind === 'christmas_gift') return <span className="christmas-gift-icon" aria-label={info.name}>🎁</span>;
  const storedId = storedAnimalIdFromSelection(kind);
  if (storedId) {
    const animal = storedAnimals(world).find((candidate) => candidate.id === storedId);
    const name = animal ? companionAnimalName(animal.kind) : info.name;
    return <span className="stored-animal-icon" title={name}><strong>{name.slice(0, 1)}</strong><small>{name}</small></span>;
  }
  if (typeof kind === 'number' && cropIcons[kind]) return <img className="item-model-icon" src={cropIcons[kind]} alt={info.name} />;
  if (typeof kind === 'number' && isBed(kind)) return <img className="item-model-icon item-photo-icon" src={bedIconUrls[kind - BlockKind.Bed]} alt={info.name} />;
  if (kind === BlockKind.Sign) return <img className="item-model-icon item-photo-icon" src={signUrl} alt={info.name} />;
  if (typeof kind !== 'number' && isReferenceFood(kind as ItemKind | GalleryItemId)) return <img className="item-model-icon" style={kind === 'cake' ? { transform: 'scale(1.25)' } : undefined} src={referenceFoodIcons[kind as keyof typeof referenceFoodIcons]} alt={info.name} />;
  if (kind === BlockKind.Tnt) return <img className="block-swatch block-icon" src={blockIcon(kind)} alt={info.name} />;
  if (kind === BlockKind.Wildfire) return <img className="tnt-icon red-fire-icon" src={redFireUrl} alt="" />;
  if (kind === BlockKind.TrafficLight) return <img className="tnt-icon traffic-light-icon" src={trafficLightUrl} alt="" />;
  if (kind === BlockKind.StreetLamp) return <img className="tnt-icon street-lamp-icon" src={streetLampUrl} alt="" />;
  if (kind === BlockKind.ParisStreetLamp) return <img className="tnt-icon paris-street-lamp-icon" src={parisStreetLampUrl} alt="" />;
  if (kind === BlockKind.Lantern) return <span className="item-icon item-ceiling-lantern" aria-hidden="true"><i /><b /><em /></span>;
  if (kind === BlockKind.ModernCeilingLight) return <span className="item-icon item-modern-ceiling-light" aria-hidden="true"><i /><b /><em /></span>;
  if (kind === BlockKind.Radio) return <img className="item-model-icon item-photo-icon" src={RADIO_ICON_URL} alt={info.name} />;
  if (kind === BlockKind.ParisStreetSign) return <span className="paris-street-sign-icon" aria-hidden="true"><small>4e</small><strong>RUE</strong></span>;
  if (typeof kind === 'number' && isPainting(kind)) return <img className="item-model-icon item-photo-icon" style={{ objectFit: 'contain' }} src={paintingIcon(kind)} alt={info.name} />;
  if (typeof kind === 'number' && isTrafficSign(kind)) {
    const sign = trafficSignLabels[kind];
    return <span className={`traffic-sign-icon ${sign?.className ?? ''}`} style={{ backgroundColor: info.color }}>{sign?.label}</span>;
  }
  if (typeof kind === 'number' && isGlass(kind) && kind !== BlockKind.Glass) return <img className="block-swatch block-icon stained-glass-icon" src={getVitrailIcon(kind)} alt={getVitrailDesign(kind)?.name ?? ''} />;
  if (typeof kind === 'number') {
    if (isSmallTrapdoor(kind)) return <img className="block-swatch block-icon" style={{ transform: 'scale(0.5)' }} src={blockIcon(kind)} alt={info.name} />;
    if (isStair(kind)) {
      const source = stairSource(kind) as BlockKind;
      return <span className="block-swatch stair-block-icon"><img className="stair-icon-lower" src={blockIcon(source)} alt="" /><img className="stair-icon-upper" src={blockIcon(source)} alt="" /></span>;
    }
    if (isCarpet(kind)) return <img className="block-swatch block-icon" style={{ objectFit: 'cover', transform: 'scaleY(0.18)' }} src={blockIcon(kind)} alt={info.name} />;
    if (isThinPlank(kind)) return <img className="block-swatch block-icon" style={{ objectFit: 'cover', transform: 'scaleY(0.12)' }} src={blockIcon(kind)} alt={info.name} />;
    if (isSlab(kind)) {
      const source = slabSource(kind) as BlockKind;
      return <img className="block-swatch block-icon" style={{ objectFit: 'cover', transform: 'scaleY(0.35)' }} src={blockIcon(source)} alt="" />;
    }
    if (kind >= BlockKind.ConcreteWhite && kind <= BlockKind.ConcreteBlack) return <img className="block-swatch block-icon" src={blockIcon(kind)} alt={info.name} />;
    const brick = kind === BlockKind.BeigeBrick || kind === BlockKind.WhiteBrick || kind === BlockKind.GrayBrick || kind === BlockKind.RedBrick;
    return <img className={`block-swatch block-icon${brick ? ' block-icon-smooth' : ''}`} src={blockIcon(kind)} alt="" />;
  }
  const meta = getItemMeta(kind);
  const photoIcon = photoIcons[kind as ItemKind];
  if (photoIcon) return <img className="item-model-icon item-photo-icon" src={photoIcon} alt={info.name} />;
  if (kind === 'extinguisher') return <img className="item-model-icon" style={{ imageRendering: 'pixelated' }} src={extinguisherUrl} alt={info.name} />;
  const modelIcon = ITEM_ICON_ASSETS[kind as ItemKind];
  if (modelIcon) return <img className="item-model-icon item-photo-icon" src={modelIcon} alt={info.name} />;
  if (meta.shape === 'shears') return <span className="item-icon item-shears" style={{ '--item-color': info.color } as React.CSSProperties} aria-hidden="true"><i /><b /><em /></span>;
  if (meta.shape === 'cake') return <span className="item-icon item-cake" style={{ '--item-color': info.color } as React.CSSProperties} aria-hidden="true"><i /><b /><em /></span>;
  if (meta.shape === 'bucket' || meta.shape === 'water_bucket' || meta.shape === 'paint_cleaning_bucket') return <span className={`item-icon item-bucket ${meta.shape === 'water_bucket' ? 'full' : meta.shape === 'paint_cleaning_bucket' ? 'paint-cleaner' : 'empty'}`} aria-hidden="true"><i /><b /><em /></span>;
  const rawShape = meta.shape ?? meta.category;
  const aliases: Record<string, string> = {
    axe: 'pickaxe', hoe: 'pickaxe', spade: 'shovel', spear: 'sword', dagger: 'sword', club: 'sword', mace: 'sword', whip: 'sword', boomerang: 'sword',
    fishing_rod: 'bow', crossbow: 'bow', rpg: 'gun', bowl: 'food', meat: 'food', milk: 'food', cheese: 'food', fish: 'food',
    car: 'vehicle', boat: 'vehicle', hovercraft: 'vehicle', bed: 'saddle', pod: 'saddle', banner: 'saddle',
    spawn_orb: 'gun', spawner: 'gun', catcher: 'gun', ammo: 'gun', bomb: 'gun', ball: 'gun',
    potion: 'potion', splash_potion: 'potion', arrow_potion: 'potion', plant: 'plant', flower: 'plant', seed: 'plant', mushroom: 'plant',
    firecracker: 'firecracker', pebble: 'firecracker', bar: 'mineral', fragment: 'mineral', gem: 'mineral',
  };
  const category = aliases[rawShape] ?? (['sword', 'pickaxe', 'shovel', 'bow', 'gun', 'armor', 'food', 'vehicle', 'saddle'].includes(rawShape) ? rawShape : 'resource');
  return (
    <span className={`item-icon item-${category}`} style={{ '--item-color': info.color } as React.CSSProperties} aria-hidden="true">
      <i /><b /><em />
    </span>
  );
}
