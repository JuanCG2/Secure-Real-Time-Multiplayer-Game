import Player from './Player.mjs';
import Collectible from './Collectible.mjs';

const socket = io();
const canvas = document.getElementById('game-window');
const context = canvas.getContext('2d');

const SPEED = 5;
const PLAYER_SIZE = 20;
const ITEM_SIZE = 15;
const COLORS = ['#e94560', '#00b4d8', '#06d6a0', '#ffb703', '#fb8500', '#8338ec'];

let myId = null;
let players = {};
let collectible = null;

socket.on('init', ({ player, players: all, collectible: c }) => {
  myId = player.id;
  players = all;
  collectible = c;
});

socket.on('playerJoined', p => { players[p.id] = p; });
socket.on('playerLeft',   id => { delete players[id]; });
socket.on('stateUpdate',  ({ players: all, collectible: c }) => { players = all; collectible = c; });
socket.on('collectibleUpdate', c => { collectible = c; });

const keys = {};
document.addEventListener('keydown', e => { keys[e.key] = true; e.preventDefault(); });
document.addEventListener('keyup',   e => { keys[e.key] = false; });

function getDir() {
  if (keys['ArrowUp']    || keys['w'] || keys['W']) return 'up';
  if (keys['ArrowDown']  || keys['s'] || keys['S']) return 'down';
  if (keys['ArrowLeft']  || keys['a'] || keys['A']) return 'left';
  if (keys['ArrowRight'] || keys['d'] || keys['D']) return 'right';
  return null;
}

function colorFromId(id) {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) & 0xffff;
  return COLORS[h % COLORS.length];
}

function draw() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.strokeStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < canvas.width; x += 40) {
    context.beginPath(); context.moveTo(x, 0); context.lineTo(x, canvas.height); context.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    context.beginPath(); context.moveTo(0, y); context.lineTo(canvas.width, y); context.stroke();
  }

  if (collectible) {
    context.fillStyle = '#ffd700';
    context.beginPath();
    context.arc(collectible.x + ITEM_SIZE / 2, collectible.y + ITEM_SIZE / 2, ITEM_SIZE / 2, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#1a1a2e';
    context.font = 'bold 9px sans-serif';
    context.textAlign = 'center';
    context.fillText(`+${collectible.value}`, collectible.x + ITEM_SIZE / 2, collectible.y + ITEM_SIZE / 2 + 3);
  }

  Object.values(players).forEach(p => {
    const isMe = p.id === myId;
    context.fillStyle = colorFromId(p.id);
    context.fillRect(p.x, p.y, PLAYER_SIZE, PLAYER_SIZE);

    context.fillStyle = '#fff';
    context.font = '10px sans-serif';
    context.textAlign = 'center';
    context.fillText(isMe ? '★ You' : `P-${String(p.id).slice(0,4)}`, p.x + PLAYER_SIZE / 2, p.y - 4);

    context.fillStyle = '#a8dadc';
    context.fillText(`${p.score}pt`, p.x + PLAYER_SIZE / 2, p.y + PLAYER_SIZE + 12);
  });

  if (myId && players[myId]) {
    const me = new Player(players[myId]);
    const rankStr = me.calculateRank(Object.values(players));
    document.getElementById('rank-display').textContent = rankStr;
  }
}

let lastEmit = 0;
function loop(ts) {
  if (ts - lastEmit > 16) {
    const dir = getDir();
    if (dir) {
      socket.emit('move', { dir, speed: SPEED });
      if (myId && players[myId]) {
        const p = players[myId];
        if (dir === 'up')    p.y = Math.max(0, p.y - SPEED);
        if (dir === 'down')  p.y = Math.min(580, p.y + SPEED);
        if (dir === 'left')  p.x = Math.max(0, p.x - SPEED);
        if (dir === 'right') p.x = Math.min(780, p.x + SPEED);
      }
    }
    lastEmit = ts;
  }
  draw();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);