import { isNightProgress } from '../game/dayNight';
import { SeasonalRaceCounter } from './SeasonalRaceCounter';
import { useState } from 'react';
import { releasePointerForOverlay, requestPlay } from '../game/input';
import { useGameStore } from '../game/store';
import { BOMB_RELOAD_SECONDS, useBombLauncherStore } from '../game/weaponAmmo';
import { selectionInfo } from '../game/items';
import { inventoryCount } from '../game/inventory';
import { ItemIcon } from './ItemIcon';
import { PaintballPalette } from './PaintballPalette';
import { PlaneTitleEditor } from './PlaneTitleEditor';
import { PoliceTitleEditor } from './PoliceTitleEditor';
import backpackButtonFrUrl from '../../assets/ui/backpack-button.webp';
import backpackButtonEnUrl from '../../assets/ui/english/backpack.webp';
import backpackButtonEsUrl from '../../assets/ui/spanish/mochila.webp';
import shopButtonFrUrl from '../../assets/ui/shop-button.webp';
import shopButtonEnUrl from '../../assets/ui/english/shop.webp';
import shopButtonEsUrl from '../../assets/ui/spanish/tienda.webp';
import teleportButtonUrl from '../../assets/ui/teleport-button.webp';
import constructionButtonUrl from '../../assets/ui/construction-button.webp';
import tribeButtonUrl from '../../assets/menu/tribe-button.webp';
import { Backpack } from './Backpack';
import { BoutiquePanel } from './BoutiquePanel';
import { ContainerPanel } from './ContainerPanel';
import { TouchControls } from './TouchControls';
import { Minimap } from './Minimap';
import { WorldClock } from './WorldClock';
import { SirenButton } from './SirenButton';
import { RadioControls } from './RadioControls';
import { VehiclePassengers } from './VehiclePassengers';
import { BookPanel } from './BookPanel';
import { SignPanel } from './SignPanel';
import { CustomPaintingPanel } from './CustomPaintingPanel';
import { useSignStore } from '../game/signs';
import { useCustomPaintingStore } from '../game/customPainting';
import { SeatChoicePanel } from './SeatChoicePanel';
import { GameMenu } from './GameMenu';
import { TeleportPanel, TeleportRequestDialog } from './TeleportRequests';
import { useTeleportRequestStore } from '../game/teleportRequests';
import { useChatStore } from '../game/chat';
import { ChatPanel } from './ChatPanel';
import { BattleHud } from './BattleHud';
import { useBattleStore } from '../game/battle';
import { useMultiplayerStore } from '../game/multiplayerStore';
import { EmotePanel } from './EmotePanel';
import { useEmoteStore } from '../game/emotes';
import { EffectsHud } from './EffectsHud';
import { PiratesHud } from './PiratesHud';
import { FootballHud } from './FootballHud';
import { MazeHud } from './MazeHud';
import { HeistHud } from './HeistHud';
import { DeliveryHud, SkyfallHud } from './ArcadeHuds';
import { DeepHud, PlanetHud, RoleplayHud } from './AdventureHuds';
import { FriendRequestDialog } from './FriendRequestDialog';
import { TradingPanel } from './TradingPanel';
import { useTradeStore } from '../game/trading';
import { HomePanel } from './HomePanel';
import { useHomeStore } from '../game/homes';
import { TribePanel } from './TribePanel';
import { useTribeStore } from '../game/tribes';
import { useLanguageStore } from '../game/language';
import { translate } from '../game/language';
import { useConstructionStore } from '../game/constructions';
import { ConstructionPanel } from './ConstructionPanel';
import { BlueprintControls } from './BlueprintControls';
import { CompanionPanel } from './CompanionPanel';
import { useCompanionMenuStore } from '../game/companionMenu';
import { allowsBackpack, allowsConstruction, allowsTeleport, isChristmasAvailable } from '../game/worldMode';
import { useChristmasStore } from '../game/christmasRewards';
import { WorldLoadingOverlay } from './WorldLoadingOverlay';
import { useSeasonalLoading } from '../game/seasonalLoading';
import { ChristmasIntroDialog } from './ChristmasIntro';
import { ChristmasRewardsPanel } from './ChristmasRewardsPanel';
import { ChristmasDeliveryCounter } from './ChristmasGiftMarkers';
import { useChristmasDeliveryStore } from '../game/christmasDelivery';
import { HalloweenCandyCounter } from './HalloweenCandyPeople';
import { VehicleColorPanel } from './VehicleColorPanel';

export function Hud() {
  const seasonalLoading = useSeasonalLoading((state) => state.loading);
  const language = useLanguageStore((state) => state.language);
  const mode = useGameStore((state) => state.mode);
  const selected = useGameStore((state) => state.selected);
  const selectedSlot = useGameStore((state) => state.selectedSlot);
  const bombAmmo = useBombLauncherStore((state) => state.ammo);
  const bombReloading = useBombLauncherStore((state) => state.reloadUntil !== null);
  const hotbarSlots = useGameStore((state) => state.hotbarSlots);
  const itemCounts = useGameStore((state) => state.itemCounts);
  const apples = useGameStore((state) => state.apples);
  const miningProgress = useGameStore((state) => state.miningProgress);
  const notice = useGameStore((state) => state.notice);
  const backpackOpen = useGameStore((state) => state.backpackOpen);
  const shopOpen = useGameStore((state) => state.shopOpen);
  const constructionOpen = useConstructionStore((state) => state.open);
  const teleportOpen = useGameStore((state) => state.teleportOpen);
  const containerOpen = useGameStore((state) => state.container !== null);
  const bookOpen = useGameStore((state) => state.bookOpen);
  const signOpen = useSignStore((state) => state.editing !== null);
  const paintingOpen = useCustomPaintingStore((state) => state.editing !== null);
  const seatChoice = useGameStore((state) => state.seatChoice);
  const chatOpen = useChatStore((state) => state.open);
  const emoteOpen = useEmoteStore((state) => state.open);
  const tradeOpen = useTradeStore((state) => state.open);
  const companionOpen = useCompanionMenuStore((state) => state.open);
  const homeOpen = useHomeStore((state) => state.open);
  const tribeOpen = useTribeStore((state) => state.panelOpen);
  const tribeInvitations = useTribeStore((state) => state.invitations.length);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const introOpen = useChristmasDeliveryStore((state) => state.introOpen);
  const rewardsOpen = useChristmasStore((state) => state.open);
  const setRewardsOpen = useChristmasStore((state) => state.setOpen);
  const riding = useGameStore((state) => state.riding);
  const [vehicleColorOpen, setVehicleColorOpen] = useState(false);
  const worldTemplate = useGameStore((state) => state.worldTemplate);
  const lives = useGameStore((state) => state.lives);
  const battleTeam = useBattleStore((state) => state.team);
  const multiplayerReady = useMultiplayerStore((state) => state.enabled && state.status === 'online');
  const teamSelection = mode === 'pause' && battleTeam === null && (multiplayerReady && ['battle', 'pirates', 'football'].includes(gameplayMode) || gameplayMode === 'battle' && worldTemplate === 'warrior-arena');
  const sleepProgress = useGameStore((state) => state.sleepProgress);
  const dayProgress = useGameStore((state) => state.environment.dayProgress);
  const teleportRequestOpen = useTeleportRequestStore((state) => state.incoming !== null);
  const selectBlock = useGameStore((state) => state.selectBlock);
  const setBackpack = useGameStore((state) => state.setBackpack);
  const setTeleportOpen = useGameStore((state) => state.setTeleportOpen);
  const openBackpack = () => {
    setBackpack(true);
    useGameStore.getState().setMode('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const openTeleport = () => {
    setTeleportOpen(true);
    useGameStore.getState().setMode('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const openShop = () => {
    const state = useGameStore.getState();
    state.setShopOpen(true);
    if (state.mode === 'play') state.setMode('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const openRewards = () => {
    setRewardsOpen(true);
    useGameStore.getState().setMode('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const openConstruction = () => {
    useConstructionStore.getState().setOpen(true);
    useGameStore.getState().setMode('pause');
    if (document.pointerLockElement) document.exitPointerLock();
  };
  const openTribe = () => {
    releasePointerForOverlay();
    useTribeStore.getState().setPanelOpen(true);
    useGameStore.getState().setMode('pause');
  };
  return (
    <div className="hud">
      {seasonalLoading && mode !== 'menu' && <WorldLoadingOverlay multiplayer={false} mode={gameplayMode} />}
      {mode === 'play' && (
        <>
          <div className="crosshair" aria-hidden="true"><i /><b /></div>
          {miningProgress > 0 && <div className="mining-meter"><div className="mining-fill" style={{ width: `${miningProgress * 100}%` }} /></div>}
          {allowsBackpack(gameplayMode) && <button className="backpack-toggle" onClick={openBackpack} aria-label={translate('Sac à dos', 'Backpack')}><img src={translate(backpackButtonFrUrl, backpackButtonEnUrl, backpackButtonEsUrl)} alt="" /></button>}
          {!['pirates', 'football', 'maze', 'battle'].includes(gameplayMode) && <button className="shop-toggle" onClick={openShop} aria-label={translate('Boutique', 'Shop')}><img src={translate(shopButtonFrUrl, shopButtonEnUrl, shopButtonEsUrl)} alt="" /></button>}
          {gameplayMode === 'christmas' && isChristmasAvailable() && <><ChristmasDeliveryCounter /><button className="christmas-rewards-toggle" onClick={openRewards} aria-label={translate('Cadeaux de Noël', 'Christmas gifts', 'Regalos de Navidad')}>{translate('CADEAUX', 'GIFTS', 'REGALOS')}</button></>}
          {(gameplayMode === 'halloween' || gameplayMode === 'easter') && <><SeasonalRaceCounter /><button className="christmas-rewards-toggle" onClick={openRewards}>{translate('RÉCOMPENSES', 'REWARDS', 'RECOMPENSAS')}</button></>}
          {riding === 'car' && <button className="vehicle-color-toggle" onClick={() => { setVehicleColorOpen(true); useGameStore.getState().setMode('pause'); if (document.pointerLockElement) document.exitPointerLock(); }}>{translate('COULEUR', 'COLOR', 'COLOR')}</button>}
          {allowsConstruction(gameplayMode) && <button className="construction-toggle" onClick={openConstruction} aria-label={translate('Construction · C', 'Construction · C')}><img src={constructionButtonUrl} alt={translate('Construction', 'Construction')} /></button>}
          {allowsTeleport(gameplayMode) && <button className="teleport-toggle" onClick={openTeleport} aria-label={translate('Téléportation · T', 'Teleportation · T')}><img src={teleportButtonUrl} alt={translate('Téléportation · T', 'Teleportation · T', 'Teletransporte · T')} /></button>}
          {multiplayerReady && <button className="tribe-toggle" onClick={openTribe} aria-label={translate('Ouvrir ma tribu', 'Open my tribe')}>{language === 'es' ? <span className="localized-button-text">TRIBU</span> : <img src={tribeButtonUrl} alt="TRIBU" />}{tribeInvitations > 0 && <span className="tribe-invitation-count">{tribeInvitations}</span>}</button>}
          {notice && <div className="game-notice">{notice}</div>}
          <EffectsHud />
          <SirenButton />
          <RadioControls />
          <VehiclePassengers />
          <TouchControls />
          <WorldClock />
        </>
      )}
      <Minimap />

      <TeleportPanel />
      <ChatPanel />
      <TribePanel />
      <BattleHud />
      <PiratesHud />
      <FootballHud />
      <MazeHud />
      <HeistHud />
      <DeliveryHud />
      <SkyfallHud />
      <PlanetHud />
      <DeepHud />
      <RoleplayHud />
      <EmotePanel />
      <PaintballPalette />
      <PlaneTitleEditor />
      <PoliceTitleEditor />

      {mode !== 'play' && (!introOpen || mode === 'menu') && !teamSelection && !teleportRequestOpen && !backpackOpen && !shopOpen && !constructionOpen && !teleportOpen && !containerOpen && !bookOpen && !seatChoice && !signOpen && !paintingOpen && !chatOpen && !emoteOpen && !tradeOpen && !companionOpen && !homeOpen && !tribeOpen && !rewardsOpen && !vehicleColorOpen && (
        <GameMenu paused={mode === 'pause'} onPlay={requestPlay} onShop={openShop} />
      )}

      {mode === 'play' && !introOpen && (
        <div className="hotbar-wrap">
          {gameplayMode === 'survival' && <div className="survival-health" aria-label={`${lives} vies sur 10`}><span>{translate('Vies', 'Lives')}</span><div><i style={{ width: `${Math.max(0, Math.min(100, lives * 10))}%` }} /></div><strong>{lives}/10</strong></div>}
          <div className="selected-name" role="status">
            {selectionInfo(selected).name}
            {selected === 'pistol_bomb' && ` · ${bombAmmo}/10${bombReloading ? ` · ${BOMB_RELOAD_SECONDS} ${translate('s de recharge…', 's to reload…')}` : ''}`}
          </div>
          <div className="hotbar">
            {hotbarSlots.map((kind, index) => (
              <button
                key={`${kind ?? translate('vide', 'empty')}-${index}`}
                className={`hotbar-slot ${selectedSlot === index && selected === kind ? 'selected' : ''}`}
                onClick={() => {
                  if (kind === null) return;
                  selectBlock(kind, index);
                }}
                disabled={kind === null}
                aria-label={`${index + 1} : ${kind === null ? translate('vide', 'empty') : selectionInfo(kind).name}`}
              >
                <span className="slot-number">{index === 9 ? '0' : index + 1}</span>
                {kind !== null && <ItemIcon kind={kind} />}
                {kind === 'christmas_gift' && <span className="slot-count">{itemCounts.christmas_gift ?? 0}</span>}
                {(gameplayMode === 'survival' || gameplayMode === 'planet') && kind !== null && inventoryCount(kind, { gameplayMode, itemCounts, apples }) > 1 && <span className="slot-count">{inventoryCount(kind, { gameplayMode, itemCounts, apples })}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
      <Backpack />
      <BoutiquePanel />
      {gameplayMode === 'christmas' && mode !== 'menu' && <ChristmasIntroDialog />}
      <ChristmasRewardsPanel />
      {vehicleColorOpen && <VehicleColorPanel onClose={() => setVehicleColorOpen(false)} />}
      <ConstructionPanel />
      <BlueprintControls />
      <ContainerPanel />
      <BookPanel />
      <SignPanel />
      <CustomPaintingPanel />
      <SeatChoicePanel />
      <TradingPanel />
      <CompanionPanel />
      <HomePanel />
      <TeleportRequestDialog />
      <FriendRequestDialog />
      {sleepProgress !== null && (
        <div className="sleep-overlay" style={{ backgroundColor: `rgba(0, 0, 0, ${0.05 + sleepProgress * 0.35})` }}>
          <span className="sleep-zzz" aria-hidden="true">Z Z Z</span>
          <p>{sleepProgress > 0.65 ? !isNightProgress(dayProgress) ? translate('La nuit tombe…', 'Night is falling…') : translate('Le jour se lève…', 'Day is breaking…') : translate('Tu dors…', 'You are sleeping…')}</p>
        </div>
      )}
    </div>
  );
}
