import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import forestUrl from '../assets/forest.jpg';
import grassUrl from '../assets/grass.jpg';
import reliefUrl from '../assets/mountain-relief.bin?url';
import rockNormalUrl from '../assets/rock-normal.jpg';
import rockModelUrl from '../assets/rock.glb?url';
import rockUrl from '../assets/rock.jpg';
import shoreUrl from '../assets/shore.jpg';
import snowUrl from '../assets/snow.jpg';
import waterNormalUrl from '../assets/water-normal.jpg';

/** Photos of the ground. Their order is the number of their layer in the ground material. */
const GROUND_PHOTOS = [grassUrl, snowUrl, rockUrl, shoreUrl, forestUrl];
/** Pixels per side, also in the bumps of the rock. */
export const PHOTO_SIZE = 1024;

/** Files the map needs before it can be drawn. See `assets/CREDITS.md` for where they come from. */
export interface MapAssets {
  /** Samples for `MountainRelief`. */
  relief: Uint16Array;
  groundPhotos: THREE.DataArrayTexture;
  rockNormal: THREE.Texture;
  /** A loose rock, about one tile wide. */
  rockModel: { geometry: THREE.BufferGeometry; photo: THREE.Texture };
  waterNormal: THREE.Texture;
}

export async function loadMapAssets(): Promise<MapAssets> {
  const [relief, groundPhotos, rockNormal, rockModel, waterNormal] = await Promise.all([
    loadRelief(),
    loadGroundPhotos(),
    loadRepeatingTexture(rockNormalUrl),
    loadRockModel(),
    loadRepeatingTexture(waterNormalUrl),
  ]);
  return { relief, groundPhotos, rockNormal, rockModel, waterNormal };
}

async function loadRelief(): Promise<Uint16Array> {
  const response = await fetch(reliefUrl);
  if (!response.ok) throw new Error(`${reliefUrl} answered ${response.status}`);
  return new Uint16Array(await response.arrayBuffer());
}

/** Puts all the photos in a single texture, because a material can use only a few textures. */
async function loadGroundPhotos(): Promise<THREE.DataArrayTexture> {
  const photos = await Promise.all(
    GROUND_PHOTOS.map((url) => new THREE.ImageLoader().loadAsync(url)),
  );
  const canvas = new OffscreenCanvas(PHOTO_SIZE, PHOTO_SIZE);
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const layerBytes = PHOTO_SIZE * PHOTO_SIZE * 4;
  const pixels = new Uint8Array(layerBytes * photos.length);
  photos.forEach((photo, layer) => {
    context.drawImage(photo, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    pixels.set(context.getImageData(0, 0, PHOTO_SIZE, PHOTO_SIZE).data, layer * layerBytes);
  });

  const texture = new THREE.DataArrayTexture(pixels, PHOTO_SIZE, PHOTO_SIZE, photos.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  return repeat(texture);
}

async function loadRockModel(): Promise<MapAssets['rockModel']> {
  const { scene } = await new GLTFLoader().loadAsync(rockModelUrl);
  let rock: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) rock = object;
  });
  if (!rock?.material.map) throw new Error(`${rockModelUrl} has no rock with a photo`);
  return { geometry: rock.geometry.scale(3, 3, 3), photo: rock.material.map };
}

async function loadRepeatingTexture(url: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  // The ground photos are not flipped either, so the bumps of the rock match its photo.
  texture.flipY = false;
  return repeat(texture);
}

function repeat<T extends THREE.Texture>(texture: T): T {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  // Enough for the angle of the camera, which is always just as tilted.
  texture.anisotropy = 2;
  texture.needsUpdate = true;
  return texture;
}
