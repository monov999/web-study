import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { createApp } from './app.js';
import { createGoogleAuth } from './google.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const envPath = resolve(root, '.env');
if (existsSync(envPath)) process.loadEnvFile(envPath);

const url = new URL(process.env.APP_ORIGIN || 'http://localhost:5186');
if (url.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(url.hostname) || url.href !== `${url.origin}/`) {
  throw new Error('APP_ORIGIN должен быть локальным HTTP-адресом без пути, например http://localhost:5186.');
}

const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
const redirectUri = new URL('/auth/google/callback', url).href;
const google = clientId && clientSecret ? createGoogleAuth({ clientId, clientSecret, redirectUri }) : null;
const sessionSecret = process.env.SESSION_SECRET?.trim() || randomBytes(32).toString('base64url');
if (Buffer.byteLength(sessionSecret) < 32) throw new Error('SESSION_SECRET должен содержать минимум 32 байта.');

const development = !process.argv.includes('--built');
const app = createApp({ appOrigin: url.origin, sessionSecret, google, development });
const server = createServer(app);

if (development) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    root,
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
} else {
  const dist = resolve(root, 'dist');
  const index = resolve(dist, 'index.html');
  if (!existsSync(index)) throw new Error('Сначала выполните npm run build.');
  app.use(express.static(dist));
  app.get('/{*path}', (req, res) => res.sendFile(index));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 400 || error.status === 413) {
    return res.status(error.status).json({ error: 'Проверьте данные запроса.' });
  }
  res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
});

server.listen(Number(url.port || 80), url.hostname, () => {
  console.log(`Приложение: ${url.origin}/`);
  console.log(`Google OAuth callback: ${redirectUri}`);
  if (!google) console.log('Для входа заполните GOOGLE_CLIENT_ID и GOOGLE_CLIENT_SECRET в .env.');
});
