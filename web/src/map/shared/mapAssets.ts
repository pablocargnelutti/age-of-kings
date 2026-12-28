import type * as THREE from 'three';
import reliefUrl from '../../assets/mountain-relief.bin?url';
import { createGroundBrushes, createLeafBrushes, createWallBrushes } from './brushTextures.ts';

/** What the map needs before it can be drawn. See `assets/CREDITS.md` for where the files come from. */
export interface MapAssets {
  /** Samples for `MountainRelief`. */
  relief: Uint16Array;
  groundBrushes: THREE.Texture;
  /** Brush strokes for trees and rocks. */
  leafBrushes: THREE.Texture;
  /** Brush strokes for buildings. */
  wallBrushes: THREE.Texture;
}

export async function loadMapAssets(): Promise<MapAssets> {
  const response = await fetch(reliefUrl);
  if (!response.ok) throw new Error(`${reliefUrl} answered ${response.status}`);
  return {
    relief: new Uint16Array(await response.arrayBuffer()),
    groundBrushes: createGroundBrushes(),
    leafBrushes: createLeafBrushes(),
    wallBrushes: createWallBrushes(),
  };
}
