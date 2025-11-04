import { MessageType, ServerMessage, ClientMessage } from './types.js';
import { Direction } from '../core/Game.js';

export class NetworkManager {
  private ws: WebSocket | null;
  private playerId: string | null;
  private roomCode: string | null;
  private playerNumber: number | null; // 0 or 1
  private serverUrl: string;

  // Event callbacks
  private onConnected?: (playerId: string) => void;
  private onRoomCreated?: (code: string) => void;
  private onRoomJoined?: (code: string, isHost: boolean) => void;
  private onOpponentJoined?: () => void;
  private onOpponentLeft?: () => void;
  private onGameStart?: (playerNumber: number, seed: number) => void;
  private onMatchFound?: (code: string, playerNumber: number, seed: number) => void;
  private onStartTimer?: (serverTimestamp: number) => void;
  private onPlayerReady?: (playerNumber: number) => void;
  private onBothReady?: () => void;
  private onPlayerMove?: (direction: Direction) => void;
  private onPlayerResigned?: () => void;
  private onError?: (message: string) => void;

  constructor(serverUrl: string = 'ws://localhost:8080') {
    this.ws = null;
    this.playerId = null;
    this.roomCode = null;
    this.playerNumber = null;
    this.serverUrl = serverUrl;
  }

  // Connect to server
  connect(): Promise<string> {
    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(this.serverUrl);

        this.ws.onopen = () => {
          console.log('Connected to game server');
        };

        this.ws.onmessage = (event) => {
          const message: ServerMessage = JSON.parse(event.data);
          this.handleMessage(message);

          // Resolve on connection
          if (message.type === MessageType.CONNECTED) {
            this.playerId = message.data.playerId;
            resolve(this.playerId!);
          }
        };

        this.ws.onerror = (error) => {
          console.error('WebSocket error:', error);
          reject(error);
        };

        this.ws.onclose = () => {
          console.log('Disconnected from server');
        };
      } catch (error) {
        reject(error);
      }
    });
  }

  // Handle incoming messages
  private handleMessage(message: ServerMessage): void {
    console.log('Received:', message.type, message.data);

    switch (message.type) {
      case MessageType.CONNECTED:
        if (this.onConnected) {
          this.onConnected(message.data.playerId);
        }
        break;

      case MessageType.ROOM_CREATED:
        this.roomCode = message.data.code;
        if (this.onRoomCreated) {
          this.onRoomCreated(message.data.code);
        }
        break;

      case MessageType.ROOM_JOINED:
        this.roomCode = message.data.code;
        if (this.onRoomJoined) {
          this.onRoomJoined(message.data.code, message.data.isHost);
        }
        break;

      case MessageType.OPPONENT_JOINED:
        if (this.onOpponentJoined) {
          this.onOpponentJoined();
        }
        break;

      case MessageType.OPPONENT_LEFT:
        if (this.onOpponentLeft) {
          this.onOpponentLeft();
        }
        break;

      case MessageType.GAME_START:
        this.playerNumber = message.data.playerNumber;
        if (this.onGameStart) {
          this.onGameStart(message.data.playerNumber, message.data.seed);
        }
        break;

      case MessageType.MATCH_FOUND:
        this.roomCode = message.data.code;
        this.playerNumber = message.data.playerNumber;
        if (this.onMatchFound) {
          this.onMatchFound(message.data.code, message.data.playerNumber, message.data.seed);
        }
        break;

      case MessageType.START_TIMER:
        if (this.onStartTimer) {
          this.onStartTimer(message.data.timestamp);
        }
        break;

      case MessageType.PLAYER_READY:
        if (this.onPlayerReady) {
          this.onPlayerReady(message.data.playerNumber);
        }
        break;

      case MessageType.BOTH_READY:
        if (this.onBothReady) {
          this.onBothReady();
        }
        break;

      case MessageType.PLAYER_MOVE:
        if (this.onPlayerMove) {
          this.onPlayerMove(message.data.direction);
        }
        break;

      case MessageType.PLAYER_RESIGNED:
        if (this.onPlayerResigned) {
          this.onPlayerResigned();
        }
        break;

      case MessageType.ERROR:
        if (this.onError) {
          this.onError(message.data.message);
        }
        break;
    }
  }

  // Send message to server
  private send(message: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }

  // API methods
  createRoom(): void {
    this.send({ type: MessageType.CREATE_ROOM });
  }

  joinRoom(code: string): void {
    this.send({ type: MessageType.JOIN_ROOM, data: { code } });
  }

  leaveRoom(): void {
    this.send({ type: MessageType.LEAVE_ROOM });
  }

  quickMatch(): void {
    this.send({ type: MessageType.QUICK_MATCH });
  }

  cancelMatchmaking(): void {
    this.send({ type: MessageType.CANCEL_MATCHMAKING });
  }

  sendClientReady(): void {
    this.send({ type: MessageType.CLIENT_READY });
  }

  sendPlayerReady(playerNumber: number): void {
    this.send({ type: MessageType.PLAYER_READY, data: { playerNumber } });
  }

  sendMove(direction: Direction): void {
    this.send({ type: MessageType.PLAYER_MOVE, data: { direction } });
  }

  sendResignation(): void {
    this.send({ type: MessageType.PLAYER_RESIGNED });
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  // Getters
  getPlayerId(): string | null {
    return this.playerId;
  }

  getRoomCode(): string | null {
    return this.roomCode;
  }

  getPlayerNumber(): number | null {
    return this.playerNumber;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  // Event setters
  setOnConnected(callback: (playerId: string) => void): void {
    this.onConnected = callback;
  }

  setOnRoomCreated(callback: (code: string) => void): void {
    this.onRoomCreated = callback;
  }

  setOnRoomJoined(callback: (code: string, isHost: boolean) => void): void {
    this.onRoomJoined = callback;
  }

  setOnOpponentJoined(callback: () => void): void {
    this.onOpponentJoined = callback;
  }

  setOnOpponentLeft(callback: () => void): void {
    this.onOpponentLeft = callback;
  }

  setOnGameStart(callback: (playerNumber: number, seed: number) => void): void {
    this.onGameStart = callback;
  }

  setOnMatchFound(callback: (code: string, playerNumber: number, seed: number) => void): void {
    this.onMatchFound = callback;
  }

  setOnStartTimer(callback: (serverTimestamp: number) => void): void {
    this.onStartTimer = callback;
  }

  setOnPlayerReady(callback: (playerNumber: number) => void): void {
    this.onPlayerReady = callback;
  }

  setOnBothReady(callback: () => void): void {
    this.onBothReady = callback;
  }

  setOnPlayerMove(callback: (direction: Direction) => void): void {
    this.onPlayerMove = callback;
  }

  setOnPlayerResigned(callback: () => void): void {
    this.onPlayerResigned = callback;
  }

  setOnError(callback: (message: string) => void): void {
    this.onError = callback;
  }
}
