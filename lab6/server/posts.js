import { Router, json } from 'express';

const endpoint = 'https://jsonplaceholder.typicode.com';

export function createPostsRouter(requireOrigin, request = globalThis.fetch) {
  const router = Router();

  router.use((req, res, next) => {
    if (req.session.user) next();
    else res.status(401).json({ error: 'Войдите в приложение.' });
  });

  async function forward(res, path, options = {}) {
    try {
      const response = await request(`${endpoint}${path}`, {
        ...options,
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      if (!response.ok) return res.status(502).json({ error: 'JSONPlaceholder временно недоступен.' });
      if (response.status === 204) return res.status(204).end();
      res.status(response.status).json(await response.json());
    } catch {
      res.status(502).json({ error: 'JSONPlaceholder временно недоступен.' });
    }
  }

  router.get('/posts', (req, res) => forward(res, '/posts'));
  router.get('/users', (req, res) => forward(res, '/users'));

  router.post('/posts', requireOrigin, json({ limit: '20kb' }), (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!title || title.length > 150 || !body || body.length > 2000) {
      return res.status(422).json({ error: 'Проверьте заголовок и текст поста.' });
    }
    return forward(res, '/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body, userId: 1 }),
    });
  });

  router.delete('/posts/:id', requireOrigin, (req, res) => {
    if (!/^[1-9]\d{0,8}$/.test(req.params.id)) return res.status(400).json({ error: 'Некорректный ID поста.' });
    return forward(res, `/posts/${req.params.id}`, { method: 'DELETE' });
  });

  return router;
}
