import { BLOCK_INFO, BlockKind, voxelKey } from './voxel';
import type { Voxel } from './voxel';
import { translate } from './language';
import { isSelectedKind, ITEM_META, selectionInfo } from './items';
import type { SelectedKind } from './items';
import { isSeason } from './seasons';
import type { Season } from './seasons';

export const CUSTOM_WORLD_RADIUS = 64;
export const CUSTOM_WORLD_MAX_Y = 64;
export const CUSTOM_WORLD_MAX_BLOCKS = 12000;
export const CUSTOM_WORLD_MAX_SOURCE = 240000;
export const INFINITE_EDITOR_COORDINATE = 1000000000;

export type CustomTerrain = 'flat' | 'natural';
export type CustomEntitySpawn = { kind: import('./animals').AnimalKind; x: number; y: number; z: number };
export type CustomWorldImage = { x: number; y: number; z: number; url: string; width: number; height: number };
export type CustomCharacterKind = 'worker' | 'trader' | 'princess' | 'knight' | 'pirate' | 'police' | 'explorer';
export type CustomCharacter = { x: number; y: number; z: number; kind: CustomCharacterKind; name?: string };
export type CustomWorldDefinition = {
  version: 1;
  terrain: CustomTerrain;
  source: string;
  blocks: Voxel[];
  infinite?: boolean;
  environment?: { time?: 'day' | 'night'; weather?: 'clear' | 'rain' | 'snow' };
  spawns?: CustomEntitySpawn[];
  images?: CustomWorldImage[];
  characters?: CustomCharacter[];
};

export const DEFAULT_WORLD_SOURCE = `terrain("plat");

// Une plateforme et deux piliers pour commencer.
remplir(-5, 1, -5, 5, 1, 5, "planches_chene");
remplir(-5, 2, -5, -5, 4, -5, "brique_beige");
remplir(5, 2, -5, 5, 4, -5, "brique_beige");
bloc(0, 2, -4, "bougie");

// Tu peux aussi faire des boucles :
// for (let x = -3; x <= 3; x += 1) {
//   bloc(x, 2, 3, "beton_bleu");
// }`;

function identifier(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function validImageUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 1 || value.length > 200000) return false;
  return /^https:\/\/[^\s"']+$/.test(value) || /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(value);
}

function customCharacterKind(value: unknown): CustomCharacterKind | null {
  if (typeof value !== 'string') return null;
  const aliases = new Map<string, CustomCharacterKind>([['travailleur', 'worker'], ['worker', 'worker'], ['marchand', 'trader'], ['trader', 'trader'], ['princesse', 'princess'], ['princess', 'princess'], ['chevalier', 'knight'], ['knight', 'knight'], ['pirate', 'pirate'], ['policier', 'police'], ['police', 'police'], ['explorateur', 'explorer'], ['explorer', 'explorer']]);
  return aliases.get(identifier(value)) ?? null;
}

export function worldBlockId(kind: BlockKind) {
  return identifier(BLOCK_INFO[kind].name);
}

const blockAliases = new Map<string, BlockKind>();
for (const [name, value] of Object.entries(BlockKind)) {
  if (!Number.isInteger(value) || !(value in BLOCK_INFO)) continue;
  const kind = value as BlockKind;
  blockAliases.set(identifier(name), kind);
  blockAliases.set(worldBlockId(kind), kind);
  blockAliases.set(worldBlockId(kind).replace(/_de_|_du_|_des_|_la_|_le_/g, '_'), kind);
}
blockAliases.set('eau', BlockKind.CalmWater);
blockAliases.set('eau_inondation', BlockKind.Water);
blockAliases.set('ble', BlockKind.Wheat);
blockAliases.set('mais', BlockKind.Corn);
blockAliases.set('tomate', BlockKind.Tomato);
blockAliases.set('carotte', BlockKind.Carrot);
blockAliases.set('pasteque', BlockKind.Watermelon);

export function resolveWorldBlock(value: string) {
  return blockAliases.get(identifier(value));
}

export type EditorBlockCategory = { id: string; name: string; kinds: BlockKind[] };

export const EDITOR_BLOCK_CATEGORIES: EditorBlockCategory[] = [
  { id: 'nature', name: 'Terrain and ores', kinds: [BlockKind.Grass, BlockKind.ForestGrass, BlockKind.AutumnGrass, BlockKind.JungleGrass, BlockKind.Dirt, BlockKind.Stone, BlockKind.Sand, BlockKind.Snow, BlockKind.Bedrock, BlockKind.CoalOre, BlockKind.IronOre, BlockKind.GoldOre, BlockKind.DiamondOre] },
  { id: 'plants', name: 'Trees and crops', kinds: [BlockKind.Wood, BlockKind.Leaves, BlockKind.PineLeaves, BlockKind.AutumnLeaves, BlockKind.JungleLeaves, BlockKind.JungleVine, BlockKind.Apple, BlockKind.Cactus, BlockKind.OakSapling, BlockKind.PineSapling, BlockKind.AutumnSapling, BlockKind.Corn, BlockKind.Wheat, BlockKind.Tomato, BlockKind.Carrot, BlockKind.Watermelon] },
  { id: 'wood', name: translate('Bois et briques', 'Wood and bricks'), kinds: [BlockKind.OakPlanks, BlockKind.PinePlanks, BlockKind.AutumnPlanks, BlockKind.BeigeBrick, BlockKind.WhiteBrick, BlockKind.GrayBrick, BlockKind.RedBrick, ...Array.from({ length: 17 }, (_, index) => (BlockKind.ThinPlanksWhite + index) as BlockKind)] },
  { id: 'concrete', name: translate('Béton', 'Concrete'), kinds: Array.from({ length: 16 }, (_, index) => (BlockKind.ConcreteWhite + index) as BlockKind) },
  { id: 'stairs', name: 'Stairs', kinds: Array.from({ length: 34 }, (_, index) => (BlockKind.StairOak + index) as BlockKind) },
  { id: 'slabs', name: translate('Plaques', 'Slabs'), kinds: Array.from({ length: 51 }, (_, index) => (BlockKind.SlabOak + index) as BlockKind) },
  { id: 'carpets', name: translate('Tapis', 'Carpets'), kinds: Array.from({ length: 16 }, (_, index) => (BlockKind.CarpetWhite + index) as BlockKind) },
  { id: 'glass', name: translate('Verre, eau et glace', 'Glass, water, and ice'), kinds: [BlockKind.Glass, ...Array.from({ length: 16 }, (_, index) => (BlockKind.GlassWhite + index) as BlockKind), BlockKind.Water, BlockKind.CalmWater, BlockKind.Ice] },
  { id: 'doors', name: 'Doors and trapdoors', kinds: [...Array.from({ length: 32 }, (_, index) => (BlockKind.DoorWhite + index) as BlockKind), ...Array.from({ length: 3 }, (_, index) => (BlockKind.TrapdoorIron + index) as BlockKind)] },
  { id: 'furniture', name: translate('Maison et décoration', 'Home and decoration'), kinds: [BlockKind.Chest, BlockKind.Furnace, BlockKind.Ladder, BlockKind.Sign, BlockKind.Candle, BlockKind.Lantern, BlockKind.ModernCeilingLight, BlockKind.Tnt, BlockKind.Campfire, BlockKind.Wildfire, BlockKind.Food, ...Array.from({ length: 17 }, (_, index) => (BlockKind.Bed + index) as BlockKind)] },
  { id: 'street', name: 'Street and rails', kinds: [BlockKind.Rail, BlockKind.TrafficLight, BlockKind.StreetLamp, BlockKind.ParisStreetLamp, ...Array.from({ length: 12 }, (_, index) => (BlockKind.StopSign + index) as BlockKind), BlockKind.ParisStreetSign] },
  { id: 'lighting', name: translate('Lumières et feu', 'Lighting and fire'), kinds: [BlockKind.Candle, BlockKind.Lantern, BlockKind.ModernCeilingLight, BlockKind.Campfire, BlockKind.Wildfire, BlockKind.StreetLamp, BlockKind.ParisStreetLamp] },
  { id: 'storage', name: translate('Rangement et ateliers', 'Storage and workstations'), kinds: [BlockKind.Chest, BlockKind.Furnace, BlockKind.Ladder, BlockKind.Sign] },
  { id: 'beds', name: translate('Lits et chambres', 'Beds and bedrooms'), kinds: Array.from({ length: 17 }, (_, index) => (BlockKind.Bed + index) as BlockKind) },
  { id: 'food', name: translate('Nourriture et cultures', 'Food and crops'), kinds: [BlockKind.Food, BlockKind.Wheat, BlockKind.Corn, BlockKind.Tomato, BlockKind.Carrot, BlockKind.Watermelon, BlockKind.Apple] },
  { id: 'mechanisms', name: translate('Mécanismes et explosifs', 'Mechanisms and explosives'), kinds: [BlockKind.Tnt, BlockKind.TrafficLight, BlockKind.Sign, BlockKind.Rail] },
];

type Value = number | string | boolean | undefined;
type Token = { type: 'number' | 'string' | 'name' | 'symbol' | 'end'; value: string; line: number };
type Expression =
  | { type: 'value'; value: Value }
  | { type: 'name'; name: string; line: number }
  | { type: 'unary'; operator: string; argument: Expression; line: number }
  | { type: 'binary'; operator: string; left: Expression; right: Expression; line: number }
  | { type: 'assignment'; name: string; operator: string; value: Expression; line: number }
  | { type: 'update'; name: string; amount: number; line: number }
  | { type: 'call'; name: string; args: Expression[]; line: number };
type Statement =
  | { type: 'expression'; expression: Expression }
  | { type: 'declaration'; name: string; value: Expression; line: number }
  | { type: 'block'; body: Statement[] }
  | { type: 'if'; condition: Expression; yes: Statement; no?: Statement }
  | { type: 'for'; init?: Statement; condition?: Expression; update?: Expression; body: Statement; line: number }
  | { type: 'break' | 'continue' };

function tokenize(source: string) {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  const symbols = ['===', '!==', '<=', '>=', '==', '!=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '++', '--'];
  while (index < source.length) {
    const char = source[index];
    if (char === '\n') { line += 1; index += 1; continue; }
    if (/\s/.test(char)) { index += 1; continue; }
    if (source.startsWith('//', index)) {
      const end = source.indexOf('\n', index + 2);
      index = end < 0 ? source.length : end;
      continue;
    }
    if (source.startsWith('/*', index)) {
      const end = source.indexOf('*/', index + 2);
      if (end < 0) throw new Error(translate(`Ligne ${line} : commentaire non terminé.`, `Line ${line}: unterminated comment.`));
      line += source.slice(index, end + 2).split('\n').length - 1;
      index = end + 2;
      continue;
    }
    if (/[0-9]/.test(char)) {
      const match = /^(?:\d+\.?\d*|\.\d+)/.exec(source.slice(index));
      if (match) {
        tokens.push({ type: 'number', value: match[0], line });
        index += match[0].length;
        continue;
      }
    }
    if (/[A-Za-z_$]/.test(char)) {
      const match = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(source.slice(index))!;
      tokens.push({ type: 'name', value: match[0], line });
      index += match[0].length;
      continue;
    }
    if (char === '"' || char === "'") {
      let value = '';
      let end = index + 1;
      while (end < source.length && source[end] !== char) {
        if (source[end] === '\n') throw new Error(translate(`Ligne ${line} : texte non terminé.`, `Line ${line}: unterminated text.`));
        if (source[end] === '\\') {
          end += 1;
          if (end >= source.length) break;
          const escaped = source[end];
          value += escaped === 'n' ? '\n' : escaped === 't' ? '\t' : escaped;
        } else value += source[end];
        end += 1;
      }
      if (source[end] !== char) throw new Error(translate(`Ligne ${line} : texte non terminé.`, `Line ${line}: unterminated text.`));
      tokens.push({ type: 'string', value, line });
      index = end + 1;
      continue;
    }
    const symbol = symbols.find((candidate) => source.startsWith(candidate, index));
    if (symbol) {
      tokens.push({ type: 'symbol', value: symbol, line });
      index += symbol.length;
      continue;
    }
    if ('+-*/%<>=!(){};,'.includes(char)) {
      tokens.push({ type: 'symbol', value: char, line });
      index += 1;
      continue;
    }
    throw new Error(translate(`Ligne ${line} : le caractère « ${char} » n’est pas autorisé.`, `Line ${line}: character “${char}” is not allowed.`));
  }
  tokens.push({ type: 'end', value: '', line });
  return tokens;
}

class WorldCodeParser {
  private index = 0;
  constructor(private tokens: Token[]) {}
  private current() { return this.tokens[this.index]; }
  private match(value: string) {
    if (this.current().value !== value) return false;
    this.index += 1;
    return true;
  }
  private expect(value: string) {
    if (!this.match(value)) throw new Error(`Ligne ${this.current().line} : « ${value} » attendu.`);
  }
  private keyword(value: string) {
    return this.current().type === 'name' && this.match(value);
  }
  private name() {
    const token = this.current();
    if (token.type !== 'name') throw new Error(`Ligne ${token.line} : nom de variable attendu.`);
    this.index += 1;
    return token;
  }
  parse() {
    const body: Statement[] = [];
    while (this.current().type !== 'end') body.push(this.statement());
    return body;
  }
  private statement(): Statement {
    if (this.match(';')) return { type: 'block', body: [] };
    if (this.match('{')) {
      const body: Statement[] = [];
      while (!this.match('}')) {
        if (this.current().type === 'end') throw new Error(`Ligne ${this.current().line} : accolade fermante manquante.`);
        body.push(this.statement());
      }
      return { type: 'block', body };
    }
    if (this.keyword('if')) {
      this.expect('(');
      const condition = this.expression();
      this.expect(')');
      const yes = this.statement();
      const no = this.keyword('else') ? this.statement() : undefined;
      return { type: 'if', condition, yes, no };
    }
    if (this.keyword('for')) {
      const line = this.current().line;
      this.expect('(');
      let init: Statement | undefined;
      if (!this.match(';')) {
        init = this.simpleStatement();
        this.expect(';');
      }
      const condition = this.match(';') ? undefined : this.expression();
      if (condition) this.expect(';');
      const update = this.match(')') ? undefined : this.expression();
      this.expect(')');
      return { type: 'for', init, condition, update, body: this.statement(), line };
    }
    if (this.keyword('break')) { this.expect(';'); return { type: 'break' }; }
    if (this.keyword('continue')) { this.expect(';'); return { type: 'continue' }; }
    const statement = this.simpleStatement();
    this.expect(';');
    return statement;
  }
  private simpleStatement(): Statement {
    if (this.current().value === 'let' || this.current().value === 'const') {
      const line = this.current().line;
      this.index += 1;
      const name = this.name();
      this.expect('=');
      return { type: 'declaration', name: name.value, value: this.expression(), line };
    }
    return { type: 'expression', expression: this.expression() };
  }
  private expression(minPrecedence = 0): Expression {
    let left = this.prefix();
    const precedence: Record<string, number> = { '=': 1, '+=': 1, '-=': 1, '*=': 1, '/=': 1, '%=': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '===': 4, '!==': 4, '<': 5, '<=': 5, '>': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7 };
    while (precedence[this.current().value] > minPrecedence) {
      const operator = this.current().value;
      const line = this.current().line;
      const priority = precedence[operator];
      this.index += 1;
      const right = this.expression(priority);
      if (priority === 1) {
        if (left.type !== 'name') throw new Error(translate(`Ligne ${line} : seule une variable peut être modifiée.`, `Line ${line}: only a variable can be changed.`));
        left = { type: 'assignment', name: left.name, operator, value: right, line };
      } else left = { type: 'binary', operator, left, right, line };
    }
    if (minPrecedence === 0 && (this.current().value === '++' || this.current().value === '--')) {
      if (left.type !== 'name') throw new Error(translate(`Ligne ${this.current().line} : seule une variable peut être incrémentée.`, `Line ${this.current().line}: only a variable can be incremented.`));
      left = { type: 'update', name: left.name, amount: this.current().value === '++' ? 1 : -1, line: this.current().line };
      this.index += 1;
    }
    return left;
  }
  private prefix(): Expression {
    const token = this.current();
    if (this.match('!') || this.match('-') || this.match('+')) return { type: 'unary', operator: token.value, argument: this.expression(8), line: token.line };
    if (this.match('(')) {
      const value = this.expression();
      this.expect(')');
      return value;
    }
    if (token.type === 'number') { this.index += 1; return { type: 'value', value: Number(token.value) }; }
    if (token.type === 'string') { this.index += 1; return { type: 'value', value: token.value }; }
    if (token.value === 'true' || token.value === 'false') { this.index += 1; return { type: 'value', value: token.value === 'true' }; }
    if (token.type === 'name') {
      this.index += 1;
      if (this.match('(')) {
        const args: Expression[] = [];
        if (!this.match(')')) {
          do { args.push(this.expression()); } while (this.match(','));
          this.expect(')');
        }
        return { type: 'call', name: token.value, args, line: token.line };
      }
      return { type: 'name', name: token.value, line: token.line };
    }
    throw new Error(translate(`Ligne ${token.line} : expression incomplète ou instruction non autorisée.`, `Line ${token.line}: incomplete expression or unauthorized instruction.`));
  }
}

class Scope {
  private values = new Map<string, Value>();
  constructor(private parent?: Scope) {}
  declare(name: string, value: Value) { this.values.set(name, value); }
  has(name: string): boolean { return this.values.has(name) || (this.parent?.has(name) ?? false); }
  get(name: string): Value { return this.values.has(name) ? this.values.get(name) : this.parent?.get(name); }
  set(name: string, value: Value) {
    if (this.values.has(name)) this.values.set(name, value);
    else if (this.parent?.has(name)) this.parent.set(name, value);
    else throw new Error(`La variable « ${name} » n’existe pas.`);
  }
}

type CompiledWorld = Pick<CustomWorldDefinition, 'terrain' | 'blocks' | 'environment' | 'spawns' | 'images' | 'characters'>;

export function executeWorldCode(source: string, seed = 73421, terrainHeight: (x: number, z: number) => number = () => 0, infinite = false): CompiledWorld {
  if (typeof source !== 'string' || source.length > CUSTOM_WORLD_MAX_SOURCE) throw new Error(translate(`Le code est limité à ${CUSTOM_WORLD_MAX_SOURCE} caractères.`, `Code is limited to ${CUSTOM_WORLD_MAX_SOURCE} characters.`));
  const program = new WorldCodeParser(tokenize(source)).parse();
  const blocks = new Map<string, Voxel>();
  const spawns: CustomEntitySpawn[] = [];
  const images: CustomWorldImage[] = [];
  const characters: CustomCharacter[] = [];
  const environment: CustomWorldDefinition['environment'] = {};
  let terrain: CustomTerrain = 'flat';
  let operations = 0;
  let randomState = seed >>> 0;
  let mixedSeasons: Season[] = [];
  const seasonZones: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; season: Season }> = [];
  const seasonFor = (x: number, z: number): Season | undefined => {
    const zone = seasonZones.find((candidate) => x >= candidate.minX && x <= candidate.maxX && z >= candidate.minZ && z <= candidate.maxZ);
    if (zone) return zone.season;
    return mixedSeasons.length > 0 ? mixedSeasons[Math.abs(x + z) % mixedSeasons.length] : undefined;
  };
  const tick = (line?: number) => {
    operations += 1;
    if (operations > 250000) throw new Error(translate(`Ligne ${line ?? 1} : le code fait trop d’opérations. Réduis les boucles.`, `Line ${line ?? 1}: code performs too many operations. Reduce the loops.`));
  };
  const number = (value: Value, name: string, line: number) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(translate(`Ligne ${line} : ${name} doit être un nombre fini.`, `Line ${line}: ${name} must be a finite number.`));
    return value;
  };
  const integer = (value: Value, name: string, line: number) => {
    const result = number(value, name, line);
    if (!Number.isInteger(result)) throw new Error(translate(`Ligne ${line} : ${name} doit être un nombre entier.`, `Line ${line}: ${name} must be an integer.`));
    return result;
  };
  const position = (args: Value[], offset: number, line: number): [number, number, number] => {
    const x = integer(args[offset], 'x', line);
    const y = integer(args[offset + 1], 'y', line);
    const z = integer(args[offset + 2], 'z', line);
    const limit = infinite ? INFINITE_EDITOR_COORDINATE : CUSTOM_WORLD_RADIUS;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(z) || Math.abs(x) > limit || Math.abs(z) > limit || y < 1 || y > CUSTOM_WORLD_MAX_Y) throw new Error(infinite ? translate(`Ligne ${line} : coordonnées entières trop grandes, y entre 1 et ${CUSTOM_WORLD_MAX_Y}.`, `Line ${line}: integer coordinates too large, y from 1 to ${CUSTOM_WORLD_MAX_Y}.`) : translate(`Ligne ${line} : x et z entre -${CUSTOM_WORLD_RADIUS} et ${CUSTOM_WORLD_RADIUS}, y entre 1 et ${CUSTOM_WORLD_MAX_Y}.`, `Line ${line}: x and z from -${CUSTOM_WORLD_RADIUS} to ${CUSTOM_WORLD_RADIUS}, y from 1 to ${CUSTOM_WORLD_MAX_Y}.`));
    return [x, y, z];
  };
  const kind = (value: Value, line: number) => {
    if (typeof value !== 'string') throw new Error(translate(`Ligne ${line} : écris le nom du bloc entre guillemets.`, `Line ${line}: write the block name in quotes.`));
    const result = resolveWorldBlock(value);
    if (result === undefined) throw new Error(translate(`Ligne ${line} : bloc « ${value} » inconnu. Choisis un nom dans l’éditeur.`, `Line ${line}: unknown block “${value}”. Choose a name in the editor.`));
    return result;
  };
  const shopItem = (value: Value, line: number): SelectedKind => {
    if (typeof value !== 'string') throw new Error(translate(`Ligne ${line} : écris le nom de l’objet entre guillemets.`, `Line ${line}: write the item name in quotes.`));
    if (isSelectedKind(value)) return value;
    for (const [id, meta] of Object.entries(ITEM_META)) if (identifier(id) === identifier(value) || identifier(meta.name) === identifier(value)) return id as SelectedKind;
    const block = resolveWorldBlock(value);
    if (block !== undefined) return block;
    throw new Error(translate(`Ligne ${line} : objet « ${value} » inconnu.`, `Line ${line}: unknown item “${value}”.`));
  };
  const seasonName = (value: Value, line: number): Season => {
    const names: Record<string, Season> = { printemps: 'spring', spring: 'spring', ete: 'summer', summer: 'summer', automne: 'autumn', autumn: 'autumn', hiver: 'winter', winter: 'winter' };
    const season = typeof value === 'string' ? names[identifier(value)] : undefined;
    if (!season) throw new Error(translate(`Ligne ${line} : choisis printemps, ete, automne ou hiver.`, `Line ${line}: choose spring, summer, autumn, or winter.`));
    return season;
  };
  const put = (x: number, y: number, z: number, block: BlockKind, line: number, protectedBlock = false, open = false) => {
    tick(line);
    const key = voxelKey(x, y, z);
    if (!blocks.has(key) && blocks.size >= CUSTOM_WORLD_MAX_BLOCKS) throw new Error(translate(`Ligne ${line} : la construction est limitée à ${CUSTOM_WORLD_MAX_BLOCKS} blocs.`, `Line ${line}: construction is limited to ${CUSTOM_WORLD_MAX_BLOCKS} blocks.`));
    const season = seasonFor(x, z);
    blocks.set(key, { x, y, z, kind: block, ...(protectedBlock ? { protected: true } : {}), ...(open ? { open: true } : {}), ...(season ? { season } : {}) });
  };
  const arity = (args: Value[], count: number, name: string, line: number) => {
    if (args.length !== count) throw new Error(`Ligne ${line} : ${name} attend ${count} arguments.`);
  };
  const call = (name: string, args: Value[], line: number): Value => {
    tick(line);
    if (name === 'terrain') {
      arity(args, 1, name, line);
      const value = args[0];
      if (value !== 'plat' && value !== 'nature') throw new Error(`Ligne ${line} : terrain accepte « plat » ou « nature ».`);
      terrain = value === 'nature' ? 'natural' : 'flat';
      return;
    }
    if (name === 'saisons') {
      if (args.length < 1 || args.length > 4) throw new Error(translate(`Ligne ${line} : saisons attend entre 1 et 4 saisons.`, `Line ${line}: seasons expects between 1 and 4 seasons.`));
      mixedSeasons = args.map((value) => seasonName(value, line));
      for (const block of blocks.values()) {
        const season = seasonFor(block.x, block.z);
        if (season) block.season = season;
        else delete block.season;
      }
      return;
    }
    if (name === 'saison') {
      arity(args, 5, name, line);
      const x1 = integer(args[0], 'x1', line);
      const z1 = integer(args[1], 'z1', line);
      const x2 = integer(args[2], 'x2', line);
      const z2 = integer(args[3], 'z2', line);
      const season = seasonName(args[4], line);
      seasonZones.push({ minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2), season });
      for (const block of blocks.values()) {
        const next = seasonFor(block.x, block.z);
        if (next) block.season = next;
        else delete block.season;
      }
      return;
    }
    if (name === 'checkpoint') {
      arity(args, 3, name, line);
      const [x, y, z] = position(args, 0, line);
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'checkpoint' }, text: 'Enregistrer le checkpoint' });
      return;
    }
    if (name === 'message') {
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      if (typeof args[3] !== 'string') throw new Error(translate(`Ligne ${line} : écris le message entre guillemets.`, `Line ${line}: write the message in quotes.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'message' }, text: args[3].slice(0, 120) });
      return;
    }
    if (name === 'vitesse' || name === 'saut' || name === 'invisible') {
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      const duration = integer(args[3], 'durée', line);
      if (duration < 1 || duration > 3600) throw new Error(translate(`Ligne ${line} : la durée doit être entre 1 et 3600 secondes.`, `Line ${line}: duration must be between 1 and 3600 seconds.`));
      const effect = name === 'vitesse' ? 'speed' : name === 'saut' ? 'jump' : 'invisibility';
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'effect', effect, price: duration }, text: `${name} · ${duration} secondes` });
      return;
    }
    if (name === 'piege') {
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      const damage = integer(args[3], 'dégâts', line);
      if (damage < 1 || damage > 10) throw new Error(translate(`Ligne ${line} : les dégâts doivent être entre 1 et 10.`, `Line ${line}: damage must be between 1 and 10.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'trap', price: damage }, text: `Piège · ${damage} dégâts` });
      return;
    }
    if (name === 'escalier') {
      if (args.length !== 5 && args.length !== 6) throw new Error(translate(`Ligne ${line} : escalier attend x, y, z, hauteur et bloc.`, `Line ${line}: stairs expects x, y, z, height, and block.`));
      const [x, y, z] = position(args, 0, line);
      const height = integer(args[3], 'hauteur', line);
      if (height < 1 || height > 32) throw new Error(translate(`Ligne ${line} : la hauteur doit être entre 1 et 32.`, `Line ${line}: height must be between 1 and 32.`));
      const material = kind(args[4], line);
      const block = material === BlockKind.Wood ? BlockKind.StairOak : material;
      if (block < BlockKind.StairOak || block > BlockKind.StairBedrock) throw new Error(translate(`Ligne ${line} : choisis un bloc de type escalier.`, `Line ${line}: choose a stair block.`));
      for (let index = 0; index < height; index += 1) put(x, y + index, z - index, block, line, args[5] === true);
      return;
    }
    if (name === 'donner') {
      arity(args, 5, name, line);
      const [x, y, z] = position(args, 0, line);
      const item = shopItem(args[3], line);
      const count = integer(args[4], 'quantité', line);
      if (count < 1 || count > 999) throw new Error(translate(`Ligne ${line} : la quantité doit être entre 1 et 999.`, `Line ${line}: count must be between 1 and 999.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'gift', item, count }, text: `Recevoir ${selectionInfo(item).name} ×${count}` });
      return;
    }
    if (name === 'soin') {
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      const amount = integer(args[3], 'soin', line);
      if (amount < 1 || amount > 10) throw new Error(translate(`Ligne ${line} : le soin doit être entre 1 et 10.`, `Line ${line}: healing must be between 1 and 10.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'heal', price: amount }, text: `Récupérer ${amount} vies` });
      return;
    }
    if (name === 'teleporter') {
      arity(args, 6, name, line);
      const [x, y, z] = position(args, 0, line);
      const [dx, dy, dz] = position(args, 3, line);
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'teleport', destination: { x: dx, y: dy, z: dz } }, text: `Téléporter vers ${dx}, ${dy}, ${dz}` });
      return;
    }
    if (name === 'image') {
      if (args.length < 4 || args.length > 6) throw new Error(translate(`Ligne ${line} : image attend x, y, z, une adresse et facultativement largeur et hauteur.`, `Line ${line}: image expects x, y, z, an address, and optional width and height.`));
      const [x, y, z] = position(args, 0, line);
      if (!validImageUrl(args[3])) throw new Error(translate(`Ligne ${line} : utilise une adresse https ou une image PNG, JPEG, GIF ou WebP importée.`, `Line ${line}: use an https address or an imported PNG, JPEG, GIF, or WebP image.`));
      const width = args[4] === undefined ? 4 : number(args[4], 'largeur', line);
      const height = args[5] === undefined ? 4 : number(args[5], 'hauteur', line);
      if (width < 0.5 || width > 16 || height < 0.5 || height > 16) throw new Error(translate(`Ligne ${line} : la largeur et la hauteur doivent être entre 0.5 et 16.`, `Line ${line}: width and height must be between 0.5 and 16.`));
      if (images.length >= 40) throw new Error(translate(`Ligne ${line} : maximum 40 images par monde.`, `Line ${line}: maximum 40 images per world.`));
      images.push({ x, y, z, url: args[3], width, height });
      return;
    }
    if (name === 'bot' || name === 'marchand') {
      if (args.length < 3 || args.length > 5) throw new Error(translate(`Ligne ${line} : ${name} attend x, y, z, un type ou un nom, puis facultativement un nom.`, `Line ${line}: ${name} expects x, y, z, a kind or a name, then an optional name.`));
      const [x, y, z] = position(args, 0, line);
      const characterKind = name === 'marchand' ? 'trader' : args[3] === undefined ? 'trader' : customCharacterKind(args[3]);
      if (!characterKind) throw new Error(translate(`Ligne ${line} : choisis travailleur, marchand, princesse, chevalier, pirate, policier ou explorateur.`, `Line ${line}: choose worker, trader, princess, knight, pirate, police, or explorer.`));
      const nameArg = name === 'marchand' ? args[3] : args[4];
      if (nameArg !== undefined && typeof nameArg !== 'string') throw new Error(translate(`Ligne ${line} : le nom doit être entre guillemets.`, `Line ${line}: the name must be in quotes.`));
      if (characters.length >= 100) throw new Error(translate(`Ligne ${line} : maximum 100 personnages par monde.`, `Line ${line}: maximum 100 characters per world.`));
      characters.push({ x, y, z, kind: characterKind, ...(typeof nameArg === 'string' && nameArg.trim() ? { name: nameArg.trim().slice(0, 24) } : {}) });
      return;
    }
    if (name === 'personnage') {
      if (args.length !== 4 && args.length !== 5) throw new Error(translate(`Ligne ${line} : personnage attend x, y, z, un type et facultativement un nom.`, `Line ${line}: character expects x, y, z, a kind, and an optional name.`));
      const [x, y, z] = position(args, 0, line);
      const characterKind = customCharacterKind(args[3]);
      if (!characterKind) throw new Error(translate(`Ligne ${line} : choisis travailleur, marchand, princesse, chevalier, pirate, policier ou explorateur.`, `Line ${line}: choose worker, trader, princess, knight, pirate, police, or explorer.`));
      if (args[4] !== undefined && typeof args[4] !== 'string') throw new Error(translate(`Ligne ${line} : le nom doit être entre guillemets.`, `Line ${line}: the name must be in quotes.`));
      if (characters.length >= 100) throw new Error(translate(`Ligne ${line} : maximum 100 personnages par monde.`, `Line ${line}: maximum 100 characters per world.`));
      characters.push({ x, y, z, kind: characterKind, ...(typeof args[4] === 'string' && args[4].trim() ? { name: args[4].trim().slice(0, 24) } : {}) });
      return;
    }
    if (name === 'bombe' || name === 'feu_artifice') {
      if (args.length !== 3 && args.length !== 4) throw new Error(translate(`Ligne ${line} : ${name} attend x, y, z et facultativement une quantité.`, `Line ${line}: ${name} expects x, y, z, and an optional count.`));
      const [x, y, z] = position(args, 0, line);
      const count = args[3] === undefined ? 1 : integer(args[3], 'quantité', line);
      if (count < 1 || count > 10) throw new Error(translate(`Ligne ${line} : la quantité doit être entre 1 et 10.`, `Line ${line}: count must be between 1 and 10.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: name === 'bombe' ? 'bomb' : 'firework', count }, text: `${name === 'bombe' ? 'Bombes' : 'Feux d’artifice'} ×${count}` });
      return;
    }
    if (name === 'invoquer') {
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      if (typeof args[3] !== 'string') throw new Error(translate(`Ligne ${line} : écris le nom de l’animal entre guillemets.`, `Line ${line}: write the animal name in quotes.`));
      const aliases = new Map<string, CustomEntitySpawn['kind']>([['vache', 'cow'], ['cow', 'cow'], ['cheval', 'horse'], ['horse', 'horse'], ['cochon', 'pig'], ['pig', 'pig'], ['mouton', 'sheep'], ['sheep', 'sheep'], ['poulet', 'chicken'], ['chicken', 'chicken'], ['canard', 'duck'], ['duck', 'duck'], ['ours', 'bear'], ['bear', 'bear'], ['loup', 'wolf'], ['wolf', 'wolf'], ['cameau', 'camel'], ['camel', 'camel'], ['singe', 'monkey'], ['monkey', 'monkey'], ['ocelot', 'ocelot'], ['girafe', 'giraffe'], ['giraffe', 'giraffe'], ['elephant', 'elephant'], ['elephant', 'elephant'], ['zombie', 'zombie']]);
      const animal = aliases.get(identifier(args[3]));
      if (!animal) throw new Error(translate(`Ligne ${line} : animal « ${args[3]} » inconnu.`, `Line ${line}: unknown animal “${args[3]}”.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'spawn', animal }, text: `Invoquer ${args[3]}` });
      return;
    }
    if (name === 'animal' || name === 'zombie') {
      const [x, y, z] = position(args, 0, line);
      if (spawns.length >= 200) throw new Error(translate(`Ligne ${line} : maximum 200 animaux par monde.`, `Line ${line}: maximum 200 animals per world.`));
      if (name === 'zombie') {
        arity(args, 3, name, line);
        spawns.push({ kind: 'zombie', x, y, z });
        return;
      }
      arity(args, 4, name, line);
      if (typeof args[3] !== 'string') throw new Error(translate(`Ligne ${line} : écris le nom de l’animal entre guillemets.`, `Line ${line}: write the animal name in quotes.`));
      const aliases = new Map<string, CustomEntitySpawn['kind']>([['vache', 'cow'], ['cow', 'cow'], ['cheval', 'horse'], ['horse', 'horse'], ['cochon', 'pig'], ['pig', 'pig'], ['mouton', 'sheep'], ['sheep', 'sheep'], ['poulet', 'chicken'], ['chicken', 'chicken'], ['canard', 'duck'], ['duck', 'duck'], ['ours', 'bear'], ['bear', 'bear'], ['loup', 'wolf'], ['wolf', 'wolf'], ['cameau', 'camel'], ['camel', 'camel'], ['singe', 'monkey'], ['monkey', 'monkey'], ['ocelot', 'ocelot'], ['girafe', 'giraffe'], ['giraffe', 'giraffe'], ['elephant', 'elephant'], ['elephant', 'elephant']]);
      const animalKind = aliases.get(identifier(args[3]));
      if (!animalKind) throw new Error(translate(`Ligne ${line} : animal « ${args[3]} » inconnu.`, `Line ${line}: unknown animal “${args[3]}”.`));
      spawns.push({ kind: animalKind, x, y, z });
      return;
    }
    if (name === 'jour' || name === 'nuit') {
      if (args.length === 0) {
        environment.time = name === 'nuit' ? 'night' : 'day';
        return;
      }
      arity(args, 3, name, line);
      const [x, y, z] = position(args, 0, line);
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: name === 'nuit' ? 'night' : 'day' }, text: name === 'nuit' ? 'Faire la nuit' : 'Faire le jour' });
      return;
    }
    if (name === 'meteo') {
      if (args.length === 1) {
        const weather = typeof args[0] === 'string' ? ({ clair: 'clear', clear: 'clear', pluie: 'rain', rain: 'rain', neige: 'snow', snow: 'snow' } as const)[identifier(args[0])] : undefined;
        if (!weather) throw new Error(translate(`Ligne ${line} : choisis clair, pluie ou neige.`, `Line ${line}: choose clear, rain, or snow.`));
        environment.weather = weather;
        return;
      }
      arity(args, 4, name, line);
      const [x, y, z] = position(args, 0, line);
      const weather = typeof args[3] === 'string' ? ({ clair: 'clear', clear: 'clear', pluie: 'rain', rain: 'rain', neige: 'snow', snow: 'snow' } as const)[identifier(args[3])] : undefined;
      if (!weather) throw new Error(translate(`Ligne ${line} : choisis clair, pluie ou neige.`, `Line ${line}: choose clear, rain, or snow.`));
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'weather', weather }, text: `Météo · ${args[3]}` });
      return;
    }
    if (name === 'boutique') {
      const action = args[3];
      if (action === 'gagner') {
        if (args.length !== 5 && args.length !== 6) throw new Error(translate(`Ligne ${line} : boutique avec gagner attend x, y, z, gagner et un prix.`, `Line ${line}: shop with earn expects x, y, z, earn, and a price.`));
        const [x, y, z] = position(args, 0, line);
        const price = integer(args[4], 'prix', line);
        if (price < 1 || price > 1000000) throw new Error(translate(`Ligne ${line} : le prix doit être entre 1 et 1000000.`, `Line ${line}: price must be between 1 and 1000000.`));
        blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: 'earn', price }, text: `Recevoir ${price} pièces`, ...(args[5] === true ? { protected: true } : {}) });
        return;
      }
      if (action !== 'acheter' && action !== 'vendre') throw new Error(translate(`Ligne ${line} : choisis acheter, vendre ou gagner.`, `Line ${line}: choose buy, sell, or earn.`));
      if (args.length !== 7 && args.length !== 8) throw new Error(translate(`Ligne ${line} : boutique attend x, y, z, action, objet, quantité et prix.`, `Line ${line}: shop expects x, y, z, action, item, count, and price.`));
      const [x, y, z] = position(args, 0, line);
      const item = shopItem(args[4], line);
      const count = integer(args[5], 'quantité', line);
      const price = integer(args[6], 'prix', line);
      if (count < 1 || count > 999 || price < 0 || price > 1000000) throw new Error(translate(`Ligne ${line} : quantité entre 1 et 999 et prix entre 0 et 1000000.`, `Line ${line}: count between 1 and 999 and price between 0 and 1000000.`));
      const itemName = selectionInfo(item).name;
      blocks.set(voxelKey(x, y, z), { x, y, z, kind: BlockKind.Sign, shop: { action: action === 'acheter' ? 'buy' : 'sell', item, count, price }, text: `${action === 'acheter' ? 'Acheter' : 'Vendre'} ${itemName} ×${count} · ${price} pièces`, ...(args[7] === true ? { protected: true } : {}) });
      return;
    }
    if (name === 'bloc' || name === 'effacer') {
      if (name === 'bloc' ? args.length < 4 || args.length > 6 : args.length !== 3) throw new Error(translate(`Ligne ${line} : ${name} attend ${name === 'bloc' ? '4 arguments, plus les drapeaux facultatifs de protection et d’ouverture' : '3 arguments'}.`, `Line ${line}: ${name} expects ${name === 'bloc' ? '4 arguments, plus optional protection and open flags' : '3 arguments'}.`));
      const [x, y, z] = position(args, 0, line);
      if (name === 'effacer') { blocks.delete(voxelKey(x, y, z)); return; }
      put(x, y, z, kind(args[3], line), line, args[4] === true, args[5] === true);
      return;
    }
    if (name === 'remplir') {
      if (args.length !== 7 && args.length !== 8) throw new Error(translate(`Ligne ${line} : remplir attend 7 arguments, plus true facultatif pour protéger.`, `Line ${line}: fill expects 7 arguments, plus optional true for protection.`));
      const start = position(args, 0, line);
      const end = position(args, 3, line);
      const block = kind(args[6], line);
      if ((Math.abs(end[0] - start[0]) + 1) * (Math.abs(end[1] - start[1]) + 1) * (Math.abs(end[2] - start[2]) + 1) > CUSTOM_WORLD_MAX_BLOCKS) throw new Error(translate(`Ligne ${line} : cette zone dépasse ${CUSTOM_WORLD_MAX_BLOCKS} blocs.`, `Line ${line}: this area exceeds ${CUSTOM_WORLD_MAX_BLOCKS} blocks.`));
      for (let x = Math.min(start[0], end[0]); x <= Math.max(start[0], end[0]); x += 1) {
        for (let y = Math.min(start[1], end[1]); y <= Math.max(start[1], end[1]); y += 1) {
          for (let z = Math.min(start[2], end[2]); z <= Math.max(start[2], end[2]); z += 1) put(x, y, z, block, line, args[7] === true);
        }
      }
      return;
    }
    if (name === 'sphere') {
      if (args.length !== 5 && args.length !== 6) throw new Error(translate(`Ligne ${line} : sphere attend 5 arguments, plus true facultatif pour protéger.`, `Line ${line}: sphere expects 5 arguments, plus optional true for protection.`));
      const [cx, cy, cz] = position(args, 0, line);
      const radius = integer(args[3], 'rayon', line);
      const block = kind(args[4], line);
      if (radius < 1 || radius > 16) throw new Error(translate(`Ligne ${line} : le rayon doit être entre 1 et 16.`, `Line ${line}: radius must be between 1 and 16.`));
      for (let x = -radius; x <= radius; x += 1) for (let y = -radius; y <= radius; y += 1) for (let z = -radius; z <= radius; z += 1) {
        if (x * x + y * y + z * z <= radius * radius) position([cx + x, cy + y, cz + z], 0, line), put(cx + x, cy + y, cz + z, block, line, args[5] === true);
      }
      return;
    }
    if (name === 'ligne') {
      if (args.length !== 7 && args.length !== 8) throw new Error(translate(`Ligne ${line} : ligne attend 7 arguments, plus true facultatif pour protéger.`, `Line ${line}: line expects 7 arguments, plus optional true for protection.`));
      const start = position(args, 0, line);
      const end = position(args, 3, line);
      const block = kind(args[6], line);
      const steps = Math.max(Math.abs(end[0] - start[0]), Math.abs(end[1] - start[1]), Math.abs(end[2] - start[2]), 1);
      for (let index = 0; index <= steps; index += 1) {
        const ratio = index / steps;
        position(start.map((value, axis) => Math.round(value + (end[axis] - value) * ratio)), 0, line);
        put(Math.round(start[0] + (end[0] - start[0]) * ratio), Math.round(start[1] + (end[1] - start[1]) * ratio), Math.round(start[2] + (end[2] - start[2]) * ratio), block, line, args[7] === true);
      }
      return;
    }
    if (name === 'mur') {
      if (args.length !== 8 && args.length !== 9) throw new Error(translate(`Ligne ${line} : mur attend 8 arguments, plus true facultatif pour protéger.`, `Line ${line}: wall expects 8 arguments, plus optional true for protection.`));
      const start = position(args, 0, line);
      const end = position(args, 3, line);
      const height = integer(args[6], 'hauteur', line);
      const block = kind(args[7], line);
      if (height < 1 || height > 32) throw new Error(translate(`Ligne ${line} : la hauteur du mur doit être entre 1 et 32.`, `Line ${line}: wall height must be between 1 and 32.`));
      const steps = Math.max(Math.abs(end[0] - start[0]), Math.abs(end[2] - start[2]), 1);
      for (let index = 0; index <= steps; index += 1) {
        const ratio = index / steps;
        const x = Math.round(start[0] + (end[0] - start[0]) * ratio);
        const z = Math.round(start[2] + (end[2] - start[2]) * ratio);
        for (let y = start[1]; y < start[1] + height; y += 1) put(x, y, z, block, line, args[8] === true);
      }
      return;
    }
    if (name === 'cylindre') {
      if (args.length !== 6 && args.length !== 7) throw new Error(translate(`Ligne ${line} : cylindre attend 6 arguments, plus true facultatif pour protéger.`, `Line ${line}: cylinder expects 6 arguments, plus optional true for protection.`));
      const [cx, cy, cz] = position(args, 0, line);
      const radius = integer(args[3], 'rayon', line);
      const height = integer(args[4], 'hauteur', line);
      const block = kind(args[5], line);
      if (radius < 1 || radius > 24 || height < 1 || height > 32) throw new Error(translate(`Ligne ${line} : le rayon doit être entre 1 et 24 et la hauteur entre 1 et 32.`, `Line ${line}: radius must be between 1 and 24 and height between 1 and 32.`));
      for (let y = cy; y < cy + height; y += 1) for (let x = -radius; x <= radius; x += 1) for (let z = -radius; z <= radius; z += 1) {
        if (x * x + z * z <= radius * radius) position([cx + x, y, cz + z], 0, line), put(cx + x, y, cz + z, block, line, args[6] === true);
      }
      return;
    }
    if (name === 'pyramide') {
      if (args.length !== 5 && args.length !== 6) throw new Error(translate(`Ligne ${line} : pyramide attend 5 arguments, plus true facultatif pour protéger.`, `Line ${line}: pyramid expects 5 arguments, plus optional true for protection.`));
      const [cx, cy, cz] = position(args, 0, line);
      const size = integer(args[3], 'taille', line);
      const block = kind(args[4], line);
      if (size < 1 || size > 16) throw new Error(translate(`Ligne ${line} : la taille doit être entre 1 et 16.`, `Line ${line}: size must be between 1 and 16.`));
      for (let layer = 0; layer < size; layer += 1) for (let x = -size + layer + 1; x <= size - layer - 1; x += 1) for (let z = -size + layer + 1; z <= size - layer - 1; z += 1) {
        position([cx + x, cy + layer, cz + z], 0, line);
        put(cx + x, cy + layer, cz + z, block, line, args[5] === true);
      }
      return;
    }
    if (name === 'arbre') {
      if (args.length !== 3 && args.length !== 4) throw new Error(translate(`Ligne ${line} : arbre attend 3 arguments, plus true facultatif pour protéger.`, `Line ${line}: tree expects 3 arguments, plus optional true for protection.`));
      const [x, y, z] = position(args, 0, line);
      for (let trunk = 0; trunk < 4; trunk += 1) put(x, y + trunk, z, BlockKind.Wood, line, args[3] === true);
      for (let dx = -2; dx <= 2; dx += 1) for (let dz = -2; dz <= 2; dz += 1) for (let dy = 0; dy <= 1; dy += 1) {
        if (Math.abs(dx) + Math.abs(dz) + dy <= 3) position([x + dx, y + 4 + dy, z + dz], 0, line), put(x + dx, y + 4 + dy, z + dz, BlockKind.Leaves, line, args[3] === true);
      }
      put(x, y + 6, z, BlockKind.Leaves, line, args[3] === true);
      return;
    }
    if (name === 'maison') {
      if (args.length !== 8 && args.length !== 9) throw new Error(translate(`Ligne ${line} : maison attend 8 arguments, plus true facultatif pour protéger.`, `Line ${line}: house expects 8 arguments, plus optional true for protection.`));
      const [cx, cy, cz] = position(args, 0, line);
      const width = integer(args[3], 'largeur', line);
      const depth = integer(args[4], 'profondeur', line);
      const height = integer(args[5], 'hauteur', line);
      const wall = kind(args[6], line);
      const roof = kind(args[7], line);
      if (width < 3 || depth < 3 || width > 24 || depth > 24 || height < 2 || height > 16) throw new Error(translate(`Ligne ${line} : dimensions invalides pour la maison.`, `Line ${line}: invalid house dimensions.`));
      const halfX = Math.floor(width / 2);
      const halfZ = Math.floor(depth / 2);
      for (let x = cx - halfX; x <= cx + halfX; x += 1) for (let z = cz - halfZ; z <= cz + halfZ; z += 1) {
        put(x, cy, z, BlockKind.OakPlanks, line, args[8] === true);
        for (let y = cy + 1; y < cy + height; y += 1) {
          const edge = x === cx - halfX || x === cx + halfX || z === cz - halfZ || z === cz + halfZ;
          const doorway = z === cz + halfZ && x === cx && y <= cy + 2;
          if (edge && !doorway) put(x, y, z, wall, line, args[8] === true);
        }
        for (let layer = 0; layer < 3; layer += 1) if (Math.abs(x - cx) <= halfX - layer) put(x, cy + height + layer, z, roof, line, args[8] === true);
      }
      put(cx, cy + 1, cz + halfZ, BlockKind.DoorBrown, line, args[8] === true);
      for (const side of [-1, 1]) {
        put(cx + side * halfX, cy + 2, cz, BlockKind.Glass, line, args[8] === true);
        put(cx + side, cy + 2, cz - halfZ, BlockKind.Glass, line, args[8] === true);
      }
      put(cx - 1, cy + 1, cz - 1, BlockKind.Bed, line, args[8] === true);
      put(cx + 1, cy + 1, cz, BlockKind.Chest, line, args[8] === true);
      return;
    }
    if (name === 'route') {
      if (args.length !== 8 && args.length !== 9) throw new Error(translate(`Ligne ${line} : route attend 8 arguments, plus true facultatif pour protéger.`, `Line ${line}: road expects 8 arguments, plus optional true for protection.`));
      const start = position(args, 0, line);
      const end = position(args, 3, line);
      const width = integer(args[6], 'largeur', line);
      const block = kind(args[7], line);
      if (width < 1 || width > 15 || width % 2 === 0) throw new Error(translate(`Ligne ${line} : la largeur doit être un nombre impair entre 1 et 15.`, `Line ${line}: width must be an odd number between 1 and 15.`));
      const steps = Math.max(Math.abs(end[0] - start[0]), Math.abs(end[2] - start[2]), 1);
      const horizontal = Math.abs(end[0] - start[0]) >= Math.abs(end[2] - start[2]);
      for (let index = 0; index <= steps; index += 1) {
        const ratio = index / steps;
        const x = Math.round(start[0] + (end[0] - start[0]) * ratio);
        const z = Math.round(start[2] + (end[2] - start[2]) * ratio);
        for (let offset = -(width - 1) / 2; offset <= (width - 1) / 2; offset += 1) put(x + (horizontal ? 0 : offset), start[1], z + (horizontal ? offset : 0), block, line, args[8] === true);
      }
      return;
    }
    if (name === 'champ') {
      if (args.length !== 6 && args.length !== 7) throw new Error(translate(`Ligne ${line} : champ attend 6 arguments, plus true facultatif pour protéger.`, `Line ${line}: field expects 6 arguments, plus optional true for protection.`));
      const [cx, cy, cz] = position(args, 0, line);
      const width = integer(args[3], 'largeur', line);
      const depth = integer(args[4], 'profondeur', line);
      const crop = kind(args[5], line);
      if (width < 1 || depth < 1 || width > 32 || depth > 32) throw new Error(translate(`Ligne ${line} : le champ est limité à 32 × 32.`, `Line ${line}: field is limited to 32 × 32.`));
      for (let dx = 0; dx < width; dx += 1) for (let dz = 0; dz < depth; dz += 1) {
        const x = cx + dx;
        const z = cz + dz;
        if (dx % 5 === 0) put(x, cy, z, BlockKind.CalmWater, line, args[6] === true);
        else {
          put(x, cy, z, BlockKind.Dirt, line, args[6] === true);
          if (dz % 2 === 0) put(x, cy + 1, z, crop, line, args[6] === true);
        }
      }
      return;
    }
    if (name === 'panneau') {
      if (args.length !== 4 && args.length !== 5) throw new Error(translate(`Ligne ${line} : panneau attend 4 arguments, plus true facultatif pour protéger.`, `Line ${line}: sign expects 4 arguments, plus optional true for protection.`));
      const [x, y, z] = position(args, 0, line);
      if (typeof args[3] !== 'string') throw new Error(translate(`Ligne ${line} : écris le texte du panneau entre guillemets.`, `Line ${line}: write the sign text in quotes.`));
      put(x, y, z, BlockKind.Wood, line, args[4] === true);
      const sign = { x, y: y + 1, z, kind: BlockKind.Sign, text: args[3].slice(0, 120), ...(args[4] === true ? { protected: true } : {}) };
      blocks.set(voxelKey(x, y + 1, z), sign);
      return;
    }
    if (name === 'hauteur') {
      arity(args, 2, name, line);
      const x = integer(args[0], 'x', line);
      const z = integer(args[1], 'z', line);
      return terrain === 'natural' ? Math.round(number(terrainHeight(x, z), 'hauteur', line)) : 0;
    }
    if (name === 'aleatoire') {
      arity(args, 0, name, line);
      randomState = (randomState + 0x6D2B79F5) >>> 0;
      let value = randomState;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    }
    throw new Error(`Ligne ${line} : commande « ${name} » inconnue. Utilise terrain, bloc, remplir, sphere, ligne, mur, cylindre, pyramide, arbre, maison, route, champ, panneau, boutique, saison, saisons, donner, soin, teleporter, checkpoint, message, vitesse, saut, invisible, piege, escalier, effacer, hauteur ou aleatoire.`);
  };
  const evaluate = (expression: Expression, scope: Scope): Value => {
    if (expression.type === 'value') return expression.value;
    if (expression.type === 'name') {
      if (!scope.has(expression.name)) throw new Error(`Ligne ${expression.line} : variable « ${expression.name} » inconnue.`);
      return scope.get(expression.name);
    }
    if (expression.type === 'call') return call(expression.name, expression.args.map((arg) => evaluate(arg, scope)), expression.line);
    if (expression.type === 'update') {
      const value = number(evaluate({ type: 'name', name: expression.name, line: expression.line }, scope), expression.name, expression.line);
      scope.set(expression.name, value + expression.amount);
      return value;
    }
    if (expression.type === 'assignment') {
      const right = evaluate(expression.value, scope);
      if (expression.operator === '=') { scope.set(expression.name, right); return right; }
      const left = number(evaluate({ type: 'name', name: expression.name, line: expression.line }, scope), expression.name, expression.line);
      const value = evaluate({ type: 'binary', operator: expression.operator[0], left: { type: 'value', value: left }, right: { type: 'value', value: right }, line: expression.line }, scope);
      scope.set(expression.name, value);
      return value;
    }
    if (expression.type === 'unary') {
      const value = evaluate(expression.argument, scope);
      if (expression.operator === '!') return !value;
      return expression.operator === '-' ? -number(value, 'valeur', expression.line) : number(value, 'valeur', expression.line);
    }
    tick(expression.line);
    const left = evaluate(expression.left, scope);
    if (expression.operator === '&&') return left ? evaluate(expression.right, scope) : false;
    if (expression.operator === '||') return left ? true : evaluate(expression.right, scope);
    const right = evaluate(expression.right, scope);
    if (expression.operator === '+') {
      if (typeof left === 'string' || typeof right === 'string') return `${left ?? ''}${right ?? ''}`;
      return number(left, 'gauche', expression.line) + number(right, 'droite', expression.line);
    }
    if (expression.operator === '-') return number(left, 'gauche', expression.line) - number(right, 'droite', expression.line);
    if (expression.operator === '*') return number(left, 'gauche', expression.line) * number(right, 'droite', expression.line);
    if (expression.operator === '/') return number(left, 'gauche', expression.line) / number(right, 'droite', expression.line);
    if (expression.operator === '%') return number(left, 'gauche', expression.line) % number(right, 'droite', expression.line);
    if (expression.operator === '<') return Number(left) < Number(right);
    if (expression.operator === '<=') return Number(left) <= Number(right);
    if (expression.operator === '>') return Number(left) > Number(right);
    if (expression.operator === '>=') return Number(left) >= Number(right);
    if (expression.operator === '==' || expression.operator === '===') return left === right;
    if (expression.operator === '!=' || expression.operator === '!==') return left !== right;
    throw new Error(translate(`Ligne ${expression.line} : opération non autorisée.`, `Line ${expression.line}: unauthorized operation.`));
  };
  const run = (statement: Statement, scope: Scope): 'break' | 'continue' | undefined => {
    if (statement.type === 'expression') { evaluate(statement.expression, scope); return; }
    if (statement.type === 'declaration') { scope.declare(statement.name, evaluate(statement.value, scope)); return; }
    if (statement.type === 'block') {
      const inner = new Scope(scope);
      for (const child of statement.body) { const result = run(child, inner); if (result) return result; }
      return;
    }
    if (statement.type === 'if') return evaluate(statement.condition, scope) ? run(statement.yes, scope) : statement.no ? run(statement.no, scope) : undefined;
    if (statement.type === 'for') {
      const loop = new Scope(scope);
      if (statement.init) run(statement.init, loop);
      while (statement.condition === undefined || evaluate(statement.condition, loop)) {
        tick(statement.line);
        const result = run(statement.body, loop);
        if (result === 'break') break;
        if (statement.update) evaluate(statement.update, loop);
      }
    }
    return statement.type === 'break' || statement.type === 'continue' ? statement.type : undefined;
  };
  const global = new Scope();
  for (const statement of program) run(statement, global);
  return { terrain, blocks: [...blocks.values()].sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z), ...(Object.keys(environment).length > 0 ? { environment } : {}), ...(spawns.length > 0 ? { spawns } : {}), ...(images.length > 0 ? { images } : {}), ...(characters.length > 0 ? { characters } : {}) };
}

export function sanitizeCustomWorld(value: unknown): CustomWorldDefinition | null {
  if (!value || typeof value !== 'object') return null;
  const definition = value as Partial<CustomWorldDefinition>;
  if (definition.version !== 1 || definition.terrain !== 'flat' && definition.terrain !== 'natural' || typeof definition.source !== 'string' || definition.source.length > CUSTOM_WORLD_MAX_SOURCE || !Array.isArray(definition.blocks) || definition.blocks.length > CUSTOM_WORLD_MAX_BLOCKS || definition.infinite !== undefined && typeof definition.infinite !== 'boolean') return null;
  const limit = definition.infinite === true ? INFINITE_EDITOR_COORDINATE : CUSTOM_WORLD_RADIUS;
  const blocks = new Map<string, Voxel>();
  for (const block of definition.blocks) {
    if (!block || typeof block !== 'object' || !Number.isSafeInteger(block.x) || !Number.isSafeInteger(block.y) || !Number.isSafeInteger(block.z) || typeof block.kind !== 'number' || !(block.kind in BLOCK_INFO)) return null;
    if (Math.abs(block.x) > limit || Math.abs(block.z) > limit || block.y < 1 || block.y > CUSTOM_WORLD_MAX_Y) return null;
    const shop = block.shop;
    if (shop) {
      if (!['buy', 'sell', 'earn', 'gift', 'heal', 'teleport', 'effect', 'checkpoint', 'message', 'trap', 'bomb', 'firework', 'day', 'night', 'weather', 'spawn'].includes(shop.action)) return null;
      if (shop.action === 'effect' && (shop.effect !== 'speed' && shop.effect !== 'jump' && shop.effect !== 'invisibility' || typeof shop.price !== 'number' || !Number.isInteger(shop.price) || shop.price < 1 || shop.price > 3600)) return null;
      if (shop.action === 'trap' && (typeof shop.price !== 'number' || !Number.isInteger(shop.price) || shop.price < 1 || shop.price > 10)) return null;
      if ((shop.action === 'buy' || shop.action === 'sell' || shop.action === 'earn' || shop.action === 'heal') && (typeof shop.price !== 'number' || !Number.isInteger(shop.price) || shop.price < 0 || shop.price > 1000000)) return null;
      if ((shop.action === 'buy' || shop.action === 'sell' || shop.action === 'gift') && (!shop.item || !isSelectedKind(shop.item) || typeof shop.count !== 'number' || !Number.isInteger(shop.count) || shop.count < 1 || shop.count > 999)) return null;
      if (shop.action === 'teleport' && (!shop.destination || !Number.isSafeInteger(shop.destination.x) || !Number.isSafeInteger(shop.destination.y) || !Number.isSafeInteger(shop.destination.z) || Math.abs(shop.destination.x) > limit || Math.abs(shop.destination.z) > limit || shop.destination.y < 1 || shop.destination.y > CUSTOM_WORLD_MAX_Y)) return null;
      if ((shop.action === 'bomb' || shop.action === 'firework') && (typeof shop.count !== 'number' || !Number.isInteger(shop.count) || shop.count < 1 || shop.count > 10)) return null;
      if (shop.action === 'weather' && shop.weather !== 'clear' && shop.weather !== 'rain' && shop.weather !== 'snow') return null;
      if (shop.action === 'spawn' && (typeof shop.animal !== 'string' || !['camel', 'cow', 'horse', 'pig', 'sheep', 'chicken', 'duck', 'bear', 'deer', 'wolf', 'snowWolf', 'snowBear', 'snowDeer', 'zombie', 'monkey', 'ocelot', 'giraffe', 'elephant'].includes(shop.animal))) return null;
    }
    blocks.set(voxelKey(block.x, block.y, block.z), {
      x: block.x,
      y: block.y,
      z: block.z,
      kind: block.kind,
      ...(block.protected === true ? { protected: true } : {}),
      ...(block.open === true ? { open: true } : {}),
      ...(typeof block.text === 'string' ? { text: block.text.slice(0, 120) } : {}),
      ...(block.facing === 'north' || block.facing === 'south' || block.facing === 'east' || block.facing === 'west' ? { facing: block.facing } : {}),
      ...(shop ? { shop } : {}),
      ...(isSeason(block.season) && block.season !== 'auto' ? { season: block.season } : {}),
    });
  }
  const environment = definition.environment;
  if (environment && (environment.time !== undefined && environment.time !== 'day' && environment.time !== 'night' || environment.weather !== undefined && environment.weather !== 'clear' && environment.weather !== 'rain' && environment.weather !== 'snow')) return null;
  const spawns: CustomEntitySpawn[] = [];
  const animalKinds = new Set<CustomEntitySpawn['kind']>(['camel', 'cow', 'horse', 'pig', 'sheep', 'chicken', 'duck', 'bear', 'deer', 'wolf', 'snowWolf', 'snowBear', 'snowDeer', 'zombie', 'monkey', 'ocelot', 'giraffe', 'elephant']);
  if (definition.spawns !== undefined && !Array.isArray(definition.spawns)) return null;
  for (const spawn of definition.spawns ?? []) {
    if (!spawn || typeof spawn !== 'object' || !animalKinds.has(spawn.kind) || !Number.isSafeInteger(spawn.x) || !Number.isSafeInteger(spawn.y) || !Number.isSafeInteger(spawn.z) || Math.abs(spawn.x) > limit || Math.abs(spawn.z) > limit || spawn.y < 1 || spawn.y > CUSTOM_WORLD_MAX_Y) return null;
    spawns.push({ kind: spawn.kind, x: spawn.x, y: spawn.y, z: spawn.z });
  }
  const images: CustomWorldImage[] = [];
  if (definition.images !== undefined && !Array.isArray(definition.images)) return null;
  for (const image of definition.images ?? []) {
    if (!image || typeof image !== 'object' || !Number.isSafeInteger(image.x) || !Number.isSafeInteger(image.y) || !Number.isSafeInteger(image.z) || Math.abs(image.x) > limit || Math.abs(image.z) > limit || image.y < 1 || image.y > CUSTOM_WORLD_MAX_Y || !validImageUrl(image.url) || typeof image.width !== 'number' || !Number.isFinite(image.width) || image.width < 0.5 || image.width > 16 || typeof image.height !== 'number' || !Number.isFinite(image.height) || image.height < 0.5 || image.height > 16 || images.length >= 40) return null;
    images.push({ x: image.x, y: image.y, z: image.z, url: image.url, width: image.width, height: image.height });
  }
  const characters: CustomCharacter[] = [];
  if (definition.characters !== undefined && !Array.isArray(definition.characters)) return null;
  for (const character of definition.characters ?? []) {
    const characterKind = character && typeof character === 'object' ? customCharacterKind(character.kind) : null;
    if (!character || typeof character !== 'object' || !characterKind || !Number.isSafeInteger(character.x) || !Number.isSafeInteger(character.y) || !Number.isSafeInteger(character.z) || Math.abs(character.x) > limit || Math.abs(character.z) > limit || character.y < 1 || character.y > CUSTOM_WORLD_MAX_Y || characters.length >= 100) return null;
    characters.push({ x: character.x, y: character.y, z: character.z, kind: characterKind, ...(typeof character.name === 'string' && character.name.trim() ? { name: character.name.trim().slice(0, 24) } : {}) });
  }
  return { version: 1, terrain: definition.terrain, source: definition.source, blocks: [...blocks.values()], ...(definition.infinite === true ? { infinite: true } : {}), ...(environment ? { environment } : {}), ...(spawns.length > 0 ? { spawns } : {}), ...(images.length > 0 ? { images } : {}), ...(characters.length > 0 ? { characters } : {}) };
}

export function createCustomWorld(source: string, seed: number, terrainHeight?: (x: number, z: number) => number, infinite = false): CustomWorldDefinition {
  return { version: 1, source, ...executeWorldCode(source, seed, terrainHeight, infinite), ...(infinite ? { infinite: true } : {}) };
}

export function worldCodeFromBlocks(definition: Pick<CustomWorldDefinition, 'terrain' | 'blocks' | 'environment' | 'spawns' | 'images' | 'characters'>) {
  const sorted = [...definition.blocks].sort((a, b) => a.y - b.y || a.x - b.x || a.z - b.z);
  const environment = `${definition.environment?.time === 'night' ? 'nuit();\n' : definition.environment?.time === 'day' ? 'jour();\n' : ''}${definition.environment?.weather ? `meteo("${definition.environment.weather}");\n` : ''}`;
  const spawns = (definition.spawns ?? []).map((spawn) => `${spawn.kind === 'zombie' ? 'zombie' : 'animal'}(${spawn.x}, ${spawn.y}, ${spawn.z}${spawn.kind === 'zombie' ? '' : `, "${spawn.kind}"`});`).join('\n');
  const images = (definition.images ?? []).map((image) => `image(${image.x}, ${image.y}, ${image.z}, ${JSON.stringify(image.url)}, ${image.width}, ${image.height});`).join('\n');
  const characters = (definition.characters ?? []).map((character) => `personnage(${character.x}, ${character.y}, ${character.z}, "${character.kind}"${character.name ? `, ${JSON.stringify(character.name)}` : ''});`).join('\n');
  return `terrain("${definition.terrain === 'natural' ? 'nature' : 'plat'}");\n${environment}\n${sorted.map((block) => {
    const protectedBlock = block.protected === true ? ', true' : '';
    if (block.shop) {
      const shop = block.shop;
      if (shop.action === 'earn') return `boutique(${block.x}, ${block.y}, ${block.z}, "gagner", ${shop.price ?? 0}${protectedBlock});`;
      if (shop.action === 'checkpoint') return `checkpoint(${block.x}, ${block.y}, ${block.z});`;
      if (shop.action === 'message') return `message(${block.x}, ${block.y}, ${block.z}, "${block.text ?? ''}");`;
      if (shop.action === 'effect') return `${shop.effect === 'speed' ? 'vitesse' : shop.effect === 'jump' ? 'saut' : 'invisible'}(${block.x}, ${block.y}, ${block.z}, ${shop.price ?? 30});`;
      if (shop.action === 'trap') return `piege(${block.x}, ${block.y}, ${block.z}, ${shop.price ?? 1});`;
      if (shop.action === 'bomb' || shop.action === 'firework') return `${shop.action === 'bomb' ? 'bombe' : 'feu_artifice'}(${block.x}, ${block.y}, ${block.z}, ${shop.count ?? 1});`;
      if (shop.action === 'day' || shop.action === 'night') return `${shop.action === 'night' ? 'nuit' : 'jour'}(${block.x}, ${block.y}, ${block.z});`;
      if (shop.action === 'weather') return `meteo(${block.x}, ${block.y}, ${block.z}, "${shop.weather}");`;
      if (shop.action === 'spawn') return `invoquer(${block.x}, ${block.y}, ${block.z}, "${shop.animal}");`;
      if (shop.action === 'gift') return `donner(${block.x}, ${block.y}, ${block.z}, "${shop.item}", ${shop.count ?? 1});`;
      if (shop.action === 'heal') return `soin(${block.x}, ${block.y}, ${block.z}, ${shop.price ?? 1});`;
      if (shop.action === 'teleport' && shop.destination) return `teleporter(${block.x}, ${block.y}, ${block.z}, ${shop.destination.x}, ${shop.destination.y}, ${shop.destination.z});`;
      return `boutique(${block.x}, ${block.y}, ${block.z}, "${shop.action === 'buy' ? 'acheter' : 'vendre'}", "${shop.item}", ${shop.count ?? 1}, ${shop.price ?? 0}${protectedBlock});`;
    }
    const season = block.season && block.season !== 'auto' ? `saison(${block.x}, ${block.z}, ${block.x}, ${block.z}, "${({ spring: 'printemps', summer: 'ete', autumn: 'automne', winter: 'hiver' } as const)[block.season]}");\n` : '';
    const open = block.open === true ? `${protectedBlock ? '' : ', false'}, true` : '';
    return `${season}bloc(${block.x}, ${block.y}, ${block.z}, "${worldBlockId(block.kind)}"${protectedBlock}${open});`;
  }).join('\n')}${spawns ? `\n${spawns}` : ''}${images ? `\n${images}` : ''}${characters ? `\n${characters}` : ''}`;
}
