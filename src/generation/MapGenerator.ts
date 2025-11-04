import { Tile, TileType, Position } from '../core/Tile.js';
import config from './config.js';
import { SeededRandom } from '../utils/SeededRandom.js';

export interface MapData {
  tiles: Tile[][];
  spawnPoints: Position[];
  metrics: BalanceMetrics;
}

export interface BalanceMetrics {
  territoryValues: number[];
  averageDistance: number;
  wallDensity: number;
  totalYield: number;
}

export interface VoronyiPoint {
  position: Position;
  playerId: number; // -1 for contested zones
}

export class MapGenerator {
  private gridSize: number;
  private playerCount: number;
  private rng: SeededRandom | null;

  constructor(gridSize?: number, playerCount?: number, seed?: number) {
    this.gridSize = gridSize || config.gridSize;
    this.playerCount = playerCount || config.playerCount;
    this.rng = seed !== undefined ? new SeededRandom(seed) : null;
  }

  // Helper to get random number (uses seed if provided, otherwise Math.random)
  private random(): number {
    return this.rng ? this.rng.next() : Math.random();
  }

  generate(): MapData {
    let attempts = 0;
    let bestMap: MapData | null = null;
    let bestScore = Infinity;

    while (attempts < config.balance.maxAttempts) {
      const map = this.generateAttempt();
      const balanceScore = this.calculateBalanceScore(map.metrics);

      if (balanceScore < bestScore) {
        bestScore = balanceScore;
        bestMap = map;
      }

      // If balance is good enough, use it
      if (balanceScore < 0.1) {
        break;
      }

      attempts++;
    }

    return bestMap!;
  }

  private generateAttempt(): MapData {
    // Create empty grid
    const tiles: Tile[][] = [];
    for (let y = 0; y < this.gridSize; y++) {
      tiles[y] = [];
      for (let x = 0; x < this.gridSize; x++) {
        tiles[y][x] = new Tile(x, y, TileType.CORN, 0);
      }
    }

    // Generate Voronyi points
    const voronyiPoints = this.generateVoronyiPoints();

    // Assign tiles to territories
    const territoryMap = this.assignTerritories(tiles, voronyiPoints);

    // Distribute yields
    this.distributeYields(tiles, territoryMap, voronyiPoints);

    // Place walls
    const spawnPoints = this.findSpawnPoints(voronyiPoints);
    this.placeWalls(tiles, spawnPoints);

    // Clear yield from spawn points
    spawnPoints.forEach(spawn => {
      tiles[spawn.y][spawn.x].yield = 0;
    });

    // Calculate metrics
    const metrics = this.calculateMetrics(tiles, spawnPoints, territoryMap, voronyiPoints);

    return { tiles, spawnPoints, metrics };
  }

  private generateVoronyiPoints(): VoronyiPoint[] {
    const points: VoronyiPoint[] = [];
    const { territoriesPerPlayer, contestedZones } = config.voronyi;
    const center = { x: this.gridSize / 2, y: this.gridSize / 2 };
    const noiseAmount = 1.5; // Grid units of random offset

    // Generate symmetrical player spawn positions (outer ring)
    const spawnRadius = this.gridSize * 0.35; // 35% from center
    const angleStep = (Math.PI * 2) / this.playerCount;
    const baseAngleOffset = this.random() * Math.PI * 2; // Random rotation

    for (let playerId = 0; playerId < this.playerCount; playerId++) {
      const angle = baseAngleOffset + angleStep * playerId;

      // Base position on circle
      let baseX = center.x + Math.cos(angle) * spawnRadius;
      let baseY = center.y + Math.sin(angle) * spawnRadius;

      // Add noise
      const noiseX = (this.random() - 0.5) * noiseAmount;
      const noiseY = (this.random() - 0.5) * noiseAmount;

      const position = {
        x: Math.floor(Math.max(1, Math.min(this.gridSize - 2, baseX + noiseX))),
        y: Math.floor(Math.max(1, Math.min(this.gridSize - 2, baseY + noiseY)))
      };

      points.push({ position, playerId });

      // Add additional territories for this player (if territoriesPerPlayer > 1)
      for (let t = 1; t < territoriesPerPlayer; t++) {
        const territoryAngle = angle + (this.random() - 0.5) * angleStep * 0.5;
        const territoryRadius = spawnRadius * (0.8 + this.random() * 0.4);

        const territoryPos = {
          x: Math.floor(Math.max(1, Math.min(this.gridSize - 2,
            center.x + Math.cos(territoryAngle) * territoryRadius + (this.random() - 0.5) * noiseAmount))),
          y: Math.floor(Math.max(1, Math.min(this.gridSize - 2,
            center.y + Math.sin(territoryAngle) * territoryRadius + (this.random() - 0.5) * noiseAmount)))
        };

        points.push({ position: territoryPos, playerId });
      }
    }

    // Generate contested zones (near center)
    const contestedRadius = this.gridSize * 0.15; // Within 15% of center
    for (let c = 0; c < contestedZones; c++) {
      const angle = this.random() * Math.PI * 2;
      const radius = this.random() * contestedRadius;

      const position = {
        x: Math.floor(Math.max(1, Math.min(this.gridSize - 2,
          center.x + Math.cos(angle) * radius + (this.random() - 0.5) * noiseAmount))),
        y: Math.floor(Math.max(1, Math.min(this.gridSize - 2,
          center.y + Math.sin(angle) * radius + (this.random() - 0.5) * noiseAmount)))
      };

      points.push({ position, playerId: -1 });
    }

    return points;
  }

  private isValidVoronyiPoint(pos: Position, existing: VoronyiPoint[]): boolean {
    const minDistance = 3;
    return existing.every(point =>
      this.distance(pos, point.position) >= minDistance
    );
  }

  private assignTerritories(tiles: Tile[][], voronyiPoints: VoronyiPoint[]): number[][] {
    const territoryMap: number[][] = [];

    for (let y = 0; y < this.gridSize; y++) {
      territoryMap[y] = [];
      for (let x = 0; x < this.gridSize; x++) {
        const pos = { x, y };
        let closestIndex = 0;
        let closestDist = Infinity;

        voronyiPoints.forEach((point, index) => {
          const dist = this.distance(pos, point.position);
          if (dist < closestDist) {
            closestDist = dist;
            closestIndex = index;
          }
        });

        territoryMap[y][x] = closestIndex;
      }
    }

    return territoryMap;
  }

  private distributeYields(tiles: Tile[][], territoryMap: number[][], voronyiPoints: VoronyiPoint[]): void {
    const { min, max, distribution, centerBias } = config.yield;
    const { contestedYieldMultiplier } = config.voronyi;

    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const territoryIndex = territoryMap[y][x];
        const voronyiPoint = voronyiPoints[territoryIndex];

        // Distance from territory center
        const distFromCenter = this.distance({ x, y }, voronyiPoint.position);
        const maxDist = this.gridSize / 2;
        const normalizedDist = distFromCenter / maxDist;

        // Higher yield near center of territories
        let yieldValue: number;
        if (distribution === 'weighted') {
          const weight = Math.pow(1 - normalizedDist, centerBias);
          yieldValue = Math.floor(min + (max - min) * weight);
        } else {
          yieldValue = this.randomInt(min, max);
        }

        // Boost contested zones
        if (voronyiPoint.playerId === -1) {
          yieldValue = Math.floor(yieldValue * contestedYieldMultiplier);
        }

        // Ensure valid yield value
        yieldValue = isNaN(yieldValue) ? min : Math.max(min, Math.min(max * 2, yieldValue));

        tiles[y][x].yield = yieldValue;
      }
    }
  }

  private findSpawnPoints(voronyiPoints: VoronyiPoint[]): Position[] {
    const spawnPoints: Position[] = [];

    for (let playerId = 0; playerId < this.playerCount; playerId++) {
      const playerPoints = voronyiPoints.filter(p => p.playerId === playerId);
      if (playerPoints.length > 0) {
        // Use the first territory of each player as spawn
        spawnPoints.push({ ...playerPoints[0].position });
      }
    }

    return spawnPoints;
  }

  private placeWalls(tiles: Tile[][], spawnPoints: Position[]): void {
    const { density, clusterSize, avoidSpawnRadius } = config.walls;
    const totalTiles = this.gridSize * this.gridSize;
    const targetWalls = Math.floor(totalTiles * density);

    let wallsPlaced = 0;

    while (wallsPlaced < targetWalls) {
      const x = this.randomInt(0, this.gridSize - 1);
      const y = this.randomInt(0, this.gridSize - 1);

      // Don't place walls near spawns
      const tooCloseToSpawn = spawnPoints.some(spawn =>
        this.distance({ x, y }, spawn) < avoidSpawnRadius
      );

      if (tooCloseToSpawn || tiles[y][x].type === TileType.WALL) {
        continue;
      }

      // Place wall cluster
      for (let dy = 0; dy < clusterSize && y + dy < this.gridSize; dy++) {
        for (let dx = 0; dx < clusterSize && x + dx < this.gridSize; dx++) {
          if (this.random() < 0.6 && wallsPlaced < targetWalls) {
            const wallX = x + dx;
            const wallY = y + dy;

            // Double-check this tile isn't too close to spawn or already a wall
            const tooCloseToSpawn = spawnPoints.some(spawn =>
              this.distance({ x: wallX, y: wallY }, spawn) < avoidSpawnRadius
            );

            if (!tooCloseToSpawn && tiles[wallY][wallX].type !== TileType.WALL) {
              tiles[wallY][wallX].type = TileType.WALL;
              tiles[wallY][wallX].yield = 0;
              wallsPlaced++;
            }
          }
        }
      }
    }
  }

  private calculateMetrics(tiles: Tile[][], spawnPoints: Position[], territoryMap: number[][], voronyiPoints: VoronyiPoint[]): BalanceMetrics {
    const territoryValues = new Array(this.playerCount).fill(0);

    // Calculate total yield per player territory
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        const territoryIndex = territoryMap[y][x];
        const voronyiPoint = voronyiPoints[territoryIndex];

        // Only count if it's a player territory (not contested zone)
        if (voronyiPoint && voronyiPoint.playerId >= 0 && voronyiPoint.playerId < this.playerCount) {
          territoryValues[voronyiPoint.playerId] += tiles[y][x].yield;
        }
      }
    }

    // Average distance between spawns
    let totalDistance = 0;
    let pairs = 0;
    for (let i = 0; i < spawnPoints.length; i++) {
      for (let j = i + 1; j < spawnPoints.length; j++) {
        totalDistance += this.distance(spawnPoints[i], spawnPoints[j]);
        pairs++;
      }
    }
    const averageDistance = pairs > 0 ? totalDistance / pairs : 0;

    // Wall density
    let wallCount = 0;
    let totalYield = 0;
    for (let y = 0; y < this.gridSize; y++) {
      for (let x = 0; x < this.gridSize; x++) {
        if (tiles[y][x].type === TileType.WALL) wallCount++;
        totalYield += tiles[y][x].yield;
      }
    }
    const wallDensity = wallCount / (this.gridSize * this.gridSize);

    return {
      territoryValues,
      averageDistance,
      wallDensity,
      totalYield
    };
  }

  private calculateBalanceScore(metrics: BalanceMetrics): number {
    const values = metrics.territoryValues;
    if (values.length === 0) return Infinity;

    const avg = values.reduce((sum, v) => sum + v, 0) / values.length;
    const maxDiff = Math.max(...values.map(v => Math.abs(v - avg))) / avg;

    return maxDiff;
  }

  // Utility functions
  private distance(a: Position, b: Position): number {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
  }

  private randomPosition(): Position {
    return {
      x: this.randomInt(0, this.gridSize - 1),
      y: this.randomInt(0, this.gridSize - 1)
    };
  }

  private randomInt(min: number, max: number): number {
    return Math.floor(this.random() * (max - min + 1)) + min;
  }
}
