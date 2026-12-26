import { readFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
import { MapError } from './MapError.ts';

/** A map layer as painted: one pixel per tile, 4 bytes per pixel (red, green, blue, alpha). */
export interface LayerImage {
  file: string;
  width: number;
  height: number;
  pixels: Uint8Array;
}

const MAX_REPORTED_PIXELS = 5;

export async function readLayerImage(file: string): Promise<LayerImage> {
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch (cause) {
    throw new MapError(`${file}: cannot read the layer image`, { cause });
  }

  try {
    const { width, height, data } = PNG.sync.read(bytes);
    return { file, width, height, pixels: data };
  } catch (cause) {
    throw new MapError(`${file}: not a valid PNG image`, { cause });
  }
}

/** Turns each pixel into the position of its color in `palette`. */
export function decodeColors(image: LayerImage, palette: { color: string }[]): Uint8Array {
  const indexByColor = new Map(palette.map(({ color }, index) => [color.toUpperCase(), index]));
  const layer = new Uint8Array(image.width * image.height);
  const examples: string[] = [];
  let unknownPixels = 0;

  for (let tile = 0; tile < layer.length; tile++) {
    const color = colorAt(image, tile);
    const index = indexByColor.get(color);
    if (index !== undefined) {
      layer[tile] = index;
      continue;
    }
    unknownPixels++;
    if (examples.length < MAX_REPORTED_PIXELS) {
      const x = tile % image.width;
      const y = Math.floor(tile / image.width);
      examples.push(`${color} at pixel (${x}, ${y})`);
    }
  }

  if (unknownPixels > 0) {
    throw new MapError(
      `${image.file}: ${unknownPixels} pixel(s) with an unknown color, such as ${examples.join(', ')}`,
    );
  }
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
