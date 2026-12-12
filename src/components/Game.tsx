import { WorldLights } from './WorldLights';
import { clearSeasonalRace } from '../game/seasonalRaceClient';
import { beginChristmasIntro, useChristmasDeliveryStore } from '../game/christmasDelivery';
import { EasterVillage } from './EasterVillage';
import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useQueryFirst, useWorld } from 'koota/react';
import { Color, FogExp2 } from 'three';
import type { Group } from 'three';
import { getBlockIndex, loadLevel, touchChunk } from '../game/chunks';
import { refreshSeasonTextures } from '../game/chunkGeometry';
import { useSeasonStore } from '../game/seasons';
import { readWorldSave, saveWorld } from '../game/save';
import { useGameStore } from '../game/store';
import { BlockKind, isWaterBlock, voxelKey } from '../game/voxel';
import { Animals } from './Animals';
import { Traders } from './Traders';
import { Ghosts } from './Ghosts';
import { Explosions } from './Explosions';
import { Hands } from './Hands';
import { Level } from './Level';
import { MeatDrops } from './MeatDrops';
import { DroppedItems } from './DroppedItems';
import { PlayerView } from './Player';
import { Projectiles } from './Projectiles';
import { RuinFireballs } from './RuinFireballs';
import { AnimalSleepPoses } from './AnimalSleepPoses';
import { isCollidable } from '../game/systems/collisionSystem';
import { Systems } from './Systems';
import { TargetHighlight } from './TargetHighlight';
import { Vehicles } from './Vehicles';
import { Weather } from './Weather';
import { Fires } from './Fires';
import { Fish } from './Fish';
import { RemoteAvatars } from './Multiplayer';
import { RenderQuality } from './RenderQuality';
import { setMusicMode } from '../game/audio';
import { useCharacterStore } from '../game/characterStore';
import { isHeroOutfitKind } from '../game/outfits';
import { isHeroOutfitUnlocked } from '../game/arenaProgress';
import { FootballBall } from './FootballBall';
import { FootballReferee } from './FootballReferee';
import { PirateWorld } from './PirateWorld';
import { ExtinguisherSprays } from './ExtinguisherSpray';
import { PIRATE_LOADOUT } from '../game/pirates';
import { Chunk, Environment } from '../game/traits';
import { isWarriorArena, WARRIOR_OUTFITS } from '../game/warriorArena';
import type { WarriorOutfit } from '../game/warriorArena';
import { ConstructionGuide } from './ConstructionGuide';
import { CustomWorldObjects } from './CustomWorldObjects';
import { HeistLoot } from './HeistModels';
import { HeistCityLife } from './HeistCityLife';
import { SkyfallBlocks } from './SkyfallBlocks';
import { PlanetPeople } from './PlanetPeople';
import { pendingPlanetTravelSave } from '../game/planetClient';
import { ensurePlanetUniverse } from '../game/planetUniverse';
import { RoleplayPeople, RoleplayPoliceLight } from './RoleplayPeople';
import { HalloweenDecorations } from './HalloweenDecorations';
import { SeasonalPreloader } from './SeasonalPreloader';
import { useSeasonalLoading } from '../game/seasonalLoading';
import { ChristmasIntro } from './ChristmasIntro';
import { ChristmasGiftMarkers } from './ChristmasGiftMarkers';
import { HalloweenCandyPeople } from './HalloweenCandyPeople';

const clouds = [
  [-15, 20, -18, 1.2],
  [10, 23, -24, 1.5],
  [22, 19, 4, 1],
  [-24, 22, 12, 1.4],
  [2, 25, 20, 1.1],
] as const;

function Clouds({ daylight, rainy }: { daylight: number; rainy: boolean }) {
  const entity = useQueryFirst(Environment);
  const group = useRef<Group>(null);
  const cloudGroups = useRef<(Group | null)[]>([]);
  const color = rainy ? '#a9b2b9' : daylight > 0.35 ? '#f4fbff' : '#40516a';
  useFrame(({ camera }) => {
    if (!group.current) return;
    if (!entity) {
      group.current.visible = false;
      return;
    }
    group.current.visible = entity.get(Environment)!.roofY === 100000;
    group.current.position.set(camera.position.x, camera.position.y, camera.position.z);
    cloudGroups.current.forEach((cloud, index) => {
      if (!cloud) return;
      const [x, y, z] = clouds[index];
      cloud.position.set(rainy ? x * 0.22 : x, rainy ? 15 + index % 2 : y, rainy ? z * 0.22 : z);
    });
  });
  return (
    <group ref={group}>
      {clouds.map(([x, y, z, scale], index) => (
        <group key={index} ref={(cloud) => { cloudGroups.current[index] = cloud; }} position={[x, y, z]} scale={scale}>
          <mesh><boxGeometry args={[5, 1, 2]} /><meshLambertMaterial color={color} transparent opacity={rainy ? 0.82 : 1} depthWrite={!rainy} /></mesh>
          <mesh position={[-1.5, 0.7, 0]}><boxGeometry args={[2, 1, 2]} /><meshLambertMaterial color={color} transparent opacity={rainy ? 0.82 : 1} depthWrite={!rainy} /></mesh>
          <mesh position={[1, 0.5, 0]}><boxGeometry args={[2.5, 1, 2]} /><meshLambertMaterial color={color} transparent opacity={rainy ? 0.82 : 1} depthWrite={!rainy} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Atmosphere() {
  const environment = useGameStore((state) => state.environment);
  const camera = useThree((state) => state.camera);
  const world = useWorld();
  const angle = (environment.dayProgress - 0.25) * Math.PI * 2;
  const daylight = Math.max(0.08, Math.min(1, Math.sin(angle) * 0.9 + 0.3));
  const rainy = environment.weather !== 'clear';
  const season = useSeasonStore((state) => state.season);
  const halloween = useGameStore((state) => state.gameplayMode === 'halloween');
  const christmas = useGameStore((state) => state.gameplayMode === 'christmas');
  const brightNight = halloween || christmas;
  const seasonalSky = halloween ? '#405a8c' : christmas ? '#38568c' : season === 'autumn' ? '#e99a52' : season === 'winter' ? '#f4f7fa' : null;
  const skyDaylight = Math.max(0, (daylight - 0.2) / 0.8);
  const center = camera.position;
  const cameraBlock = getBlockIndex(world).get(voxelKey(Math.floor(center.x + 0.5), Math.floor(center.y + 0.5), Math.floor(center.z + 0.5)));
  const underwater = isWaterBlock(cameraBlock?.kind) || cameraBlock?.waterlogged === true;
  const enclosed = cameraBlock !== undefined && !underwater && isCollidable(cameraBlock);
  const exteriorPlane = useGameStore((state) => state.riding === 'plane' && state.cameraMode !== 'first');
  const waterColor = new Color('#217fac');
  const skyColor = enclosed
    ? new Color('#101010')
    : underwater
      ? waterColor
      : seasonalSky
        ? new Color(seasonalSky)
        : rainy
          ? new Color('#46515b').lerp(new Color('#89949c'), daylight)
          : new Color('#000000').lerp(new Color('#55b5ef'), skyDaylight);
  const fogColor = enclosed
    ? new Color('#101010')
    : underwater
      ? waterColor
      : seasonalSky
        ? new Color(seasonalSky)
        : rainy
          ? new Color('#56616a').lerp(new Color('#9aa4ab'), daylight)
          : new Color('#000000').lerp(new Color('#8bc8ed'), skyDaylight);
  const sunPosition: [number, number, number] = [center.x + Math.cos(angle) * 100, center.y + Math.sin(angle) * 100, center.z - 50];
  const moonPosition: [number, number, number] = [center.x - Math.cos(angle) * 100, center.y - Math.sin(angle) * 100, center.z - 50];
  const sunVisible = !underwater && !rainy && Math.sin(angle) > -0.05;
  const moonVisible = !underwater && !rainy && Math.sin(angle) < 0.05;
  useFrame(({ scene }) => {
    if (scene.fog instanceof FogExp2) scene.fog.color.copy(fogColor);
    if (scene.background instanceof Color) scene.background.copy(skyColor);
  });

  return (
    <>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[fogColor, enclosed ? 0.2 : underwater ? 0.1 : exteriorPlane ? 1200 : rainy ? 26 : brightNight ? 60 : 45, enclosed ? 35 : underwater ? 18 : exteriorPlane ? 3200 : rainy ? 90 : brightNight ? 180 : 130]} />
      <hemisphereLight args={['#d9f0ff', '#617043', brightNight ? 1.85 : 0.25 + daylight * 1.55]} />
      <directionalLight position={daylight > 0.25 ? sunPosition : moonPosition} intensity={brightNight ? 1.25 : 0.08 + daylight * 2} color={halloween ? '#c4d6ff' : christmas ? '#fff0cf' : daylight > 0.3 ? '#fff5d9' : '#91a9d4'} />
      <mesh position={sunPosition} visible={sunVisible}>
        <sphereGeometry args={[5, 24, 16]} />
        <meshBasicMaterial color="#ffe58a" fog={false} />
      </mesh>
      <mesh position={moonPosition} visible={moonVisible}>
        <sphereGeometry args={[4, 20, 14]} />
        <meshBasicMaterial color="#e5edff" fog={false} />
      </mesh>
      <Clouds daylight={daylight} rainy={rainy} />
    </>
  );
}

export function Game() {
  const world = useWorld();
  const generation = useGameStore((state) => state.generation);
  const worldId = useGameStore((state) => state.worldId);
  const mode = useGameStore((state) => state.mode);
  const gameplayMode = useGameStore((state) => state.gameplayMode);
  const introOpen = useChristmasDeliveryStore((state) => state.introOpen);
  const outfit = useCharacterStore((state) => state.outfit);
  const setOutfit = useCharacterStore((state) => state.setOutfit);
  const [level, setLevel] = useState<import('../game/levels').LevelData | null>(null);
  const loadedLevel = useRef<{ world: typeof world; generation: number; worldId: string } | null>(null);
  useLayoutEffect(() => {
    // Suspense reconnects layout effects when a model finishes loading.
    // Recreating the ECS world then would invalidate live physics bodies.
    const previous = loadedLevel.current;
    if (previous?.world === world && previous.generation === generation && previous.worldId === worldId) return;
    loadedLevel.current = { world, generation, worldId };
    clearSeasonalRace();
    if (gameplayMode === 'planet') ensurePlanetUniverse(worldId);
    const saved = gameplayMode === 'planet' ? pendingPlanetTravelSave(worldId) : null;
    setLevel(loadLevel(world, generation, saved ?? readWorldSave(worldId, true)));
    const loadedMode = useGameStore.getState().gameplayMode;
    useSeasonalLoading.getState().setLoading(['christmas', 'halloween', 'easter'].includes(loadedMode));
    if (loadedMode === 'christmas') beginChristmasIntro();
    else useChristmasDeliveryStore.getState().setIntroOpen(false);
    saveWorld(world);
  }, [world, generation, worldId]);
  useEffect(() => () => useChristmasDeliveryStore.getState().setIntroOpen(false), []);
  useEffect(() => setMusicMode(gameplayMode), [gameplayMode]);
  useEffect(() => useSeasonStore.subscribe(() => {
    refreshSeasonTextures();
    for (const entity of world.query(Chunk)) touchChunk(entity);
  }), [world]);
  useEffect(() => {
    if (gameplayMode === 'pirates') useGameStore.setState({ hotbarSlots: [...PIRATE_LOADOUT], selected: PIRATE_LOADOUT[0], selectedSlot: 0 });
  }, [gameplayMode]);
  useEffect(() => {
    if (mode === 'menu') return;
    if (!isWarriorArena() && isHeroOutfitKind(outfit) && !isHeroOutfitUnlocked(outfit)) setOutfit('default');
    if (isWarriorArena() && !WARRIOR_OUTFITS.includes(outfit as WarriorOutfit)) setOutfit('saiyan');
    if (gameplayMode === 'battle' && !isWarriorArena() && outfit !== 'military') setOutfit('military');
    if (gameplayMode === 'pirates' && outfit !== 'pirate' && outfit !== 'corsair') setOutfit('pirate');
    if (gameplayMode === 'football' && outfit !== 'footballer') setOutfit('footballer');
    if (gameplayMode === 'delivery' && outfit !== 'delivery') setOutfit('delivery');
  }, [gameplayMode, mode, outfit, setOutfit]);
  if (!level) return null;

  return (
    <>
      {(gameplayMode === 'christmas' || gameplayMode === 'halloween' || gameplayMode === 'easter') && <SeasonalPreloader />}
      <Suspense fallback={null}>
      <WorldLights>
      <RenderQuality />
      <Atmosphere />
      <Weather key={`weather-${generation}`} />
      <ConstructionGuide />
      <CustomWorldObjects />
      <Animals key={`animals-${generation}`} />
      <Traders key={`traders-${generation}`} />
      <Ghosts key={`ghosts-${generation}`} />
      <Fish key={`fish-${generation}`} />
      <Vehicles key={`vehicles-${generation}`} />
      <Fires key={`fires-${generation}`} />
      <ExtinguisherSprays />
      <Projectiles key={`projectiles-${generation}`} />
      <RuinFireballs key={`ruin-fireballs-${generation}`} />
      <MeatDrops key={`meat-${generation}`} />
      <DroppedItems key={`drops-${generation}`} />
      <Explosions key={`explosions-${generation}`} />
        <Suspense fallback={null}>
        <Level key={`level-${generation}`} />
        {gameplayMode === 'heist' && <><HeistLoot /><HeistCityLife /></>}
        {gameplayMode === 'skyfall' && <SkyfallBlocks />}
        {gameplayMode === 'planet' && <PlanetPeople />}
        {gameplayMode === 'roleplay' && <><RoleplayPeople /><RoleplayPoliceLight /></>}
        {gameplayMode === 'easter' && <EasterVillage />}
        {gameplayMode === 'halloween' && <><HalloweenDecorations /><HalloweenCandyPeople /></>}
        {gameplayMode === 'christmas' && <><ChristmasIntro /><ChristmasGiftMarkers /></>}
        <PirateWorld key={`pirate-world-${generation}`} />
        <PlayerView key={`player-${generation}`} />
        <TargetHighlight key={`target-${generation}`} />
        <Systems key={`systems-${generation}`} spawn={level.spawn} />
        </Suspense>
      <AnimalSleepPoses />
      <RemoteAvatars key={`multiplayer-${generation}`} />
      {gameplayMode === 'football' && <><FootballBall /><FootballReferee /></>}
      {!introOpen && <Hands />}
      </WorldLights>
      </Suspense>
    </>
  );
}
