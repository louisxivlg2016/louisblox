function pixelDataUrl(source: CanvasImageSource, width: number, height: number, scale: number) {
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const smallContext = small.getContext('2d')!;
  smallContext.imageSmoothingEnabled = false;
  smallContext.drawImage(source, 0, 0, width, height);
  const output = document.createElement('canvas');
  output.width = width * scale;
  output.height = height * scale;
  const outputContext = output.getContext('2d')!;
  outputContext.imageSmoothingEnabled = false;
  outputContext.drawImage(small, 0, 0, output.width, output.height);
  return output.toDataURL('image/png');
}

export async function fileToPixelDataUrl(file: File, maxSize = 256, scale = 2) {
  if (!['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) throw new Error('Choose a PNG, JPEG, GIF, or WebP image smaller than 8 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const landscape = bitmap.width >= bitmap.height;
    const width = landscape ? maxSize : Math.max(1, Math.round(maxSize * bitmap.width / bitmap.height));
    const height = landscape ? Math.max(1, Math.round(maxSize * bitmap.height / bitmap.width)) : maxSize;
    return pixelDataUrl(bitmap, width, height, scale);
  } finally {
    bitmap.close();
  }
}

export async function captureGamePhoto() {
  const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas canvas');
  if (!canvas || canvas.width === 0 || canvas.height === 0) throw new Error('The game is not ready for a photo.');
  const url = canvas.toDataURL('image/jpeg', 0.95);
  const scale = Math.min(1, 640 / Math.max(canvas.width, canvas.height));
  const thumbnail = document.createElement('canvas');
  thumbnail.width = Math.max(1, Math.round(canvas.width * scale));
  thumbnail.height = Math.max(1, Math.round(canvas.height * scale));
  const context = thumbnail.getContext('2d')!;
  context.imageSmoothingEnabled = true;
  context.drawImage(canvas, 0, 0, thumbnail.width, thumbnail.height);
  const link = document.createElement('a');
  link.href = url;
  link.download = `louisblox-photo-${new Date().toISOString().replaceAll(':', '-').replaceAll('.', '-')}.jpg`;
  link.click();
  return thumbnail.toDataURL('image/jpeg', 0.85);
}
