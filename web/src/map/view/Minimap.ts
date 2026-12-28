import type { City } from '../../api/cityApi.ts';
import type { MapOverview, MapSummary } from '../../api/mapApi.ts';
import { FORESHORTENING, type View } from './MapCamera.ts';

/** Empty pixels around the map, so its corners are not cut. */
const PADDING = 4;

/**
 * The whole map in a corner of the screen, seen from the same side as the 3D map. A frame shows
 * what is on screen, and a tap moves the view.
 */
export class Minimap {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly map: MapSummary;
  private readonly cities: City[];
  private readonly playerId: string;
  private readonly image: HTMLCanvasElement;
  private readonly onPlaceSelect: (x: number, y: number) => void;
  private readonly abortController = new AbortController();
  /** Turns a position in the map into a pixel of the canvas. */
  private mapToCanvas = new DOMMatrix();

  constructor(
    canvas: HTMLCanvasElement,
    map: MapSummary,
    overview: MapOverview,
    cities: City[],
    playerId: string,
    onPlaceSelect: (x: number, y: number) => void,
  ) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d')!;
    this.map = map;
    this.cities = cities;
    this.playerId = playerId;
    this.image = paintOverview(map, overview);
    this.onPlaceSelect = onPlaceSelect;
    const { signal } = this.abortController;
    canvas.addEventListener('pointerdown', (event) => this.handleDown(event), { signal });
  }

  /** Adapts to the size of the canvas on the page. It has to be drawn again after this. */
  resize(): void {
    this.canvas.width = Math.round(this.canvas.clientWidth * window.devicePixelRatio);
    this.canvas.height = Math.round(this.canvas.clientHeight * window.devicePixelRatio);
  }

  draw({ x, y, angle, width, depth }: View): void {
    const { canvas, context, map } = this;
    // The map is drawn as a diamond, whose diagonals are this long.
    const diagonal = (map.width + map.height) * Math.SQRT1_2;
    const scale = Math.min(
      (canvas.width - PADDING * 2) / diagonal,
      (canvas.height - PADDING * 2) / (diagonal * FORESHORTENING),
    );
    const screenToCanvas = new DOMMatrix()
      .translate(canvas.width / 2, canvas.height / 2)
      .scale(scale, scale * FORESHORTENING);
    this.mapToCanvas = screenToCanvas
      .rotate((angle * 180) / Math.PI)
      .translate(-map.width / 2, -map.height / 2);

    context.resetTransform();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(this.mapToCanvas);
    context.drawImage(this.image, 0, 0, map.width, map.height);

    context.resetTransform();
    this.drawCities();
    const center = this.mapToCanvas.transformPoint({ x, y });
    const frameWidth = width * scale;
    const frameHeight = depth * scale * FORESHORTENING;
    context.lineWidth = Math.max(1, 1.5 * window.devicePixelRatio);
    context.strokeStyle = '#fff';
    context.strokeRect(center.x - frameWidth / 2, center.y - frameHeight / 2, frameWidth, frameHeight);
  }

  private drawCities(): void {
    const { context } = this;
    const pixel = window.devicePixelRatio;
    context.lineWidth = pixel;
    context.strokeStyle = '#2b1c18';
    for (const city of this.cities) {
      const isMine = city.playerId === this.playerId;
      const { x, y } = this.mapToCanvas.transformPoint({ x: city.x, y: city.y });
      context.fillStyle = isMine ? '#ffc552' : '#e2574a';
      context.beginPath();
      context.arc(x, y, (isMine ? 4 : 3) * pixel, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
  }

  dispose(): void {
    this.abortController.abort();
  }

  private handleDown({ offsetX, offsetY }: PointerEvent): void {
    const { x, y } = this.mapToCanvas.inverse().transformPoint({
      x: offsetX * window.devicePixelRatio,
      y: offsetY * window.devicePixelRatio,
    });
    const isInside = x >= 0 && y >= 0 && x < this.map.width && y < this.map.height;
    if (isInside) this.onPlaceSelect(x, y);
  }
}

/** One pixel for each tile of the overview. */
function paintOverview(map: MapSummary, overview: MapOverview): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = overview.width;
  canvas.height = overview.height;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(overview.width, overview.height);
  overview.terrain.forEach((terrainIndex, tile) => {
    const terrain = map.terrains[terrainIndex]!;
    const { land } = map.passabilities[overview.passability[tile]!]!;
    // The passes through the mountains are lighter, so that they can be found.
    const light = terrain.id === 'mountain' && land ? 1.6 : 1;
    const color = Number.parseInt(terrain.color.slice(1), 16);
    const channels = [color >> 16, (color >> 8) & 255, color & 255];
    image.data.set([...channels.map((channel) => channel * light), 255], tile * 4);
  });
  context.putImageData(image, 0, 0);
  return canvas;
}
