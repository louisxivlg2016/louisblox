import { translate } from './language';

export type GameplayMode = 'survival' | 'creative' | 'battle' | 'city-ancient' | 'city-modern' | 'pirates' | 'football' | 'maze' | 'heist' | 'delivery' | 'skyfall' | 'planet' | 'deep-dive' | 'roleplay' | 'christmas' | 'halloween' | 'easter';
export type WorldTemplate = 'nature' | 'city-ancient' | 'city-modern' | 'custom' | 'fortress' | 'warrior-arena';

export const isCityMode = (mode: GameplayMode) => mode === 'city-ancient' || mode === 'city-modern';
export const isMinigameMode = (mode: GameplayMode) => mode === 'battle' || mode === 'pirates' || mode === 'football' || mode === 'maze' || mode === 'heist' || mode === 'delivery' || mode === 'skyfall' || mode === 'planet' || mode === 'deep-dive' || mode === 'roleplay' || mode === 'christmas' || mode === 'halloween' || mode === 'easter';
export const isMultiplayerOnlyMode = (mode: GameplayMode) => mode === 'pirates' || mode === 'football';
const NO_BACKPACK_MODES: ReadonlySet<GameplayMode> = new Set(['battle', 'pirates', 'football', 'maze', 'heist', 'delivery', 'skyfall', 'deep-dive', 'christmas', 'halloween', 'easter']);
export const allowsBackpack = (mode: GameplayMode) => !NO_BACKPACK_MODES.has(mode);
export const allowsConstruction = (mode: GameplayMode) => mode === 'creative' || mode === 'planet';
export const allowsBlockBreaking = (mode: GameplayMode) => mode !== 'christmas' && mode !== 'halloween' && mode !== 'easter';
export const allowsBlockPlacement = (mode: GameplayMode) => mode !== 'halloween' && mode !== 'easter';
const NO_TELEPORT_MODES: ReadonlySet<GameplayMode> = new Set(['survival', 'pirates', 'football', 'battle', 'maze', 'heist', 'delivery', 'skyfall', 'planet', 'deep-dive', 'roleplay', 'christmas', 'halloween', 'easter']);
export const allowsTeleport = (mode: GameplayMode) => !NO_TELEPORT_MODES.has(mode);
export const allowsHomeTeleport = (mode: GameplayMode) => allowsTeleport(mode) || mode === 'survival';
export const hasTeamCombat = (mode: GameplayMode) => mode === 'battle' || mode === 'pirates';
export const CITY_LIMIT = 5000;
export const CITY_CENTER_LIMIT = 800;
const isLocalhost = () => {
  const hostname = typeof location === 'undefined' ? '' : location.hostname;
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
};
export const isChristmasSeason = (date = new Date()) => date.getMonth() === 11 && date.getDate() >= 1 && date.getDate() <= 26;
export const isChristmasAvailable = (date = new Date()) => isLocalhost() || isChristmasSeason(date);
export const isHalloweenSeason = (date = new Date()) => date.getMonth() === 9;
export const isHalloweenAvailable = (date = new Date()) => isLocalhost() || isHalloweenSeason(date);
export const isEasterSeason = (date = new Date()) => date.getMonth() === 3;
export const isEasterAvailable = (date = new Date()) => isLocalhost() || isEasterSeason(date);
export const isGameplayModeAvailable = (mode: GameplayMode, date = new Date()) => mode === 'christmas' ? isChristmasAvailable(date) : mode === 'halloween' ? isHalloweenAvailable(date) : mode === 'easter' ? isEasterAvailable(date) : true;

export const GAMEPLAY_MODE_LABELS = (): Record<GameplayMode, string> => ({
  creative: translate('Créatif', 'Creative'),
  survival: translate('Survie', 'Survival'),
  battle: translate('Bataille', 'Combat'),
  'city-ancient': translate('Ville ancienne', 'Historic City'),
  'city-modern': translate('Ville moderne', 'Modern City'),
  pirates: 'Pirates',
  football: 'Football',
  maze: translate('Course Labyrinthe', 'Maze Race'),
  heist: translate('Braquage & Évasion', 'Heist & Escape'),
  delivery: translate('Livraison Express', 'Express Delivery'),
  skyfall: translate('Ciel qui Tombe', 'Sky Fall'),
  planet: translate('Mini-Planètes', 'Planet Survival'),
  'deep-dive': translate('Chasse au Trésor Sous-Marine', 'Deep Dive'),
  roleplay: translate('Vie de Ville', 'City Life'),
  christmas: translate('Village de Noël', 'Christmas Village', 'Pueblo de Navidad'),
  halloween: 'Halloween',
  easter: translate('Chasse aux œufs', 'Easter egg hunt', 'Búsqueda de huevos'),
});

export function isGameplayMode(value: unknown): value is GameplayMode {
  return typeof value === 'string' && value in GAMEPLAY_MODE_LABELS();
}
