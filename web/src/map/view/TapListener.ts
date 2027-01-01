/** How far, in pixels, a finger can slip and still be tapping instead of dragging. */
const MAX_SLIP = 8;

type OnTap = (x: number, y: number, isMouse: boolean) => void;

/** Tells a tap or click from the gestures that move the map, which start in the same way. */
export class TapListener {
  private readonly element: HTMLElement;
  private readonly onTap: OnTap;
  private readonly abortController = new AbortController();
  private start: { pointerId: number; x: number; y: number } | undefined;

  /** `onTap` gets the position in pixels, from the top left corner of the element. */
  constructor(element: HTMLElement, onTap: OnTap) {
    this.element = element;
    this.onTap = onTap;
    const { signal } = this.abortController;
    element.addEventListener('pointerdown', (event) => this.handleDown(event), { signal });
    element.addEventListener('pointermove', (event) => this.handleMove(event), { signal });
    element.addEventListener('pointerup', (event) => this.handleUp(event), { signal });
    element.addEventListener('pointercancel', () => this.cancel(), { signal });
  }

  dispose(): void {
    this.abortController.abort();
  }

  private handleDown({ pointerId, isPrimary, button, clientX, clientY }: PointerEvent): void {
    // A second finger means that the player is zooming.
    const canBeTap = isPrimary && button === 0;
    this.start = canBeTap ? { pointerId, x: clientX, y: clientY } : undefined;
  }

  private handleMove({ clientX, clientY }: PointerEvent): void {
    if (!this.start) return;
    if (Math.hypot(clientX - this.start.x, clientY - this.start.y) > MAX_SLIP) this.cancel();
  }

  private handleUp({ pointerId, pointerType, clientX, clientY }: PointerEvent): void {
    if (this.start?.pointerId !== pointerId) return;
    this.cancel();
    const { left, top } = this.element.getBoundingClientRect();
    this.onTap(clientX - left, clientY - top, pointerType === 'mouse');
  }

  private cancel(): void {
    this.start = undefined;
  }
}
