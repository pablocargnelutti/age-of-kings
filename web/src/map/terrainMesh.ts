import * as THREE from 'three';
import type { GroundData, Texels } from './groundData.ts';
import { createGroundMaterial } from './groundMaterial.ts';
import type { MapAssets } from './mapAssets.ts';

/** The ground of one chunk, in map coordinates: x goes right, z goes down and y is the height. */
export interface Ground {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  shapeTexture: THREE.DataTexture;
  /** Left, top, width and height in tiles. */
  area: THREE.Vector4;
  dispose(): void;
}

export function createGround(
  assets: MapAssets,
  data: GroundData,
  chunk: { width: number; height: number },
  toSun: THREE.Vector3,
): Ground {
  const { left, top } = data.shape;
  const area = new THREE.Vector4(left, top, chunk.width, chunk.height);
  const shapeTexture = createTexture(data.shapeTexels);
  const coverTexture = createTexture(data.coverTexels);
  const material = createGroundMaterial(assets, { shape: shapeTexture, cover: coverTexture }, area, toSun);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.mesh.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.mesh.normals, 3));
  geometry.setIndex(new THREE.BufferAttribute(data.mesh.indices, 1));

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(left, 0, top);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return {
    mesh,
    shapeTexture,
    area,
    dispose() {
      geometry.dispose();
      material.dispose();
      shapeTexture.dispose();
      coverTexture.dispose();
    },
  };
}

function createTexture({ values, width, height }: Texels): THREE.DataTexture {
  const texture = new THREE.DataTexture(new Uint8Array(values.buffer), width, height);
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
