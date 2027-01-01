import * as THREE from 'three';
import type { HeightAt } from '../ground/groundPicker.ts';
import { SEA_LEVEL } from '../ground/GroundShape.ts';

/** Where the lines of the marker cross the tile, from one side to the other. */
const LINES = [0, 0.07, 0.25, 0.5, 0.75, 0.93, 1];
const CELLS = LINES.length - 1;

/** The frame around the selected tile. It follows the ground, and floats on the water. */
export class TileMarker {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial[]>;

  constructor() {
    // It is drawn over everything else, so that a tree or a hill never hides it.
    const look = { color: '#ffe9a8', transparent: true, depthTest: false, toneMapped: false };
    this.mesh = new THREE.Mesh(createGeometry(), [
      new THREE.MeshBasicMaterial({ ...look, opacity: 0.95 }),
      new THREE.MeshBasicMaterial({ ...look, opacity: 0.2 }),
    ]);
    this.mesh.renderOrder = 1;
    this.mesh.visible = false;
  }

  show(x: number, y: number, heightAt: HeightAt): void {
    const position = this.mesh.geometry.getAttribute('position');
    LINES.forEach((down, row) => {
      LINES.forEach((right, column) => {
        const height = heightAt(x + right, y + down) ?? SEA_LEVEL;
        position.setY(row * LINES.length + column, Math.max(height, SEA_LEVEL));
      });
    });
    position.needsUpdate = true;
    this.mesh.geometry.computeBoundingSphere();
    this.mesh.position.set(x, 0, y);
    this.mesh.visible = true;
  }

  hide(): void {
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    for (const material of this.mesh.material) material.dispose();
  }
}

/** A flat tile in two groups: first the cells of the frame, and then the ones inside it. */
function createGeometry(): THREE.BufferGeometry {
  const frame: number[] = [];
  const inside: number[] = [];
  for (let row = 0; row < CELLS; row++) {
    for (let column = 0; column < CELLS; column++) {
      const isFrame = row === 0 || column === 0 || row === CELLS - 1 || column === CELLS - 1;
      const corner = row * LINES.length + column;
      const below = corner + LINES.length;
      (isFrame ? frame : inside).push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }

  const positions = LINES.flatMap((down) => LINES.flatMap((right) => [right, 0, down]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex([...frame, ...inside]);
  geometry.addGroup(0, frame.length, 0);
  geometry.addGroup(frame.length, inside.length, 1);
  return geometry;
}
