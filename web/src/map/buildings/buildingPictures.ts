import * as THREE from 'three';
import type { BuildingType } from '../../api/buildingApi.ts';
import type { MapAssets } from '../shared/mapAssets.ts';
import { createPaintedMaterial } from '../shared/paintedMaterial.ts';
import { createBuildingModel } from './buildingModels.ts';

/** Pixels per side. */
const SIZE = 224;

/** A picture of each building for the menus, as the address of an image. A type is left out if its model does not exist. */
export function drawBuildingPictures(types: BuildingType[], assets: MapAssets): Map<string, string> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff0d8', 3);
  sun.position.set(-1, 2.2, 1.6);
  scene.add(new THREE.HemisphereLight('#b4c6ff', '#b89a86', 2.1), sun);
  // The foundations go into the ground, which is not in the picture.
  renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];

  const material = createPaintedMaterial(assets.wallBrushes);
  const pictures = new Map<string, string>();
  for (const { id, model } of types) {
    const geometry = createBuildingModel(model);
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    renderer.render(scene, createCamera(geometry));
    pictures.set(id, renderer.domElement.toDataURL());
    scene.remove(mesh);
    geometry.dispose();
  }

  material.dispose();
  renderer.dispose();
  // Browsers allow few of these at once, and the map needs one.
  renderer.forceContextLoss();
  return pictures;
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
