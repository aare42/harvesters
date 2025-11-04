import { Player } from './Player.js';

export enum TurnPhase {
  INITIAL_THINKING = 'initial_thinking',
  PLAYER_TURN = 'player_turn',
  GAME_OVER = 'game_over'
}

export interface TurnState {
  currentPlayerIndex: number;
  phase: TurnPhase;
  timeRemaining: number;
  turnNumber: number;
}

export class TurnManager {
  private players: Player[];
  private currentPlayerIndex: number;
  private phase: TurnPhase;
  private timeRemaining: number;
  private turnNumber: number;
  private timerInterval: number | null;
  private onTurnChange?: (state: TurnState) => void;
  private onTimeUpdate?: (timeRemaining: number) => void;
  private onTurnTimeout?: () => void;

  // Timer constants (in milliseconds)
  private readonly INITIAL_THINKING_TIME = 30000; // 30 seconds
  private readonly TURN_TIME = 5000; // 5 seconds

  constructor(players: Player[]) {
    this.players = players;
    this.currentPlayerIndex = 0;
    this.phase = TurnPhase.INITIAL_THINKING;
    this.timeRemaining = this.INITIAL_THINKING_TIME;
    this.turnNumber = 0;
    this.timerInterval = null;
  }

  // Event handlers
  setOnTurnChange(callback: (state: TurnState) => void): void {
    this.onTurnChange = callback;
  }

  setOnTimeUpdate(callback: (timeRemaining: number) => void): void {
    this.onTimeUpdate = callback;
  }

  setOnTurnTimeout(callback: () => void): void {
    this.onTurnTimeout = callback;
  }

  // Start the timer with optional elapsed time offset (for syncing)
  startTimer(elapsedMs: number = 0): void {
    this.stopTimer();

    // Adjust time remaining if there's an elapsed offset
    if (elapsedMs > 0) {
      this.timeRemaining = Math.max(0, this.timeRemaining - elapsedMs);
      console.log(`Timer adjusted by ${elapsedMs}ms, remaining: ${this.timeRemaining}ms`);
    }

    this.timerInterval = window.setInterval(() => {
      this.timeRemaining -= 100; // Update every 100ms

      if (this.onTimeUpdate) {
        this.onTimeUpdate(this.timeRemaining);
      }

      if (this.timeRemaining <= 0) {
        this.handleTimeout();
      }
    }, 100);
  }

  // Stop the timer
  stopTimer(): void {
    if (this.timerInterval !== null) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  // Handle timeout
  private handleTimeout(): void {
    this.stopTimer();

    if (this.phase === TurnPhase.INITIAL_THINKING) {
      // Initial thinking time is over, start first player's turn
      this.startFirstTurn();
    } else if (this.phase === TurnPhase.PLAYER_TURN) {
      // Player ran out of time, skip to next player
      // Call timeout callback first (for logging/effects)
      if (this.onTurnTimeout) {
        this.onTurnTimeout();
      }
      // Then advance to next turn
      this.nextTurn();
    }
  }

  // Skip initial thinking phase (when all players are ready)
  skipInitialThinking(): void {
    if (this.phase !== TurnPhase.INITIAL_THINKING) {
      return;
    }

    this.stopTimer();
    this.startFirstTurn();
  }

  // Start the first player's turn
  private startFirstTurn(): void {
    this.phase = TurnPhase.PLAYER_TURN;
    this.timeRemaining = this.TURN_TIME;
    this.notifyTurnChange();
    this.startTimer();
  }

  // Complete current move and advance to next player
  nextTurn(): void {
    this.stopTimer();

    this.currentPlayerIndex = (this.currentPlayerIndex + 1) % this.players.length;
    this.turnNumber++;
    this.timeRemaining = this.TURN_TIME;
    this.phase = TurnPhase.PLAYER_TURN;

    this.notifyTurnChange();
    this.startTimer();
  }

  // End the game
  endGame(): void {
    this.stopTimer();
    this.phase = TurnPhase.GAME_OVER;
    this.notifyTurnChange();
  }

  // Get current player
  getCurrentPlayer(): Player {
    return this.players[this.currentPlayerIndex];
  }

  // Get current state
  getState(): TurnState {
    return {
      currentPlayerIndex: this.currentPlayerIndex,
      phase: this.phase,
      timeRemaining: this.timeRemaining,
      turnNumber: this.turnNumber
    };
  }

  // Check if it's a specific player's turn
  isPlayerTurn(playerId: number): boolean {
    return this.phase === TurnPhase.PLAYER_TURN &&
           this.players[this.currentPlayerIndex].id === playerId;
  }

  // Notify listeners of turn change
  private notifyTurnChange(): void {
    if (this.onTurnChange) {
      this.onTurnChange(this.getState());
    }
  }

  // Get phase
  getPhase(): TurnPhase {
    return this.phase;
  }

  // Get time remaining
  getTimeRemaining(): number {
    return this.timeRemaining;
  }
}
