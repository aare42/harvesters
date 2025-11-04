export enum TileType {
  CORN = 'corn',
  WALL = 'wall'
}

export interface Position {
  x: number;
  y: number;
}

export class Tile {
  public type: TileType;
  public yield: number;
  public position: Position;

  constructor(x: number, y: number, type: TileType, yieldValue: number = 0) {
    this.position = { x, y };
    this.type = type;
    // Ensure yield is always a valid number
    const safeYield = isNaN(yieldValue) ? 0 : Math.max(0, Math.floor(yieldValue));
    this.yield = type === TileType.CORN ? safeYield : 0;
  }

  collect(): number {
    const collected = isNaN(this.yield) ? 0 : this.yield;
    this.yield = 0;
    return collected;
  }

  isPassable(): boolean {
    return this.type !== TileType.WALL;
  }
}
