# Coin Collector - Multiplayer Game

Simple multiplayer coin collection game with server authority and 200ms latency simulation.

## How to Run

```bash
# Install dependencies
npm install

# Start server
npm start
```

Then open **http://localhost:3000** in two browser tabs.

## How to Play

- Use **Arrow Keys** or **WASD** to move
- Collect gold coins ($) to earn points
- Game lasts 60 seconds
- Player with highest score wins

## Architecture

- **Server**: Authoritative - handles all movement and collision detection
- **Client**: Sends input only (keys pressed), never positions
- **Latency**: 200ms simulated delay on all messages
- **Interpolation**: Client smoothly interpolates between server states

## Files

- `server.js` - Game server
- `public/index.html` - Browser client
- `package.json` - Dependencies
