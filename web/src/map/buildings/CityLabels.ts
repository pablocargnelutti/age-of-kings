import * as THREE from 'three';
import type { City } from '../../api/cityApi.ts';
import type { HeightAt } from '../ground/groundPicker.ts';
import type { MapCamera } from '../view/MapCamera.ts';

/** Above the roof of the town center, in tiles. */
const HEIGHT = 5.4;

/** The name of its owner over each city. */
export class CityLabels {
  private readonly container = document.createElement('div');
  private readonly labels: { city: City; element: HTMLElement }[];

  constructor(parent: HTMLElement, cities: City[], playerId: string) {
    this.container.className = 'city-labels';
    this.labels = cities.map((city) => {
      const element = document.createElement('span');
      element.textContent = city.playerName;
      element.hidden = true;
      if (city.playerId === playerId) element.className = 'is-mine';
      this.container.append(element);
      return { city, element };
    });
    parent.append(this.container);
  }

  /** Follows the camera. A city is labeled only where the ground is drawn. */
  update(camera: MapCamera, heightAt: HeightAt): void {
    for (const { city, element } of this.labels) {
      const height = heightAt(city.x, city.y);
      element.hidden = height === undefined;
      if (height === undefined) continue;
      const { x, y } = camera.screenPosition(new THREE.Vector3(city.x, height + HEIGHT, city.y));
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    }
  }

  dispose(): void {
    this.container.remove();
  }
}
