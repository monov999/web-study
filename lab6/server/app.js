import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import { createAuthRouter, sessionCookieName, sessionCookieOptions } from './auth.js';
import { createPostsRouter } from './posts.js';

export function createApp({ appOrigin, sessionSecret, google, upstream, development = false }) {
  const app = express();
  const secure = new URL(appOrigin).protocol === 'https:';
  const webSocketOrigin = appOrigin.replace(/^http/, 'ws');
  app.disable('x-powered-by');
  app.use(helmet({
    referrerPolicy: { policy: 'same-origin' },
    strictTransportSecurity: secure,
    contentSecurityPolicy: {
      directives: {
        scriptSrc: development ? ["'self'", "'unsafe-inline'"] : ["'self'"],
        styleSrc: development ? ["'self'", "'unsafe-inline'"] : ["'self'"],
        connectSrc: development ? ["'self'", webSocketOrigin] : ["'self'"],
        formAction: ["'self'", 'https://accounts.google.com'],
        upgradeInsecureRequests: secure ? [] : null,
      },
    },
  }));

  const useSession = session({
    name: sessionCookieName,
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: { ...sessionCookieOptions, secure, maxAge: 8 * 60 * 60 * 1000 },
  });

  function requireOrigin(req, res, next) {
    if (req.get('Origin') === appOrigin) next();
    else res.status(403).json({ error: 'Запрос отклонён.' });
  }

  function noStore(req, res, next) {
    res.set('Cache-Control', 'no-store');
    next();
  }

  app.use('/auth', (req, res, next) => {
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  app.use('/auth', noStore, useSession, createAuthRouter({ appOrigin, google, requireOrigin }));
  app.use('/api', noStore, useSession, createPostsRouter(requireOrigin, upstream));
  app.use(['/auth', '/api'], (req, res) => res.status(404).json({ error: 'Маршрут не найден.' }));
  return app;
}
