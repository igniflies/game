/**
 * Simple Coin Collector Server
 */

const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');

const PORT = 3000;
const LATENCY = 200; // 200ms simulated latency

// Game config
const WIDTH = 600;
const HEIGHT = 400;
const SPEED = 5;
const GAME_TIME = 60; // seconds

let players = {};
let coins = [];
let gameRunning = false;
let gameTimer = null;
let timeLeft = GAME_TIME;
let nextId = 1;

// HTTP server for static files
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile('./public/index.html', (err, data) => {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

// WebSocket server
const wss = new WebSocket.Server({ server });

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) {
    setTimeout(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    }, LATENCY);
  }
}

function broadcast(data) {
  Object.values(players).forEach(p => send(p.ws, data));
}

function spawnCoin() {
  coins.push({
    x: 50 + Math.random() * (WIDTH - 100),
    y: 50 + Math.random() * (HEIGHT - 100)
  });
}

function startGame() {
  gameRunning = true;
  timeLeft = GAME_TIME;
  coins = [];
  
  // Reset scores
  Object.values(players).forEach(p => p.score = 0);
  
  // Spawn initial coins
  for (let i = 0; i < 5; i++) spawnCoin();
  
  broadcast({ type: 'start' });
  
  // Game loop
  gameTimer = setInterval(() => {
    timeLeft--;
    
    // Spawn coin every 3 seconds
    if (timeLeft % 3 === 0 && coins.length < 10) {
      spawnCoin();
    }
    
    // Check collisions
    Object.values(players).forEach(player => {
      coins = coins.filter(coin => {
        const dx = player.x - coin.x;
        const dy = player.y - coin.y;
        if (Math.sqrt(dx*dx + dy*dy) < 25) {
          player.score += 10;
          return false;
        }
        return true;
      });
    });
    
    // Send state
    broadcast({
      type: 'state',
      players: Object.values(players).map(p => ({
        id: p.id, x: p.x, y: p.y, score: p.score, color: p.color
      })),
      coins: coins,
      time: timeLeft
    });
    
    if (timeLeft <= 0) {
      endGame();
    }
  }, 1000);
}

function endGame() {
  gameRunning = false;
  clearInterval(gameTimer);
  
  let winner = null;
  let maxScore = -1;
  Object.values(players).forEach(p => {
    if (p.score > maxScore) {
      maxScore = p.score;
      winner = p.id;
    }
  });
  
  broadcast({ type: 'end', winner, scores: Object.values(players).map(p => ({ id: p.id, score: p.score })) });
  
  // Reset after 5 seconds
  setTimeout(() => {
    if (Object.keys(players).length >= 2) {
      startGame();
    }
  }, 5000);
}

wss.on('connection', (ws) => {
  const id = nextId++;
  const colors = ['red', 'blue', 'green', 'orange'];
  
  const player = {
    id,
    ws,
    x: 100 + Object.keys(players).length * 150,
    y: HEIGHT / 2,
    score: 0,
    color: colors[Object.keys(players).length % 4],
    keys: {}
  };
  
  players[id] = player;
  console.log('Player ' + id + ' joined');
  
  send(ws, { type: 'welcome', id, width: WIDTH, height: HEIGHT });
  broadcast({ type: 'lobby', count: Object.keys(players).length });
  
  if (Object.keys(players).length >= 2 && !gameRunning) {
    setTimeout(startGame, 2000);
  }
  
  ws.on('message', (msg) => {
    // Simulate latency on input too
    setTimeout(() => {
      try {
        const data = JSON.parse(msg);
        if (data.type === 'input' && gameRunning) {
          player.keys = data.keys;
          
          // Move player based on input (server authoritative)
          if (player.keys.left) player.x -= SPEED;
          if (player.keys.right) player.x += SPEED;
          if (player.keys.up) player.y -= SPEED;
          if (player.keys.down) player.y += SPEED;
          
          // Bounds
          player.x = Math.max(15, Math.min(WIDTH - 15, player.x));
          player.y = Math.max(15, Math.min(HEIGHT - 15, player.y));
        }
      } catch (e) {}
    }, LATENCY);
  });
  
  ws.on('close', () => {
    console.log('Player ' + id + ' left');
    delete players[id];
    broadcast({ type: 'lobby', count: Object.keys(players).length });
    
    if (Object.keys(players).length < 2 && gameRunning) {
      endGame();
    }
  });
});

server.listen(PORT, () => {
  console.log('Server running on http://localhost:' + PORT);
  console.log('Open this URL in 2 browser tabs to play');
});
