const helmet = require('helmet');
const express = require('express');
require('dotenv').config();
const bodyParser = require('body-parser');
const expect = require('chai');
const socket = require('socket.io');
const cors = require('cors');

const fccTestingRoutes = require('./routes/fcctesting.js');
const runner = require('./test-runner.js');

const app = express();

app.use(helmet.noSniff());
app.use(helmet.xssFilter());
app.use(helmet.noCache());
app.use(helmet.hidePoweredBy({ setTo: 'PHP 7.4.3' }));

app.use('/public', express.static(process.cwd() + '/public'));
app.use('/assets', express.static(process.cwd() + '/assets'));

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));


app.use(cors({ origin: '*' }));

// Index page (static HTML)
app.route('/')
  .get(function (req, res) {
    res.sendFile(process.cwd() + '/views/index.html');
  });

// For FCC testing purposes
fccTestingRoutes(app);

// 404 Not Found Middleware
app.use(function (req, res, next) {
  res.status(404)
    .type('text')
    .send('Not Found');
});

const portNum = process.env.PORT || 3000;

const server = app.listen(portNum, () => {
  console.log(`Listening on port ${portNum}`);
  if (process.env.NODE_ENV === 'test') {
    console.log('Running Tests...');
    setTimeout(function () {
      try {
        runner.run();
      } catch (error) {
        console.log('Tests are not valid:');
        console.error(error);
      }
    }, 1500);
  }
});

// ── Socket.io ─────────────────────────────────────────────────────────────────
const io = socket(server);

const players = {};
let collectible = spawnCollectible();

function randomPos(max, size) {
  return Math.floor(Math.random() * (max - size));
}

function spawnCollectible() {
  return { id: `item-${Date.now()}`, x: randomPos(800, 15), y: randomPos(600, 15), value: 1 };
}

io.on('connection', (sock) => {
  console.log(`Player connected: ${sock.id}`);

  players[sock.id] = {
    id: sock.id,
    x: randomPos(740, 20),
    y: randomPos(580, 20),
    score: 0
  };

  sock.emit('init', { player: players[sock.id], players, collectible });

  sock.broadcast.emit('playerJoined', players[sock.id]);

  sock.on('move', ({ dir, speed }) => {
    const p = players[sock.id];
    if (!p) return;

    switch (dir) {
      case 'up':    p.y -= speed; break;
      case 'down':  p.y += speed; break;
      case 'left':  p.x -= speed; break;
      case 'right': p.x += speed; break;
    }

    p.x = Math.max(0, Math.min(780, p.x));
    p.y = Math.max(0, Math.min(580, p.y));

    const ps = 20, cs = 15;
    if (
      p.x < collectible.x + cs &&
      p.x + ps > collectible.x &&
      p.y < collectible.y + cs &&
      p.y + ps > collectible.y
    ) {
      p.score += collectible.value;
      collectible = spawnCollectible();
      io.emit('collectibleUpdate', collectible);
    }

    io.emit('stateUpdate', { players, collectible });
  });

  sock.on('disconnect', () => {
    console.log(`Player disconnected: ${sock.id}`);
    delete players[sock.id];
    io.emit('playerLeft', sock.id);
    io.emit('stateUpdate', { players, collectible });
  });
});

module.exports = app;