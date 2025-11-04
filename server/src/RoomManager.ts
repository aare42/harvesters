import { Room } from './types.js';

export class RoomManager {
  private rooms: Map<string, Room>;

  constructor() {
    this.rooms = new Map();
  }

  // Generate a random 6-digit room code
  private generateRoomCode(): string {
    let code: string;
    let attempts = 0;

    do {
      code = Math.floor(100000 + Math.random() * 900000).toString();
      attempts++;
    } while (this.rooms.has(code) && attempts < 100);

    return code;
  }

  // Create a new room
  createRoom(hostId: string): Room {
    const code = this.generateRoomCode();
    const room: Room = {
      code,
      hostId,
      guestId: undefined,
      createdAt: Date.now(),
      gameStarted: false,
      clientsReady: new Set(),
      playersReady: new Set()
    };

    this.rooms.set(code, room);
    console.log(`Room created: ${code} by ${hostId}`);

    return room;
  }

  // Join an existing room
  joinRoom(code: string, guestId: string): Room | null {
    const room = this.rooms.get(code);

    if (!room) {
      console.log(`Room not found: ${code}`);
      return null;
    }

    if (room.guestId) {
      console.log(`Room ${code} is already full`);
      return null;
    }

    if (room.gameStarted) {
      console.log(`Room ${code} game already started`);
      return null;
    }

    room.guestId = guestId;
    console.log(`Player ${guestId} joined room ${code}`);

    return room;
  }

  // Get room by code
  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  // Get room by player ID
  getRoomByPlayer(playerId: string): Room | undefined {
    for (const room of this.rooms.values()) {
      if (room.hostId === playerId || room.guestId === playerId) {
        return room;
      }
    }
    return undefined;
  }

  // Remove a player from their room
  removePlayer(playerId: string): Room | undefined {
    const room = this.getRoomByPlayer(playerId);

    if (!room) {
      return undefined;
    }

    if (room.hostId === playerId) {
      // Host left, delete the room
      this.rooms.delete(room.code);
      console.log(`Room ${room.code} deleted (host left)`);
    } else if (room.guestId === playerId) {
      // Guest left, just remove them
      room.guestId = undefined;
      console.log(`Player ${playerId} left room ${room.code}`);
    }

    return room;
  }

  // Clean up old rooms (older than 1 hour)
  cleanupOldRooms(): void {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;

    for (const [code, room] of this.rooms.entries()) {
      if (room.createdAt < oneHourAgo && !room.gameStarted) {
        this.rooms.delete(code);
        console.log(`Cleaned up old room: ${code}`);
      }
    }
  }

  // Mark room as game started
  startGame(code: string): boolean {
    const room = this.rooms.get(code);
    if (!room) return false;

    room.gameStarted = true;
    return true;
  }

  // Get room count for stats
  getRoomCount(): number {
    return this.rooms.size;
  }

  // Mark client as ready to start timer
  setClientReady(code: string, playerId: string): boolean {
    const room = this.rooms.get(code);
    if (!room) return false;

    room.clientsReady.add(playerId);
    console.log(`Client ${playerId} ready in room ${code} (${room.clientsReady.size}/2)`);

    return room.clientsReady.size === 2; // Both clients ready
  }

  // Mark player as ready (clicked ready button)
  setPlayerReady(code: string, playerNumber: number): boolean {
    const room = this.rooms.get(code);
    if (!room) return false;

    room.playersReady.add(playerNumber);
    console.log(`Player ${playerNumber} ready in room ${code} (${room.playersReady.size}/2)`);

    return room.playersReady.size === 2; // Both players ready
  }

  // Reset player ready states (for next phase)
  resetPlayerReady(code: string): void {
    const room = this.rooms.get(code);
    if (room) {
      room.playersReady.clear();
    }
  }
}
