import { CHUNK_SIZE } from './levels';
import type { GeneratedChunk } from './levels';
import { BlockKind } from './voxel';
import type { Voxel } from './voxel';
import type { SelectedKind } from './items';
import type { BattleTeam } from './battleArena';
import { addPirateShip, PIRATE_CHEST_OFFSETS } from './pirateShipGeometry';
import { translate } from './language';
import { activePirateTeams, PIRATE_OBJECTIVES, PIRATE_TEAMS } from './pirateTeams';
import type { PirateTeam } from './pirateTeams';
import { addPirateLobby, PIRATE_LOBBY_SPAWN } from './pirateLobby';

export { PIRATE_CHEST_OFFSETS } from './pirateShipGeometry';
export { PIRATE_OBJECTIVES } from './pirateTeams';

export type PirateKit = 'defender' | 'gunner' | 'raider';
export const PIRATE_WATER_Y = 4.5;

export const PIRATE_KITS = (): Record<PirateKit, { name: string; description: string; hotbar: SelectedKind[] }> => ({
  defender: { name: translate('Défenseur', 'Defender'), description: translate('Épée, murs et nourriture pour protéger le trésor.', 'Sword, walls, and food to protect the treasure.'), hotbar: ['pistol_bomb', BlockKind.Tnt, BlockKind.OakPlanks, 'pickaxe_diamond'] },
  gunner: { name: translate('Artilleur', 'Gunner'), description: translate('Canons, fusil et arc pour bombarder les autres navires.', 'Cannons, rifle, and bow to bombard other ships.'), hotbar: ['pistol_bomb', 'rifle_auto', 'bow', BlockKind.Tnt, 'cannon', BlockKind.OakPlanks, 'cooked_meat', 'sword_iron', BlockKind.Stone, 'apple'] },
  raider: { name: translate('Abordeur', 'Raider'), description: translate('Pioche, épée et TNT pour construire et attaquer la cale.', 'Pickaxe, sword, and TNT to build and attack the hold.'), hotbar: ['sword_diamond', 'pickaxe_diamond', BlockKind.Tnt, BlockKind.OakPlanks, 'pistol_bomb', 'bow', 'cooked_meat', BlockKind.Stone, BlockKind.OakPlanks, 'apple'] },
});

export const PIRATE_LOADOUT: SelectedKind[] = ['pistol_bomb', BlockKind.Tnt, BlockKind.OakPlanks, 'pickaxe_diamond'];

export const PIRATE_SHOP = () => [
  { item: 'sword_diamond', name: translate('Épée en diamant', 'Diamond Sword'), cost: 12 },
  { item: 'bow', name: 'Arc', cost: 6 },
  { item: 'pistol_bomb', name: translate('Pistolet lance-bombes', 'Bomb Launcher'), cost: 10 },
  { item: 'Tnt', name: 'TNT', cost: 5 },
  { item: 'OakPlanks', name: translate('Planches de chêne', 'Oak Planks'), cost: 3 },
  { item: 'apple', name: translate('Pomme', 'Apple'), cost: 2 },
  { item: 'parachute', name: 'Parachute', cost: 20 },
  { item: 'mystery', name: translate('Kit mystère', 'Mystery Kit'), cost: 500 },
];

export function pirateSpawn(team: PirateTeam) {
  return { x: PIRATE_OBJECTIVES[team].x, y: 6.51, z: 3 };
}

export function pirateLobbySpawn() {
  return { ...PIRATE_LOBBY_SPAWN };
}

export function generatePirateChunk(cx: number, cz: number, teams: readonly PirateTeam[] = activePirateTeams()): GeneratedChunk {
  const blocks: Voxel[] = [];
  for (let x = cx * CHUNK_SIZE; x < (cx + 1) * CHUNK_SIZE; x += 1) {
    for (let z = cz * CHUNK_SIZE; z < (cz + 1) * CHUNK_SIZE; z += 1) {
      if (Math.abs(x) > 64 || Math.abs(z) > 48) continue;
      blocks.push({ x, y: 1, z, kind: BlockKind.Sand, protected: true });
      for (let y = 2; y <= 4; y += 1) blocks.push({ x, y, z, kind: BlockKind.Water });
    }
  }
  for (const team of teams.length > 0 ? teams : PIRATE_TEAMS.slice(0, 2)) {
    const center = PIRATE_OBJECTIVES[team].x;
    if (Math.abs(cx * CHUNK_SIZE + 8 - center) <= 16 && cx * CHUNK_SIZE <= center + 7 && cx * CHUNK_SIZE + CHUNK_SIZE - 1 >= center - 7) addPirateShip(blocks, center, team);
  }
  addPirateLobby(blocks, cx, cz, false);
  return { blocks, water: [] };
}

export function isPirateObjective(x: number, y: number, z: number) {
  return PIRATE_TEAMS.find((team) => {
    const objective = PIRATE_OBJECTIVES[team];
    return PIRATE_CHEST_OFFSETS.some(([dx, dy, dz]) => objective.x + dx === x && objective.y + dy === y && objective.z + dz === z);
  });
}

export function teamObjective(team: BattleTeam | null) {
  return team === 'red' ? 'blue' : 'red';
}
