import fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCors from '@fastify/cors';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { setupSocketServer } from './socketServer.js';
import { registerBattleshipSocket } from './battleship/socketNamespace.js';
import { registerPokerSocket } from './poker/socketNamespace.js';
import { GameConfigStore } from './gameConfig.js';
import { registerHarborRaceSocket } from './harbor-race/socketNamespace.js';
import { injectShareMeta, resolveRequestOrigin, resolveShareMeta } from './ogMeta.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getLocalIpAddress(): string {
  const interfaces = os.networkInterfaces();
  // Ưu tiên en0 (Wi-Fi trên macOS)
  if (interfaces['en0']) {
    const en0Ipv4 = interfaces['en0'].find((i) => i.family === 'IPv4' && !i.internal);
    if (en0Ipv4) return en0Ipv4.address;
  }
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('172.16.')) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

async function start() {
  const app = fastify({ logger: true });
  const adminKey = process.env.ADMIN_KEY || 'one-admin';
  const gamesConfigPath =
    process.env.GAMES_CONFIG_PATH || path.resolve(__dirname, '../data/games-config.json');
  const gameConfigStore = new GameConfigStore(['monopoly', 'battleship', 'harbor-stack', 'harbor-race', 'fleet-merge', 'cargo-balance', 'poker'], gamesConfigPath);

  await app.register(fastifyCors, {
    origin: '*',
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  });

  // Health check route
  app.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Public game availability config
  app.get('/api/games', async () => {
    return { games: gameConfigStore.getAll() };
  });

  // Admin game toggle endpoints
  app.get('/api/admin/games', async (req, reply) => {
    const provided = String(req.headers['x-admin-key'] ?? '');
    if (provided !== adminKey) {
      return reply.code(401).send({ error: 'Invalid admin key' });
    }
    return { games: gameConfigStore.getAll() };
  });

  app.patch<{ Params: { gameId: string }; Body: { enabled?: boolean } }>(
    '/api/admin/games/:gameId',
    async (req, reply) => {
      const provided = String(req.headers['x-admin-key'] ?? '');
      if (provided !== adminKey) {
        return reply.code(401).send({ error: 'Invalid admin key' });
      }
      const { gameId } = req.params;
      if (typeof req.body?.enabled !== 'boolean') {
        return reply.code(400).send({ error: 'Body must include boolean enabled' });
      }
      try {
        const entry = gameConfigStore.setEnabled(gameId, req.body.enabled);
        return { gameId, ...entry, games: gameConfigStore.getAll() };
      } catch (err) {
        return reply.code(404).send({
          error: err instanceof Error ? err.message : 'Unknown game',
        });
      }
    }
  );

  // Network info for LAN multiplayer
  app.get('/api/network-info', async () => {
    const PORT = Number(process.env.PORT) || 3000;
    const lanIp = getLocalIpAddress();
    return {
      lanIp,
      port: PORT,
      lanUrl: `http://${lanIp}:${PORT}`,
    };
  });

  // Serve Client Build (if exists)
  const clientDistPath = path.resolve(__dirname, '../../client/dist');
  const indexHtmlPath = path.join(clientDistPath, 'index.html');
  if (fs.existsSync(clientDistPath)) {
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf-8')
      : null;

    const sendSpaHtml = (req: { url: string; headers: Record<string, string | string[] | undefined>; protocol?: string }, reply: any) => {
      if (!cachedIndexHtml) {
        return reply
          .header('Cache-Control', 'no-cache, no-store, must-revalidate')
          .sendFile('index.html');
      }
      const origin = resolveRequestOrigin(req.headers, req.protocol || 'http');
      const meta = resolveShareMeta(req.url, origin);
      const html = injectShareMeta(cachedIndexHtml, meta);
      return reply
        .type('text/html; charset=utf-8')
        .header('Cache-Control', 'no-cache, no-store, must-revalidate')
        .send(html);
    };

    await app.register(fastifyStatic, {
      root: clientDistPath,
      prefix: '/',
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.endsWith('.webmanifest')) {
          res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          res.setHeader('Cache-Control', 'public, max-age=3600');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    });

    app.get('/', (req, reply) => sendSpaHtml(req, reply));

    app.setNotFoundHandler((req, reply) => {
      const urlPath = req.url.split('?')[0];
      if (
        urlPath.startsWith('/assets/') ||
        urlPath.startsWith('/images/') ||
        urlPath.startsWith('/icons/') ||
        urlPath.startsWith('/models/') ||
        urlPath.startsWith('/api/') ||
        /\.(js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|glb|woff2?|webmanifest)$/i.test(urlPath)
      ) {
        return reply.code(404).send({ error: 'Not Found' });
      }
      return sendSpaHtml(req, reply);
    });
  }

  // Setup Socket.io on Fastify's raw http server
  const { io } = setupSocketServer(app.server, {
    isEnabled: () => gameConfigStore.isEnabled('monopoly'),
  });
  app.server.once('close', registerPokerSocket(io, () => gameConfigStore.isEnabled('poker')));
  registerBattleshipSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('battleship'),
  });
  const { roomManager: harborRaceRooms } = registerHarborRaceSocket(io, {
    isEnabled: () => gameConfigStore.isEnabled('harbor-race'),
  });
  app.server.once('close', () => harborRaceRooms.disposeAll());

  const PORT = Number(process.env.PORT) || 3000;
  const HOST = process.env.HOST || '0.0.0.0';

  try {
    await app.listen({ port: PORT, host: HOST });
    console.log(`🚢 ONE Monopoly Server is navigating at http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
