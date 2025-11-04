# Harvesters 🌾

A turn-based tile harvesting game optimized for mobile devices.

## Quick Start - Generator Playground

The easiest way to start is to open the **Generator Playground** to experiment with map generation:

1. Open `tools/generator-playground.html` in your browser (just double-click it)
2. Adjust the sliders to experiment with different generation parameters
3. Click "Generate New Map" to see different variations
4. Watch the balance metrics to see how fair the maps are

### What You Can Tweak:

- **Grid Size**: Map dimensions (5x5 to 20x20)
- **Player Count**: Number of players (2-4)
- **Territories Per Player**: How many Voronyi zones each player controls
- **Contested Zones**: Neutral high-value areas
- **Wall Density**: Percentage of impassable wall tiles
- **Min/Max Yield**: Range of corn values on tiles
- **Center Bias**: How much yield concentrates near territory centers (higher = more concentrated)
- **Contested Yield Multiplier**: Bonus for contested zone tiles

### Balance Metrics:

- **Total Yield**: Sum of all corn on the map
- **Territory Values**: Total yield in each player's territory
- **Balance Score**: Lower is better (measures fairness between players)
- **Avg Spawn Distance**: How far apart players start
- **Wall Density**: Actual percentage of walls placed

## Project Structure

```
harvesters/
├── src/
│   ├── core/              # Game logic
│   │   ├── Tile.ts        # Tile types and properties
│   │   └── Player.ts      # Player entity
│   └── generation/
│       ├── MapGenerator.ts  # Voronyi-based map generation
│       └── config.json      # Default generation parameters
├── tools/
│   └── generator-playground.html  # Interactive map generator
└── package.json
```

## Play the Game Now! 🎮

The game is fully playable! Two options:

### Option 1: Quick Start (No server needed for local play)
1. Open `game.html` in your web browser
2. Click "Start Game"
3. Use swipe gestures (mobile) or arrow keys (desktop) to move
4. Collect more corn than your opponent to win!

### Option 2: With Local Server (Recommended)
```bash
npm install
npm run build
npm run serve
```
Then open http://localhost:8000/game.html

## How to Play

- **Controls**:
  - Mobile: Swipe in any direction (up/down/left/right)
  - Desktop: Arrow keys or WASD
- **Goal**: Collect more corn than your opponent
- **Rules**:
  - Take turns moving to adjacent tiles
  - First player to reach a tile collects its yield
  - 30 seconds initial thinking time
  - 5 seconds per move (or you stay in place)
- **Victory**: Highest score when all corn is collected

## Development

To build the game from TypeScript source:

```bash
npm install
npm run build
```

## Game Rules

- **Field**: Randomly generated grid (default 10x10)
- **Tiles**: Corn tiles (with yield values) and impassable walls
- **Movement**: Players take turns moving to adjacent tiles (4 directions)
- **Scoring**: First player to reach a tile collects its yield
- **Timing**: 30 seconds initial thinking + 5 seconds per move
- **Victory**: Highest score when all yields are collected

## Architecture Notes

The codebase is designed to be easily expandable:

- **Player-agnostic**: Core logic supports any number of players
- **Pluggable generators**: Easy to add new map generation algorithms
- **Config-driven**: Parameters in JSON for easy tweaking
- **Mobile-first**: Touch controls (swipes) for movement
- **Progressive**: Starting with local hot-seat, expandable to online multiplayer

## Next Steps

- [ ] Complete core game logic (Game, TurnManager)
- [ ] Build mobile renderer with Canvas and swipe controls
- [ ] Add turn timers
- [ ] Polish UI/UX and make it a PWA
- [ ] Add online multiplayer support
