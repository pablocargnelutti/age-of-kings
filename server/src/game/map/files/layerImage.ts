import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { GameFileError } from '../../shared/GameFileError.ts';
import { PixelProblems } from './PixelProblems.ts';

/** A map layer as painted: one pixel per tile, 4 bytes per pixel (red, green, blue, alpha). */
export interface LayerImage {
  file: string;
  width: number;
  height: number;
  pixels: Uint8Array;
}

export async function readLayerImage(file: string): Promise<LayerImage> {
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch (cause) {
    throw new GameFileError(`${file}: cannot read the layer image`, { cause });
  }

  try {
    const { width, height, data } = PNG.sync.read(bytes);
    return { file, width, height, pixels: data };
  } catch (cause) {
    throw new GameFileError(`${file}: not a valid PNG image`, { cause });
  }
}

/** Turns each pixel into the position of its color in `palette`. */
export function decodeColors(image: LayerImage, palette: { color: string }[]): Uint8Array {
  const indexByColor = new Map(palette.map(({ color }, index) => [color.toUpperCase(), index]));
  const layer = new Uint8Array(image.width * image.height);
  const unknownColors = new PixelProblems(image.width);

  for (let tile = 0; tile < layer.length; tile++) {
    const color = colorAt(image, tile);
    const index = indexByColor.get(color);
    if (index === undefined) unknownColors.add(tile, color);
    else layer[tile] = index;
  }

  unknownColors.throwIfAny(image.file, 'with an unknown color');
  return layer;
}

/** Turns each gray pixel into an elevation: black is `min` and white is `max`. */
export function decodeElevation(
  image: LayerImage,
  { min, max }: { min: number; max: number },
): Float32Array {
  const layer = new Float32Array(image.width * image.height);
  for (let tile = 0; tile < layer.length; tile++) {
    const gray = image.pixels[tile * 4]!;
    layer[tile] = min + (gray / 255) * (max - min);
  }
  return layer;
}

/** `#RRGGBB`, or `#RRGGBBAA` when the pixel is not fully opaque, so that it matches no palette color. */
function colorAt({ pixels }: LayerImage, tile: number): string {
  const start = tile * 4;
  const length = pixels[start + 3] === 255 ? 3 : 4;
  const hex = Buffer.from(pixels.subarray(start, start + length)).toString('hex');
  return `#${hex.toUpperCase()}`;
}
