import * as THREE from 'three';
import { createPaintedMaterial } from './paintedMaterial.ts';

/** Pixels per side. */
const SIZE = 224;

/**
 * A picture of each model for the menus, as the address of an image. They have the light and the paint of the map.
 * `aim` chooses from where each one is seen. What is below y = 0 is left out if `hidesBelowGround`.
 */
export function drawModelPictures(
  models: Map<string, THREE.BufferGeometry>,
  brushes: THREE.Texture,
  aim: (geometry: THREE.BufferGeometry) => THREE.Camera,
  hidesBelowGround = false,
): Map<string, string> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff0d8', 3);
  sun.position.set(-1, 2.2, 1.6);
  scene.add(new THREE.HemisphereLight('#b4c6ff', '#b89a86', 2.1), sun);
  if (hidesBelowGround) renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];

  const material = createPaintedMaterial(brushes);
  const pictures = new Map<string, string>();
  for (const [id, geometry] of models) {
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    renderer.render(scene, aim(geometry));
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
