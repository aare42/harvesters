export class MatchmakingQueue {
  private queue: string[];

  constructor() {
    this.queue = [];
  }

  // Add player to matchmaking queue
  addPlayer(playerId: string): void {
    if (!this.queue.includes(playerId)) {
      this.queue.push(playerId);
      console.log(`Player ${playerId} added to matchmaking queue (${this.queue.length} in queue)`);
    }
  }

  // Remove player from matchmaking queue
  removePlayer(playerId: string): void {
    const index = this.queue.indexOf(playerId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`Player ${playerId} removed from matchmaking queue (${this.queue.length} in queue)`);
    }
  }

  // Try to find a match
  // Returns [player1, player2] if match found, null otherwise
  findMatch(): [string, string] | null {
    if (this.queue.length >= 2) {
      const player1 = this.queue.shift()!;
      const player2 = this.queue.shift()!;

      console.log(`Match found: ${player1} vs ${player2}`);
      return [player1, player2];
    }

    return null;
  }

  // Check if player is in queue
  isInQueue(playerId: string): boolean {
    return this.queue.includes(playerId);
  }

  // Get queue size
  getQueueSize(): number {
    return this.queue.length;
  }
}
