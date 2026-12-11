const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 8765);

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Jarvis Room Relay OK');
});

const wss = new WebSocketServer({ server });

// roomCode -> Set<WebSocket>
const rooms = new Map();

function broadcast(roomCode, payload) {
  const clients = rooms.get(roomCode);
  if (!clients) return;
  const raw = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === 1) {
      client.send(raw);
    }
  }
}

function broadcastCount(roomCode) {
  const clients = rooms.get(roomCode);
  broadcast(roomCode, {
    type: 'room_info',
    roomCode,
    memberCount: clients ? clients.size : 0,
  });
}

wss.on('connection', (ws) => {
  let currentRoom = null;
  let senderName = 'Anon';

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === 'join' && msg.roomCode) {
      currentRoom = String(msg.roomCode).trim().toUpperCase();
      senderName = String(msg.sender || 'User').trim() || 'User';

      if (!rooms.has(currentRoom)) {
        rooms.set(currentRoom, new Set());
      }
      rooms.get(currentRoom).add(ws);

      broadcast(currentRoom, {
        type: 'system',
        id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: `${senderName} bergabung ke room.`,
        timestamp: Date.now(),
      });
      broadcastCount(currentRoom);
      return;
    }

    if (msg.type === 'chat' && currentRoom) {
      broadcast(currentRoom, {
        type: 'chat',
        id: msg.id || `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: String(msg.sender || senderName),
        isJarvis: Boolean(msg.isJarvis),
        text: String(msg.text || ''),
        timestamp: msg.timestamp || Date.now(),
      });
    }
  });

  ws.on('close', () => {
    if (currentRoom && rooms.has(currentRoom)) {
      const set = rooms.get(currentRoom);
      set.delete(ws);
      if (set.size === 0) {
        rooms.delete(currentRoom);
      } else {
        broadcast(currentRoom, {
          type: 'system',
          id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: `${senderName} keluar dari room.`,
          timestamp: Date.now(),
        });
        broadcastCount(currentRoom);
      }
    }
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Jarvis Room Relay listening on port ${PORT}`);
});
