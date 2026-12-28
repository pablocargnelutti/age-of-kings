import path from 'node:path';
import { GameFileError } from '../../shared/GameFileError.ts';
import type { GameMapData, Passability, Terrain } from '../types/mapTypes.ts';
import { decodeColors, decodeElevation, readLayerImage, type LayerImage } from './layerImage.ts';
import { readMapDefinition, readPassabilities, readResources, readStarts, readTerrains } from './mapFiles.ts';
import { PixelProblems } from './PixelProblems.ts';

/** Reads everything that a map is made of, and checks that its files agree with each other. */
export async function readMapFolder(mapsDirectory: string, mapId: string): Promise<GameMapData> {
  const mapDirectory = path.join(mapsDirectory, mapId);
  const [definition, passabilities, resources, starts] = await Promise.all([
    readMapDefinition(path.join(mapDirectory, 'map.json')),
    readPassabilities(path.join(mapsDirectory, 'passability.json')),
    readResources(path.join(mapsDirectory, 'resources.json')),
    readStarts(path.join(mapDirectory, 'starts.json')),
  ]);
  const terrains = await readTerrains(path.join(mapsDirectory, 'terrains.json'), passabilities);

  const { layers, elevationRange } = definition;
  const terrainImage = await readLayerImage(path.join(mapDirectory, layers.terrain));
  const passabilityImage = await readLayerImage(path.join(mapDirectory, layers.passability));
  const resourceImage = await readLayerImage(path.join(mapDirectory, layers.resources));
  assertSameSize(passabilityImage, terrainImage);
  assertSameSize(resourceImage, terrainImage);

  const terrainLayer = decodeColors(terrainImage, terrains);
  const passabilityLayer = decodeColors(passabilityImage, passabilities);
  assertPassabilityMatchesTerrain(passabilityImage, passabilityLayer, passabilities, terrainLayer, terrains);
  const resourceLayer = decodeColors(resourceImage, resources);

  let elevationLayer: Float32Array;
  if (layers.elevation && elevationRange) {
    const elevationImage = await readLayerImage(path.join(mapDirectory, layers.elevation));
    assertSameSize(elevationImage, terrainImage);
    elevationLayer = decodeElevation(elevationImage, elevationRange);
  } else {
    elevationLayer = Float32Array.from(terrainLayer, (index) => terrains[index]!.elevation);
  }

  const { width, height } = terrainImage;
  for (const { x, y } of starts) {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      throw new GameFileError(`${path.join(mapDirectory, 'starts.json')}: (${x}, ${y}) is outside the map`);
    }
  }
  return {
    id: mapId,
    name: definition.name,
    width,
    height,
    terrains,
    passabilities,
    resources,
    terrainLayer,
    passabilityLayer,
    resourceLayer,
    elevationLayer,
    starts,
  };
}

function assertSameSize(image: LayerImage, reference: LayerImage): void {
  if (image.width === reference.width && image.height === reference.height) return;
  throw new GameFileError(
    `${image.file}: is ${image.width} x ${image.height} pixels, but ` +
      `${path.basename(reference.file)} is ${reference.width} x ${reference.height}`,
  );
}

/** Players have to be able to tell by the terrain who can cross it, so both layers must agree. */
function assertPassabilityMatchesTerrain(
  image: LayerImage,
  passabilityLayer: Uint8Array,
  passabilities: Passability[],
  terrainLayer: Uint8Array,
  terrains: Terrain[],
): void {
  const mismatches = new PixelProblems(image.width);
  passabilityLayer.forEach((passabilityIndex, tile) => {
    const { id } = passabilities[passabilityIndex]!;
    const terrain = terrains[terrainLayer[tile]!]!;
    if (!terrain.passability.includes(id)) mismatches.add(tile, `"${id}" on "${terrain.id}"`);
  });
  mismatches.throwIfAny(image.file, 'that do not match the terrain');
}
