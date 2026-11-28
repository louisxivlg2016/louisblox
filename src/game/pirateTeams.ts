export type PirateTeam = 'red' | 'blue' | 'green' | 'yellow';

export const PIRATE_TEAMS: readonly PirateTeam[] = ['red', 'blue', 'green', 'yellow'];
export const DEFAULT_PIRATE_TEAMS: readonly PirateTeam[] = ['red', 'blue'];

export const PIRATE_OBJECTIVES: Record<PirateTeam, { x: number; y: number; z: number }> = {
  red: { x: -16, y: 7, z: 0 },
  blue: { x: 16, y: 7, z: 0 },
  green: { x: -48, y: 7, z: 0 },
  yellow: { x: 48, y: 7, z: 0 },
};

let activeTeams: readonly PirateTeam[] = DEFAULT_PIRATE_TEAMS;

export function activePirateTeams() {
  return activeTeams;
}

export function setActivePirateTeams(teams: readonly PirateTeam[]) {
  activeTeams = PIRATE_TEAMS.filter((team) => teams.includes(team));
  if (activeTeams.length === 0) activeTeams = DEFAULT_PIRATE_TEAMS;
}

export function isPirateTeam(value: unknown): value is PirateTeam {
  return typeof value === 'string' && (PIRATE_TEAMS as readonly string[]).includes(value);
}
