/**
 * Shows how smooth the map is, when the address of the page ends in `?fps`: the frames drawn in the
 * last second and the longest wait between two of them while the map moves.
 */
export class FrameCounter {
  private readonly label = document.createElement('output');
  private frames = 0;
  private longestWait = 0;
  private lastFrame = 0;
  private periodStart = 0;

  constructor(container: HTMLElement) {
    this.label.className = 'frame-counter';
    container.append(this.label);
  }

  static isWanted(): boolean {
    return new URLSearchParams(window.location.search).has('fps');
  }

  /** Call it every time the screen refreshes, also when nothing was drawn. */
  update(seconds: number, drawn: boolean, moving: boolean): void {
    if (drawn) {
      this.frames++;
      if (moving) this.longestWait = Math.max(this.longestWait, seconds - this.lastFrame);
      this.lastFrame = seconds;
    } else if (!moving) {
      this.lastFrame = seconds;
    }

    if (seconds - this.periodStart < 1) return;
    const wait = this.longestWait > 0 ? `, longest wait ${Math.round(this.longestWait * 1000)} ms` : '';
    this.label.textContent = `${this.frames} frames per second${wait}`;
    this.frames = 0;
    this.longestWait = 0;
    this.periodStart = seconds;
  }

  dispose(): void {
    this.label.remove();
  }
}
