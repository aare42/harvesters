import { Position } from './Tile.js';

export class Player {
  public id: number;
  public position: Position;
  public score: number;
  public name: string;
  public resigned: boolean;

  constructor(id: number, startPosition: Position, name?: string) {
    this.id = id;
    this.position = { ...startPosition };
    this.score = 0;
    this.name = name || `Player ${id + 1}`;
    this.resigned = false;
  }

  moveTo(newPosition: Position): void {
    this.position = { ...newPosition };
  }

  addScore(points: number): void {
    // Ensure we never add NaN to the score
    const safePoints = isNaN(points) ? 0 : points;
    this.score = isNaN(this.score) ? safePoints : this.score + safePoints;
  }
}
