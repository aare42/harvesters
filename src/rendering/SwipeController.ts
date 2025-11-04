import { Direction } from '../core/Game.js';

export interface SwipeEvent {
  direction: Direction;
  distance: number;
  duration: number;
}

export class SwipeController {
  private element: HTMLElement;
  private touchStartX: number = 0;
  private touchStartY: number = 0;
  private touchStartTime: number = 0;
  private onSwipe?: (event: SwipeEvent) => void;

  // Swipe detection thresholds
  private readonly MIN_DISTANCE = 30; // Minimum pixels to be considered a swipe
  private readonly MAX_TIME = 1000; // Maximum time in ms for a swipe

  constructor(element: HTMLElement) {
    this.element = element;
    this.attachListeners();
  }

  // Set swipe callback
  setOnSwipe(callback: (event: SwipeEvent) => void): void {
    this.onSwipe = callback;
  }

  // Attach event listeners
  private attachListeners(): void {
    // Touch events (mobile)
    this.element.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: true });
    this.element.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: true });

    // Mouse events (desktop/testing)
    this.element.addEventListener('mousedown', this.handleMouseDown.bind(this));
    this.element.addEventListener('mouseup', this.handleMouseUp.bind(this));

    // Keyboard events (desktop alternative)
    window.addEventListener('keydown', this.handleKeyDown.bind(this));
  }

  // Handle touch start
  private handleTouchStart(event: TouchEvent): void {
    if (event.touches.length !== 1) return;

    const touch = event.touches[0];
    this.touchStartX = touch.clientX;
    this.touchStartY = touch.clientY;
    this.touchStartTime = Date.now();
  }

  // Handle touch end
  private handleTouchEnd(event: TouchEvent): void {
    if (event.changedTouches.length !== 1) return;

    const touch = event.changedTouches[0];
    const endX = touch.clientX;
    const endY = touch.clientY;
    const endTime = Date.now();

    this.processSwipe(endX, endY, endTime);
  }

  // Handle mouse down
  private handleMouseDown(event: MouseEvent): void {
    this.touchStartX = event.clientX;
    this.touchStartY = event.clientY;
    this.touchStartTime = Date.now();
  }

  // Handle mouse up
  private handleMouseUp(event: MouseEvent): void {
    const endX = event.clientX;
    const endY = event.clientY;
    const endTime = Date.now();

    this.processSwipe(endX, endY, endTime);
  }

  // Handle keyboard input (arrow keys)
  private handleKeyDown(event: KeyboardEvent): void {
    let direction: Direction | null = null;

    switch (event.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        direction = Direction.UP;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        direction = Direction.DOWN;
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        direction = Direction.LEFT;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        direction = Direction.RIGHT;
        break;
    }

    if (direction && this.onSwipe) {
      event.preventDefault();
      this.onSwipe({
        direction,
        distance: 100,
        duration: 0
      });
    }
  }

  // Process swipe gesture
  private processSwipe(endX: number, endY: number, endTime: number): void {
    const deltaX = endX - this.touchStartX;
    const deltaY = endY - this.touchStartY;
    const duration = endTime - this.touchStartTime;

    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

    // Check if it's a valid swipe
    if (distance < this.MIN_DISTANCE || duration > this.MAX_TIME) {
      return;
    }

    // Determine direction (based on which delta is larger)
    let direction: Direction;

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      // Horizontal swipe
      direction = deltaX > 0 ? Direction.RIGHT : Direction.LEFT;
    } else {
      // Vertical swipe
      direction = deltaY > 0 ? Direction.DOWN : Direction.UP;
    }

    // Trigger callback
    if (this.onSwipe) {
      this.onSwipe({
        direction,
        distance,
        duration
      });
    }
  }

  // Remove all listeners
  destroy(): void {
    this.element.removeEventListener('touchstart', this.handleTouchStart.bind(this));
    this.element.removeEventListener('touchend', this.handleTouchEnd.bind(this));
    this.element.removeEventListener('mousedown', this.handleMouseDown.bind(this));
    this.element.removeEventListener('mouseup', this.handleMouseUp.bind(this));
    window.removeEventListener('keydown', this.handleKeyDown.bind(this));
  }
}
