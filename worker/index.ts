import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { StateResponse } from '../shared/types';
import { api } from './api';
import { auth, loadUser } from './auth';
import type { AppEnv } from './http';
import { publicUser, readLedger } from './ledger';

const app = new Hono<AppEnv>();

app.use(async (c, next) => {
  // Browsers always send Origin on cross-site writes, so this blocks CSRF on top of the SameSite cookie.
  if (c.req.method !== 'GET' && c.req.header('origin') !== new URL(c.req.url).origin) {
    throw new HTTPException(403, { message: 'Cross-site request blocked' });
  }
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
});

app.route('/auth', auth);
app.use('/api/*', loadUser);

app.get('/api/state', async (c) => {
  const user = c.get('user');
  c.header('Cache-Control', 'no-store');
  const gate = await c.env.DB.prepare("SELECT value FROM settings WHERE key = 'residents_only'").first<string>('value');
  const allowed = gate !== '1' || !!user?.resident;
  const body: StateResponse = {
    me: user && publicUser(user),
    ledger: allowed ? await readLedger(c.env, user) : null,
  };
  return c.json(body);
});

app.route('/api', api);

app.notFound((c) => c.json({ error: 'Not found' }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error({ message: 'unhandled error', path: c.req.path, error: err instanceof Error ? err.stack : String(err) });
  return c.json({ error: 'Something went wrong on our side. Try again.' }, 500);
});

export default app;
