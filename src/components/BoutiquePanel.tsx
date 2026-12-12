import easterFrCategoryUrl from '../../assets/menu/easter/fr.png';
import easterEnCategoryUrl from '../../assets/menu/easter/en.png';
import easterEsCategoryUrl from '../../assets/menu/easter/es.png';
import { isEasterAvailable } from '../game/worldMode';
import bunnyPortrait from '../../assets/avatars/profile-easter/bunny.png';
import farmerPortrait from '../../assets/avatars/profile-easter/farmer.png';
import eggPortrait from '../../assets/avatars/profile-easter/egg-costume.png';
import { useEasterStore, isEasterOutfitUnlocked } from '../game/easterRewards';
import { useState } from 'react';
import { useCharacterStore } from '../game/characterStore';
import { requestPlay } from '../game/input';
import { OUTFIT_ORDER, OUTFITS, WIG_ORDER, WIGS, isOutfitAvailable, isChristmasOutfitKind, type OutfitKind } from '../game/outfits';
import { isHalloweenOutfitUnlocked, useHalloweenStore } from '../game/halloweenRewards';
import { isChristmasOutfitUnlocked, useChristmasStore } from '../game/christmasRewards';
import { useGameStore } from '../game/store';
import { defaultAppearance } from '../game/appearance';
import { BoutiqueAvatarPreview } from './BoutiqueAvatarPreview';
import { SettingsPanel } from './SettingsPanel';
import settingsButtonUrl from '../../assets/ui/settings-button.webp';
import defaultBoyUrl from '../../assets/avatars/outfits/portraits/default-boy.webp';
import defaultGirlUrl from '../../assets/avatars/outfits/portraits/default-girl.webp';
import kingAvatarUrl from '../../assets/avatars/outfits/portraits/king.webp';
import militaryAvatarUrl from '../../assets/avatars/outfits/portraits/military.webp';
import knightAvatarUrl from '../../assets/avatars/outfits/portraits/knight.webp';
import explorerAvatarUrl from '../../assets/avatars/outfits/portraits/explorer.webp';
import princessAvatarUrl from '../../assets/avatars/outfits/portraits/princess.webp';
import louis14AvatarUrl from '../../assets/avatars/outfits/portraits/louis14.webp';
import louis15AvatarUrl from '../../assets/avatars/outfits/portraits/louis15.webp';
import pirateAvatarUrl from '../../assets/avatars/outfits/portraits/pirate.webp';
import corsairAvatarUrl from '../../assets/avatars/outfits/portraits/corsair.webp';
import footballerAvatarUrl from '../../assets/avatars/outfits/portraits/footballer.webp';
import firefighterAvatarUrl from '../../assets/avatars/outfits/portraits/firefighter.webp';
import workerAvatarUrl from '../../assets/avatars/outfits/portraits/worker.webp';
import policeAvatarUrl from '../../assets/avatars/outfits/portraits/police.webp';
import soldierAvatarUrl from '../../assets/avatars/outfits/portraits/soldier.webp';
import traderAvatarUrl from '../../assets/avatars/outfits/portraits/trader.webp';
import minerAvatarUrl from '../../assets/avatars/outfits/portraits/miner.webp';
import diverAvatarUrl from '../../assets/avatars/outfits/portraits/diver.webp';
import thiefAvatarUrl from '../../assets/avatars/outfits/portraits/thief.webp';
import deliveryAvatarUrl from '../../assets/avatars/outfits/portraits/delivery.webp';
import saiyanAvatarUrl from '../../assets/avatars/outfits/portraits/saiyan.webp';
import vegetaAvatarUrl from '../../assets/avatars/outfits/portraits/vegeta.webp';
import gokuAvatarUrl from '../../assets/avatars/outfits/portraits/goku.webp';
import roseAvatarUrl from '../../assets/avatars/outfits/portraits/rose.webp';
import snowmanAvatarUrl from '../../assets/avatars/outfits/portraits/snowman.webp';
import elfAvatarUrl from '../../assets/avatars/outfits/portraits/elf.webp';
import reindeerAvatarUrl from '../../assets/avatars/outfits/portraits/reindeer.webp';
import santaAvatarUrl from '../../assets/avatars/outfits/portraits/santa.webp';
import pumpkinAvatarUrl from '../../assets/avatars/outfits/portraits/pumpkin.webp';
import witchAvatarUrl from '../../assets/avatars/outfits/portraits/witch.webp';
import vampireAvatarUrl from '../../assets/avatars/outfits/portraits/vampire.webp';
import mummyAvatarUrl from '../../assets/avatars/outfits/portraits/mummy.webp';
import allCategoryUrl from '../../assets/categories/all.webp';
import adventureFrCategoryUrl from '../../assets/categories/adventure-fr.webp';
import adventureEnCategoryUrl from '../../assets/categories/adventure-en.webp';
import adventureEsCategoryUrl from '../../assets/categories/adventure-es.webp';
import heroesFrCategoryUrl from '../../assets/categories/heroes-fr.webp';
import heroesEnCategoryUrl from '../../assets/categories/heroes-en.webp';
import heroesEsCategoryUrl from '../../assets/categories/heroes-es.webp';
import royaltyFrCategoryUrl from '../../assets/categories/royalty-fr.webp';
import royaltyEnCategoryUrl from '../../assets/categories/royalty-en.webp';
import royaltyEsCategoryUrl from '../../assets/categories/royalty-es.webp';
import jobsFrCategoryUrl from '../../assets/categories/jobs-fr.webp';
import jobsEnCategoryUrl from '../../assets/categories/jobs-en.webp';
import jobsEsCategoryUrl from '../../assets/categories/jobs-es.webp';
import christmasFrCategoryUrl from '../../assets/categories/christmas-fr.webp';
import christmasEnCategoryUrl from '../../assets/categories/christmas-en.webp';
import christmasEsCategoryUrl from '../../assets/categories/christmas-es.webp';
import halloweenFrCategoryUrl from '../../assets/categories/halloween-fr.webp';
import halloweenEnCategoryUrl from '../../assets/categories/halloween-en.webp';
import halloweenEsCategoryUrl from '../../assets/categories/halloween-es.webp';

const OUTFIT_CATEGORY_IMAGES = {
  fr: { adventure: adventureFrCategoryUrl, heroes: heroesFrCategoryUrl, royalty: royaltyFrCategoryUrl, jobs: jobsFrCategoryUrl, christmas: christmasFrCategoryUrl, halloween: halloweenFrCategoryUrl, easter: easterFrCategoryUrl },
  en: { adventure: adventureEnCategoryUrl, heroes: heroesEnCategoryUrl, royalty: royaltyEnCategoryUrl, jobs: jobsEnCategoryUrl, christmas: christmasEnCategoryUrl, halloween: halloweenEnCategoryUrl, easter: easterEnCategoryUrl },
  es: { adventure: adventureEsCategoryUrl, heroes: heroesEsCategoryUrl, royalty: royaltyEsCategoryUrl, jobs: jobsEsCategoryUrl, christmas: christmasEsCategoryUrl, halloween: halloweenEsCategoryUrl, easter: easterEsCategoryUrl },
} as const;
import { translate, useLanguageStore } from '../game/language';
import { saveWorld } from '../game/save';
import { world } from '../game/world';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { isHeroOutfitUnlocked, useArenaStore } from '../game/arenaProgress';
import { isWarriorArena, WARRIOR_OUTFITS } from '../game/warriorArena';
import { isHalloweenAvailable } from '../game/worldMode';

const SKIN_COLORS = ['#f0c7a6', '#e7a0aa', '#c98962', '#966045', '#704735', '#493329'];
const HAIR_COLORS = ['#49382f', '#25232a', '#8a5838', '#d6b46a', '#d7d0c3', '#a74a82', '#4e79a7', '#50844a'];
const CLOTHING_COLORS = ['#4d83a7', '#9a5f9f', '#8e303d', '#526647', '#c467a5', '#2d467f', '#b98a53', '#35434c'];
const OUTFIT_IMAGES: Record<OutfitKind, string> = { default: defaultBoyUrl, king: kingAvatarUrl, military: militaryAvatarUrl, knight: knightAvatarUrl, explorer: explorerAvatarUrl, princess: princessAvatarUrl, louis14: louis14AvatarUrl, louis15: louis15AvatarUrl, pirate: pirateAvatarUrl, corsair: corsairAvatarUrl, footballer: footballerAvatarUrl, firefighter: firefighterAvatarUrl, worker: workerAvatarUrl, miner: minerAvatarUrl, police: policeAvatarUrl, soldier: soldierAvatarUrl, trader: traderAvatarUrl, thief: thiefAvatarUrl, diver: diverAvatarUrl, delivery: deliveryAvatarUrl, saiyan: saiyanAvatarUrl, vegeta: vegetaAvatarUrl, goku: gokuAvatarUrl, rose: roseAvatarUrl, snowman: snowmanAvatarUrl, elf: elfAvatarUrl, reindeer: reindeerAvatarUrl, santa: santaAvatarUrl, pumpkin: pumpkinAvatarUrl, witch: witchAvatarUrl, vampire: vampireAvatarUrl, mummy: mummyAvatarUrl, bunny: bunnyPortrait, farmer: farmerPortrait, 'egg-costume': eggPortrait };
type OutfitCategory = 'all' | 'heroes' | 'royalty' | 'jobs' | 'adventure' | 'christmas' | 'halloween' | 'easter';
const OUTFIT_CATEGORY_ITEMS: Record<Exclude<OutfitCategory, 'all'>, OutfitKind[]> = {
  heroes: ['saiyan', 'vegeta', 'goku', 'rose'],
  royalty: ['king', 'princess', 'louis14', 'louis15', 'knight'],
  jobs: ['military', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'delivery'],
  adventure: ['knight', 'explorer', 'pirate', 'corsair', 'thief', 'diver'],
  christmas: ['snowman', 'elf', 'reindeer', 'santa'],
  halloween: ['pumpkin', 'witch', 'vampire', 'mummy'],
  easter: ['bunny', 'farmer', 'egg-costume'],
};
const OUTFIT_CATEGORY_NAMES = (): Record<OutfitCategory, string> => ({
  all: translate('Tous', 'All', 'Todos'),
  heroes: translate('Héros', 'Heroes', 'Héroes'),
  royalty: translate('Royauté', 'Royalty', 'Realeza'),
  jobs: translate('Métiers', 'Jobs', 'Oficios'),
  adventure: translate('Aventure', 'Adventure', 'Aventura'),
  christmas: translate('Noël', 'Christmas', 'Navidad'),
  halloween: 'Halloween',
  easter: translate('Pâques', 'Easter', 'Pascua'),
});

export function BoutiquePanel() {
  const language = useLanguageStore((state) => state.language);
  const open = useGameStore((state) => state.shopOpen);
  const setOpen = useGameStore((state) => state.setShopOpen);
  const character = useCharacterStore((state) => state.character);
  const setCharacter = useCharacterStore((state) => state.setCharacter);
  const outfit = useCharacterStore((state) => state.outfit);
  const wig = useCharacterStore((state) => state.wig);
  const appearance = useCharacterStore((state) => state.appearance);
  useHalloweenStore((state) => state.unlocked);
  useEasterStore(state => state.unlocked);
  const setOutfit = useCharacterStore((state) => state.setOutfit);
  const setWig = useCharacterStore((state) => state.setWig);
  const setAppearance = useCharacterStore((state) => state.setAppearance);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const menu = useGameStore((state) => state.mode === 'menu');
  const battle = !menu && gameplayMode === 'battle';
  const warrior = !menu && isWarriorArena();
  const arenaWins = useArenaStore((state) => state.wins);
  useChristmasStore((state) => state.unlocked);
  const [tab, setTab] = useState<'shop' | 'settings'>('shop');
  const [outfitCategory, setOutfitCategory] = useState<OutfitCategory>('all');
  const [view, setView] = useState<'all' | 'collections' | 'outfits' | 'custom'>('all');
  if (!open || gameplayMode === 'planet') return null;
  const close = () => {
    setOpen(false);
    if (useGameStore.getState().mode !== 'menu') void requestPlay();
  };
  const quit = () => {
    saveWorld(world);
    setOpen(false);
    useMultiplayerStore.getState().setEnabled(false);
    useGameStore.getState().setMode('menu');
  };
  return (
    <div className="menu-backdrop boutique-backdrop">
      <section className="menu-panel boutique-panel royal-boutique" role="dialog" aria-modal="true" aria-label={translate('Boutique et réglages', 'Shop and settings')}>
        <button type="button" className="boutique-back" onClick={close} aria-label={translate('Retour', 'Back', 'Volver')}>‹</button>
        {!menu && <button type="button" className="secondary-button boutique-quit" onClick={quit}>{translate('Sauvegarder et quitter', 'Save and quit', 'Guardar y salir')}</button>}
        <div className="boutique-layout">
          <nav className="boutique-tabs" role="tablist" aria-label={translate('Boutique et réglages', 'Shop and settings')}>
            <button className={`boutique-tab ${tab === 'shop' ? 'active' : ''}`} role="tab" aria-selected={tab === 'shop'} onClick={() => setTab('shop')}>{translate('Boutique', 'Shop')}</button>
            <button className={`boutique-tab image-tab ${tab === 'settings' ? 'active' : ''}`} role="tab" aria-label={translate('Réglages', 'Settings')} aria-selected={tab === 'settings'} onClick={() => setTab('settings')}>{translate('Réglages', 'Settings', 'Ajustes')}</button>
          </nav>
          <div className={`boutique-content ${tab === 'shop' ? 'with-preview' : ''}`} role="tabpanel">
            {tab === 'settings' ? <SettingsPanel /> : <>
        <div className="boutique-heading"><h2 id="boutique-title">{translate('Boutique · Personnages', 'Shop · Characters', 'Tienda · Personajes')}</h2></div>
        <nav className="shop-views" aria-label={translate('Afficher dans la boutique', 'Shop display', 'Mostrar en la tienda')}>
          {(['all', 'collections', 'outfits', 'custom'] as const).map(value => <button key={value} data-shop-view={value} aria-pressed={view === value} className={view === value ? 'active' : ''} onClick={() => setView(value)}>{value === 'all' ? translate('Tout', 'All', 'Todo') : value === 'collections' ? translate('Collections', 'Collections', 'Colecciones') : value === 'outfits' ? translate('Costumes', 'Outfits', 'Disfraces') : translate('Personnaliser', 'Customize', 'Personalizar')}</button>)}
        </nav>
        <div className="character-selector">
          <span>{translate('Personnage', 'Character')}</span>
          <div className="character-choice" role="group" aria-label={translate('Choisir le personnage', 'Choose character')}>
            <button type="button" className={character === 'boy' ? 'active' : ''} aria-pressed={character === 'boy'} onClick={() => setCharacter('boy')}>{translate('Garçon', 'Boy')}</button>
            <button type="button" className={character === 'girl' ? 'active' : ''} aria-pressed={character === 'girl'} onClick={() => setCharacter('girl')}>{translate('Fille', 'Girl')}</button>
            <button type="button" className={`original-character-button ${outfit === 'default' ? 'active' : ''}`} aria-pressed={outfit === 'default'} title={translate('Tenue, coiffure et couleurs du personnage original', 'Original character outfit, hairstyle, and colors')} onClick={() => { setOutfit('default'); setWig('auto'); setAppearance(defaultAppearance(character)); }}>{translate('Personnage original', 'Original character')}</button>
          </div>
        </div>
        <div className="boutique-customization" data-shop-section={view}>
          <section className="boutique-outfits-column" aria-label={translate('Costumes', 'Outfits', 'Disfraces')}>
            {!warrior && view !== 'outfits' && <h3 className="boutique-column-title">{translate('Collections', 'Collections', 'Colecciones')}</h3>}
            {!warrior && view !== 'outfits' && <div className="outfit-categories" role="tablist" aria-label={translate('Catégories de costumes', 'Costume categories', 'Categorías de disfraces')}>
              {(Object.keys(OUTFIT_CATEGORY_NAMES()) as OutfitCategory[]).filter((category) => (category !== 'halloween' || isHalloweenAvailable()) && (category !== 'easter' || isEasterAvailable())).map((category) => <button key={category} type="button" role="tab" data-outfit-category={category} className={`outfit-category ${outfitCategory === category ? 'active' : ''}`} aria-selected={outfitCategory === category} onClick={() => { setOutfitCategory(category); setView('all'); }}>{category === 'all' ? <><img src={allCategoryUrl} alt="" /><span className="category-localized">{translate('Tous les personnages', 'All characters', 'Todos los personajes')}</span></> : <img src={OUTFIT_CATEGORY_IMAGES[language][category as Exclude<OutfitCategory, 'all'>]} alt={OUTFIT_CATEGORY_NAMES()[category]} />}</button>)}
            </div>}
            <h3 className="boutique-column-title outfits-heading">{translate('Costumes', 'Outfits', 'Disfraces')}{outfitCategory !== 'all' && <button className="show-all-outfits" onClick={() => setOutfitCategory('all')}>{translate('Tout voir', 'View all', 'Ver todo')}</button>}</h3>
            <div className="outfit-grid">
              {(warrior ? WARRIOR_OUTFITS : OUTFIT_ORDER.filter((kind) => isOutfitAvailable(kind) && (outfitCategory === 'all' || OUTFIT_CATEGORY_ITEMS[outfitCategory].includes(kind)))).map((kind) => {
                const item = OUTFITS()[kind];
                const christmasLocked = isChristmasOutfitKind(kind) && !isChristmasOutfitUnlocked(kind);
                const heroLocked = !warrior && !isHeroOutfitUnlocked(kind);
                const halloweenLocked = !isHalloweenOutfitUnlocked(kind);
                const locked = heroLocked || christmasLocked || halloweenLocked || !isEasterOutfitUnlocked(kind);
                const heroRequirement = translate(`Gagne 100 fois en arène pour débloquer ce costume · ${arenaWins}/100`, `Win 100 arena matches to unlock this costume · ${arenaWins}/100`, `Gana 100 partidas en la arena para desbloquear este disfraz · ${arenaWins}/100`);
                return (
                  <button key={kind} data-outfit={kind} className={`outfit-card ${outfit === kind ? 'active' : ''}`} onClick={() => setOutfit(kind)} disabled={battle && (warrior ? kind !== outfit : kind !== 'military') || locked} aria-pressed={outfit === kind} title={heroLocked ? heroRequirement : christmasLocked ? translate('Débloque ce costume dans les cadeaux du Village de Noël.', 'Unlock this costume in the Christmas Village gifts.', 'Desbloquea este disfraz en los regalos del Pueblo de Navidad.') : undefined}>
                    <img className="outfit-swatch outfit-character-image" src={kind === 'default' && character === 'girl' ? defaultGirlUrl : OUTFIT_IMAGES[kind]} alt={item.name} decoding="async" />
                    <strong>{item.name}</strong>
                    <small>{heroLocked ? heroRequirement : christmasLocked ? translate('Costume à débloquer dans les cadeaux de Noël.', 'Unlock this costume in the Christmas gifts.', 'Desbloquea este disfraz en los regalos de Navidad.') : item.description}</small>
                    {outfit === kind && <span className="outfit-selected">{translate('Portée', 'Equipped')}</span>}
                  </button>
                );
              })}
            </div>

          </section>
          <aside className="boutique-avatar-preview boutique-dressing-room" aria-label={translate('Aperçu de ton personnage', 'Your character preview')}>
            <svg className="preview-crown" viewBox="0 0 48 28" aria-hidden="true"><path fill="#ffe5a0" stroke="#b78a39" d="M3 5 13 13 24 2 35 13 45 5 41 23H7Z" /><path stroke="#fff3bd" strokeWidth="2" d="M8 26h32" /></svg>
            <strong>{OUTFITS()[outfit].name}</strong>
            <span className="preview-collection">{translate('Ton personnage', 'Your character', 'Tu personaje')}</span>
            <BoutiqueAvatarPreview />
            <button className="primary-button preview-equip" onClick={close}>{translate('Équiper', 'Equip', 'Equipar')}</button>
            <button className="preview-customize" onClick={() => setView(view === 'custom' ? 'all' : 'custom')}>{view === 'custom' ? translate('Voir les costumes', 'View outfits', 'Ver disfraces') : translate('Personnaliser', 'Customize', 'Personalizar')}</button>
          </aside>
          <div className="appearance-section">
            <h3 className="boutique-column-title">{translate('Couleurs et coiffure', 'Colors and hairstyle')}</h3>
            {outfit === 'knight' && <p className="appearance-locked-note" role="status">{translate('Le casque du chevalier garde la peau, les cheveux et les sourcils d’origine.', 'The knight helmet keeps the original skin, hair, and eyebrows.')}</p>}
            <fieldset className="appearance-controls" disabled={outfit === 'knight'}>
            {outfit !== 'firefighter' && outfit !== 'military' && <>
              <h3>{translate('Coiffure', 'Hairstyle')}</h3>
              <div className="appearance-options">
                <button className={appearance.hairStyle === 'short' ? 'active' : ''} onClick={() => setAppearance({ hairStyle: 'short' })}>{translate('Cheveux courts', 'Short hair')}</button>
                <button className={appearance.hairStyle === 'long' ? 'active' : ''} onClick={() => setAppearance({ hairStyle: 'long' })}>{translate('Cheveux longs', 'Long hair')}</button>
              </div>
            </>}
            <h3>{translate('Couleur de la peau', 'Skin color')}</h3>
            <div className="appearance-options">
              <button className={appearance.originalSkinColor ? 'active' : ''} aria-pressed={appearance.originalSkinColor} onClick={() => setAppearance({ originalSkinColor: !appearance.originalSkinColor })}>{translate('Peau d’origine', 'Original skin')}</button>
              {SKIN_COLORS.map((color) => <button key={color} className={`color-swatch ${!appearance.originalSkinColor && appearance.skinColor === color ? 'active' : ''}`} style={{ backgroundColor: color }} onClick={() => setAppearance({ skinColor: color, originalSkinColor: false })} aria-label={`${translate('Peau', 'Skin', 'Piel')} ${color}`} />)}
            </div>
            {outfit !== 'firefighter' && outfit !== 'military' && <>
              <h3>{translate('Couleur des cheveux', 'Hair color')}</h3>
              <div className="appearance-options">
                <button className={appearance.originalHairColor ? 'active' : ''} aria-pressed={appearance.originalHairColor} onClick={() => setAppearance({ originalHairColor: !appearance.originalHairColor })}>{translate('Cheveux d’origine', 'Original hair')}</button>
                {HAIR_COLORS.map((color) => <button key={color} className={`color-swatch ${!appearance.originalHairColor && appearance.hairColor === color ? 'active' : ''}`} style={{ backgroundColor: color }} onClick={() => setAppearance({ hairColor: color, originalHairColor: false })} aria-label={`${translate('Cheveux', 'Hair', 'Cabello')} ${color}`} />)}
              </div>
              <h3>{translate('Couleur des sourcils', 'Eyebrow color')}</h3>
              <div className="appearance-options">
                <button className={appearance.eyebrowColor === null ? 'active' : ''} onClick={() => setAppearance({ eyebrowColor: null })} aria-label={translate('Sourcils comme les cheveux', 'Eyebrows matching hair')}>{translate('Comme les cheveux', 'Same as hair')}</button>
                {HAIR_COLORS.map((color) => <button key={color} className={`color-swatch ${appearance.eyebrowColor === color ? 'active' : ''}`} style={{ backgroundColor: color }} onClick={() => setAppearance({ eyebrowColor: color })} aria-label={`${translate('Sourcils', 'Eyebrows', 'Cejas')} ${color}`} />)}
              </div>
            </>}
            </fieldset>
            {<>
              <h3>{translate('Couleur des vêtements', 'Clothing color')}</h3>
              <div className="appearance-options">
                <button className={appearance.clothingColor === null ? 'active' : ''} onClick={() => setAppearance({ clothingColor: null })}>{translate('Du costume', 'Costume default')}</button>
                {CLOTHING_COLORS.map((color) => <button key={color} className={`color-swatch ${appearance.clothingColor === color ? 'active' : ''}`} style={{ backgroundColor: color }} onClick={() => setAppearance({ clothingColor: color })} aria-label={`${translate('Vêtements', 'Clothing', 'Ropa')} ${color}`} />)}
              </div>
            </>}
          </div>
        </div>
        {battle && <p className="backpack-label">{translate('Le costume militaire est obligatoire en Bataille.', 'The military costume is required in Combat mode.')}</p>}
        <p className="boutique-hint">{translate('B ouvre la boutique · M crée une maison en pleine partie · P change de caméra.', 'B opens the shop · M creates a home during gameplay · P changes camera.')}</p>

            </>}
          </div>
        </div>
      </section>
    </div>
  );
}
