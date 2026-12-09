import { Box3, CanvasTexture, Color, NearestFilter, SRGBColorSpace, Vector3 } from 'three';
import type { BufferGeometry, Material } from 'three';
import type { CharacterAppearance } from './appearance';

type MaskRegion = 'skin' | 'skin-soft' | 'skin-protected' | 'pirate-skin' | 'explorer-skin' | 'princess-skin' | 'boy-skin' | 'boy-face' | 'boy-hairline' | 'boy-eyes' | 'boy-hair' | 'louis14-hair' | 'hair-protection' | 'face-skin' | 'girl-skin' | 'girl-hair' | 'girl-face' | 'firefighter-skin' | 'footballer-skin' | 'explorer-backpack' | 'crown' | 'cape' | 'hair' | 'eyes' | 'princess-iris' | 'eyebrows' | 'uniform' | 'sleeves' | 'forearms';

function maskCanvas(geometry: BufferGeometry, bounds: Box3, region: MaskRegion, width: number, height: number, flipY: boolean, princessHair = false, frontSign = 1, eyeBottom = 0.69, eyeTop = 0.697, eyebrowBottom = 0.68, eyebrowTop = 0.735) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  if (!uv) return context;
  const size = bounds.getSize(new Vector3());
  const count = geometry.index?.count ?? position.count;
  context.fillStyle = '#ffffff';
  for (let offset = 0; offset < count; offset += 3) {
    const indices = [geometry.index?.getX(offset) ?? offset, geometry.index?.getX(offset + 1) ?? offset + 1, geometry.index?.getX(offset + 2) ?? offset + 2];
    const x = indices.reduce((sum, index) => sum + position.getX(index), 0) / 3;
    const y = indices.reduce((sum, index) => sum + position.getY(index), 0) / 3;
    const z = indices.reduce((sum, index) => sum + position.getZ(index), 0) / 3;
    const vertical = (y - bounds.min.y) / size.y;
    const horizontal = Math.abs(x) < size.x * 0.4;
    const head = horizontal && vertical > 0.68;
    const arm = Math.abs(x) > size.x * 0.25 && vertical < 0.82 && (vertical > 0.48 || Math.abs(x) > size.x * 0.3 && vertical > 0.24);
    const eyes = z * frontSign > 0 && Math.abs(x) > size.x * 0.035 && Math.abs(x) < size.x * 0.14 && vertical > eyeBottom && vertical < eyeTop;
    const eyebrows = z * frontSign > 0 && Math.abs(x) > size.x * 0.025 && Math.abs(x) < size.x * 0.18 && vertical > eyebrowBottom && vertical < eyebrowTop;
    const boyForehead = horizontal && vertical >= 0.78 && vertical < 0.9 && z * frontSign > 0 && z * frontSign < size.z * 0.65;
    const sideHair = Math.abs(x) > size.x * 0.2 && Math.abs(x) < size.x * 0.36 && vertical > 0.55;
    const backHair = z * frontSign < -size.z * 0.08 && vertical > 0.62;
    const lowerStrand = princessHair && z * frontSign > 0 && Math.abs(x) > size.x * 0.13 && Math.abs(x) < size.x * 0.33 && vertical > 0.38 && vertical < 0.7;
    const girlLowerStrand = princessHair && z * frontSign > size.z * 0.25 && Math.abs(x) > size.x * 0.13 && Math.abs(x) < size.x * 0.33 && vertical > 0.38 && vertical < 0.82;
    const girlFace = z * frontSign > 0 && Math.abs(x) < size.x * 0.25 && vertical > 0.62 && vertical < 0.88;
    const visible = region === 'uniform'
        ? vertical > 0.36 && vertical < 0.67
      : region === 'sleeves'
        ? arm && vertical >= 0.53
      : region === 'forearms'
        ? arm && vertical < 0.53
      : region === 'princess-iris'
        ? z * frontSign > 0 && Math.abs(x) > size.x * 0.05 && Math.abs(x) < size.x * 0.115 && vertical > 0.795 && vertical < 0.835
      : region === 'eyes'
        ? eyes
      : region === 'eyebrows'
        ? eyebrows
        : region === 'hair'
          ? horizontal && (vertical > 0.86 || Math.abs(x) > size.x * 0.18 && vertical > 0.68 || backHair || lowerStrand) && !eyes
          : region === 'boy-hair'
            ? horizontal && (vertical > 0.9 || Math.abs(x) > size.x * 0.2 && vertical > 0.7 || backHair) && !eyes
          : region === 'louis14-hair'
            ? horizontal && vertical > 0.55 && (vertical > 0.82 || sideHair || backHair) && !eyes
          : region === 'hair-protection'
            ? horizontal && (vertical > 0.92 || sideHair || backHair)
          : region === 'girl-hair'
            ? horizontal && (vertical > 0.65 || girlLowerStrand) && !eyes
          : region === 'girl-face'
            ? girlFace
          : region === 'face-skin'
            ? Math.abs(x) < size.x * 0.35 && vertical > 0.62 && vertical < 0.9
          : region === 'girl-skin'
            ? girlFace || (arm && vertical < 0.48)
          : region === 'skin-protected'
            ? (head && vertical < 0.9) || (arm && vertical < 0.43)
          : region === 'pirate-skin'
            ? (head && vertical < 0.9) || (arm && vertical < 0.43)
          : region === 'explorer-skin'
            ? (head && vertical < 0.9) || (arm && vertical < 0.43)
          : region === 'princess-skin'
            ? (head && vertical < 0.9) || (arm && vertical < 0.48)
          : region === 'boy-face'
            ? Math.abs(x) < size.x * 0.4 && vertical > 0.62 && vertical < 0.9
          : region === 'boy-hairline'
            ? Math.abs(x) < size.x * 0.35 && vertical > 0.75 && vertical < 0.9
          : region === 'boy-eyes'
            ? Math.abs(x) > size.x * 0.02 && Math.abs(x) < size.x * 0.18 && vertical > 0.62 && vertical < 0.9
          : region === 'boy-skin'
            ? (horizontal && vertical > 0.58 && vertical < 0.94) || boyForehead || (arm && vertical < 0.48)
          : region === 'firefighter-skin'
            ? (head && vertical < 0.82) || (arm && vertical < 0.43)
          : region === 'crown'
            ? horizontal && vertical > (princessHair ? 0.84 : 0.87)
          : region === 'cape'
            ? z < bounds.min.z + size.z * 0.45 && vertical < 0.82
          : region === 'explorer-backpack'
            ? z * frontSign > size.z * 0.18 && Math.abs(x) < size.x * 0.3 && vertical > 0.34 && vertical < 0.82
          : region === 'footballer-skin'
            ? (horizontal && vertical > 0.62) || arm || (Math.abs(x) < size.x * 0.34 && vertical > 0.1 && vertical < 0.38)
          : region === 'skin-soft'
            ? (head && vertical < 0.82 && !lowerStrand) || arm
          : head || arm;
    if (!visible) continue;
    context.beginPath();
    indices.forEach((index, corner) => {
      const px = uv.getX(index) * width;
      const py = (flipY ? 1 - uv.getY(index) : uv.getY(index)) * height;
      if (corner === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    });
    context.closePath();
    context.fill();
  }
  return context;
}

function detectFaceFront(geometry: BufferGeometry, bounds: Box3, pixels: Uint8ClampedArray, width: number, height: number, flipY: boolean) {
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  if (!uv) return 1;
  const size = bounds.getSize(new Vector3());
  const scores = { front: 0, back: 0 };
  for (let offset = 0; offset < (geometry.index?.count ?? position.count); offset += 3) {
    const indices = [geometry.index?.getX(offset) ?? offset, geometry.index?.getX(offset + 1) ?? offset + 1, geometry.index?.getX(offset + 2) ?? offset + 2];
    const x = indices.reduce((sum, index) => sum + position.getX(index), 0) / 3;
    const y = indices.reduce((sum, index) => sum + position.getY(index), 0) / 3;
    const z = indices.reduce((sum, index) => sum + position.getZ(index), 0) / 3;
    const vertical = (y - bounds.min.y) / size.y;
    if (Math.abs(x) > size.x * 0.3 || vertical < 0.65 || vertical > 0.85) continue;
    const u = indices.reduce((sum, index) => sum + uv.getX(index), 0) / 3;
    const v = indices.reduce((sum, index) => sum + uv.getY(index), 0) / 3;
    const px = Math.max(0, Math.min(width - 1, Math.floor(u * width)));
    const py = Math.max(0, Math.min(height - 1, Math.floor((flipY ? 1 - v : v) * height)));
    const index = (py * width + px) * 4;
    if (pixels[index + 3] < 128) continue;
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const exposedSkin = red > 75 && green > 42 && blue > 32 && red > green * 1.03 && green > blue * 1.04 && red - green < 115;
    const eyeWhite = vertical > 0.65 && vertical < 0.73 && Math.min(red, green, blue) > 140;
    if (exposedSkin || eyeWhite) scores[z >= 0 ? 'front' : 'back'] += exposedSkin ? 2 : 0.5;
  }
  return scores.back > scores.front ? -1 : 1;
}

function skinPixel(red: number, green: number, blue: number, relaxed = false) {
  if (relaxed) return red > 10 && green > 5 && blue > 2 && red > green * 0.85 && red > blue * 1.02 && green > blue * 0.85 && red < green * 3.2 && green < blue * 3.2;
  return red > 115 && green > 65 && blue > 55 && red > green * 1.06 && green > blue * 1.1 && red - green < 125 && green - blue < 105;
}

function hairPixel(red: number, green: number, blue: number, allowGrayHair: boolean, allowGoldHair = false) {
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const brown = red > green * 1.06 && green > blue * 1.1 && red < 190 && blue < 110;
  const gray = allowGrayHair && maximum - minimum < 45 && maximum > 85;
  const gold = red > 150 && green > 80 && red > green * 1.01 && green > blue * 1.35;
  if (gold) return allowGoldHair;
  return (brown || gray) && maximum > 30;
}

function lightHairPixel(red: number, green: number, blue: number) {
  return red > 140 && green > 75 && red > green * 1.01 && green > blue * 1.35 && blue < 170;
}

function orangeHairPixel(red: number, green: number, blue: number) {
  return red > 120 && green < 130 && blue < 90 && red > green * 1.6;
}

function irisPixel(red: number, green: number, blue: number) {
  const maximum = Math.max(red, green, blue);
  return maximum > 24 && maximum < 215 && !skinPixel(red, green, blue);
}

function eyebrowPixel(red: number, green: number, blue: number) {
  const maximum = Math.max(red, green, blue);
  return maximum > 8 && maximum < 105 && red >= blue * 0.85 && green >= blue * 0.85;
}

export function hideCharacterHair(source: Material & { map?: import('three').Texture | null }, geometry: BufferGeometry, bounds: Box3, removeAll = false) {
  const material = source.clone();
  const image = material.map?.image as { width?: number; height?: number } | undefined;
  if (!material.map || !image?.width || !image.height || !geometry.getAttribute('uv')) return material;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(material.map.image as CanvasImageSource, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const mask = maskCanvas(geometry, bounds, removeAll ? 'louis14-hair' : 'hair', canvas.width, canvas.height, material.map.flipY).getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 0; index < pixels.data.length; index += 4) {
    if (mask[index + 3] === 0) continue;
    const red = pixels.data[index];
    const green = pixels.data[index + 1];
    const blue = pixels.data[index + 2];
    if (removeAll || hairPixel(red, green, blue, false, true)) pixels.data[index + 3] = 0;
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = material.map.colorSpace;
  texture.wrapS = material.map.wrapS;
  texture.wrapT = material.map.wrapT;
  texture.flipY = material.map.flipY;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  material.map = texture;
  material.transparent = true;
  material.alphaTest = 0.05;
  material.needsUpdate = true;
  return material;
}

export function colorCharacterMaterial(source: Material & { map?: import('three').Texture | null }, geometry: BufferGeometry, bounds: Box3, appearance: Pick<CharacterAppearance, 'skinColor' | 'hairColor' | 'eyeColor' | 'eyebrowColor' | 'clothingColor' | 'originalHairColor' | 'originalSkinColor'>, allowGrayHair = false, princessHair = false, outfit?: import('./outfits').OutfitKind | 'classic-girl' | 'classic-boy') {
  const material = source.clone();
  if (outfit === 'pumpkin' || outfit === 'witch' || outfit === 'vampire' || outfit === 'mummy') return material;
  const image = material.map?.image as { width?: number; height?: number } | undefined;
  if (!material.map || !image?.width || !image.height || !geometry.getAttribute('uv')) return material;
  const customSkin = !appearance.originalSkinColor && outfit !== 'knight';
  const customHair = !appearance.originalHairColor && outfit !== 'knight' && outfit !== 'firefighter' && outfit !== 'military';
  const customEyebrows = outfit !== 'knight' && outfit !== 'military' && outfit !== 'explorer' && (!appearance.originalHairColor || appearance.eyebrowColor !== null);
  if (!customSkin && !customHair && !customEyebrows && !appearance.clothingColor) return material;
  const canvas = document.createElement('canvas');
  const textureScale = Math.min(1, 256 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * textureScale));
  canvas.height = Math.max(1, Math.round(image.height * textureScale));
  const context = canvas.getContext('2d')!;
  context.drawImage(material.map.image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const frontSign = detectFaceFront(geometry, bounds, pixels.data, canvas.width, canvas.height, material.map.flipY);
  const allHairPixels = outfit === 'classic-girl';
  const protectedSkin = outfit === 'king' || outfit === 'louis14' || outfit === 'louis15' || outfit === 'police' || outfit === 'soldier' || outfit === 'trader' || outfit === 'thief' || outfit === 'diver' || outfit === 'delivery';
  const skinRegion = outfit === 'footballer' ? 'footballer-skin' : outfit === 'classic-boy' ? 'boy-skin' : outfit === 'classic-girl' ? 'girl-skin' : outfit === 'princess' ? 'princess-skin' : outfit === 'pirate' || outfit === 'corsair' ? 'pirate-skin' : outfit === 'explorer' ? 'explorer-skin' : outfit === 'firefighter' || outfit === 'worker' || outfit === 'miner' ? 'firefighter-skin' : outfit === 'military' || protectedSkin ? 'skin-protected' : 'skin';
  const skinMask = maskCanvas(geometry, bounds, skinRegion, canvas.width, canvas.height, material.map.flipY, princessHair, frontSign).getImageData(0, 0, canvas.width, canvas.height).data;
  const softSkinMask = skinMask;
  const hairRegion = outfit === 'classic-girl' ? 'girl-hair' : outfit === 'classic-boy' ? 'boy-hair' : outfit === 'louis14' ? 'louis14-hair' : 'hair';
  const hairMask = maskCanvas(geometry, bounds, hairRegion, canvas.width, canvas.height, material.map.flipY, princessHair, frontSign).getImageData(0, 0, canvas.width, canvas.height).data;
  const hairProtectionMask = maskCanvas(geometry, bounds, 'hair-protection', canvas.width, canvas.height, material.map.flipY, princessHair, frontSign).getImageData(0, 0, canvas.width, canvas.height).data;
  const boyFaceMask = outfit === 'classic-boy' ? maskCanvas(geometry, bounds, 'boy-face', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  const boyHairlineMask = outfit === 'classic-boy' ? maskCanvas(geometry, bounds, 'boy-hairline', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  const boyEyeMask = outfit === 'classic-boy' ? maskCanvas(geometry, bounds, 'boy-eyes', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  const faceSkinMask = maskCanvas(geometry, bounds, 'face-skin', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data;
  const girlFaceMask = allHairPixels ? maskCanvas(geometry, bounds, 'girl-face', canvas.width, canvas.height, material.map.flipY, princessHair, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  const crownMask = outfit === 'king' || outfit === 'princess' || outfit === 'louis15' ? maskCanvas(geometry, bounds, 'crown', canvas.width, canvas.height, material.map.flipY, outfit === 'princess', frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  if (crownMask) for (let index = 0; index < skinMask.length; index += 4) {
    if (crownMask[index + 3] === 0) continue;
    skinMask[index + 3] = 0;
    softSkinMask[index + 3] = 0;
    hairMask[index + 3] = 0;
  }
  const backpackMask = outfit === 'explorer' ? maskCanvas(geometry, bounds, 'explorer-backpack', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  const classicFace = outfit === 'classic-girl' || outfit === 'classic-boy';
  const eyeMask = maskCanvas(geometry, bounds, outfit === 'princess' ? 'princess-iris' : 'eyes', canvas.width, canvas.height, material.map.flipY, false, frontSign, outfit === 'princess' ? 0.79 : classicFace ? 0.79 : 0.69, outfit === 'princess' ? 0.85 : classicFace ? 0.84 : 0.697).getImageData(0, 0, canvas.width, canvas.height).data;
  const eyeAreaMask = maskCanvas(geometry, bounds, 'eyes', canvas.width, canvas.height, material.map.flipY, false, frontSign, outfit === 'princess' ? 0.7 : classicFace ? 0.76 : 0.655, outfit === 'princess' ? 0.87 : classicFace ? 0.86 : 0.697).getImageData(0, 0, canvas.width, canvas.height).data;
  const eyebrowMask = maskCanvas(geometry, bounds, 'eyebrows', canvas.width, canvas.height, material.map.flipY, false, frontSign, 0.69, 0.697, outfit === 'princess' ? 0.84 : classicFace ? 0.84 : 0.68, outfit === 'princess' ? 0.86 : classicFace ? 0.88 : 0.725).getImageData(0, 0, canvas.width, canvas.height).data;
  for (let index = 0; index < eyebrowMask.length; index += 4) {
    if (eyeMask[index + 3] > 0) eyebrowMask[index + 3] = 0;
  }
  const eyeDetails = new Uint8Array(canvas.width * canvas.height);
  const eyebrowDetails = new Uint8Array(canvas.width * canvas.height);
  const eyeRadius = Math.max(2, Math.round(canvas.width / 85));
  const eyebrowRadius = 0;
  for (let index = 0; index < pixels.data.length; index += 4) {
    const red = pixels.data[index];
    const green = pixels.data[index + 1];
    const blue = pixels.data[index + 2];
    const nearEye = eyeAreaMask[index + 3] > 0 && Math.min(red, green, blue) >= 110;
    const eyebrow = eyebrowMask[index + 3] > 0 && eyebrowPixel(red, green, blue);
    if (!nearEye && !eyebrow) continue;
    const x = index / 4 % canvas.width;
    const y = Math.floor(index / 4 / canvas.width);
    const radius = nearEye ? eyeRadius : eyebrowRadius;
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const px = x + dx;
        const py = y + dy;
        if (px < 0 || px >= canvas.width || py < 0 || py >= canvas.height) continue;
        if (nearEye) eyeDetails[py * canvas.width + px] = 1;
        else eyebrowDetails[py * canvas.width + px] = 1;
      }
    }
  }
  material.userData.faceFrontSign = frontSign;
  const skin = appearance.originalSkinColor || outfit === 'knight' ? null : new Color(appearance.skinColor).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const hair = appearance.originalHairColor || outfit === 'knight' || outfit === 'firefighter' || outfit === 'military' ? null : new Color(appearance.hairColor).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const eyes = null;
  const eyebrows = outfit === 'knight' || outfit === 'military' || outfit === 'explorer' || appearance.originalHairColor && appearance.eyebrowColor === null ? null : new Color(appearance.eyebrowColor ?? appearance.hairColor).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  const uniformColor = appearance.clothingColor;
  const uniform = uniformColor ? new Color(uniformColor).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace) : null;
  const uniformMask = uniform
    ? maskCanvas(geometry, bounds, outfit === 'firefighter' ? 'sleeves' : 'uniform', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data
    : null;
  const capeMask = uniformMask && (outfit === 'king' || outfit === 'louis14')
    ? maskCanvas(geometry, bounds, 'cape', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data
    : null;
  if (capeMask && uniformMask) for (let index = 0; index < uniformMask.length; index += 4) {
    if (capeMask[index + 3] > 0) uniformMask[index + 3] = 0;
  }
  const sleeveMask = outfit === 'footballer' ? maskCanvas(geometry, bounds, 'sleeves', canvas.width, canvas.height, material.map.flipY, false, frontSign).getImageData(0, 0, canvas.width, canvas.height).data : null;
  let eyebrowPixels = 0;
  let skinPixels = 0;
  for (let index = 0; index < pixels.data.length; index += 4) {
    const red = pixels.data[index];
    const green = pixels.data[index + 1];
    const blue = pixels.data[index + 2];
    if (backpackMask && backpackMask[index + 3] > 0) continue;
    const brightness = (red * 0.2126 + green * 0.7152 + blue * 0.0722) / 255;
    const factor = Math.min(1.35, 0.65 + brightness * 0.65);
    const uniformPixel = uniformMask && uniformMask[index + 3] > 0 && !skinPixel(red, green, blue) && (appearance.clothingColor
      ? brightness < 0.96
      : outfit === 'footballer'
        ? brightness < 0.78
        : Math.max(red, green, blue) > 55 && red > green * 1.08 && green > blue * 1.07);
    const hairCovered = outfit !== 'classic-boy' && hairMask[index + 3] > 0 && lightHairPixel(red, green, blue)
      || hairProtectionMask[index + 3] > 0 && hairPixel(red, green, blue, outfit === 'louis15', true);
    const facialDetail = eyeMask[index + 3] > 0 && (irisPixel(red, green, blue) || Math.min(red, green, blue) > 110)
      || (boyEyeMask?.[index + 3] ?? 0) > 0 && (green > red * 1.03 && green > blue * 0.9 || Math.min(red, green, blue) > 130)
      || eyebrowMask[index + 3] > 0 && eyebrowDetails[index / 4] > 0 && eyebrowPixel(red, green, blue);
    const classicBoyFace = (boyHairlineMask?.[index + 3] ?? 0) > 0 || (boyFaceMask?.[index + 3] ?? 0) > 0;
    const generalFace = faceSkinMask[index + 3] > 0 && skinPixel(red, green, blue, true) && !lightHairPixel(red, green, blue);
    const skinCandidate = !facialDetail && skinMask[index + 3] > 0
      && (classicBoyFace || generalFace || !hairCovered && (skinPixel(red, green, blue) || softSkinMask[index + 3] > 0 && skinPixel(red, green, blue, true)));
    const target = sleeveMask && sleeveMask[index + 3] > 0 && uniform
      ? uniform
      : skinCandidate
        ? skin
        : eyeMask[index + 3] > 0 && (outfit === 'princess' || outfit === 'classic-girl' || outfit === 'classic-boy' || outfit === 'footballer' || outfit === 'police' || eyeDetails[index / 4] > 0) && (outfit !== 'princess' || Math.min(red, green, blue) < 150) && irisPixel(red, green, blue)
          ? eyes
          : eyebrowMask[index + 3] > 0 && eyeMask[index + 3] === 0 && eyebrowDetails[index / 4] > 0 && eyebrowPixel(red, green, blue)
            ? eyebrows
            : outfit === 'louis14' && hairMask[index + 3] > 0 && !skinPixel(red, green, blue) && !eyeMask[index + 3] && !eyebrowMask[index + 3] && hairPixel(red, green, blue, false, true) ? hair
              : hairMask[index + 3] > 0 && (allHairPixels ? girlFaceMask?.[index + 3] === 0 || orangeHairPixel(red, green, blue) : !skinPixel(red, green, blue) && hairPixel(red, green, blue, allowGrayHair, outfit === 'king' || outfit === 'princess' || outfit === 'footballer' || outfit === 'classic-boy')) ? hair
                : uniformPixel ? uniform : null;
    if (!target) continue;
    const colorFactor = target === skin ? 0.92 + brightness * 0.16 : factor;
    if (target === eyebrows) eyebrowPixels += 1;
    if (target === skin) skinPixels += 1;
    pixels.data[index] = Math.min(255, target.r * 255 * colorFactor);
    pixels.data[index + 1] = Math.min(255, target.g * 255 * colorFactor);
    pixels.data[index + 2] = Math.min(255, target.b * 255 * colorFactor);
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = material.map.colorSpace;
  texture.wrapS = material.map.wrapS;
  texture.wrapT = material.map.wrapT;
  texture.flipY = material.map.flipY;
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.generateMipmaps = false;
  material.map = texture;
  material.userData.eyebrowPixels = eyebrowPixels;
  material.userData.skinPixels = skinPixels;
  material.needsUpdate = true;
  return material;
}
