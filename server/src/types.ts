// Shared types between client and server
export enum MessageType {
  // Connection
  CONNECTED = 'connected',
  ERROR = 'error',

  // Room Management
  CREATE_ROOM = 'create_room',
  ROOM_CREATED = 'room_created',
  JOIN_ROOM = 'join_room',
  ROOM_JOINED = 'room_joined',
  LEAVE_ROOM = 'leave_room',
  ROOM_LEFT = 'room_left',

  // Matchmaking
  QUICK_MATCH = 'quick_match',
  MATCH_FOUND = 'match_found',
  CANCEL_MATCHMAKING = 'cancel_matchmaking',

  // Game
  GAME_START = 'game_start',
  CLIENT_READY = 'client_ready', // Client is ready to start timer
  START_TIMER = 'start_timer', // Server tells clients to start game timer
  PLAYER_READY = 'player_ready', // Player clicked ready during initial thinking
  BOTH_READY = 'both_ready', // Both players ready, skip initial thinking
  PLAYER_MOVE = 'player_move',
  GAME_STATE = 'game_state',
  PLAYER_RESIGNED = 'player_resigned',
  GAME_END = 'game_end',

  // Room state
  OPPONENT_JOINED = 'opponent_joined',
  OPPONENT_LEFT = 'opponent_left',
  ROOM_READY = 'room_ready'
}

export interface ServerMessage {
  type: string;
  data?: any;
}

export interface ClientMessage {
  type: string;
  data?: any;
}

export interface Room {
  code: string;
  hostId: string;
  guestId?: string;
  createdAt: number;
  gameStarted: boolean;
  gameStartTimestamp?: number; // When the game timer should start (server time)
  mapSeed?: number; // Random seed for map generation
  clientsReady: Set<string>; // Track which clients are ready to start timer
  playersReady: Set<number>; // Track which players (0 or 1) clicked ready button
}

export interface PlayerConnection {
  playerId: string;
  roomCode?: string;
}
