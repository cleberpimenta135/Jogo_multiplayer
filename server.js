const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

let idCounter = 1;
const rooms = new Map(); // roomId -> Set(ws)
const info = new Map();  // ws -> { id, room, x, y }

function randPos() {
  return {
    x: Math.floor(50 + Math.random() * 500), // canvas 600
    y: Math.floor(50 + Math.random() * 300)  // canvas 400
  };
}

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => ws.isAlive = true);

  ws.on('message', (msg) => {
    let data;
    try { data = JSON.parse(msg); } catch (e) { return; }

    if (data.type === 'join') {
      const room = data.room || 'lobby';
      const id = String(idCounter++);
      const pos = randPos();

      info.set(ws, { id, room, x: pos.x, y: pos.y });

      if (!rooms.has(room)) rooms.set(room, new Set());
      const set = rooms.get(room);

      // send assign + initial pos to joining client
      ws.send(JSON.stringify({ type: 'assign', id, room, x: pos.x, y: pos.y }));

      // send list of existing players in room to the new client
      const existing = [];
      set.forEach((peer) => {
        const p = info.get(peer);
        if (p) existing.push({ id: p.id, x: p.x, y: p.y });
      });
      ws.send(JSON.stringify({ type: 'existing', players: existing }));

      // add to room
      set.add(ws);

      // notify others in room about new player
      set.forEach((peer) => {
        if (peer !== ws && peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify({ type: 'playerJoined', id, x: pos.x, y: pos.y }));
        }
      });
    } else if (data.type === 'pos') {
      // update stored position and broadcast to room
      const me = info.get(ws);
      if (!me) return;
      me.x = data.x;
      me.y = data.y;

      const set = rooms.get(me.room);
      if (!set) return;

      set.forEach((peer) => {
        if (peer !== ws && peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify({ type: 'pos', id: me.id, x: me.x, y: me.y }));
        }
      });
    } else if (data.type === 'chat') {
      const me = info.get(ws);
      if (!me) return;
      const set = rooms.get(me.room);
      if (!set) return;
      set.forEach((peer) => {
        if (peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify({ type: 'chat', id: me.id, text: data.text }));
        }
      });
    } else if (data.type === 'clientLog') {
      const me = info.get(ws);
      const clientId = me ? me.id : 'unknown';
      try {
        console.log(`[CLIENT-LOG] ${new Date().toISOString()} id=${clientId} level=${data.level} ua=${data.ua} payload=`, data.payload);
      } catch (e) {
        console.log('[CLIENT-LOG] erro ao imprimir log', e);
      }
      return;
    }
  });

  ws.on('close', () => {
    const me = info.get(ws);
    if (!me) return;
    const set = rooms.get(me.room);
    if (set) {
      set.delete(ws);
      // notify others
      set.forEach((peer) => {
        if (peer.readyState === WebSocket.OPEN) {
          peer.send(JSON.stringify({ type: 'playerLeft', id: me.id }));
        }
      });
      if (set.size === 0) rooms.delete(me.room);
    }
    info.delete(ws);
  });
});

// limpeza de conexões zumbis
setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) return ws.terminate();
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Servidor rodando em https://localhost:${PORT}`));
