import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { RoomManager } from './RoomManager.js';
import { MatchmakingQueue } from './MatchmakingQueue.js';
import { MessageType, ServerMessage, ClientMessage, PlayerConnection } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = parseInt(process.env.PORT || '8080', 10);

class GameServer {
  private wss: WebSocketServer;
  private roomManager: RoomManager;
  private matchmakingQueue: MatchmakingQueue;
  private connections: Map<string, WebSocket>;
  private httpServer: ReturnType<typeof createServer>;

  constructor() {
    this.roomManager = new RoomManager();
    this.matchmakingQueue = new MatchmakingQueue();
    this.connections = new Map();

    // Create HTTP server for static files
    this.httpServer = createServer((req, res) => {
      this.handleHttpRequest(req, res);
    });

    // Create WebSocket server on top of HTTP server
    this.wss = new WebSocketServer({ server: this.httpServer });

    this.setupServer();
    this.startCleanupInterval();

    // Start listening
    this.httpServer.listen(PORT, () => {
      console.log(`🎮 Harvesters server running on port ${PORT}`);
      console.log(`📱 Game available at: http://localhost:${PORT}/game.html`);
    });
  }

  private handleHttpRequest(req: any, res: any): void {
    // Determine file path
    let filePath = req.url === '/' ? '/game.html' : req.url;

    // Look for client files in ../client or ../../dist (depending on structure)
    const clientPaths = [
      join(__dirname, '../client', filePath),      // Railway build: server/client
      join(__dirname, '../../client', filePath),   // If client is in separate folder
      join(__dirname, '../../dist', filePath),     // If built to dist
      join(__dirname, '../..', filePath)           // Root level files
    ];

    let fileContent: Buffer | null = null;
    let fullPath: string | null = null;

    // Try to find the file
    for (const path of clientPaths) {
      if (existsSync(path)) {
        try {
          fileContent = readFileSync(path);
          fullPath = path;
          break;
        } catch (err) {
          continue;
        }
      }
    }

    if (!fileContent || !fullPath) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('File not found');
      return;
    }

    // Determine content type
    const ext = extname(fullPath);
    const contentTypes: { [key: string]: string } = {
      '.html': 'text/html',
      '.js': 'application/javascript',
      '.css': 'text/css',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon'
    };

    const contentType = contentTypes[ext] || 'application/octet-stream';

    res.writeHead(200, { 'Content-Type': contentType });
    res.end(fileContent);
  }

  private setupServer(): void {
    this.wss.on('connection', (ws: WebSocket) => {
      const playerId = this.generatePlayerId();
      this.connections.set(playerId, ws);

      console.log(`Player connected: ${playerId} (${this.connections.size} online)`);

      // Send connection confirmation
      this.sendMessage(ws, {
        type: MessageType.CONNECTED,
        data: { playerId }
      });

      ws.on('message', (data: Buffer) => {
        try {
          const message: ClientMessage = JSON.parse(data.toString());
          this.handleMessage(playerId, ws, message);
        } catch (error) {
          console.error('Error parsing message:', error);
        }
      });

      ws.on('close', () => {
        this.handleDisconnect(playerId);
      });

      ws.on('error', (error) => {
        console.error(`WebSocket error for ${playerId}:`, error);
      });
    });
  }

  private handleMessage(playerId: string, ws: WebSocket, message: ClientMessage): void {
    console.log(`Message from ${playerId}:`, message.type);

    switch (message.type) {
      case MessageType.CREATE_ROOM:
        this.handleCreateRoom(playerId, ws);
        break;

      case MessageType.JOIN_ROOM:
        this.handleJoinRoom(playerId, ws, message.data.code);
        break;

      case MessageType.LEAVE_ROOM:
        this.handleLeaveRoom(playerId);
        break;

      case MessageType.QUICK_MATCH:
        this.handleQuickMatch(playerId, ws);
        break;

      case MessageType.CANCEL_MATCHMAKING:
        this.handleCancelMatchmaking(playerId);
        break;

      case MessageType.PLAYER_MOVE:
        this.handlePlayerMove(playerId, message.data);
        break;

      case MessageType.CLIENT_READY:
        this.handleClientReady(playerId);
        break;

      case MessageType.PLAYER_READY:
        this.handlePlayerReady(playerId, message.data.playerNumber);
        break;

      case MessageType.PLAYER_RESIGNED:
        this.handlePlayerResigned(playerId);
        break;

      case MessageType.GAME_STATE:
        this.relayToOpponent(playerId, message);
        break;

      default:
        console.log(`Unknown message type: ${message.type}`);
    }
  }

  private handleCreateRoom(playerId: string, ws: WebSocket): void {
    const room = this.roomManager.createRoom(playerId);

    this.sendMessage(ws, {
      type: MessageType.ROOM_CREATED,
      data: { code: room.code }
    });
  }

  private handleJoinRoom(playerId: string, ws: WebSocket, code: string): void {
    const room = this.roomManager.joinRoom(code, playerId);

    if (!room) {
      this.sendMessage(ws, {
        type: MessageType.ERROR,
        data: { message: 'Room not found or full' }
      });
      return;
    }

    // Notify guest
    this.sendMessage(ws, {
      type: MessageType.ROOM_JOINED,
      data: { code: room.code, playerId, isHost: false }
    });

    // Notify host
    const hostWs = this.connections.get(room.hostId);
    if (hostWs) {
      this.sendMessage(hostWs, {
        type: MessageType.OPPONENT_JOINED,
        data: { opponentId: playerId }
      });

      // Start the game
      this.roomManager.startGame(room.code);

      // Generate map seed for synchronized map generation
      room.mapSeed = Math.floor(Math.random() * 1000000000);
      console.log(`Generated map seed for room ${room.code}: ${room.mapSeed}`);

      this.sendMessage(hostWs, {
        type: MessageType.GAME_START,
        data: { playerNumber: 0, seed: room.mapSeed }
      });

      this.sendMessage(ws, {
        type: MessageType.GAME_START,
        data: { playerNumber: 1, seed: room.mapSeed }
      });
    }
  }

  private handleLeaveRoom(playerId: string): void {
    const room = this.roomManager.removePlayer(playerId);

    if (room) {
      // Notify opponent if they exist
      const opponentId = room.hostId === playerId ? room.guestId : room.hostId;
      if (opponentId) {
        const opponentWs = this.connections.get(opponentId);
        if (opponentWs) {
          this.sendMessage(opponentWs, {
            type: MessageType.OPPONENT_LEFT,
            data: {}
          });
        }
      }
    }
  }

  private handleQuickMatch(playerId: string, ws: WebSocket): void {
    this.matchmakingQueue.addPlayer(playerId);

    const match = this.matchmakingQueue.findMatch();

    if (match) {
      const [player1Id, player2Id] = match;

      // Create a room for the match
      const room = this.roomManager.createRoom(player1Id);
      this.roomManager.joinRoom(room.code, player2Id);
      this.roomManager.startGame(room.code);

      // Generate map seed for synchronized map generation
      room.mapSeed = Math.floor(Math.random() * 1000000000);
      console.log(`Generated map seed for room ${room.code}: ${room.mapSeed}`);

      // Notify both players
      const player1Ws = this.connections.get(player1Id);
      const player2Ws = this.connections.get(player2Id);

      if (player1Ws) {
        this.sendMessage(player1Ws, {
          type: MessageType.MATCH_FOUND,
          data: { code: room.code, playerNumber: 0, seed: room.mapSeed }
        });
      }

      if (player2Ws) {
        this.sendMessage(player2Ws, {
          type: MessageType.MATCH_FOUND,
          data: { code: room.code, playerNumber: 1, seed: room.mapSeed }
        });
      }

      console.log(`Quick match created: ${player1Id} vs ${player2Id} in room ${room.code}`);
    }
  }

  private handleCancelMatchmaking(playerId: string): void {
    this.matchmakingQueue.removePlayer(playerId);
  }

  private handleClientReady(playerId: string): void {
    const room = this.roomManager.getRoomByPlayer(playerId);
    if (!room) return;

    const isFirstReady = room.clientsReady.size === 0;
    const bothReady = this.roomManager.setClientReady(room.code, playerId);

    if (isFirstReady) {
      // First client ready - set the game start timestamp
      room.gameStartTimestamp = Date.now();
      console.log(`First client ready in room ${room.code}, timestamp: ${room.gameStartTimestamp}`);
    }

    if (bothReady) {
      // Both clients are ready, tell them to start the timer with the timestamp
      const hostWs = this.connections.get(room.hostId);
      const guestWs = room.guestId ? this.connections.get(room.guestId) : null;

      const startMessage = {
        type: MessageType.START_TIMER,
        data: { timestamp: room.gameStartTimestamp }
      };

      if (hostWs) {
        this.sendMessage(hostWs, startMessage);
      }

      if (guestWs) {
        this.sendMessage(guestWs, startMessage);
      }

      console.log(`Both clients ready in room ${room.code}, starting timers at ${room.gameStartTimestamp}`);
    }
  }

  private handlePlayerReady(playerId: string, playerNumber: number): void {
    const room = this.roomManager.getRoomByPlayer(playerId);
    if (!room) return;

    const bothReady = this.roomManager.setPlayerReady(room.code, playerNumber);

    // Relay to opponent that this player is ready
    this.relayToOpponent(playerId, {
      type: MessageType.PLAYER_READY,
      data: { playerNumber }
    });

    if (bothReady) {
      // Both players clicked ready, tell them to skip initial thinking
      const hostWs = this.connections.get(room.hostId);
      const guestWs = room.guestId ? this.connections.get(room.guestId) : null;

      if (hostWs) {
        this.sendMessage(hostWs, {
          type: MessageType.BOTH_READY,
          data: {}
        });
      }

      if (guestWs) {
        this.sendMessage(guestWs, {
          type: MessageType.BOTH_READY,
          data: {}
        });
      }

      console.log(`Both players ready in room ${room.code}, skipping initial thinking`);
    }
  }

  private handlePlayerMove(playerId: string, moveData: any): void {
    this.relayToOpponent(playerId, {
      type: MessageType.PLAYER_MOVE,
      data: moveData
    });
  }

  private handlePlayerResigned(playerId: string): void {
    this.relayToOpponent(playerId, {
      type: MessageType.PLAYER_RESIGNED,
      data: { playerId }
    });
  }

  private relayToOpponent(playerId: string, message: any): void {
    const room = this.roomManager.getRoomByPlayer(playerId);
    if (!room) return;

    const opponentId = room.hostId === playerId ? room.guestId : room.hostId;
    if (!opponentId) return;

    const opponentWs = this.connections.get(opponentId);
    if (opponentWs) {
      this.sendMessage(opponentWs, message);
    }
  }

  private handleDisconnect(playerId: string): void {
    console.log(`Player disconnected: ${playerId} (${this.connections.size - 1} online)`);

    // Remove from matchmaking
    this.matchmakingQueue.removePlayer(playerId);

    // Handle room cleanup
    this.handleLeaveRoom(playerId);

    // Remove connection
    this.connections.delete(playerId);
  }

  private sendMessage(ws: WebSocket, message: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private generatePlayerId(): string {
    return `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private startCleanupInterval(): void {
    // Clean up old rooms every 10 minutes
    setInterval(() => {
      this.roomManager.cleanupOldRooms();
    }, 10 * 60 * 1000);
  }
}

// Start the server
new GameServer();
