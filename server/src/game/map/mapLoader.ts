import path from 'node:path';
import { GameMap } from './GameMap.ts';
import { decodeColors, decodeElevation, readLayerImage, type LayerImage } from './layerImage.ts';
import { MapError } from './MapError.ts';
import { readMapDefinition, readPassabilities, readResources, readTerrains } from './mapFiles.ts';
import type { Passability, Terrain } from './mapTypes.ts';
import { PixelProblems } from './PixelProblems.ts';

/**
 * Builds a map from its folder. Throws a `MapError` that names the file, and the
 * pixel when there is one, if anything in the folder is wrong.
 */
export async function loadMap(mapsDirectory: string, mapId: string): Promise<GameMap> {
  const mapDirectory = path.join(mapsDirectory, mapId);
  const [definition, passabilities, resources] = await Promise.all([
    readMapDefinition(path.join(mapDirectory, 'map.json')),
    readPassabilities(path.join(mapsDirectory, 'passability.json')),
    readResources(path.join(mapsDirectory, 'resources.json')),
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

  return new GameMap({
    id: mapId,
    name: definition.name,
    width: terrainImage.width,
    height: terrainImage.height,
    terrains,
    passabilities,
    resources,
    terrainLayer,
    passabilityLayer,
    resourceLayer,
    elevationLayer,
  });
}

function assertSameSize(image: LayerImage, reference: LayerImage): void {
  if (image.width === reference.width && image.height === reference.height) return;
  throw new MapError(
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
