export const config = {
  gridSize: 10,
  playerCount: 2,
  algorithm: "voronyi",
  voronyi: {
    territoriesPerPlayer: 1,
    contestedZones: 1,
    yieldPerTerritory: {
      min: 40,
      max: 60
    },
    contestedYieldMultiplier: 1.5
  },
  walls: {
    density: 0.15,
    clusterSize: 2,
    avoidSpawnRadius: 2
  },
  yield: {
    min: 1,
    max: 10,
    distribution: "weighted",
    centerBias: 1.2
  },
  balance: {
    minDistanceBetweenPlayers: 6,
    maxTerritoryValueDifference: 0.15,
    maxAttempts: 100
  }
} as const;

export default config;
