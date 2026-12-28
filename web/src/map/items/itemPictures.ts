import * as THREE from 'three';
import type { ItemType } from '../../api/itemApi.ts';
import type { MapAssets } from '../shared/mapAssets.ts';
import { drawModelPictures } from '../shared/modelPictures.ts';
import { createCrate, createItemModel } from './itemModels.ts';

/** How much longer than wide an item has to be to lie across the picture. */
const LONG = 1.5;

/** A picture of each item for the menus, as the address of an image. The ones without a model are a crate. */
export function drawItemPictures(types: ItemType[], assets: MapAssets): Map<string, string> {
  const models = new Map(
    types.map(({ id, model }) => [id, (model === undefined ? undefined : createItemModel(model)) ?? createCrate()]),
  );
  return drawModelPictures(models, assets.wallBrushes, createCamera);
}

/** Looks at the item from its front, a little from above, and close enough to fill the picture. */
function createCamera(geometry: THREE.BufferGeometry): THREE.Camera {
  geometry.computeBoundingBox();
  const size = geometry.boundingBox!.getSize(new THREE.Vector3());
  if (size.y > size.x * LONG) geometry.rotateZ(-Math.PI / 4);

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.set(-6, 7, 20);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const seen = new THREE.Box3().setFromBufferAttribute(
    geometry.getAttribute('position').clone().applyMatrix4(camera.matrixWorldInverse) as THREE.BufferAttribute,
  );
  const center = seen.getCenter(new THREE.Vector3());
  const reach = Math.max(seen.max.x - seen.min.x, seen.max.y - seen.min.y) * 0.54;
  Object.assign(camera, {
    left: center.x - reach,
    right: center.x + reach,
    top: center.y + reach,
    bottom: center.y - reach,
  });
  camera.updateProjectionMatrix();
  return camera;
}
