import { tickSeasonalRace, collectSeasonalItem } from '../game/seasonalRaceClient';
import { useFrame } from '@react-three/fiber';
import { useWorld } from 'koota/react';
import type { World } from 'koota';
import { streamChunks } from '../game/chunks';
import { useSeasonalLoading } from '../game/seasonalLoading';
import { VIEW_DISTANCE } from '../game/levels';
import { consumeActions } from '../game/input';
import { useGameStore } from '../game/store';
import { BlockKind } from '../game/voxel';
import { recordPlaytime } from '../game/profile';
import { animalCombatSystem } from '../game/systems/animalCombatSystem';
import { animalSystem } from '../game/systems/animalSystem';
import { animalInteractionSystem } from '../game/systems/animalInteractionSystem';
import { animalSoundSystem } from '../game/systems/animalSoundSystem';
import { blockSystem } from '../game/systems/blockSystem';
import { bombSystem, explosionSystem } from '../game/systems/bombSystem';
import { cameraSystem } from '../game/systems/cameraSystem';
import { environmentSystem } from '../game/systems/environmentSystem';
import { effectSystem } from '../game/effects';
import { itemSystem } from '../game/systems/itemSystem';
import { meatDropSystem } from '../game/systems/meatDropSystem';
import { droppedItemSystem } from '../game/droppedItems';
import { playerSystem } from '../game/systems/playerSystem';
import { projectileSystem } from '../game/systems/projectileSystem';
import { saveSystem } from '../game/systems/saveSystem';
import { saplingSystem } from '../game/systems/saplingSystem';
import { waterSystem } from '../game/systems/waterSystem';
import { fireSystem } from '../game/systems/fireSystem';
import { fishSystem } from '../game/fish';
import { sleepSystem } from '../game/systems/sleepSystem';
import { vehicleInteractionSystem, vehicleMovementSystem } from '../game/vehicles';
import { vehicleCombatSystem } from '../game/systems/vehicleCombatSystem';
import { BlockTarget, PlacementMesh, Player, PlayerMount, PlayerPosition, Sleep, TargetMesh, VehiclePosition } from '../game/traits';
import { footballControlSystem } from '../game/footballClient';
import { mazeControlSystem } from '../game/mazeClient';
import { heistControlSystem } from '../game/heistClient';
import { deliveryControlSystem } from '../game/deliveryClient';
import { deliverChristmasGift, useChristmasDeliveryStore } from '../game/christmasDelivery';
import { skyfallControlSystem } from '../game/skyfallClient';
import { planetControlSystem } from '../game/planetClient';
import { deepControlSystem } from '../game/deepClient';
import { roleplayControlSystem } from '../game/roleplayClient';
import { traderSystem } from '../game/systems/traderSystem';
import { tradeInteractionSystem } from '../game/trading';
import { updateAmbientSounds } from '../game/audio';
import { vehicleWeaponSystem } from '../game/systems/vehicleWeaponSystem';
import { updateSirenAudibility } from '../game/vehicleControls';
import { pirateTeamLobbySystem } from '../game/pirateTeamLobby';
import { churchHauntSystem } from '../game/churchTrap';

const animalTicks = new WeakMap<World, number>();
const traderTicks = new WeakMap<World, number>();
const soundTicks = new WeakMap<World, number>();

function tickPassed(ticks: WeakMap<World, number>, world: World, interval: number) {
  const now = performance.now();
  if (now < (ticks.get(world) ?? 0)) return false;
  ticks.set(world, now + interval);
  return true;
}

export function Systems({ spawn }: { spawn: { x: number; y: number; z: number } }) {
  const world = useWorld();

  useFrame(({ camera, invalidate }, delta) => {
    const dt = Math.min(delta, 0.05);
    const seasonalVillage = ['christmas', 'halloween', 'easter'].includes(useGameStore.getState().gameplayMode);
    recordPlaytime(dt);
    if (useSeasonalLoading.getState().loading || useGameStore.getState().gameplayMode === 'christmas' && useChristmasDeliveryStore.getState().introOpen) {
      consumeActions();
      cameraSystem(world, camera, dt);
      return;
    }
    if (useGameStore.getState().mode === 'play') {
      const sleeping = world.queryFirst(Sleep) !== undefined;
      const actions = consumeActions();
      playerSystem(world, dt, spawn);
      pirateTeamLobbySystem(world);
      vehicleMovementSystem(world, dt);
      cameraSystem(world, camera, dt);
      const footballHandled = footballControlSystem(world, camera, dt, actions.tap, actions) || mazeControlSystem(world);
      const heistHandled = heistControlSystem(world, camera, actions, dt);
      const deliveryHandled = deliveryControlSystem(world, camera, actions);
      const skyfallHandled = skyfallControlSystem(world, dt);
      const planetHandled = planetControlSystem(world, camera, dt, actions);
      const deepHandled = deepControlSystem(world, dt, actions);
      const roleplayHandled = roleplayControlSystem(world, actions, dt);
      tickSeasonalRace();
      const christmasGiftHandled = useGameStore.getState().gameplayMode === 'christmas' && actions.place + actions.harvest + actions.interact > 0 && deliverChristmasGift(world);
      const halloweenCandyHandled = ['easter', 'halloween'].includes(useGameStore.getState().gameplayMode) && actions.place + actions.harvest + actions.interact > 0 && collectSeasonalItem(world);
      const roleplayToolHandled = roleplayHandled && useGameStore.getState().selected === 'extinguisher' && itemSystem(world, camera, delta, actions);
      const modeHandled = footballHandled || heistHandled || deliveryHandled || skyfallHandled || planetHandled || deepHandled || roleplayHandled || christmasGiftHandled || halloweenCandyHandled;
      const heistWeaponHandled = heistHandled && ['pistol_iron', 'rifle_auto', 'bow'].includes(String(useGameStore.getState().selected)) && itemSystem(world, camera, delta, actions);
      const cleaningHandled = !heistWeaponHandled && !sleeping && !modeHandled && useGameStore.getState().selected === 'paint_cleaning_bucket' && itemSystem(world, camera, delta, actions);
      const petHandled = !sleeping && animalInteractionSystem(world, camera, 0, 0, actions.pet);
      const animalHandled = petHandled || !heistWeaponHandled && !cleaningHandled && !sleeping && !modeHandled && animalInteractionSystem(world, camera, actions.harvest + actions.interact, actions.tap);
      const tradeHandled = !heistWeaponHandled && !animalHandled && !sleeping && !modeHandled && tradeInteractionSystem(world, camera, actions.place + actions.harvest + actions.tap + actions.interact);
      const mount = world.queryFirst(Player)?.get(PlayerMount);
      const dismountHandled = !sleeping && !modeHandled && Boolean(mount?.vehicle) && vehicleInteractionSystem(world, camera, actions.place + actions.harvest + actions.tap + actions.interact, true);
      const itemHandled = heistWeaponHandled || roleplayToolHandled || cleaningHandled || (!animalHandled && !tradeHandled && !dismountHandled && !modeHandled && !sleeping && itemSystem(world, camera, delta, actions));
      const placingWhileMounted = Boolean(mount?.vehicle && (mount.kind === 'horse' || mount.kind === 'camel')) && typeof useGameStore.getState().selected === 'number';
      const vehicleHandled = dismountHandled || (!sleeping && !modeHandled && !itemHandled && vehicleInteractionSystem(world, camera, placingWhileMounted ? 0 : actions.place + actions.harvest, false, actions.place > 0));
      const cannonHandled = !sleeping && !modeHandled && vehicleWeaponSystem(world, camera, delta, actions.tap);
      const vehicleTarget = !sleeping && !modeHandled && (cannonHandled || vehicleCombatSystem(world, camera, dt, actions.tap));
      const animalTarget = !sleeping && !modeHandled && !vehicleTarget && animalCombatSystem(world, camera, dt, actions.tap);
      if (!seasonalVillage || tickPassed(animalTicks, world, 50)) animalSystem(world, Math.min(delta, 2));
      if (!seasonalVillage || tickPassed(soundTicks, world, 100)) animalSoundSystem(world, Math.min(delta, 0.25));
      if (!seasonalVillage || tickPassed(traderTicks, world, 100)) traderSystem(world, Math.min(delta, 0.25));
      churchHauntSystem(world, dt);
      fishSystem(world, dt);
      meatDropSystem(world, dt);
      droppedItemSystem(world, dt);
      bombSystem(world, delta);
      projectileSystem(world, dt);
      explosionSystem(world, dt);
      saplingSystem(world, dt);
      fireSystem(world, dt);
      waterSystem(world, dt);
      sleepSystem(world, dt);
      if (effectSystem(world, dt)) invalidate();
      const selected = useGameStore.getState().selected;
      const heistBlockActions = heistHandled && (selected === BlockKind.Ladder || selected === BlockKind.Tnt);
      const adventureBlockActions = planetHandled || roleplayHandled;
      const remainingActions = sleeping || modeHandled && !heistBlockActions && !adventureBlockActions || animalHandled || vehicleHandled || tradeHandled || itemHandled ? { place: 0, harvest: 0 } : actions;
      blockSystem(world, camera, dt, footballHandled || animalTarget || vehicleTarget || sleeping, remainingActions);
    } else {
      cameraSystem(world, camera, delta);
      const targetEntity = world.queryFirst(BlockTarget);
      const target = targetEntity?.get(BlockTarget);
      const mesh = targetEntity?.get(TargetMesh)?.value;
      const placementMesh = targetEntity?.get(PlacementMesh)?.value;
      if (target) target.visible = false;
      if (mesh) mesh.visible = false;
      if (placementMesh) placementMesh.visible = false;
      const store = useGameStore.getState();
      if (store.miningProgress !== 0) store.setMiningProgress(0);
    }
    updateAmbientSounds(world, useGameStore.getState().mode === 'play');
    updateSirenAudibility(world);
    const playerEntity = world.queryFirst(Player);
    const player = playerEntity?.get(PlayerPosition);
    const vehiclePosition = playerEntity?.get(PlayerMount)?.vehicle?.get(VehiclePosition);
    if (player && !seasonalVillage) streamChunks(world, vehiclePosition?.x ?? player.x, vehiclePosition?.z ?? player.z, VIEW_DISTANCE);
    environmentSystem(world, delta, camera);
    saveSystem(world, delta);
  });
  return null;
}
