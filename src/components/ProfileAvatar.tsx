import bunnyPortrait from '../../assets/avatars/profile-easter/bunny.png';
import farmerPortrait from '../../assets/avatars/profile-easter/farmer.png';
import eggPortrait from '../../assets/avatars/profile-easter/egg-costume.png';
import { useEasterStore } from '../game/easterRewards';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAvatarStore } from '../game/avatar';
import type { ProfileAvatarKind } from '../game/avatar';
import type { CharacterAppearance } from '../game/appearance';
import type { CharacterKind } from '../game/characterStore';
import type { OutfitKind, WigSelection } from '../game/outfits';
import { isProfileAvatarAvailable } from '../game/profileAvailability';
import { useArenaStore } from '../game/arenaProgress';
import { useChristmasStore } from '../game/christmasRewards';
import { useHalloweenStore } from '../game/halloweenRewards';
import girlUrl from '../../assets/avatars/fille.webp';
import girlDarkUrl from '../../assets/avatars/fille-noir.webp';
import girlBrownUrl from '../../assets/avatars/fille-brune.webp';
import girlRedUrl from '../../assets/avatars/fille-rousse.webp';
import girlBlackUrl from '../../assets/avatars/fille-noire.webp';
import boyUrl from '../../assets/avatars/garcon.webp';
import boyDarkUrl from '../../assets/avatars/garcon-noir.webp';
import boyBrownUrl from '../../assets/avatars/garcon-brun.webp';
import boyRedUrl from '../../assets/avatars/garcon-roux.webp';
import boyBlackUrl from '../../assets/avatars/garcon-cheveux-noirs.webp';
import traderUrl from '../../assets/avatars/marchand.webp';
import soldierUrl from '../../assets/avatars/soldat.webp';
import louis14Url from '../../assets/avatars/louis14.webp';
import louis15Url from '../../assets/avatars/louis15.webp';
import kingUrl from '../../assets/avatars/king.webp';
import explorerUrl from '../../assets/avatars/explorer.webp';
import princessUrl from '../../assets/avatars/princess.webp';
import knightUrl from '../../assets/avatars/knight.webp';
import militaryUrl from '../../assets/avatars/military.webp';
import pirateUrl from '../../assets/avatars/pirate.webp';
import corsairUrl from '../../assets/avatars/corsair.webp';
import footballerUrl from '../../assets/avatars/footballer.webp';
import firefighterUrl from '../../assets/avatars/firefighter.webp';
import policeUrl from '../../assets/avatars/police.webp';
import workerUrl from '../../assets/avatars/worker.webp';
import minerUrl from '../../assets/avatars/outfits/miner.png';
import thiefUrl from '../../assets/avatars/outfits/thief.png';
import diverUrl from '../../assets/avatars/outfits/diver.png';
import deliveryUrl from '../../assets/avatars/outfits/delivery.webp';
import saiyanUrl from '../../assets/avatars/profile-heroes/saiyan.webp';
import vegetaUrl from '../../assets/avatars/profile-heroes/vegeta.webp';
import gokuUrl from '../../assets/avatars/profile-heroes/goku.webp';
import roseUrl from '../../assets/avatars/profile-heroes/rose.webp';
import snowmanUrl from '../../assets/avatars/profile-christmas/snowman.webp';
import elfUrl from '../../assets/avatars/profile-christmas/elf.webp';
import reindeerUrl from '../../assets/avatars/profile-christmas/reindeer.webp';
import santaUrl from '../../assets/avatars/profile-christmas/santa.webp';
import pumpkinUrl from '../../assets/avatars/profile-halloween/pumpkin.webp';
import witchUrl from '../../assets/avatars/profile-halloween/witch.webp';
import vampireUrl from '../../assets/avatars/profile-halloween/vampire.webp';
import mummyUrl from '../../assets/avatars/profile-halloween/mummy.webp';
import { translate } from '../game/language';

export const PHOTO_AVATARS = () => ({
  bunny: {name: translate('Lapin de Pâques', 'Easter bunny', 'Conejo de Pascua'), url: bunnyPortrait},
  farmer: {name: translate('Fermier', 'Farmer', 'Granjero'), url: farmerPortrait},
  'egg-costume': {name: translate('Costume d’œuf', 'Egg costume', 'Disfraz de huevo'), url: eggPortrait},
  girl: { name: 'Girl', url: girlUrl },
  'girl-dark': { name: translate('Fille peau foncée', 'Dark-skinned girl'), url: girlDarkUrl },
  'girl-brown': { name: 'Brunette girl · brown eyes', url: girlBrownUrl },
  'girl-red': { name: 'Red-haired girl · green eyes', url: girlRedUrl },
  'girl-black': { name: 'Black-haired girl · blue eyes', url: girlBlackUrl },
  boy: { name: translate('Garçon', 'Boy'), url: boyUrl },
  'boy-dark': { name: translate('Garçon peau foncé', 'Dark-skinned boy'), url: boyDarkUrl },
  'boy-brown': { name: translate('Garçon brun · yeux verts', 'Brunette boy · green eyes'), url: boyBrownUrl },
  'boy-red': { name: translate('Garçon roux · yeux bleus', 'Red-haired boy · blue eyes'), url: boyRedUrl },
  'boy-black': { name: translate('Garçon cheveux noirs · yeux violets', 'Black-haired boy · purple eyes'), url: boyBlackUrl },
  trader: { name: 'Trader', url: traderUrl },
  soldier: { name: 'Soldier', url: soldierUrl },
  louis14: { name: 'Louis XIV', url: louis14Url },
  louis15: { name: 'Louis XV', url: louis15Url },
  king: { name: 'King', url: kingUrl },
  explorer: { name: 'Explorer', url: explorerUrl },
  princess: { name: 'Princess', url: princessUrl },
  knight: { name: 'Knight', url: knightUrl },
  military: { name: 'Military', url: militaryUrl },
  pirate: { name: 'Pirate', url: pirateUrl },
  corsair: { name: 'Bandana Pirate', url: corsairUrl },
  footballer: { name: translate('Joueur de foot', 'Footballer'), url: footballerUrl },
  firefighter: { name: 'Firefighter', url: firefighterUrl },
  worker: { name: 'Construction Worker', url: workerUrl },
  police: { name: 'Police Officer', url: policeUrl },
  miner: { name: 'Miner', url: minerUrl },
  thief: { name: 'Thief', url: thiefUrl },
  diver: { name: 'Diver', url: diverUrl },
  delivery: { name: 'Delivery Worker', url: deliveryUrl },
  saiyan: { name: 'Goku', url: saiyanUrl },
  vegeta: { name: 'Prince Zafir', url: vegetaUrl },
  goku: { name: 'Gohan', url: gokuUrl },
  rose: { name: 'Rose Nocturne', url: roseUrl },
  snowman: { name: translate('Bonhomme de neige', 'Snowman', 'Muñeco de nieve'), url: snowmanUrl },
  elf: { name: translate('Lutin de Noël', 'Christmas Elf', 'Elfo de Navidad'), url: elfUrl },
  reindeer: { name: translate('Renne de Noël', 'Christmas Reindeer', 'Reno de Navidad'), url: reindeerUrl },
  santa: { name: translate('Père Noël', 'Santa Claus', 'Papá Noel'), url: santaUrl },
  pumpkin: { name: translate('Épouvantail citrouille', 'Pumpkin Scarecrow', 'Espantapájaros calabaza'), url: pumpkinUrl },
  witch: { name: translate('Sorcière', 'Witch', 'Bruja'), url: witchUrl },
  vampire: { name: 'Vampire', url: vampireUrl },
  mummy: { name: translate('Momie', 'Mummy', 'Momia'), url: mummyUrl },
});
// Crop to the portrait inside frames already baked into the source images.
// The visible frame below is shared by every avatar, at every display size.
const seasonalPhotoKinds = new Set(['saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy']);
const portraitCrops: Record<string, string> = {
  miner: '14.5 11.5 78 77.5',
  diver: '14 11 78.5 80.5',
  thief: '26.5 9 69 78',
  delivery: '9 9 82 81',
};
const availablePhotoKinds = () => (Object.keys(PHOTO_AVATARS()) as Array<keyof ReturnType<typeof PHOTO_AVATARS>>).filter((kind) => isProfileAvatarAvailable(kind as OutfitKind));

export function ProfileAvatar({ kind, size = 58, preview = false }: {
  kind?: ProfileAvatarKind | OutfitKind;
  character?: CharacterKind;
  outfit?: OutfitKind;
  wig?: WigSelection;
  appearance?: CharacterAppearance;
  size?: number;
  preview?: boolean;
}) {
  const selected = useAvatarStore((state) => state.kind);
  useArenaStore((state) => state.wins);
  useChristmasStore((state) => state.unlocked);
  useHalloweenStore((state) => state.unlocked);
  useEasterStore(state => state.unlocked);
  const current = kind ?? selected;
  const photoKind = !preview && !isProfileAvatarAvailable(current as OutfitKind) || current === 'pixel' || current === 'default' ? 'boy' : current;
  const photo = PHOTO_AVATARS()[photoKind];
  const crop = portraitCrops[photoKind] ?? (seasonalPhotoKinds.has(photoKind) ? '20.5 18.5 69 66.5' : '0 0 100 100');
  return <svg className="profile-photo" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Portrait ${photo.name}`}>
    <rect width="100" height="100" fill="#3b2118" />
    <rect x="4" y="4" width="92" height="92" fill="#f1cf67" />
    <rect x="8" y="8" width="84" height="84" fill="#76512b" />
    <rect x="11" y="11" width="78" height="78" fill="#ffe28a" />
    <svg x="14" y="14" width="72" height="72" viewBox={crop} preserveAspectRatio="none" overflow="hidden" aria-hidden="true">
      <image href={photo.url} width="100" height="100" preserveAspectRatio="none" />
    </svg>
  </svg>;
}

export function ProfilePhotoPicker({ onClose }: { onClose: () => void }) {
  const selected = useAvatarStore((state) => state.kind);
  const setKind = useAvatarStore((state) => state.setKind);
  const arenaWins = useArenaStore((state) => state.wins);
  const christmasUnlocked = useChristmasStore((state) => state.unlocked);
  const easterUnlocked = useEasterStore(state => state.unlocked);
  const halloweenUnlocked = useHalloweenStore((state) => state.unlocked);
  const photoKinds = useMemo(availablePhotoKinds, [arenaWins, christmasUnlocked, halloweenUnlocked, easterUnlocked]);
  const picker = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);
  const [atBottom, setAtBottom] = useState(false);
  useEffect(() => {
    const element = picker.current;
    if (!element) return;
    const update = () => {
      setScrollable(element.scrollHeight > element.clientHeight + 1);
      setAtBottom(element.scrollTop + element.clientHeight >= element.scrollHeight - 8);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);
  const choose = (kind: ProfileAvatarKind) => {
    setKind(kind);
    onClose();
  };
  return (
    <div ref={picker} className="profile-photo-picker" role="group" aria-label={translate(`Choisir ma photo, ${photoKinds.length} profils`, `Choose my photo, ${photoKinds.length} profiles`, `Elegir mi foto, ${photoKinds.length} perfiles`)} tabIndex={0} onScroll={(event) => { const element = event.currentTarget; setAtBottom(element.scrollTop + element.clientHeight >= element.scrollHeight - 8); }}>
      {scrollable && !atBottom && <p className="profile-photo-scroll-hint">{translate('Fais défiler pour voir les autres profils ↓', 'Scroll to see more profiles ↓')}</p>}
      {photoKinds.map((kind) => (
        <button key={kind} className={`profile-photo-choice ${selected === kind ? 'active' : ''}`} onClick={() => choose(kind)} aria-pressed={selected === kind} aria-label={translate(`Choisir ${PHOTO_AVATARS()[kind].name}`, `Choose ${PHOTO_AVATARS()[kind].name}`, `Elegir ${PHOTO_AVATARS()[kind].name}`)} title={PHOTO_AVATARS()[kind].name}>
          <ProfileAvatar kind={kind} size={96} />
          <span>{PHOTO_AVATARS()[kind].name}</span>
        </button>
      ))}
    </div>
  );
}
