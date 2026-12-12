import { translate } from './language';
import { isChristmasAvailable, isHalloweenAvailable, isEasterAvailable } from './worldMode';

export const OUTFIT_ORDER = ['default', 'king', 'military', 'knight', 'explorer', 'princess', 'louis14', 'louis15', 'pirate', 'corsair', 'footballer', 'firefighter', 'worker', 'miner', 'police', 'soldier', 'trader', 'thief', 'diver', 'delivery', 'saiyan', 'vegeta', 'goku', 'rose', 'snowman', 'elf', 'reindeer', 'santa', 'pumpkin', 'witch', 'vampire', 'mummy', 'bunny', 'farmer', 'egg-costume'] as const;
export type OutfitKind = (typeof OUTFIT_ORDER)[number];
const CHRISTMAS_OUTFITS = new Set<OutfitKind>(['snowman', 'elf', 'reindeer', 'santa']);
const HALLOWEEN_OUTFITS = new Set<OutfitKind>(['pumpkin', 'witch', 'vampire', 'mummy']);
const EASTER_OUTFITS = new Set<OutfitKind>(['bunny', 'farmer', 'egg-costume']);
export const isEasterOutfitKind = (kind: OutfitKind) => EASTER_OUTFITS.has(kind);
const HERO_OUTFITS = new Set<OutfitKind>(['saiyan', 'vegeta', 'goku', 'rose']);
export const isChristmasOutfitKind = (kind: OutfitKind) => CHRISTMAS_OUTFITS.has(kind);
export const isHeroOutfitKind = (kind: OutfitKind) => HERO_OUTFITS.has(kind);
export const isHalloweenOutfitKind = (kind: OutfitKind) => HALLOWEEN_OUTFITS.has(kind);
export const isChristmasOutfitAvailable = (kind: OutfitKind, date = new Date()) => !isChristmasOutfitKind(kind) || isChristmasAvailable(date);
export const isHalloweenOutfitAvailable = (kind: OutfitKind, date = new Date()) => !isHalloweenOutfitKind(kind) || isHalloweenAvailable(date);
export const isOutfitAvailable = (kind: OutfitKind, date = new Date()) => isChristmasOutfitAvailable(kind, date) && isHalloweenOutfitAvailable(kind, date) && (!isEasterOutfitKind(kind) || isEasterAvailable(date));

export const OUTFITS = (): Record<OutfitKind, { name: string; description: string; body: string; legs: string; color: string }> => ({
  default: { name: translate('Tenue normale', 'Default Outfit'), description: translate('Le style LouisBlox classique.', 'The classic LouisBlox style.'), body: '#526b45', legs: '#38363b', color: '#526b45' },
  king: { name: translate('Roi', 'King'), description: translate('Couronne dorée, cape royale et habit élégant.', 'Golden crown, royal cape, and elegant outfit.'), body: '#8e303d', legs: '#3b335d', color: '#d8b33f' },
  military: { name: translate('Militaire', 'Military'), description: translate('Uniforme vert, casque et gilet.', 'Green uniform, helmet, and vest.'), body: '#526647', legs: '#344334', color: '#526647' },
  knight: { name: translate('Chevalier', 'Knight'), description: translate('Armure argentée et casque de combat.', 'Silver armor and combat helmet.'), body: '#a8b7c3', legs: '#53626f', color: '#b7c5d0' },
  explorer: { name: translate('Explorateur', 'Explorer'), description: translate('Chapeau et sac pour les grandes aventures.', 'Hat and bag for great adventures.'), body: '#967148', legs: '#4a3e32', color: '#a6814c' },
  princess: { name: translate('Princesse', 'Princess'), description: translate('Robe élégante et petite couronne.', 'Elegant dress and small crown.'), body: '#c467a5', legs: '#8a457e', color: '#d68abb' },
  louis14: { name: 'Louis XIV', description: translate('Habit royal et couronne.', 'Royal outfit and crown.'), body: '#2d467f', legs: '#2a304c', color: '#4b3528' },
  louis15: { name: 'Louis XV', description: translate('Petite perruque poudrée et habit élégant.', 'Small powdered wig and elegant outfit.'), body: '#6681a6', legs: '#454d69', color: '#d7d0c3' },
  pirate: { name: 'Pirate', description: translate('Tricorne, manteau rouge, ceinture et bottes de corsaire.', 'Tricorn, red coat, belt, and pirate boots.'), body: '#7d2937', legs: '#302935', color: '#8e303d' },
  corsair: { name: translate('Pirate au bandeau', 'Bandana Pirate'), description: translate('Pirate avec bandeau rouge, cache-œil et chemise claire.', 'Pirate with red bandana, eye patch, and light shirt.'), body: '#3b2d27', legs: '#302935', color: '#8e303d' },
  footballer: { name: translate('Joueur de foot', 'Footballer'), description: translate('Maillot bleu numéro 10, short blanc, chaussettes bleues et cheveux blonds.', 'Blue number 10 jersey, white shorts, blue socks, and blond hair.'), body: '#2868b3', legs: '#f0f1eb', color: '#2868b3' },
  firefighter: { name: translate('Pompier', 'Firefighter'), description: translate('Casque jaune et uniforme avec bandes réfléchissantes.', 'Yellow helmet and uniform with reflective stripes.'), body: '#343d42', legs: '#293238', color: '#e4b93e' },
  worker: { name: translate('Travailleur', 'Construction Worker'), description: translate('Gilet fluorescent, casque de chantier et lampe frontale.', 'High-visibility vest, hard hat, and working headlamp.'), body: '#454d50', legs: '#30383c', color: '#ed7d24' },
  police: { name: translate('Policier', 'Police Officer'), description: translate('Casquette, chemise bleue, ceinturon et uniforme.', 'Cap, blue shirt, belt, and uniform.'), body: '#4777a7', legs: '#283a53', color: '#4777a7' },
  soldier: { name: translate('Soldat', 'Soldier'), description: translate('Uniforme bleu, bandoulières blanches, bicorne et baïonnette.', 'Blue uniform, white crossbelts, bicorne, and bayonet.'), body: '#293e74', legs: '#e4e7e1', color: '#293e74' },
  trader: { name: translate('Marchand', 'Trader'), description: translate('Turban bleu, tunique et ceinture dorée du marchand voyageur.', 'Blue turban, tunic, and golden belt of the traveling trader.'), body: '#49668b', legs: '#43352e', color: '#49668b' },
  miner: { name: translate('Mineur', 'Miner'), description: translate('Casque jaune avec lampe et gilet réfléchissant pour descendre dans la mine.', 'Yellow helmet with headlamp and reflective vest for the mine.'), body: '#ed7d24', legs: '#30383c', color: '#f3ce35' },
  thief: { name: translate('Voleur', 'Thief'), description: translate('Chapeau noir, masque et haut rayé pour les cambriolages.', 'Black hat, mask, and striped shirt for heists.'), body: '#34353b', legs: '#252a33', color: '#34353b' },
  diver: { name: translate('Plongeur', 'Diver'), description: translate('Combinaison, masque et bouteille pour la chasse sous-marine.', 'Wetsuit, mask, and oxygen tank for underwater treasure hunting.'), body: '#17364f', legs: '#152c43', color: '#26a7b8' },
  delivery: { name: translate('Livreur', 'Delivery Worker'), description: translate('Uniforme rouge et jaune avec casquette et sac de livraison.', 'Red and yellow uniform with cap and delivery backpack.'), body: '#b62f2f', legs: '#202733', color: '#e5bd27' },
  saiyan: { name: 'Goku', description: translate('Cheveux hérissés dorés et tenue orange et bleue.', 'Spiky golden hair and an orange and blue outfit.'), body: '#e87516', legs: '#e87516', color: '#ffd500' },
  vegeta: { name: 'Prince Zafir', description: translate('Armure blanche et dorée, combinaison bleue et cheveux noirs.', 'White and gold armor, blue suit and black hair.'), body: '#172c54', legs: '#172c54', color: '#d6b23e' },
  goku: { name: 'Gohan', description: translate('Tenue orange et bleue avec des cheveux hérissés dorés.', 'Orange and blue outfit with spiky golden hair.'), body: '#e87516', legs: '#e87516', color: '#ffd500' },
  rose: { name: 'Rose Nocturne', description: translate('Tenue noire et cheveux roses du guerrier sombre.', 'Black outfit and pink hair of the dark warrior.'), body: '#25262a', legs: '#25262a', color: '#e38ea5' },
  snowman: { name: translate('Bonhomme de neige', 'Snowman', 'Muñeco de nieve'), description: translate('Chapeau haut de forme, écharpe rouge et nez de carotte.', 'Top hat, red scarf and carrot nose.', 'Sombrero de copa, bufanda roja y nariz de zanahoria.'), body: '#f1f4f4', legs: '#e7eeee', color: '#e8edf0' },
  elf: { name: translate('Lutin de Noël', 'Christmas Elf', 'Elfo de Navidad'), description: translate('Petit lutin vert et rouge avec son bonnet à grelot.', 'Small green and red elf with a bell hat.', 'Pequeño elfo verde y rojo con gorro de cascabel.'), body: '#329b3a', legs: '#c93b36', color: '#50b84d' },
  reindeer: { name: translate('Renne de Noël', 'Christmas Reindeer', 'Reno de Navidad'), description: translate('Bois, bois de cerf, nez rouge et clochette dorée.', 'Brown fur, antlers, red nose and golden bell.', 'Pelaje marrón, cuernos, nariz roja y campana dorada.'), body: '#9a673b', legs: '#78502f', color: '#b07b49' },
  santa: { name: translate('Père Noël', 'Santa Claus', 'Papá Noel'), description: translate('Costume rouge, longue barbe blanche et hotte du Père Noël.', 'Red suit, long white beard and Santa hat.', 'Traje rojo, larga barba blanca y gorro de Papá Noel.'), body: '#c93b36', legs: '#b52f31', color: '#e24c45' },
  pumpkin: { name: translate('Épouvantail citrouille', 'Pumpkin Scarecrow', 'Espantapájaros calabaza'), description: translate('Tête de citrouille lumineuse et vêtements sombres déchirés.', 'Glowing pumpkin head and torn dark clothes.', 'Cabeza de calabaza brillante y ropa oscura rasgada.'), body: '#3b293e', legs: '#26212c', color: '#ed8a20' },
  witch: { name: translate('Sorcière', 'Witch', 'Bruja'), description: translate('Chapeau pointu, robe violette et bas rayés.', 'Pointed hat, purple dress and striped leggings.', 'Sombrero puntiagudo, vestido morado y medias a rayas.'), body: '#382442', legs: '#59356f', color: '#7b439c' },
  vampire: { name: 'Vampire', description: translate('Cape rouge et noire, costume élégant et crocs.', 'Red and black cape, elegant suit and fangs.', 'Capa roja y negra, traje elegante y colmillos.'), body: '#242329', legs: '#242329', color: '#9d2536' },
  bunny: { name: translate('Lapin de Pâques', 'Easter bunny', 'Conejo de Pascua'), description: translate('Lapin en costume bleu.', 'Rabbit in a blue suit.', 'Conejo con traje azul.'), body: '#8bcbd6', legs: '#c4e3e8', color: '#8bcbd6' },
  farmer: { name: translate('Fermier', 'Farmer', 'Granjero'), description: translate('Chapeau de paille et salopette.', 'Straw hat and overalls.', 'Sombrero de paja y peto.'), body: '#f3cd60', legs: '#4b85aa', color: '#f3cd60' },
  'egg-costume': { name: translate('Costume d’œuf', 'Egg costume', 'Disfraz de huevo'), description: translate('Un œuf aux couleurs pastel.', 'A pastel Easter egg.', 'Un huevo de colores pastel.'), body: '#be8dcc', legs: '#8468a7', color: '#be8dcc' },
  mummy: { name: translate('Momie', 'Mummy', 'Momia'), description: translate('Bandelettes anciennes et yeux verts lumineux.', 'Ancient bandages and glowing green eyes.', 'Vendas antiguas y ojos verdes brillantes.'), body: '#c9c0a2', legs: '#b7ad90', color: '#d8d0b5' },
});

export function isOutfitKind(value: unknown): value is OutfitKind {
  return typeof value === 'string' && (OUTFIT_ORDER as readonly string[]).includes(value);
}

export const WIG_ORDER = ['auto', 'none', 'louis14', 'louis15'] as const;
export type WigKind = 'louis14' | 'louis15';
export type WigSelection = (typeof WIG_ORDER)[number];
export const WIGS = (): Record<WigSelection, { name: string; description: string; color: string }> => ({
  auto: { name: translate('Du costume', 'Costume Default'), description: translate('La perruque prévue avec les costumes Louis XIV et Louis XV.', 'The wig included with the Louis XIV and Louis XV costumes.'), color: '#8b929b' },
  none: { name: translate('Sans perruque', 'No Wig'), description: translate('Garde la coiffure normale du personnage.', 'Keeps the character’s normal hairstyle.'), color: '#a67b61' },
  louis14: { name: translate('Perruque Louis XIV', 'Louis XIV Wig'), description: translate('Grande perruque brune à boucles, compatible avec tous les costumes.', 'Large brown curly wig, compatible with every costume.'), color: '#4b3528' },
  louis15: { name: translate('Perruque Louis XV', 'Louis XV Wig'), description: translate('Petite perruque poudrée, compatible avec tous les costumes.', 'Small powdered wig, compatible with every costume.'), color: '#d7d0c3' },
});

export function isWigSelection(value: unknown): value is WigSelection {
  return typeof value === 'string' && (WIG_ORDER as readonly string[]).includes(value);
}

export function canRotateHead(_outfit: OutfitKind) {
  return true;
}

export function selectedWig(outfit: OutfitKind, selection: WigSelection): WigKind | null {
  if (outfit === 'louis14' || outfit === 'louis15' || selection === 'none') return null;
  if (selection !== 'auto') return selection;
  return null;
}
