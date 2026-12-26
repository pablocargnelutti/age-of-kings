import path from 'node:path';
import { GameMap } from './GameMap.ts';
import { decodeColors, decodeElevation, readLayerImage, type LayerImage } from './layerImage.ts';
import { MapError } from './MapError.ts';
import { readMapDefinition, readResources, readTerrains } from './mapFiles.ts';

/**
 * Builds a map from its folder. Throws a `MapError` that names the file, and the
 * pixel when there is one, if anything in the folder is wrong.
 */
export async function loadMap(mapsDirectory: string, mapId: string): Promise<GameMap> {
  const mapDirectory = path.join(mapsDirectory, mapId);
  const [definition, terrains, resources] = await Promise.all([
    readMapDefinition(path.join(mapDirectory, 'map.json')),
    readTerrains(path.join(mapsDirectory, 'terrains.json')),
    readResources(path.join(mapsDirectory, 'resources.json')),
  ]);

  const { layers, elevationRange } = definition;
  const terrainImage = await readLayerImage(path.join(mapDirectory, layers.terrain));
  const resourceImage = await readLayerImage(path.join(mapDirectory, layers.resources));
  assertSameSize(resourceImage, terrainImage);

  const terrainLayer = decodeColors(terrainImage, terrains);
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
    resources,
    terrainLayer,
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
