import easterFr from '../../assets/menu/easter/fr.png';
import easterEn from '../../assets/menu/easter/en.png';
import easterEs from '../../assets/menu/easter/es.png';
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../game/store';
import { newProtection, useProtectionStore } from '../game/protection';
import { canCreateWorld, isMultiplayerWorld, listWorlds, MAX_WORLDS, readWorldSave } from '../game/save';
import { normalizeRoomId, useMultiplayerStore } from '../game/multiplayerStore';
import { isGameplayModeAvailable, isMinigameMode, isMultiplayerOnlyMode } from '../game/worldMode';
import type { GameplayMode, WorldTemplate } from '../game/worldMode';
import piratesUrl from '../../assets/menu/pirates.webp';
import piratesEsUrl from '../../assets/menu/spanish/modo-pirates.webp';
import fortressFrUrl from '../../assets/menu/mode-guerre.jpeg';
import fortressEnUrl from '../../assets/menu/english/war-mode.jpeg';
import fortressEsUrl from '../../assets/menu/spanish/modo-guerra.jpeg';
import footballFrUrl from '../../assets/menu/football.webp';
import footballEnUrl from '../../assets/menu/english/football-mode.webp';
import footballEsUrl from '../../assets/menu/spanish/modo-football.webp';
import mazeFrUrl from '../../assets/menu/maze.webp';
import mazeEnUrl from '../../assets/menu/english/maze-mode.webp';
import mazeEsUrl from '../../assets/menu/spanish/laberinto.webp';
import { MenuActionBar } from './MenuActionBar';
import { countPlayersByMode, listPublicWorlds } from '../game/publicWorlds';
import { preparePirateTeam } from '../game/piratesClient';
import { CreateWorldDialog } from './CreateWorldDialog';
import { ProfileDialog } from './ProfileDialog';
import { WorldLibrary } from './WorldLibrary';
import { FriendsPanel } from './FriendsPanel';
import { CommunityWorlds } from './CommunityWorlds';
import { requestRoomMode } from './Multiplayer';
import myWorldsFrUrl from '../../assets/menu/my-worlds.webp';
import myWorldsEnUrl from '../../assets/menu/english/my-worlds.webp';
import myWorldsEsUrl from '../../assets/menu/spanish/mis-mundos.webp';
import survivalFrUrl from '../../assets/menu/survival.webp';
import survivalEnUrl from '../../assets/menu/english/sirvival-world.webp';
import survivalEsUrl from '../../assets/menu/spanish/modo-survival.webp';
import creativeFrUrl from '../../assets/menu/creative.webp';
import creativeEnUrl from '../../assets/menu/english/creative-world.webp';
import creativeEsUrl from '../../assets/menu/spanish/modo-creativo.webp';
import shopFrUrl from '../../assets/menu/shop.webp';
import shopButtonFrUrl from '../../assets/ui/shop-button.webp';
import shopButtonEnUrl from '../../assets/ui/english/shop.webp';
import shopButtonEsUrl from '../../assets/ui/spanish/tienda.webp';
import shopEnUrl from '../../assets/menu/english/shop.webp';
import shopEsUrl from '../../assets/menu/spanish/tienda.webp';
import battleFrUrl from '../../assets/menu/battle.webp';
import battleEnUrl from '../../assets/menu/english/combat-mode.webp';
import battleEsUrl from '../../assets/menu/spanish/modo-conbate.webp';
import warriorArenaUrl from '../../assets/menu/warrior-arena.webp';
import warriorArenaEnUrl from '../../assets/menu/english/warrior-arena.webp';
import warriorArenaEsUrl from '../../assets/menu/spanish/arena-de-combate.webp';
import charactersLoadingUrl from '../../assets/loading/characters.webp';
import citiesFrUrl from '../../assets/menu/cities.webp';
import citiesEnUrl from '../../assets/menu/english/built-city.webp';
import citiesEsUrl from '../../assets/menu/spanish/ciudad-contruida.webp';
import gameIconUrl from '../../assets/icons/louisblox-icon3.jpeg';
import heistFrUrl from '../../assets/menu/french/heist.webp';
import heistEnUrl from '../../assets/menu/english/heist.webp';
import heistEsUrl from '../../assets/menu/spanish/modo-ladron.webp';
import skyfallUrl from '../../assets/menu/skyfall.webp';
import skyfallEnUrl from '../../assets/menu/english/skyfall.webp';
import skyfallEsUrl from '../../assets/menu/spanish/skyfall.webp';
import deliveryUrl from '../../assets/menu/delivery.webp';
import deliveryEnUrl from '../../assets/menu/english/delivery.webp';
import deliveryEsUrl from '../../assets/menu/spanish/delivery.webp';
import planetUrl from '../../assets/menu/planet.webp';
import planetEnUrl from '../../assets/menu/english/planet.webp';
import planetEsUrl from '../../assets/menu/spanish/planet.webp';
import deepDiveUrl from '../../assets/menu/deep-dive.webp';
import deepDiveEnUrl from '../../assets/menu/english/deep-dive.webp';
import deepDiveEsUrl from '../../assets/menu/spanish/deep-dive.webp';
import roleplayUrl from '../../assets/menu/roleplay.webp';
import roleplayEnUrl from '../../assets/menu/english/roleplay.webp';
import roleplayEsUrl from '../../assets/menu/spanish/roleplay.webp';
import christmasUrl from '../../assets/menu/christmas.webp';
import christmasEnUrl from '../../assets/menu/english/christmas.webp';
import christmasEsUrl from '../../assets/menu/spanish/navidad.webp';
import halloweenUrl from '../../assets/menu/halloween.webp';
import halloweenEnUrl from '../../assets/menu/english/halloween.webp';
import halloweenEsUrl from '../../assets/menu/spanish/halloween.webp';
import { useLanguageStore, translate } from '../game/language';
import { LanguagePanel } from './LanguagePanel';
import { PlayerWorlds } from './PlayerWorlds';
import { clearBattle } from '../game/battle';
import { clearMinigames } from '../game/minigameSync';
import { WorldLoadingOverlay } from './WorldLoadingOverlay';
import { MenuDialog } from './MenuDialog';
import { world } from '../game/world';
import { Player } from '../game/traits';

type ModeCard = {
  id?: string;
  mode: GameplayMode;
  template?: WorldTemplate;
  image: string;
  alt: string;
  name: string;
  className?: string;
  tagClass?: string;
  multiplayer?: boolean;
  description: (enabled: boolean) => string;
  tag: (enabled: boolean) => string;
};
const POPULAR_MODES = new Set<GameplayMode>(['survival', 'creative', 'battle', 'pirates', 'football', 'city-ancient', 'city-modern', 'heist', 'delivery', 'skyfall', 'planet', 'deep-dive', 'roleplay', 'christmas', 'halloween']);
const MODE_CARDS = (): ModeCard[] => [
  { mode: 'survival', image: translate(survivalFrUrl, survivalEnUrl, survivalEsUrl), alt: translate('Zombie du mode Survie', 'Survival mode zombie'), name: translate('Survie', 'Survival'), description: (enabled) => enabled ? translate('Monde public avec tous les joueurs', 'Public world with every player') : translate('Nouveau monde solo à mains nues', 'New solo world with bare hands'), tag: (enabled) => enabled ? translate('Multijoueur', 'Multiplayer') : 'Solo' },
  { mode: 'creative', image: translate(creativeFrUrl, creativeEnUrl, creativeEsUrl), alt: translate('Monde du mode Créatif', 'Creative mode world'), name: translate('Créatif', 'Creative'), tagClass: 'creative', description: (enabled) => enabled ? translate('Monde public avec tous les joueurs', 'Public world with every player') : translate('Nouveau monde solo avec tous les objets', 'New solo world with every item'), tag: (enabled) => enabled ? translate('Multijoueur', 'Multiplayer') : 'Solo' },
  { mode: 'battle', image: translate(battleFrUrl, battleEnUrl, battleEsUrl), alt: translate('Monde Combat du mode Bataille', 'Combat mode arena'), name: translate('Bataille', 'Combat'), className: 'battle-card', multiplayer: true, description: () => translate('Arène limitée · Rouge, Bleu ou chacun son équipe', 'Limited arena · Red, Blue, or free-for-all'), tag: () => translate('1 joueur = 1 équipe possible', 'One player can be a team') },
  { id: 'warrior-arena', mode: 'battle', template: 'warrior-arena', image: translate(warriorArenaUrl, warriorArenaEnUrl, warriorArenaEsUrl), alt: translate('Arène des guerriers dans les dunes', 'Warrior arena in the dunes'), name: translate('Arène des guerriers', 'Warrior Arena'), className: 'battle-card', multiplayer: true, description: () => translate('4 joueurs maximum · Goku, Prince Zafir, Gohan ou Rose Nocturne · personnage unique, vol et boules de feu', 'Up to 4 players · unique warrior, flight and fireballs'), tag: () => translate('4 guerriers uniques', '4 unique warriors') },
  { id: 'pirates-ships', mode: 'pirates', image: translate(piratesUrl, piratesUrl, piratesEsUrl), alt: translate('Bataille navale du mode Pirates', 'Pirate naval battle'), name: translate('Pirates', 'Pirates', 'Piratas'), className: 'battle-card pirates-card', multiplayer: true, description: () => translate('Deux navires, un trésor à détruire et des abordages en équipe', 'Two ships, a treasure to destroy, and team boarding'), tag: () => translate('Combat naval', 'Naval combat') },
  { id: 'pirates-fortress', mode: 'pirates', template: 'fortress', image: translate(fortressFrUrl, fortressEnUrl, fortressEsUrl), alt: translate('Forteresses du mode Pirates', 'Pirate fortresses'), name: translate('Forteresse des Pirates', 'Pirate Fortress'), className: 'battle-card pirates-card', multiplayer: true, description: () => translate('Deux forteresses à attaquer avec remparts, tours et trésors', 'Two fortresses to attack with walls, towers and treasures'), tag: () => translate('Siège des forts', 'Fortress siege') },
  { mode: 'football', image: translate(footballFrUrl, footballEnUrl, footballEsUrl), alt: translate('Stade et ballon du mode Football', 'Football stadium and ball'), name: 'Football', className: 'battle-card football-card', multiplayer: true, description: () => translate('Match de 5 minutes, cartons, corners, penaltys et hors-jeu', 'Five-minute match, cards, corners, penalties, and offside'), tag: () => translate('Rouge contre Bleu', 'Red versus Blue') },
  { mode: 'maze', image: translate(mazeFrUrl, mazeEnUrl, mazeEsUrl), alt: translate('Parcours d’obstacles du mode Labyrinthe', 'Maze obstacle courses'), name: translate('100 Parcours Labyrinthe', '100 Maze Courses'), className: 'battle-card maze-card', description: () => translate('100 parcours d’obstacles différents avec lave et labyrinthe', '100 different obstacle courses with lava and maze'), tag: () => translate('100 parcours', '100 courses') },
  { mode: 'heist', image: translate(heistFrUrl, heistEnUrl, heistEsUrl), alt: translate('Ville sécurisée du mode Braquage', 'Secured city heist'), name: translate('Braquage & Évasion', 'Heist & Escape'), className: 'battle-card', description: () => translate('Voleurs contre gardiens · braquage, prison et tunnel d’évasion', 'Thieves versus guards · robbery, prison and escape tunnel'), tag: () => translate('Équipes et évasion', 'Teams and escape') },
  { mode: 'delivery', image: translate(deliveryUrl, deliveryEnUrl, deliveryEsUrl), alt: translate('Livraison sur les toits de la ville', 'Rooftop city delivery', 'Entrega en los tejados de la ciudad'), name: translate('Livraison Express', 'Express Delivery', 'Entrega Exprés'), className: 'battle-card maze-card', description: () => translate('Parkour de toit en toit · colis, pièces et gadgets', 'Rooftop parkour · parcels, coins and gadgets', 'Parkour de tejado en tejado · paquetes, monedas y gadgets'), tag: () => translate('Parkour en ville', 'City parkour', 'Parkour urbano') },
  { mode: 'skyfall', image: translate(skyfallUrl, skyfallEnUrl, skyfallEsUrl), alt: translate('Blocs qui tombent du ciel', 'Falling sky blocks', 'Bloques que caen del cielo'), name: translate('Ciel qui Tombe', 'Sky Fall', 'Cielo que Cae'), className: 'battle-card', description: () => translate('Esquive la TNT et les enclumes, saute sur les bons blocs', 'Dodge TNT and anvils, jump on safe blocks', 'Esquiva la TNT y los yunques, salta sobre los bloques seguros'), tag: () => translate('Survie dans l’arène', 'Arena survival', 'Supervivencia en la arena') },
  { mode: 'planet', image: translate(planetUrl, planetEnUrl, planetEsUrl), alt: translate('Petites planètes et fusée', 'Small planets and rocket'), name: translate('Mini-Planètes', 'Planet Survival'), className: 'battle-card', description: () => translate('Mine, améliore tes outils et explore la glace, la lave, la jungle et les bonbons', 'Mine, upgrade your tools and explore ice, lava, jungle and candy planets'), tag: () => translate('Survie spatiale', 'Space survival') },
  { mode: 'deep-dive', image: translate(deepDiveUrl, deepDiveEnUrl, deepDiveEsUrl), alt: translate('Plongeur et coffre sous-marin', 'Diver and underwater chest', 'Buzo y cofre submarino'), name: translate('Chasse au Trésor Sous-Marine', 'Deep Dive', 'Caza del Tesoro Submarina'), className: 'battle-card', description: () => translate('Gère ton oxygène, ouvre des coffres et améliore ta plongée', 'Manage oxygen, open chests and upgrade your diving gear', 'Gestiona tu oxígeno, abre cofres y mejora tu equipo de buceo'), tag: () => translate('Exploration sous-marine', 'Underwater exploration', 'Exploración submarina') },
  { mode: 'roleplay', image: translate(roleplayUrl, roleplayEnUrl, roleplayEsUrl), alt: translate('Maisons et métiers de la ville', 'City homes and jobs'), name: translate('Vie de Ville', 'City Life'), className: 'city-card', description: () => translate('Sans combat · métier, pièces et décoration de ta maison', 'No combat · job, coins and home decorating'), tag: () => translate('Métiers et maison', 'Jobs and housing') },
  { mode: 'christmas', image: translate(christmasUrl, christmasEnUrl, christmasEsUrl), alt: translate('Village de Noël enneigé et ses commerces', 'Snowy Christmas village and shops', 'Pueblo de Navidad nevado y sus tiendas'), name: translate('Village de Noël', 'Christmas Village', 'Pueblo de Navidad'), className: 'battle-card', multiplayer: true, description: () => translate('Multijoueur · maisons colorées, grand sapin et commerces de Noël', 'Multiplayer · colorful houses, large Christmas tree and Christmas shops', 'Multijugador · casas de colores, gran árbol y tiendas de Navidad'), tag: () => translate('Multijoueur · du 1er au 26 décembre', 'Multiplayer · December 1st to 26th', 'Multijugador · del 1 al 26 de diciembre') },
  { mode: 'easter', image: translate(easterFr, easterEn, easterEs), alt: translate('Village de Pâques', 'Easter village', 'Pueblo de Pascua'), name: translate('Chasse aux œufs', 'Easter egg hunt', 'Búsqueda de huevos'), multiplayer: true, description: () => translate('Trouve les œufs cachés dans le village. Le meilleur score gagne !', 'Find the eggs hidden in the village. The highest score wins!', 'Encuentra los huevos escondidos. ¡Gana la mayor puntuación!'), tag: () => translate('Du 1er au 30 avril', 'April 1–30', 'Del 1 al 30 de abril') },
  { mode: 'halloween', image: translate(halloweenUrl, halloweenEnUrl, halloweenEsUrl), alt: translate('Village Halloween avec momie, sorcière, vampire et citrouille', 'Halloween village with mummy, witch, vampire and pumpkin', 'Pueblo Halloween con momia, bruja, vampiro y calabaza'), name: 'Halloween', className: 'battle-card', multiplayer: true, description: () => translate('Multijoueur · village hanté, manoir, citrouilles et commerces', 'Multiplayer · haunted village, mansion, pumpkins and shops', 'Multijugador · pueblo encantado, mansión, calabazas y tiendas'), tag: () => translate('Multijoueur · du 1er au 31 octobre', 'Multiplayer · October 1st to 31st', 'Multijugador · del 1 al 31 de octubre') },
  { mode: 'city-ancient', image: translate(citiesFrUrl, citiesEnUrl, citiesEsUrl), alt: translate('Capitales européennes et leurs monuments', 'European capitals and their landmarks'), name: translate('Ville ancienne', 'Historic City'), className: 'city-card-cropped', description: () => translate('Paris, Londres, Berlin, Rome et 5 autres capitales · 10 km × 10 km', 'Paris, London, Berlin, Rome and 5 more capitals · 10 km × 10 km', 'París, Londres, Berlín, Roma y 5 capitales más · 10 km × 10 km'), tag: (enabled) => enabled ? translate('Multijoueur', 'Multiplayer') : 'Solo' },
  { mode: 'city-modern', image: translate(citiesFrUrl, citiesEnUrl, citiesEsUrl), alt: translate('Ville moderne, villas et immeubles de verre', 'Modern city with villas and glass buildings'), name: translate('Ville moderne', 'Modern City'), className: 'city-card-cropped', description: () => translate('Villas et petits gratte-ciel · 10 km × 10 km', 'Villas and small skyscrapers · 10 km × 10 km'), tag: (enabled) => enabled ? translate('Multijoueur', 'Multiplayer') : 'Solo' },
];

function modeAvailabilityNotice(mode: GameplayMode) {
  if (isGameplayModeAvailable(mode)) return null;
  if (mode === 'easter') return translate('Le mode Pâques est disponible du 1er au 30 avril.', 'Easter is available April 1–30.', 'Pascua está disponible del 1 al 30 de abril.');
  if (mode === 'halloween') return translate('Le mode Halloween est disponible du 1er au 31 octobre.', 'Halloween mode is available from October 1 to October 31.', 'El modo Halloween está disponible del 1 al 31 de octubre.');
  if (mode === 'christmas') return translate('Le Village de Noël est disponible du 1er au 26 décembre.', 'Christmas Village is available from December 1 to December 26.', 'El Pueblo de Navidad está disponible del 1 al 26 de diciembre.');
  return null;
}

export function GameMenu({ paused, onPlay, onShop }: { paused: boolean; onPlay: () => void | Promise<void>; onShop: () => void }) {
  useLanguageStore((state) => state.language);
  const regenerate = useGameStore((state) => state.regenerate);
  const enabled = useMultiplayerStore((state) => state.enabled);
  const status = useMultiplayerStore((state) => state.status);
  const error = useMultiplayerStore((state) => state.error);
  const worldReady = useMultiplayerStore((state) => state.worldReady);
  const room = useMultiplayerStore((state) => state.room);
  const playerName = useMultiplayerStore((state) => state.playerName);
  const players = useMultiplayerStore((state) => state.players);
  const server = useMultiplayerStore((state) => state.server);
  const configure = useMultiplayerStore((state) => state.configure);
  const setEnabled = useMultiplayerStore((state) => state.setEnabled);
  const [pendingWorld, setPendingWorld] = useState<string | null>(null);
  const loadingSelection = useRef<{ mode: GameplayMode; template?: WorldTemplate } | null>(null);
  const loadingStartedAt = useRef(0);
  const assetsReady = useRef(true);
  const launchTimer = useRef<number | null>(null);
  const launchWorld = () => {
    if (launchTimer.current !== null) return;
    launchTimer.current = 0;
    void Promise.resolve(onPlay()).finally(() => {
      launchTimer.current = null;
      setPendingWorld(null);
    });
  };
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createInitialMultiplayer, setCreateInitialMultiplayer] = useState<boolean | undefined>(undefined);
  const [profileOpen, setProfileOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [modeBriefing, setModeBriefing] = useState<{ card: ModeCard; solo: boolean } | null>(null);
  const [pirateTeam, setPirateTeam] = useState<'red' | 'blue'>('red');
  const currentMode = useGameStore((state) => state.gameplayMode);
  const currentTemplate = useGameStore((state) => state.worldTemplate);
  const loadingCard = MODE_CARDS().find((card) => card.mode === (loadingSelection.current?.mode ?? currentMode) && (!card.template || card.template === (loadingSelection.current?.template ?? currentTemplate)));
  const loadingImage = charactersLoadingUrl;
  const loadingImages = [loadingImage].filter((image): image is string => Boolean(image));
  const [browseMode, setBrowseMode] = useState<GameplayMode>(currentMode);
  useEffect(() => {
    try {
      localStorage.removeItem('louisblox-mode-images-v1');
      localStorage.removeItem('louisblox-create-tab-images-v1');
    } catch {
    }
  }, []);
  useEffect(() => setBrowseMode(currentMode), [currentMode]);
  useEffect(() => {
    if (!libraryOpen && !joinOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setLibraryOpen(false);
      setJoinOpen(false);
    };
    window.addEventListener('keydown', close, true);
    return () => window.removeEventListener('keydown', close, true);
  }, [libraryOpen, joinOpen]);
  useEffect(() => {
    if (pendingWorld === null) return;
    if (status === 'error') {
      if (!isMultiplayerOnlyMode(currentMode)) {
        setCreateOpen(false);
        setEnabled(false);
        useGameStore.getState().setNotice(translate('Le serveur multijoueur est indisponible. Monde ouvert hors ligne ; tes constructions sont sauvegardées.', 'The multiplayer server is unavailable. World opened offline; your builds are saved.'));
        launchWorld();
      } else setPendingWorld(null);
      return;
    }
    if (pendingWorld !== room || status !== 'online' || !worldReady) return;
    setCreateOpen(false);
    launchWorld();
  }, [pendingWorld, room, status, worldReady, currentMode, onPlay, setEnabled]);
  const [modePlayerCounts, setModePlayerCounts] = useState<Partial<Record<GameplayMode, number>>>({});
  useEffect(() => {
    if (!enabled) {
      setModePlayerCounts({});
      return;
    }
    let active = true;
    const load = async () => {
      const worlds = await listPublicWorlds().catch(() => []);
      const connectedPlayers = status === 'online' && worldReady ? Math.max(1, players.length) : 0;
      const entries = MODE_CARDS().map((card) => [card.mode, countPlayersByMode(worlds, card.mode, {
        ids: currentMode === card.mode && connectedPlayers > 0 ? [room] : [],
        players: currentMode === card.mode ? connectedPlayers : 0,
      })] as const);
      if (active) setModePlayerCounts(Object.fromEntries(entries));
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [enabled, status, worldReady, currentMode, room, players.length]);
  const full = !canCreateWorld();
  const create = (gameplayMode: GameplayMode, sharedOverride?: boolean, options?: import('./CreateWorldDialog').CreateWorldOptions) => {
    const unavailableNotice = modeAvailabilityNotice(gameplayMode);
    if (unavailableNotice) {
      useGameStore.getState().setNotice(unavailableNotice);
      return;
    }
    if (pendingWorld !== null) return;
    if (full) return;
    loadingSelection.current = { mode: gameplayMode, template: options?.template ?? 'nature' };
    assetsReady.current = true;
    loadingStartedAt.current = Date.now();
    clearBattle();
    clearMinigames();
    const shared = sharedOverride ?? (enabled && gameplayMode !== 'battle');
    if (shared && isMinigameMode(gameplayMode)) {
      requestRoomMode(gameplayMode);
      const minigameRoom = `salon-${crypto.randomUUID().slice(0, 8)}`;
      setPendingWorld(minigameRoom);
      regenerate(gameplayMode, minigameRoom, options?.template);
      configure({ playerName: useMultiplayerStore.getState().playerName, room: minigameRoom, server: options?.server ?? useMultiplayerStore.getState().server });
      return;
    }
    const template = options?.template ?? (gameplayMode === 'city-ancient' || gameplayMode === 'city-modern' ? gameplayMode : 'nature');
    const names: Record<GameplayMode, string> = { survival: shared ? translate('Survie avec tous les joueurs', 'Survival with every player') : translate('Survie solo', 'Solo Survival'), creative: shared ? translate('Créatif avec tous les joueurs', 'Creative with every player') : translate('Créatif solo', 'Solo Creative'), battle: translate('Bataille', 'Combat'), 'city-ancient': translate('Ville ancienne · 10 km', 'Historic City · 10 km'), 'city-modern': translate('Ville moderne · 10 km', 'Modern City · 10 km'), pirates: shared ? translate('Pirates en équipe', 'Team Pirates') : translate('Pirates solo', 'Solo Pirates'), football: shared ? translate('Match de football', 'Football Match') : translate('Football solo', 'Solo Football'), maze: translate('Course Labyrinthe', 'Maze Race'), heist: translate('Braquage & Évasion', 'Heist & Escape'), delivery: translate('Livraison Express', 'Express Delivery'), skyfall: translate('Ciel qui Tombe', 'Sky Fall'), planet: translate('Mini-Planètes', 'Planet Survival'), 'deep-dive': translate('Chasse au Trésor Sous-Marine', 'Deep Dive'), roleplay: translate('Vie de Ville', 'City Life'), christmas: translate('Village de Noël en multijoueur', 'Multiplayer Christmas Village', 'Pueblo de Navidad multijugador'), halloween: 'Halloween', easter: translate('Chasse aux œufs', 'Easter egg hunt', 'Búsqueda de huevos') };
    const worldName = options?.name.trim().slice(0, 48) || names[gameplayMode];
    const requestedId = options?.multiplayer ? `salon-${crypto.randomUUID().slice(0, 8)}` : normalizeRoomId(worldName);
    const worldId = readWorldSave(requestedId) ? `${requestedId}-${crypto.randomUUID().slice(0, 8)}` : requestedId;
    setEnabled(shared);
    if (options) useProtectionStore.getState().setProtection({ ...newProtection(), canBreak: options.canBreak, canPlace: options.canPlace, allowDestructiveFire: options.allowDestructiveFire, allowCampfire: options.allowCampfire, allowFloodingWater: options.allowFloodingWater, allowCalmWater: options.allowCalmWater });
    if (shared) {
      regenerate(gameplayMode, worldId, template, worldName, options?.customWorld);
      useGameStore.setState({ worldName });
      setPendingWorld(worldId);
      configure({ playerName: useMultiplayerStore.getState().playerName, room: worldId, server: options?.server ?? useMultiplayerStore.getState().server });
    } else {
      setPendingWorld(worldId);
      setCreateOpen(false);
      window.setTimeout(() => {
        regenerate(gameplayMode, worldId, template, worldName, options?.customWorld);
        launchWorld();
      }, 0);
    }
  };
  const openSoloMode = (mode: GameplayMode, card?: ModeCard) => {
    const unavailableNotice = modeAvailabilityNotice(mode);
    if (unavailableNotice) {
      useGameStore.getState().setNotice(unavailableNotice);
      return;
    }
    const existing = listWorlds().find((world) => !isMultiplayerWorld(world) && world.gameplayMode === mode && (!card?.template || readWorldSave(world.id)?.template === card.template));
    if (existing) {
      loadingSelection.current = { mode, template: card?.template ?? readWorldSave(existing.id)?.template ?? 'nature' };
      assetsReady.current = true;
      loadingStartedAt.current = Date.now();
      setEnabled(false);
      setCreateOpen(false);
      setPendingWorld(existing.id);
      useGameStore.getState().openWorld(existing.id, existing.name);
      window.setTimeout(launchWorld, 0);
      return;
    }
    if (card?.template) {
      create(mode, false, { name: card.name, mode, template: card.template, multiplayer: false, canBreak: true, canPlace: true, allowDestructiveFire: true, allowCampfire: true, allowFloodingWater: true, allowCalmWater: true });
      return;
    }
    create(mode, false);
  };
  const openJoinMode = (mode: GameplayMode, card?: ModeCard) => {
    const unavailableNotice = modeAvailabilityNotice(mode);
    if (unavailableNotice) {
      useGameStore.getState().setNotice(unavailableNotice);
      return;
    }
    if (!enabled) {
      if (isMultiplayerOnlyMode(mode)) setEnabled(true);
      else {
        openSoloMode(mode, card);
        return;
      }
    }
    if (card?.template === 'warrior-arena') {
      create(mode, true, { name: card.name, mode, template: card.template, multiplayer: true, canBreak: true, canPlace: true, allowDestructiveFire: true, allowCampfire: true, allowFloodingWater: true, allowCalmWater: true });
      return;
    }
    if (mode === 'pirates') useGameStore.setState({ worldTemplate: card?.template ?? 'nature' });
    setBrowseMode(mode);
    setJoinOpen(true);
  };
  const confirmModeBriefing = () => {
    if (!modeBriefing) return;
    const { card, solo } = modeBriefing;
    if (card.mode === 'pirates') preparePirateTeam(pirateTeam);
    setModeBriefing(null);
    if (solo) openSoloMode(card.mode, card);
    else openJoinMode(card.mode, card);
  };
  return (
    <div className="menu-screen royal-menu">
      <div className="menu-layout">
        <aside id="menu-friends" className={`menu-sidebar${friendsOpen ? ' friends-open' : ''}`}><button className="friends-drawer-close" onClick={() => setFriendsOpen(false)} aria-label={translate('Fermer les amis', 'Close friends', 'Cerrar amigos')}>×</button>
          <div className="menu-brand"><img className="menu-brand-icon" src={gameIconUrl} alt="LouisBlox" /><div><strong>LOUISBLOX</strong><small>{translate('Joue, construis, partage.', 'Play, build, share.')}</small></div></div>
          <FriendsPanel onPlay={onPlay} />
          <button className="sidebar-shop" aria-label={translate('Ouvrir la boutique', 'Open shop', 'Abrir la tienda')} onClick={onShop}><img src={translate(shopFrUrl, shopEnUrl, shopEsUrl)} alt="" /></button>
        </aside>
        <main className="world-browser">
          <div className="world-browser-header">
            <div>
              <p className="royal-brand">LOUISBLOX</p>
              <h1><span className="creator-label">{translate('JEU DU CRÉATEUR', 'CREATOR GAME', 'JUEGO DEL CREADOR')}</span></h1>
            </div>
            <div className="world-entry-actions"><button className="royal-menu-link friends-mobile-toggle" aria-controls="menu-friends" aria-expanded={friendsOpen} onClick={() => setFriendsOpen(!friendsOpen)}>{translate('Amis', 'Friends', 'Amigos')}</button><button className="menu-shop-button" onClick={onShop} aria-label={translate('Boutique', 'Shop', 'Tienda')}><img src={translate(shopButtonFrUrl, shopButtonEnUrl, shopButtonEsUrl)} alt="" /></button>{!createOpen && <LanguagePanel inline />}</div>
          </div>
          <div className="world-cards">
            <button className="world-card featured" aria-controls="mes-mondes" aria-expanded={libraryOpen} aria-haspopup="dialog" onClick={() => setLibraryOpen(true)}>
              <img src={translate(myWorldsFrUrl, myWorldsEnUrl, myWorldsEsUrl)} alt={translate('Mes mondes', 'My worlds')} />
              <span className="world-card-label"><strong>{translate('Mes mondes', 'My worlds')}</strong></span>
            </button>
            {MODE_CARDS().filter((card) => isGameplayModeAvailable(card.mode)).map((card) => {
              const playerCount = modePlayerCounts[card.mode] ?? 0;
              return (
                <div className="world-card-shell" key={card.id ?? card.mode}>
                  <button className={['world-card', card.className].filter(Boolean).join(' ')} data-world-mode={card.mode} data-world-template={card.template} aria-haspopup="dialog" onClick={() => setModeBriefing({ card, solo: false })} disabled={pendingWorld !== null || !isGameplayModeAvailable(card.mode)}>
                    {card.className === 'city-card-cropped' ? <svg className="city-card-art" viewBox="345 65 710 525" preserveAspectRatio="xMidYMid slice" role="img" aria-label={card.alt}>
                      <image href={citiesFrUrl} width="1400" height="782" />
                    </svg> : <img src={card.image} alt={card.alt} />}
                    <span className="world-card-label"><strong>{card.name}</strong></span>
                    {!['skyfall', 'planet', 'deep-dive'].includes(card.mode) && card.template !== 'fortress' && <span className={['world-mode-tag', card.tagClass].filter(Boolean).join(' ')}>{card.tag(enabled)}</span>}
                    {enabled && <span className="world-mode-badges">
                      {POPULAR_MODES.has(card.mode) && <span className="world-mode-popular">{translate('Populaire', 'Popular')}</span>}
                      <span className="world-mode-player-count" aria-label={`${playerCount} ${translate('joueur', 'player')}${playerCount > 1 ? 's' : ''} ${translate('en', 'in')} ${card.name}`}>{playerCount} {translate('joueur', 'player')}{playerCount > 1 ? 's' : ''}</span>
                    </span>}
                  </button>
                  {!enabled && !isMultiplayerOnlyMode(card.mode) && <button type="button" className="world-card-solo" data-solo-world-mode={card.mode} data-world-template={card.template} aria-label={translate(`Jouer à ${card.name} en solo`, `Play ${card.name} solo`, `Jugar a ${card.name} en solitario`)} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); setModeBriefing({ card, solo: true }); }} disabled={pendingWorld !== null || !isGameplayModeAvailable(card.mode)}>Solo</button>}
                </div>
              );
            })}
          </div>
          {enabled && <PlayerWorlds onPlay={onPlay} />}
          <MenuActionBar multiplayer={enabled} onMultiplayer={() => setEnabled(true)} onCreate={() => { setCreateInitialMultiplayer(undefined); setCreateOpen(true); }} onProfile={() => setProfileOpen(true)} createDisabled={full} />
          {enabled && error && <p className="multiplayer-error" role="alert">{error}</p>}
          {pendingWorld && <>
            <WorldLoadingOverlay multiplayer={enabled} mode={loadingCard?.mode} images={loadingImages} name={loadingCard?.name} alt={loadingCard?.alt} />
          </>}
          {full && <div className="world-limit-notice" role="alert"><strong>{translate(`Limite de ${MAX_WORLDS} mondes atteinte`, `${MAX_WORLDS}-world limit reached`)}</strong><span>{translate('Ouvre « Mes mondes » et supprimes-en un avant de créer ou de rejouer une partie.', 'Open “My worlds” and delete one before creating or replaying a game.')}</span></div>}
          {createOpen && <CreateWorldDialog initialMultiplayer={createInitialMultiplayer} onClose={() => setCreateOpen(false)} onCreate={(options) => create(options.mode, options.multiplayer, options)} onPlay={onPlay} />}
          {profileOpen && <ProfileDialog onClose={() => setProfileOpen(false)} onShop={() => { setProfileOpen(false); onShop(); }} />}
          {modeBriefing && <MenuDialog title={translate(`Avant de jouer · ${modeBriefing.card.name}`, `Before playing · ${modeBriefing.card.name}`)} className="mode-briefing-modal" onClose={() => setModeBriefing(null)}>
            <span className="mode-briefing-eyebrow">{translate('Avant de jouer', 'Before playing')}</span>
            <h2>{modeBriefing.card.name}</h2>
            <img className={['mode-briefing-image', modeBriefing.card.mode === 'battle' && 'mode-briefing-arena-image'].filter(Boolean).join(' ')} src={modeBriefing.card.image} alt={modeBriefing.card.alt} />
            <p className="mode-briefing-description">{modeBriefing.card.description(enabled)}</p>
            <span className="mode-briefing-costumes-label">{translate('Tous les costumes', 'All costumes', 'Todos los disfraces')}</span>
            <img className="mode-briefing-costumes-image" src={charactersLoadingUrl} alt={translate('Tous les costumes disponibles', 'All available costumes', 'Todos los disfraces disponibles')} />
            <span className="mode-briefing-tag">{modeBriefing.card.tag(modeBriefing.solo ? false : enabled)}</span>
            {modeBriefing.card.mode === 'pirates' && <div className="mode-briefing-team"><strong>{translate('Choisis ton équipage', 'Choose your crew', 'Elige tu tripulación')}</strong><div><button type="button" className="battle-red" data-pirate-team="red" aria-pressed={pirateTeam === 'red'} onClick={() => setPirateTeam('red')}>{translate('Rouge', 'Red', 'Rojo')}</button><button type="button" className="battle-blue" data-pirate-team="blue" aria-pressed={pirateTeam === 'blue'} onClick={() => setPirateTeam('blue')}>{translate('Bleu', 'Blue', 'Azul')}</button></div><small>{translate('Tu apparaîtras directement sur ton bateau pirate.', 'You will spawn directly on your pirate ship.', 'Aparecerás directamente en tu barco pirata.')}</small></div>}
            <div className="mode-briefing-actions">
              <button type="button" className="primary-button" data-start-mode={modeBriefing.card.mode} onClick={confirmModeBriefing}>{modeBriefing.solo || !enabled ? translate('Commencer à jouer', 'Start playing') : translate('Choisir un monde', 'Choose a world')}</button>
              <button type="button" className="secondary-button" onClick={() => setModeBriefing(null)}>{translate('Retour aux modes', 'Back to modes')}</button>
            </div>
          </MenuDialog>}
          {enabled && joinOpen && (
            <div className="world-library-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setJoinOpen(false); }}>
              <section className="world-library-modal" role="dialog" aria-modal="true" aria-label={translate('Rejoindre un monde', 'Join a world')}>
                <button className="world-library-close" aria-label={translate('Fermer la liste des mondes', 'Close world list')} onClick={() => setJoinOpen(false)} autoFocus>×</button>
                <div className="lobby-heading"><h2>{translate('Rejoindre un monde', 'Join a world')}</h2><p>{translate('Rejoins le monde le plus peuplé avec le bouton Rejoindre, ou choisis toi-même un monde dans les listes.', 'Join the busiest world with the Join button, or choose a world from the lists.')}</p></div>
                <CommunityWorlds onPlay={() => { setJoinOpen(false); return onPlay(); }} mode={browseMode} onModeChange={setBrowseMode} />
              </section>
            </div>
          )}
          {libraryOpen && (
            <div className="world-library-backdrop" onClick={(event) => { if (event.target === event.currentTarget) setLibraryOpen(false); }}>
              <section className="world-library-modal" role="dialog" aria-modal="true" aria-label={translate('Mes mondes', 'My worlds')}>
                <button className="world-library-close" aria-label={translate('Fermer mes mondes', 'Close my worlds')} onClick={() => setLibraryOpen(false)} autoFocus>×</button>
                <WorldLibrary onPlay={() => { setLibraryOpen(false); return onPlay(); }} onCreateSolo={() => { setCreateInitialMultiplayer(false); setLibraryOpen(false); setCreateOpen(true); }} />
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
