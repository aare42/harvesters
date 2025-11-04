import { Tile, TileType, Position } from './Tile.js';
import { Player } from './Player.js';
import { TurnManager, TurnPhase } from './TurnManager.js';
import { MapGenerator, MapData } from '../generation/MapGenerator.js';

export enum GameState {
  SETUP = 'setup',
  PLAYING = 'playing',
  FINISHED = 'finished'
}

export enum GameMode {
  LOCAL = 'local',
  ONLINE = 'online'
}

export enum Direction {
  UP = 'up',
  DOWN = 'down',
  LEFT = 'left',
  RIGHT = 'right'
}

export interface GameConfig {
  gridSize?: number;
  playerCount?: number;
  playerNames?: string[];
  mode?: GameMode;
  localPlayerNumber?: number; // For online: which player is this client (0 or 1)
  seed?: number; // Random seed for map generation (for online sync)
}

export interface MoveResult {
  success: boolean;
  reason?: string;
  collected?: number;
}

export class Game {
  private tiles: Tile[][];
  private players: Player[];
  private turnManager: TurnManager;
  private state: GameState;
  private gridSize: number;
  private totalYield: number;
  private collectedYield: number;
  private mode: GameMode;
  private localPlayerNumber: number; // For online: which player is this client

  // Event callbacks
  private onStateChange?: (state: GameState) => void;
  private onPlayerMove?: (player: Player, from: Position, to: Position, collected: number) => void;
  private onGameEnd?: (winner: Player, scores: { player: Player; score: number }[]) => void;

  constructor(config: GameConfig = {}) {
    this.gridSize = config.gridSize || 10;
    const playerCount = config.playerCount || 2;
    this.mode = config.mode || GameMode.LOCAL;
    this.localPlayerNumber = config.localPlayerNumber ?? 0;

    // Generate map (with seed if provided for online sync)
    const mapGenerator = new MapGenerator(this.gridSize, playerCount, config.seed);
    const mapData: MapData = mapGenerator.generate();

    if (config.seed !== undefined) {
      console.log(`Map generated with seed: ${config.seed}`);
    }

    this.tiles = mapData.tiles;
    this.totalYield = mapData.metrics.totalYield;
    this.collectedYield = 0;

    // Create players at spawn points
    this.players = mapData.spawnPoints.map((spawn, index) => {
      const name = config.playerNames?.[index] || `Player ${index + 1}`;
      return new Player(index, spawn, name);
    });

    // Initialize turn manager
    this.turnManager = new TurnManager(this.players);
    this.turnManager.setOnTurnTimeout(() => this.handleTurnTimeout());

    this.state = GameState.SETUP;
  }

  // Start the game (but don't start timer in online mode - wait for server sync)
  start(): void {
    this.state = GameState.PLAYING;
    if (this.mode === GameMode.LOCAL) {
      this.turnManager.startTimer();
    }
    this.notifyStateChange();
  }

  // Start the timer (for online mode after server synchronization)
  startTimer(elapsedMs: number = 0): void {
    this.turnManager.startTimer(elapsedMs);
  }

  // Attempt to move the current player
  move(direction: Direction, bypassOnlineCheck: boolean = false): MoveResult {
    if (this.state !== GameState.PLAYING) {
      return { success: false, reason: 'Game not in progress' };
    }

    if (this.turnManager.getPhase() !== TurnPhase.PLAYER_TURN) {
      return { success: false, reason: 'Not in player turn phase' };
    }

    const currentPlayer = this.turnManager.getCurrentPlayer();

    // In online mode, only allow moves for the local player (unless bypassing)
    if (!bypassOnlineCheck && this.mode === GameMode.ONLINE && currentPlayer.id !== this.localPlayerNumber) {
      return { success: false, reason: 'Not your turn (online)' };
    }
    const newPosition = this.calculateNewPosition(currentPlayer.position, direction);

    // Validate move
    if (!this.isValidPosition(newPosition)) {
      return { success: false, reason: 'Out of bounds' };
    }

    const targetTile = this.tiles[newPosition.y][newPosition.x];

    if (!targetTile.isPassable()) {
      return { success: false, reason: 'Tile is not passable (wall)' };
    }

    // Check if another player is already on this tile
    const occupiedByOtherPlayer = this.players.some(p =>
      p.id !== currentPlayer.id &&
      p.position.x === newPosition.x &&
      p.position.y === newPosition.y
    );

    if (occupiedByOtherPlayer) {
      return { success: false, reason: 'Tile occupied by another player' };
    }

    // Check if adjacent (shares common side)
    if (!this.areAdjacent(currentPlayer.position, newPosition)) {
      return { success: false, reason: 'Not an adjacent tile' };
    }

    // Execute move
    const oldPosition = { ...currentPlayer.position };
    currentPlayer.moveTo(newPosition);

    // Collect yield
    const collected = targetTile.collect();
    currentPlayer.addScore(collected);
    this.collectedYield += collected;

    // Notify move
    if (this.onPlayerMove) {
      this.onPlayerMove(currentPlayer, oldPosition, newPosition, collected);
    }

    // Check win condition
    if (this.collectedYield >= this.totalYield) {
      this.endGame();
    } else {
      // Next player's turn
      this.turnManager.nextTurn();
    }

    return { success: true, collected };
  }

  // Handle turn timeout (player didn't move in time)
  private handleTurnTimeout(): void {
    // Player stays in place
    // TurnManager already handles advancing to next turn
    // This callback is just for game-specific effects/logging
  }

  // Resign current player (forfeit the game)
  resign(): void {
    if (this.state !== GameState.PLAYING) {
      return;
    }

    const currentPlayer = this.turnManager.getCurrentPlayer();

    // Mark player as resigned
    currentPlayer.resigned = true;

    // End the game immediately
    this.endGame();
  }

  // End the game
  private endGame(): void {
    this.turnManager.endGame();
    this.state = GameState.FINISHED;

    // Determine winner
    const scores = this.players.map(p => ({ player: p, score: p.score }));

    // Players who resigned go to the bottom
    scores.sort((a, b) => {
      // If one resigned and the other didn't, non-resigned wins
      if (a.player.resigned && !b.player.resigned) return 1;
      if (!a.player.resigned && b.player.resigned) return -1;

      // If both resigned or both didn't resign, sort by score
      return b.score - a.score;
    });

    const winner = scores[0].player;

    if (this.onGameEnd) {
      this.onGameEnd(winner, scores);
    }

    this.notifyStateChange();
  }

  // Calculate new position based on direction
  private calculateNewPosition(current: Position, direction: Direction): Position {
    const newPos = { ...current };

    switch (direction) {
      case Direction.UP:
        newPos.y -= 1;
        break;
      case Direction.DOWN:
        newPos.y += 1;
        break;
      case Direction.LEFT:
        newPos.x -= 1;
        break;
      case Direction.RIGHT:
        newPos.x += 1;
        break;
    }

    return newPos;
  }

  // Check if position is valid
  private isValidPosition(pos: Position): boolean {
    return pos.x >= 0 && pos.x < this.gridSize &&
           pos.y >= 0 && pos.y < this.gridSize;
  }

  // Check if two positions are adjacent (share common side)
  private areAdjacent(pos1: Position, pos2: Position): boolean {
    const dx = Math.abs(pos1.x - pos2.x);
    const dy = Math.abs(pos1.y - pos2.y);
    return (dx === 1 && dy === 0) || (dx === 0 && dy === 1);
  }

  // Event handlers
  setOnStateChange(callback: (state: GameState) => void): void {
    this.onStateChange = callback;
  }

  setOnPlayerMove(callback: (player: Player, from: Position, to: Position, collected: number) => void): void {
    this.onPlayerMove = callback;
  }

  setOnGameEnd(callback: (winner: Player, scores: { player: Player; score: number }[]) => void): void {
    this.onGameEnd = callback;
  }

  private notifyStateChange(): void {
    if (this.onStateChange) {
      this.onStateChange(this.state);
    }
  }

  // Getters
  getTiles(): Tile[][] {
    return this.tiles;
  }

  getPlayers(): Player[] {
    return this.players;
  }

  getTurnManager(): TurnManager {
    return this.turnManager;
  }

  getState(): GameState {
    return this.state;
  }

  getGridSize(): number {
    return this.gridSize;
  }

  getCurrentPlayer(): Player {
    return this.turnManager.getCurrentPlayer();
  }

  getTile(x: number, y: number): Tile | null {
    if (!this.isValidPosition({ x, y })) {
      return null;
    }
    return this.tiles[y][x];
  }

  getMode(): GameMode {
    return this.mode;
  }

  getLocalPlayerNumber(): number {
    return this.localPlayerNumber;
  }

  // For online mode: execute opponent's move
  // This should only be called when receiving a move from the network
  executeOpponentMove(direction: Direction): MoveResult {
    if (this.mode !== GameMode.ONLINE) {
      return { success: false, reason: 'Not in online mode' };
    }

    // Bypass the online player check since this is the opponent's move from the network
    return this.move(direction, true);
  }
}
