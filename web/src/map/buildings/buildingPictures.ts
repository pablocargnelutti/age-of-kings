import * as THREE from 'three';
import type { BuildingType } from '../../api/buildingApi.ts';
import type { MapAssets } from '../shared/mapAssets.ts';
import { drawModelPictures } from '../shared/modelPictures.ts';
import { createBuildingModel } from './buildingModels.ts';

/** A picture of each building for the menus, as the address of an image. A type is left out if its model does not exist. */
export function drawBuildingPictures(types: BuildingType[], assets: MapAssets): Map<string, string> {
  const models = new Map<string, THREE.BufferGeometry>();
  for (const { id, model } of types) {
    const geometry = createBuildingModel(model);
    if (geometry) models.set(id, geometry);
  }
  // The foundations go into the ground, which is not in the picture.
  return drawModelPictures(models, assets.wallBrushes, createCamera, true);
}

/** Looks at the model from the same side as the map, and close enough to fill the picture. */
function createCamera(geometry: THREE.BufferGeometry): THREE.Camera {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const center = new THREE.Vector3((min.x + max.x) / 2, max.y / 2, (min.z + max.z) / 2);
  const reach = Math.max((max.x - min.x) * 0.76, (max.x - min.x) * 0.45 + max.y * 0.42);
  const camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 0.1, 100);
  camera.position.copy(center).add(new THREE.Vector3(1, Math.SQRT2 * Math.SQRT1_2, 1).multiplyScalar(20));
  camera.lookAt(center);
  return camera;
}
