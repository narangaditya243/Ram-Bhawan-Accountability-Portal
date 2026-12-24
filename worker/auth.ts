import { Hono, type MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { fail, nowIso, type AppEnv, type Ctx, type User } from './http';

const BITS_DOMAIN = 'pilani.bits-pilani.ac.in';
const SESSION_DAYS = 30;
const SESSION_COOKIE = 'sid';
const OAUTH_COOKIE = 'oauth';

export const emailList = (list: string) => list.split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
export async function sha256(text: string): Promise<string> {
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))));
}

const origin = (c: Ctx) => new URL(c.req.url).origin;
const cookieOptions = (c: Ctx) => ({ httpOnly: true, sameSite: 'Lax', secure: origin(c).startsWith('https:') }) as const;

/** Looks the user up on every request, so role changes and sign-outs apply immediately. */
export const loadUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('user', null);
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const row = await c.env.DB.prepare(
      `SELECT u.id, u.email, u.name, u.room,
              EXISTS (SELECT 1 FROM roles r WHERE r.email = u.email AND r.role = 'hrep') AS hrep,
              EXISTS (SELECT 1 FROM roles r WHERE r.email = u.email AND r.role = 'hsr') AS hsr
         FROM sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ? AND s.expires_at > ?`,
    ).bind(await sha256(token), Date.now())
      .first<{ id: number; email: string; name: string; room: string | null; hrep: number; hsr: number }>();
    if (row) {
      const hrep = !!row.hrep || emailList(c.env.HREP_EMAILS).includes(row.email);
      const hsr = hrep || !!row.hsr;
      const user: User = { ...row, hrep, hsr, resident: hsr || row.room !== null };
      c.set('user', user);
    }
  }
  await next();
};

type Level = 'signedIn' | 'resident' | 'hsr' | 'hrep';
const DENIED: Record<Level, string> = {
  signedIn: 'Sign in first',
  resident: 'Verify your Ram Bhawan room first',
  hsr: 'Only HSRs and HReps can do that',
  hrep: 'Only HReps can do that',
};

export function requireLevel(c: Ctx, level: Level): User {
  const user = c.get('user');
  if (!user) return fail(401, DENIED.signedIn);
  if (level !== 'signedIn' && !user[level]) return fail(403, DENIED[level]);
  return user;
}

/** Google's token comes straight from Google over TLS, so iss/aud/exp are checked rather than the signature (OIDC Core 3.1.3.7). */
function readIdToken(token: string, clientId: string): { email: string; name: string } | null {
  try {
    const payload = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), (ch) => ch.charCodeAt(0))));
    const issuerOk = claims.iss === 'https://accounts.google.com' || claims.iss === 'accounts.google.com';
    if (!issuerOk || claims.aud !== clientId || !(claims.exp * 1000 > Date.now())) return null;
    if (claims.email_verified !== true || typeof claims.email !== 'string') return null;
    const email = claims.email.toLowerCase();
    return { email, name: typeof claims.name === 'string' && claims.name ? claims.name : email.split('@')[0] };
  } catch {
    return null;
  }
}

export const auth = new Hono<AppEnv>();

auth.get('/login', async (c) => {
  const { success } = await c.env.AUTH_LIMITER.limit({ key: c.req.header('cf-connecting-ip') ?? 'local' });
  if (!success) return c.redirect('/?signin=busy');
  const state = randomToken();
  const verifier = randomToken();
  setCookie(c, OAUTH_COOKIE, `${state}.${verifier}`, { ...cookieOptions(c), path: '/auth', maxAge: 600 });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${origin(c)}/auth/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    code_challenge: await sha256(verifier),
    code_challenge_method: 'S256',
    hd: BITS_DOMAIN,
    prompt: 'select_account',
  }).toString();
  return c.redirect(url.toString());
});

auth.get('/callback', async (c) => {
  const [state, verifier] = (getCookie(c, OAUTH_COOKIE) ?? '').split('.');
  deleteCookie(c, OAUTH_COOKIE, { path: '/auth' });
  const code = c.req.query('code');
  if (!state || !verifier || !code || c.req.query('state') !== state) return c.redirect('/?signin=failed');

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: c.env.GOOGLE_CLIENT_ID,
      client_secret: c.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${origin(c)}/auth/callback`,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  if (!response.ok) {
    console.error({ message: 'google token exchange failed', status: response.status });
    return c.redirect('/?signin=failed');
  }
  const { id_token } = await response.json<{ id_token?: string }>();
  const identity = id_token ? readIdToken(id_token, c.env.GOOGLE_CLIENT_ID) : null;
  if (!identity) return c.redirect('/?signin=failed');
  // `hd` above is only a hint to Google's account picker; this is the real check.
  if (!identity.email.endsWith(`@${BITS_DOMAIN}`)) return c.redirect('/?signin=domain');

  const user = await c.env.DB.prepare(
    `INSERT INTO users (email, name, created_at) VALUES (?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET name = excluded.name RETURNING id`,
  ).bind(identity.email, identity.name, nowIso()).first<{ id: number }>();
  if (!user) throw new Error('user upsert returned no row');

  const token = randomToken();
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(Date.now()),
    c.env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(token), user.id, Date.now() + SESSION_DAYS * 86_400_000),
  ]);
  setCookie(c, SESSION_COOKIE, token, { ...cookieOptions(c), path: '/', maxAge: SESSION_DAYS * 86_400 });
  return c.redirect('/');
});

auth.post('/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  deleteCookie(c, SESSION_COOKIE, { path: '/' });
  return c.body(null, 204);
});
