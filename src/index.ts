import { Game, GameState, Direction, GameMode } from './core/Game.js';
import { Renderer } from './rendering/Renderer.js';
import { SwipeController } from './rendering/SwipeController.js';
import { TurnPhase } from './core/TurnManager.js';
import { NetworkManager } from './network/NetworkManager.js';
import { config } from './config.js';

export class HarvestersGame {
  private game: Game;
  private renderer: Renderer;
  private swipeController: SwipeController;
  private canvas: HTMLCanvasElement;
  private networkManager: NetworkManager | null;
  private isOnlineMode: boolean;

  // UI elements
  private timerDisplay: HTMLElement;
  private currentPlayerDisplay: HTMLElement;
  private playerIndicator: HTMLElement;
  private scoresContainer: HTMLElement;
  private startScreen: HTMLElement;
  private endScreen: HTMLElement;
  private skipWaitButton: HTMLElement;
  private readyContainer: HTMLElement;
  private readyButton: HTMLButtonElement;
  private readyStatus: HTMLElement;

  // Multiplayer UI screens
  private onlineMenu: HTMLElement;
  private createRoomScreen: HTMLElement;
  private joinRoomScreen: HTMLElement;
  private quickMatchScreen: HTMLElement;
  private roomCodeDisplay: HTMLElement;
  private roomCodeInput: HTMLInputElement;

  constructor(canvasId: string = 'gameCanvas') {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;

    if (!this.canvas) {
      throw new Error(`Canvas element with id '${canvasId}' not found`);
    }

    // Initialize network
    this.networkManager = null;
    this.isOnlineMode = false;

    // Get UI elements
    this.timerDisplay = document.getElementById('timer')!;
    this.currentPlayerDisplay = document.getElementById('playerName')!;
    this.playerIndicator = document.getElementById('playerIndicator')!;
    this.scoresContainer = document.getElementById('scores')!;
    this.startScreen = document.getElementById('startScreen')!;
    this.endScreen = document.getElementById('endScreen')!;
    this.skipWaitButton = document.getElementById('skipWaitButton')!;
    this.readyContainer = document.getElementById('readyContainer')!;
    this.readyButton = document.getElementById('readyButton') as HTMLButtonElement;
    this.readyStatus = document.getElementById('readyStatus')!;

    // Get multiplayer UI screens
    this.onlineMenu = document.getElementById('onlineMenu')!;
    this.createRoomScreen = document.getElementById('createRoomScreen')!;
    this.joinRoomScreen = document.getElementById('joinRoomScreen')!;
    this.quickMatchScreen = document.getElementById('quickMatchScreen')!;
    this.roomCodeDisplay = document.getElementById('roomCodeDisplay')!;
    this.roomCodeInput = document.getElementById('roomCodeInput') as HTMLInputElement;

    // Initialize game
    this.game = new Game({ gridSize: 10, playerCount: 2 });

    // Calculate optimal cell size for mobile
    const maxCanvasSize = Math.min(window.innerWidth - 40, 500);
    const cellSize = Math.floor(maxCanvasSize / this.game.getGridSize());

    // Initialize renderer
    this.renderer = new Renderer(this.game, {
      canvas: this.canvas,
      cellSize,
      showGrid: true,
      showYieldNumbers: true
    });

    // Initialize swipe controller
    this.swipeController = new SwipeController(this.canvas);
    this.swipeController.setOnSwipe((swipeEvent) => {
      this.handleMove(swipeEvent.direction);
    });

    // Setup event listeners
    this.setupGameEvents();
    this.setupUIEvents();

    // Initial render
    this.renderer.render();
    this.updateUI();
  }

  private setupGameEvents(): void {
    const turnManager = this.game.getTurnManager();

    // Turn change handler
    turnManager.setOnTurnChange((state) => {
      this.updateUI();
    });

    // Time update handler
    turnManager.setOnTimeUpdate((timeRemaining) => {
      this.updateTimer(timeRemaining);
    });

    // Player move handler
    this.game.setOnPlayerMove(async (player, from, to, collected) => {
      await this.renderer.renderMoveAnimation(player, from, to);
      this.renderer.render();
      this.updateScores();

      if (collected > 0) {
        this.showCollectionFeedback(collected);
      }
    });

    // Game end handler
    this.game.setOnGameEnd((winner, scores) => {
      this.showEndScreen(winner, scores);
    });
  }

  private setupUIEvents(): void {
    // Mode selection
    const localGameButton = document.getElementById('localGameButton');
    const onlineGameButton = document.getElementById('onlineGameButton');

    if (localGameButton) {
      localGameButton.addEventListener('click', () => this.startLocalGame());
    }

    if (onlineGameButton) {
      onlineGameButton.addEventListener('click', () => this.showOnlineMenu());
    }

    // Online menu
    const createRoomButton = document.getElementById('createRoomButton');
    const joinRoomButton = document.getElementById('joinRoomButton');
    const quickMatchButton = document.getElementById('quickMatchButton');
    const backToModeButton = document.getElementById('backToModeButton');

    if (createRoomButton) {
      createRoomButton.addEventListener('click', () => this.handleCreateRoom());
    }

    if (joinRoomButton) {
      joinRoomButton.addEventListener('click', () => this.showJoinRoomScreen());
    }

    if (quickMatchButton) {
      quickMatchButton.addEventListener('click', () => this.handleQuickMatch());
    }

    if (backToModeButton) {
      backToModeButton.addEventListener('click', () => this.showStartScreen());
    }

    // Join room
    const joinRoomSubmitButton = document.getElementById('joinRoomSubmitButton');
    const cancelJoinButton = document.getElementById('cancelJoinButton');

    if (joinRoomSubmitButton) {
      joinRoomSubmitButton.addEventListener('click', () => this.handleJoinRoom());
    }

    if (cancelJoinButton) {
      cancelJoinButton.addEventListener('click', () => this.showOnlineMenu());
    }

    // Create room cancel
    const cancelCreateButton = document.getElementById('cancelCreateButton');
    if (cancelCreateButton) {
      cancelCreateButton.addEventListener('click', () => this.handleCancelCreate());
    }

    // Quick match cancel
    const cancelQuickMatchButton = document.getElementById('cancelQuickMatchButton');
    if (cancelQuickMatchButton) {
      cancelQuickMatchButton.addEventListener('click', () => this.handleCancelQuickMatch());
    }

    // Game controls
    const restartButton = document.getElementById('restartButton');
    const resignButton = document.getElementById('resignButton');

    if (restartButton) {
      restartButton.addEventListener('click', () => this.restartGame());
    }

    if (resignButton) {
      resignButton.addEventListener('click', () => this.handleResign());
    }

    if (this.skipWaitButton) {
      this.skipWaitButton.addEventListener('click', () => this.handleSkipWait());
    }

    if (this.readyButton) {
      this.readyButton.addEventListener('click', () => this.handleReady());
    }
  }

  // Mode selection handlers
  private startLocalGame(): void {
    this.isOnlineMode = false;
    this.startScreen.classList.add('hidden');
    this.game.start();
    this.renderer.render();
    this.updateUI();
  }

  private async showOnlineMenu(): Promise<void> {
    // Connect to server
    if (!this.networkManager) {
      this.networkManager = new NetworkManager(config.wsUrl);
      this.setupNetworkHandlers();

      try {
        await this.networkManager.connect();
        console.log('Connected to server at:', config.wsUrl);
      } catch (error) {
        console.error('Failed to connect to server:', error);
        alert('Could not connect to server. Please try again.');
        return;
      }
    }

    this.startScreen.classList.add('hidden');
    this.onlineMenu.classList.remove('hidden');
  }

  private showStartScreen(): void {
    this.onlineMenu.classList.add('hidden');
    this.createRoomScreen.classList.add('hidden');
    this.joinRoomScreen.classList.add('hidden');
    this.quickMatchScreen.classList.add('hidden');
    this.startScreen.classList.remove('hidden');
  }

  private showJoinRoomScreen(): void {
    this.onlineMenu.classList.add('hidden');
    this.joinRoomScreen.classList.remove('hidden');
    this.roomCodeInput.value = '';
    this.roomCodeInput.focus();
  }

  // Online handlers
  private handleCreateRoom(): void {
    if (!this.networkManager) return;

    this.networkManager.createRoom();
    this.onlineMenu.classList.add('hidden');
    this.createRoomScreen.classList.remove('hidden');
  }

  private handleJoinRoom(): void {
    if (!this.networkManager) return;

    const code = this.roomCodeInput.value.trim();
    if (code.length !== 6) {
      alert('Please enter a 6-digit room code');
      return;
    }

    this.networkManager.joinRoom(code);
  }

  private handleQuickMatch(): void {
    if (!this.networkManager) return;

    this.networkManager.quickMatch();
    this.onlineMenu.classList.add('hidden');
    this.quickMatchScreen.classList.remove('hidden');
  }

  private handleCancelCreate(): void {
    if (this.networkManager) {
      this.networkManager.leaveRoom();
    }
    this.createRoomScreen.classList.add('hidden');
    this.onlineMenu.classList.remove('hidden');
  }

  private handleCancelQuickMatch(): void {
    if (this.networkManager) {
      this.networkManager.cancelMatchmaking();
    }
    this.quickMatchScreen.classList.add('hidden');
    this.onlineMenu.classList.remove('hidden');
  }

  private startGame(): void {
    this.startScreen.classList.add('hidden');
    this.game.start();
    this.renderer.render();
    this.updateUI();
  }

  private restartGame(): void {
    // Hide end screen
    this.endScreen.classList.add('hidden');

    // Reset online mode
    this.isOnlineMode = false;
    if (this.networkManager) {
      this.networkManager.disconnect();
      this.networkManager = null;
    }

    // Create new game
    this.game = new Game({ gridSize: 10, playerCount: 2 });

    // Recreate renderer
    const maxCanvasSize = Math.min(window.innerWidth - 40, 500);
    const cellSize = Math.floor(maxCanvasSize / this.game.getGridSize());

    this.renderer = new Renderer(this.game, {
      canvas: this.canvas,
      cellSize,
      showGrid: true,
      showYieldNumbers: true
    });

    // Re-setup events
    this.setupGameEvents();

    // Show start screen
    this.showStartScreen();
  }

  // Setup network event handlers
  private setupNetworkHandlers(): void {
    if (!this.networkManager) return;

    this.networkManager.setOnRoomCreated((code) => {
      this.roomCodeDisplay.textContent = code;
    });

    this.networkManager.setOnRoomJoined((code, isHost) => {
      console.log(`Joined room ${code} as ${isHost ? 'host' : 'guest'}`);
    });

    this.networkManager.setOnOpponentJoined(() => {
      console.log('Opponent joined!');
    });

    this.networkManager.setOnGameStart((playerNumber, seed) => {
      console.log(`Game starting! You are player ${playerNumber}, seed: ${seed}`);
      this.startOnlineGame(playerNumber, seed);
    });

    this.networkManager.setOnMatchFound((code, playerNumber, seed) => {
      console.log(`Match found in room ${code}! You are player ${playerNumber}, seed: ${seed}`);
      this.startOnlineGame(playerNumber, seed);
    });

    this.networkManager.setOnStartTimer((serverTimestamp) => {
      // Calculate elapsed time since server set the start timestamp
      const now = Date.now();
      const elapsedMs = now - serverTimestamp;
      console.log(`Server synchronized - starting timer (elapsed: ${elapsedMs}ms)`);
      this.game.startTimer(elapsedMs);
    });

    this.networkManager.setOnPlayerReady((playerNumber) => {
      console.log(`Player ${playerNumber} is ready`);
      this.updateReadyStatus(playerNumber);
    });

    this.networkManager.setOnBothReady(() => {
      console.log('Both players ready - skipping initial thinking');
      this.game.getTurnManager().skipInitialThinking();
    });

    this.networkManager.setOnPlayerMove((direction) => {
      // Opponent's move received
      console.log('Opponent moved:', direction);
      this.game.executeOpponentMove(direction);
    });

    this.networkManager.setOnPlayerResigned(() => {
      alert('Opponent resigned!');
      // Trigger game end
      this.game.resign(); // This will trigger the normal end game flow
    });

    this.networkManager.setOnOpponentLeft(() => {
      alert('Opponent disconnected!');
      this.showStartScreen();
    });

    this.networkManager.setOnError((message) => {
      alert(`Error: ${message}`);
    });
  }

  private startOnlineGame(playerNumber: number, seed?: number): void {
    // Hide all screens
    this.createRoomScreen.classList.add('hidden');
    this.joinRoomScreen.classList.add('hidden');
    this.quickMatchScreen.classList.add('hidden');
    this.onlineMenu.classList.add('hidden');

    // Set online mode
    this.isOnlineMode = true;

    // Create new game with online mode and synchronized seed
    this.game = new Game({
      gridSize: 10,
      playerCount: 2,
      mode: GameMode.ONLINE,
      localPlayerNumber: playerNumber,
      seed: seed
    });

    // Recreate renderer
    const maxCanvasSize = Math.min(window.innerWidth - 40, 500);
    const cellSize = Math.floor(maxCanvasSize / this.game.getGridSize());

    this.renderer = new Renderer(this.game, {
      canvas: this.canvas,
      cellSize,
      showGrid: true,
      showYieldNumbers: true
    });

    // Re-setup game events
    this.setupGameEvents();

    // Start the game (timer will wait for server sync)
    this.game.start();
    this.renderer.render();
    this.updateUI();

    // Tell server we're ready to start the timer
    if (this.networkManager) {
      this.networkManager.sendClientReady();
    }
  }

  private handleMove(direction: Direction): void {
    if (this.game.getState() !== GameState.PLAYING) {
      return;
    }

    const turnManager = this.game.getTurnManager();
    if (turnManager.getPhase() !== TurnPhase.PLAYER_TURN) {
      return;
    }

    const result = this.game.move(direction);

    if (!result.success) {
      this.showErrorFeedback(result.reason || 'Invalid move');
    } else {
      // Send move over network if in online mode
      if (this.isOnlineMode && this.networkManager) {
        this.networkManager.sendMove(direction);
      }
    }
  }

  private handleResign(): void {
    if (this.game.getState() !== GameState.PLAYING) {
      return;
    }

    const currentPlayer = this.game.getCurrentPlayer();
    const confirmed = confirm(`${currentPlayer.name}, are you sure you want to resign?`);

    if (confirmed) {
      // Send resignation over network if in online mode
      if (this.isOnlineMode && this.networkManager) {
        this.networkManager.sendResignation();
      }
      this.game.resign();
    }
  }

  private handleSkipWait(): void {
    const turnManager = this.game.getTurnManager();
    if (turnManager.getPhase() === TurnPhase.INITIAL_THINKING) {
      turnManager.skipInitialThinking();
    }
  }

  private handleReady(): void {
    if (!this.isOnlineMode || !this.networkManager) return;

    const playerNumber = this.game.getLocalPlayerNumber();
    this.networkManager.sendPlayerReady(playerNumber);

    // Disable ready button and update status
    this.readyButton.disabled = true;
    this.updateReadyStatus(playerNumber);
  }

  private updateReadyStatus(readyPlayerNumber: number): void {
    const localPlayerNumber = this.game.getLocalPlayerNumber();
    const player1Ready = readyPlayerNumber === 0;
    const player2Ready = readyPlayerNumber === 1;

    let statusText = '';
    if (readyPlayerNumber === localPlayerNumber) {
      statusText = 'You are ready! Waiting for opponent...';
    } else {
      statusText = 'Opponent is ready!';
    }

    this.readyStatus.textContent = statusText;
  }

  private updateUI(): void {
    const turnManager = this.game.getTurnManager();
    const state = turnManager.getState();

    // Update current player display
    if (state.phase === TurnPhase.INITIAL_THINKING) {
      this.currentPlayerDisplay.textContent = 'Get Ready!';
      this.playerIndicator.style.display = 'none';

      // Show appropriate button based on mode
      if (this.isOnlineMode) {
        this.skipWaitButton.classList.add('hidden');
        this.readyContainer.classList.remove('hidden');
        this.readyButton.disabled = false;
        this.readyStatus.textContent = '';
      } else {
        this.skipWaitButton.classList.remove('hidden');
        this.readyContainer.classList.add('hidden');
      }
    } else if (state.phase === TurnPhase.PLAYER_TURN) {
      const currentPlayer = this.game.getCurrentPlayer();
      this.currentPlayerDisplay.textContent = currentPlayer.name;
      this.playerIndicator.style.display = 'flex';
      this.playerIndicator.textContent = (currentPlayer.id + 1).toString();
      this.playerIndicator.style.backgroundColor = this.getPlayerColor(currentPlayer.id);
      this.skipWaitButton.classList.add('hidden');
      this.readyContainer.classList.add('hidden');
    } else {
      this.skipWaitButton.classList.add('hidden');
      this.readyContainer.classList.add('hidden');
    }

    // Update scores
    this.updateScores();

    // Update timer
    this.updateTimer(state.timeRemaining);

    // Render canvas
    this.renderer.render();
  }

  private updateTimer(timeRemaining: number): void {
    const seconds = Math.ceil(timeRemaining / 1000);
    this.timerDisplay.textContent = `${seconds}s`;

    // Add warning class if time is running out
    if (seconds <= 3) {
      this.timerDisplay.classList.add('warning');
    } else {
      this.timerDisplay.classList.remove('warning');
    }
  }

  private updateScores(): void {
    const players = this.game.getPlayers();
    const currentPlayer = this.game.getCurrentPlayer();

    this.scoresContainer.innerHTML = '';

    players.forEach((player) => {
      const scoreCard = document.createElement('div');
      scoreCard.className = 'score-card';

      if (player.id === currentPlayer.id) {
        scoreCard.classList.add('active');
      }

      const playerNameDiv = document.createElement('div');
      playerNameDiv.className = 'player-name';

      const indicator = document.createElement('div');
      indicator.style.width = '15px';
      indicator.style.height = '15px';
      indicator.style.borderRadius = '50%';
      indicator.style.backgroundColor = this.getPlayerColor(player.id);
      indicator.style.border = '2px solid #fff';

      playerNameDiv.appendChild(indicator);
      playerNameDiv.appendChild(document.createTextNode(player.name));

      const scoreDiv = document.createElement('div');
      scoreDiv.className = 'score';
      scoreDiv.textContent = player.score.toString();

      scoreCard.appendChild(playerNameDiv);
      scoreCard.appendChild(scoreDiv);

      this.scoresContainer.appendChild(scoreCard);
    });
  }

  private showEndScreen(winner: any, scores: any[]): void {
    const winnerAnnouncement = document.getElementById('winnerAnnouncement')!;
    const finalScores = document.getElementById('finalScores')!;

    // Winner announcement
    winnerAnnouncement.innerHTML = `
      <div class="player-indicator" style="background-color: ${this.getPlayerColor(winner.id)}">
        ${winner.id + 1}
      </div>
      <span>${winner.name} Wins!</span>
    `;

    // Final scores
    finalScores.innerHTML = '<h3>Final Scores</h3>';
    scores.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = 'score-row';

      const resignedFlag = entry.player.resigned ? ' 🏳️' : '';

      row.innerHTML = `
        <span>
          <span style="
            display: inline-block;
            width: 20px;
            height: 20px;
            border-radius: 50%;
            background-color: ${this.getPlayerColor(entry.player.id)};
            border: 2px solid #fff;
            margin-right: 10px;
            vertical-align: middle;
          "></span>
          ${entry.player.name}${resignedFlag}
        </span>
        <span style="font-weight: bold; font-size: 1.2rem;">${entry.score}</span>
      `;
      finalScores.appendChild(row);
    });

    this.endScreen.classList.remove('hidden');
  }

  private showCollectionFeedback(amount: number): void {
    // TODO: Add visual feedback for collecting yield
    console.log(`Collected ${amount} yield!`);
  }

  private showErrorFeedback(message: string): void {
    // TODO: Add visual feedback for errors
    console.warn(message);
  }

  private getPlayerColor(playerId: number): string {
    const colors = ['#ff6b6b', '#4ecdc4', '#ffe66d', '#a8e6cf'];
    return colors[playerId % colors.length];
  }
}

// Auto-initialize if DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    new HarvestersGame();
  });
} else {
  new HarvestersGame();
}

export default HarvestersGame;
