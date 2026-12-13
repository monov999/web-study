import { Router, urlencoded } from 'express';
import { rateLimit } from 'express-rate-limit';

export const sessionCookieName = 'lab6.sid';
export const sessionCookieOptions = { httpOnly: true, sameSite: 'lax', path: '/' };
const loginWindowMs = 10 * 60 * 1000;
const allowedRoutes = new Set(['/', '/react', '/vue']);

function callbackPath(returnTo, status) {
  return `${returnTo}?auth=${status}`;
}

const save = session => new Promise((resolve, reject) => {
  session.save(error => error ? reject(error) : resolve());
});

const regenerate = session => new Promise((resolve, reject) => {
  session.regenerate(error => error ? reject(error) : resolve());
});

export function createAuthRouter({ appOrigin, google, requireOrigin }) {
  const router = Router();
  const limitLogin = rateLimit({
    windowMs: loginWindowMs,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req, res) => res.redirect(303, callbackPath('/', 'rate-limit')),
  });

  router.get('/session', (req, res) => {
    const name = req.session.user?.name;
    res.json({ user: name ? { name } : null, configured: Boolean(google) });
  });

  router.post('/google', requireOrigin, limitLogin, urlencoded({ extended: false, limit: '2kb' }), async (req, res) => {
    const requested = req.body?.returnTo;
    const returnTo = allowedRoutes.has(requested) ? requested : '/';
    if (req.session.user) return res.redirect(303, returnTo);
    if (!google) return res.redirect(303, callbackPath(returnTo, 'not-configured'));

    try {
      const { url, ...attempt } = await google.begin();
      req.session.login = { ...attempt, returnTo, createdAt: Date.now() };
      await save(req.session);
      res.redirect(303, url);
    } catch {
      res.redirect(303, callbackPath(returnTo, 'unavailable'));
    }
  });

  router.get('/google/callback', limitLogin, async (req, res) => {
    const attempt = req.session.login;
    if (!google || !attempt || Date.now() - attempt.createdAt > loginWindowMs) {
      return res.redirect(303, callbackPath('/', 'expired'));
    }

    const callbackUrl = new URL('/auth/google/callback', appOrigin);
    callbackUrl.search = new URL(req.originalUrl, appOrigin).search;
    if (callbackUrl.searchParams.get('state') !== attempt.state) {
      return res.redirect(303, callbackPath(attempt.returnTo, 'expired'));
    }

    delete req.session.login;
    await save(req.session);
    if (callbackUrl.searchParams.get('error') === 'access_denied') {
      return res.redirect(303, callbackPath(attempt.returnTo, 'cancelled'));
    }

    try {
      const user = await google.exchange(callbackUrl, attempt);
      await regenerate(req.session);
      req.session.user = user;
      await save(req.session);
      res.redirect(303, attempt.returnTo);
    } catch {
      res.redirect(303, callbackPath(attempt.returnTo, 'failed'));
    }
  });

  router.post('/logout', requireOrigin, (req, res, next) => {
    req.session.destroy(error => {
      if (error) return next(error);
      res.clearCookie(sessionCookieName, sessionCookieOptions);
      res.redirect(303, '/');
    });
  });

  return router;
}
