import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server as SocketIOServer } from 'socket.io';
import { RoomManager } from './server/roomManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getAllowedCorsOrigin(): string | string[] {
  const raw = (process.env.CORS_ORIGIN || '*').trim();
  if (!raw || raw === '*') return '*';
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const corsOrigin = getAllowedCorsOrigin();

  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
    },
    transports: ['polling', 'websocket'],
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  const roomManager = new RoomManager(io);

  app.use((req, res, next) => {
    const reqOrigin = req.headers.origin;
    if (corsOrigin === '*') {
      res.setHeader('Access-Control-Allow-Origin', '*');
    } else if (reqOrigin && corsOrigin.includes(reqOrigin)) {
      res.setHeader('Access-Control-Allow-Origin', reqOrigin);
      res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rooms: roomManager.getPublicRoomList().length });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json(roomManager.getPublicRoomList());
  });

  io.on('connection', (socket) => {
    roomManager.registerSocket(socket);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const distIndexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(distIndexPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(distIndexPath);
      });
    } else {
      app.get('/', (_req, res) => {
        res.json({
          service: 'Entre Ovelhas Socket.io Server',
          status: 'ok',
          rooms: roomManager.getPublicRoomList().length,
        });
      });
    }
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Entre Ovelhas rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});

