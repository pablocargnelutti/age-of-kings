import { GameFileError } from '../../shared/GameFileError.ts';

const MAX_EXAMPLES = 5;

/** Collects the wrong pixels of an image, to report how many there are and where the first ones are. */
export class PixelProblems {
  private readonly imageWidth: number;
  private readonly examples: string[] = [];
  private count = 0;

  constructor(imageWidth: number) {
    this.imageWidth = imageWidth;
  }

  add(tile: number, description: string): void {
    this.count++;
    if (this.examples.length === MAX_EXAMPLES) return;
    const x = tile % this.imageWidth;
    const y = Math.floor(tile / this.imageWidth);
    this.examples.push(`${description} at pixel (${x}, ${y})`);
  }

  throwIfAny(file: string, problem: string): void {
    if (this.count === 0) return;
    throw new GameFileError(`${file}: ${this.count} pixel(s) ${problem}, such as ${this.examples.join(', ')}`);
  }
}
