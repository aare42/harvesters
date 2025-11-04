import { Game } from '../core/Game.js';
import { Tile, TileType, Position } from '../core/Tile.js';
import { Player } from '../core/Player.js';
import { TurnPhase } from '../core/TurnManager.js';

export interface RenderConfig {
  canvas: HTMLCanvasElement;
  cellSize?: number;
  showGrid?: boolean;
  showYieldNumbers?: boolean;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cellSize: number;
  private showGrid: boolean;
  private showYieldNumbers: boolean;
  private game: Game;

  // Player colors (up to 4 players)
  private readonly PLAYER_COLORS = [
    '#ff6b6b', // Red
    '#4ecdc4', // Cyan
    '#ffe66d', // Yellow
    '#a8e6cf'  // Green
  ];

  constructor(game: Game, config: RenderConfig) {
    this.game = game;
    this.canvas = config.canvas;
    this.ctx = this.canvas.getContext('2d')!;
    this.cellSize = config.cellSize || 50;
    this.showGrid = config.showGrid ?? true;
    this.showYieldNumbers = config.showYieldNumbers ?? true;

    this.resizeCanvas();
  }

  // Resize canvas to fit the grid
  resizeCanvas(): void {
    const gridSize = this.game.getGridSize();
    const totalSize = gridSize * this.cellSize;

    this.canvas.width = totalSize;
    this.canvas.height = totalSize;

    // Handle high DPI displays
    const dpr = window.devicePixelRatio || 1;
    if (dpr > 1) {
      this.canvas.style.width = totalSize + 'px';
      this.canvas.style.height = totalSize + 'px';
      this.canvas.width = totalSize * dpr;
      this.canvas.height = totalSize * dpr;
      this.ctx.scale(dpr, dpr);
    }
  }

  // Render the entire game state
  render(): void {
    this.clear();
    this.renderTiles();
    this.renderPlayers();
    this.renderCurrentPlayerHighlight();
  }

  // Clear canvas
  private clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  // Render all tiles
  private renderTiles(): void {
    const tiles = this.game.getTiles();
    const gridSize = this.game.getGridSize();

    for (let y = 0; y < gridSize; y++) {
      for (let x = 0; x < gridSize; x++) {
        this.renderTile(tiles[y][x]);
      }
    }
  }

  // Render a single tile
  private renderTile(tile: Tile): void {
    const x = tile.position.x * this.cellSize;
    const y = tile.position.y * this.cellSize;

    // Draw tile background
    if (tile.type === TileType.WALL) {
      this.ctx.fillStyle = '#5a4a3a';
    } else {
      // Color based on yield (green gradient)
      const intensity = Math.min(tile.yield / 10, 1);
      const r = Math.floor(180 - intensity * 80);
      const g = Math.floor(220 - intensity * 20);
      const b = Math.floor(150 - intensity * 80);
      this.ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    }

    this.ctx.fillRect(x, y, this.cellSize, this.cellSize);

    // Draw yield number
    if (this.showYieldNumbers && tile.type === TileType.CORN && tile.yield > 0) {
      this.ctx.fillStyle = '#2d3436';
      this.ctx.font = `bold ${this.cellSize * 0.35}px sans-serif`;
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(
        tile.yield.toString(),
        x + this.cellSize / 2,
        y + this.cellSize / 2
      );
    }

    // Draw grid lines
    if (this.showGrid) {
      this.ctx.strokeStyle = '#34495e';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(x, y, this.cellSize, this.cellSize);
    }
  }

  // Render all players
  private renderPlayers(): void {
    const players = this.game.getPlayers();

    players.forEach((player, index) => {
      this.renderPlayer(player, index);
    });
  }

  // Render a single player
  private renderPlayer(player: Player, index: number): void {
    const x = player.position.x * this.cellSize;
    const y = player.position.y * this.cellSize;
    const centerX = x + this.cellSize / 2;
    const centerY = y + this.cellSize / 2;
    const radius = this.cellSize * 0.35;

    // Draw player circle
    this.ctx.fillStyle = this.PLAYER_COLORS[index % this.PLAYER_COLORS.length];
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    this.ctx.fill();

    // Draw player outline
    this.ctx.strokeStyle = '#2d3436';
    this.ctx.lineWidth = 2;
    this.ctx.stroke();

    // Draw player number
    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = `bold ${this.cellSize * 0.4}px sans-serif`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText((index + 1).toString(), centerX, centerY);
  }

  // Highlight current player's tile
  private renderCurrentPlayerHighlight(): void {
    const turnManager = this.game.getTurnManager();

    if (turnManager.getPhase() !== TurnPhase.PLAYER_TURN) {
      return;
    }

    const currentPlayer = this.game.getCurrentPlayer();
    const x = currentPlayer.position.x * this.cellSize;
    const y = currentPlayer.position.y * this.cellSize;

    // Draw pulsing border
    this.ctx.strokeStyle = '#ffd93d';
    this.ctx.lineWidth = 4;
    this.ctx.strokeRect(x + 2, y + 2, this.cellSize - 4, this.cellSize - 4);
  }

  // Render animation for player movement
  renderMoveAnimation(player: Player, from: Position, to: Position, duration: number = 300): Promise<void> {
    return new Promise((resolve) => {
      const startTime = Date.now();
      const startX = from.x * this.cellSize;
      const startY = from.y * this.cellSize;
      const endX = to.x * this.cellSize;
      const endY = to.y * this.cellSize;

      const animate = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Easing function
        const eased = 1 - Math.pow(1 - progress, 3);

        // Render everything except the moving player at their new position
        this.render();

        // Render moving player at interpolated position
        const currentX = startX + (endX - startX) * eased;
        const currentY = startY + (endY - startY) * eased;
        const playerIndex = this.game.getPlayers().indexOf(player);

        const centerX = currentX + this.cellSize / 2;
        const centerY = currentY + this.cellSize / 2;
        const radius = this.cellSize * 0.35;

        this.ctx.fillStyle = this.PLAYER_COLORS[playerIndex % this.PLAYER_COLORS.length];
        this.ctx.beginPath();
        this.ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        this.ctx.fill();

        this.ctx.strokeStyle = '#2d3436';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = `bold ${this.cellSize * 0.4}px sans-serif`;
        this.ctx.textAlign = 'center';
        this.ctx.textBaseline = 'middle';
        this.ctx.fillText((playerIndex + 1).toString(), centerX, centerY);

        if (progress < 1) {
          requestAnimationFrame(animate);
        } else {
          resolve();
        }
      };

      animate();
    });
  }

  // Convert screen coordinates to grid position
  screenToGrid(screenX: number, screenY: number): Position {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.floor((screenX - rect.left) / (rect.width / this.game.getGridSize()));
    const y = Math.floor((screenY - rect.top) / (rect.height / this.game.getGridSize()));
    return { x, y };
  }
}
