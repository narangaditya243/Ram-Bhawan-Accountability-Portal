import { Hono } from 'hono';
import { residentialRoom, TWINGS } from '../shared/rm';
import {
  COMPLAINT_CATEGORIES, CONTACT_CATEGORIES, CURTAIN_STATES, EXCHANGE_TYPES, GEAR_CONDITIONS, LOST_FOUND_TYPES, MACHINES,
  MAP_SLOTS, NOTICE_CATEGORIES, PROMISE_STATUSES, SPORTS, STOCK_LEVELS, TICKET_STEPS, VOTE_KINDS,
  type Fumigation, type Navmi, type VoteKind,
} from '../shared/types';
import { requireLevel, sha256 } from './auth';
import { bool, date, fail, idParam, int, link, mustChange, nowIso, oneOf, readBody, str, type AppEnv, type Ctx, type User } from './http';
import { readLedger } from './ledger';

export const api = new Hono<AppEnv>();

const MAX_MAP_BYTES = 1_500_000; // a D1 row tops out at 2 MB

api.use(async (c, next) => {
  const user = c.get('user');
  if (c.req.method !== 'GET' && user) {
    const { success } = await c.env.WRITE_LIMITER.limit({ key: String(user.id) });
    if (!success) fail(429, 'Slow down a little and try again in a minute');
  }
  await next();
});

const ok = (c: Ctx) => c.body(null, 204);

const saveSetting = (db: D1Database, key: string, value: string) =>
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(key, value);

// ---- Resident verification ----

api.post('/verify', async (c) => {
  const user = requireLevel(c, 'signedIn');
  const { success } = await c.env.JOIN_LIMITER.limit({ key: String(user.id) });
  if (!success) fail(429, 'Too many attempts. Wait a minute and try again.');
  const body = await readBody(c);
  const room = residentialRoom(str(body, 'room', 10))
    ?? fail(400, 'Enter a valid Ram Bhawan room (1101–1190, 2102–2155, 3101–3190, 4101–4155)');
  const code = str(body, 'code', 40).toUpperCase();
  const expected = await c.env.DB.prepare("SELECT value FROM settings WHERE key = 'join_code'").first<string>('value');
  // Comparing hashes keeps the timing independent of how much of the code was right.
  if (!expected || (await sha256(code)) !== (await sha256(expected.toUpperCase()))) {
    fail(403, 'Wrong join code. Check the noticeboard at 1111 Chowki.');
  }
  await c.env.DB.prepare('UPDATE users SET room = ? WHERE id = ?').bind(room, user.id).run();
  return ok(c);
});

// ---- Votes: promise verifications, "same issue", restock requests, wishlist ----

const VOTE_TABLES: Record<VoteKind, string> = { promise: 'promises', complaint: 'complaints', vending: 'vending', wishlist: 'wishlist' };

const castVote = (db: D1Database, kind: VoteKind, targetId: number, userId: number) =>
  db.prepare(`INSERT OR IGNORE INTO votes (kind, target_id, user_id) SELECT ?, id, ? FROM ${VOTE_TABLES[kind]} WHERE id = ?`).bind(kind, userId, targetId);

api.put('/votes/:kind/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  const kind = VOTE_KINDS.find((k) => k === c.req.param('kind')) ?? fail(404, 'Not found');
  const id = idParam(c);
  const on = bool(await readBody(c), 'on');
  const db = c.env.DB;
  if (!on) {
    await db.prepare('DELETE FROM votes WHERE kind = ? AND target_id = ? AND user_id = ?').bind(kind, id, user.id).run();
  } else if (kind === 'vending') {
    // Someone asking for a restock means the slot is at least running low.
    await db.batch([castVote(db, kind, id, user.id), db.prepare("UPDATE vending SET status = 'Low' WHERE id = ? AND status = 'In Stock'").bind(id)]);
  } else {
    await castVote(db, kind, id, user.id).run();
  }
  return ok(c);
});

/** Deletes a votable row together with its votes. */
async function deleteVotable(c: Ctx, kind: VoteKind) {
  requireLevel(c, 'hrep');
  const id = idParam(c);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM votes WHERE kind = ? AND target_id = ?').bind(kind, id),
    c.env.DB.prepare(`DELETE FROM ${VOTE_TABLES[kind]} WHERE id = ?`).bind(id),
  ]);
  return ok(c);
}

// ---- Manifesto ----

api.patch('/promises/:id', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await mustChange(c.env.DB.prepare('UPDATE promises SET status = ?, note = ?, proof_url = ?, updated_at = ? WHERE id = ?')
    .bind(oneOf(body, 'status', PROMISE_STATUSES), str(body, 'note', 1000, true), link(body, 'proofUrl'), nowIso(), idParam(c)));
  return ok(c);
});

// ---- Complaints ----

api.post('/complaints', async (c) => {
  const user = requireLevel(c, 'resident');
  const body = await readBody(c);
  const createdAt = nowIso();
  const year = Number(new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date()));
  const db = c.env.DB;
  // A batch is one transaction, so two people filing at once can't get the same number.
  const [, inserted] = await db.batch<{ id: number; ticketId: string }>([
    db.prepare('INSERT INTO ticket_counters (year, n) VALUES (?, 1) ON CONFLICT (year) DO UPDATE SET n = n + 1').bind(year),
    db.prepare(
      `INSERT INTO complaints (ticket_id, user_id, category, location, title, description, reporter, created_at)
       SELECT printf('RM-%d-%04d', year, n), ?, ?, ?, ?, ?, ?, ? FROM ticket_counters WHERE year = ?
       RETURNING id, ticket_id AS ticketId`,
    ).bind(user.id, oneOf(body, 'category', COMPLAINT_CATEGORIES), str(body, 'location', 60), str(body, 'title', 140),
      str(body, 'description', 2000, true), str(body, 'reporter', 80, true), createdAt, year),
  ]);
  const ticket = inserted.results[0];
  await castVote(db, 'complaint', ticket.id, user.id).run();
  return c.json({ ticketId: ticket.ticketId }, 201);
});

api.patch('/complaints/:id', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await mustChange(c.env.DB.prepare('UPDATE complaints SET status = ?, resolution_note = ? WHERE id = ?')
    .bind(oneOf(body, 'status', TICKET_STEPS), str(body, 'resolutionNote', 1000, true), idParam(c)));
  return ok(c);
});
api.delete('/complaints/:id', (c) => deleteVotable(c, 'complaint'));

// ---- Washrooms ----

const twingId = (c: Ctx) => TWINGS.find((t) => t.id === c.req.param('id'))?.id ?? fail(404, 'Not found');

api.patch('/twings/:id', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await c.env.DB.prepare('UPDATE twings SET cleaner = ?, morning_slot = ?, afternoon_slot = ?, pvc_curtain = ?, supri_verified = ? WHERE id = ?')
    .bind(str(body, 'cleaner', 80, true), str(body, 'morningSlot', 30, true), str(body, 'afternoonSlot', 30, true),
      oneOf(body, 'pvcCurtain', CURTAIN_STATES), Number(bool(body, 'supriVerified')), twingId(c)).run();
  return ok(c);
});
api.post('/twings/:id/clean', async (c) => {
  requireLevel(c, 'hrep');
  await c.env.DB.prepare('UPDATE twings SET last_cleaned_at = ?, supri_verified = 1 WHERE id = ?').bind(nowIso(), twingId(c)).run();
  return ok(c);
});

// ---- Notices and directory ----

async function deleteRow(c: Ctx, table: 'notices' | 'contacts' | 'reps' | 'gear') {
  await c.env.DB.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(idParam(c)).run();
  return ok(c);
}

api.post('/notices', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO notices (category, title, body, created_at) VALUES (?, ?, ?, ?)')
    .bind(oneOf(body, 'category', NOTICE_CATEGORIES), str(body, 'title', 140), str(body, 'body', 4000), nowIso()).run();
  return ok(c);
});
api.delete('/notices/:id', (c) => { requireLevel(c, 'hrep'); return deleteRow(c, 'notices'); });

api.post('/contacts', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO contacts (category, name, role, phone, location) VALUES (?, ?, ?, ?, ?)')
    .bind(oneOf(body, 'category', CONTACT_CATEGORIES), str(body, 'name', 80), str(body, 'role', 80), str(body, 'phone', 30), str(body, 'location', 120, true)).run();
  return ok(c);
});
api.delete('/contacts/:id', (c) => { requireLevel(c, 'hrep'); return deleteRow(c, 'contacts'); });

// ---- Vending ----

api.post('/vending', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO vending (machine, name, price, status) VALUES (?, ?, ?, ?)')
    .bind(oneOf(body, 'machine', MACHINES), str(body, 'name', 80), str(body, 'price', 30, true), oneOf(body, 'status', STOCK_LEVELS)).run();
  return ok(c);
});
api.patch('/vending/:id', async (c) => {
  requireLevel(c, 'hrep');
  const id = idParam(c);
  const status = oneOf(await readBody(c), 'status', STOCK_LEVELS);
  await mustChange(c.env.DB.prepare('UPDATE vending SET status = ? WHERE id = ?').bind(status, id));
  // Restocked: the requests have been answered.
  if (status === 'In Stock') await c.env.DB.prepare("DELETE FROM votes WHERE kind = 'vending' AND target_id = ?").bind(id).run();
  return ok(c);
});
api.delete('/vending/:id', (c) => deleteVotable(c, 'vending'));

api.post('/wishlist', async (c) => {
  const user = requireLevel(c, 'resident');
  const body = await readBody(c);
  const row = await c.env.DB.prepare('INSERT INTO wishlist (machine, name, created_at) VALUES (?, ?, ?) RETURNING id')
    .bind(oneOf(body, 'machine', MACHINES), str(body, 'name', 80), nowIso()).first<{ id: number }>();
  if (row) await castVote(c.env.DB, 'wishlist', row.id, user.id).run();
  return ok(c);
});
api.delete('/wishlist/:id', (c) => deleteVotable(c, 'wishlist'));

// ---- Resident posts: only the author or an HRep can change them ----

const OWNER_ONLY = 'Only the person who posted this or an HRep can change it';

api.post('/lost-found', async (c) => {
  const user = requireLevel(c, 'resident');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO lost_found (user_id, type, item, location, details, contact, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(user.id, oneOf(body, 'type', LOST_FOUND_TYPES), str(body, 'item', 100), str(body, 'location', 60), str(body, 'details', 1000, true), str(body, 'contact', 60), nowIso()).run();
  return ok(c);
});
api.patch('/lost-found/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  const resolved = Number(bool(await readBody(c), 'resolved'));
  await mustChange(c.env.DB.prepare('UPDATE lost_found SET resolved = ? WHERE id = ? AND (user_id = ? OR ?)').bind(resolved, idParam(c), user.id, Number(user.hrep)), OWNER_ONLY);
  return ok(c);
});
api.delete('/lost-found/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  await mustChange(c.env.DB.prepare('DELETE FROM lost_found WHERE id = ? AND (user_id = ? OR ?)').bind(idParam(c), user.id, Number(user.hrep)), OWNER_ONLY);
  return ok(c);
});

api.post('/exchange', async (c) => {
  const user = requireLevel(c, 'resident');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO exchange (user_id, type, title, price, details, room, contact, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(user.id, oneOf(body, 'type', EXCHANGE_TYPES), str(body, 'title', 100), str(body, 'price', 60, true), str(body, 'details', 1000, true),
      str(body, 'room', 20), str(body, 'contact', 60), nowIso()).run();
  return ok(c);
});
api.patch('/exchange/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  const closed = Number(bool(await readBody(c), 'closed'));
  await mustChange(c.env.DB.prepare('UPDATE exchange SET closed = ? WHERE id = ? AND (user_id = ? OR ?)').bind(closed, idParam(c), user.id, Number(user.hrep)), OWNER_ONLY);
  return ok(c);
});
api.delete('/exchange/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  await mustChange(c.env.DB.prepare('DELETE FROM exchange WHERE id = ? AND (user_id = ? OR ?)').bind(idParam(c), user.id, Number(user.hrep)), OWNER_ONLY);
  return ok(c);
});

// ---- Sports gear and the cycle air pump ----

api.post('/reps', async (c) => {
  requireLevel(c, 'hsr');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO reps (name, room, phone, focus) VALUES (?, ?, ?, ?)')
    .bind(str(body, 'name', 80), str(body, 'room', 20), str(body, 'phone', 30), str(body, 'focus', 80, true)).run();
  return ok(c);
});
api.delete('/reps/:id', (c) => { requireLevel(c, 'hsr'); return deleteRow(c, 'reps'); });

api.post('/gear', async (c) => {
  requireLevel(c, 'hsr');
  const body = await readBody(c);
  await c.env.DB.prepare('INSERT INTO gear (sport, name, total_qty, storage_room, condition) VALUES (?, ?, ?, ?, ?)')
    .bind(oneOf(body, 'sport', SPORTS), str(body, 'name', 100), int(body, 'totalQty', 1, 500), str(body, 'storageRoom', 60, true), oneOf(body, 'condition', GEAR_CONDITIONS)).run();
  return ok(c);
});
api.patch('/gear/:id', async (c) => {
  const user = requireLevel(c, 'resident');
  const condition = oneOf(await readBody(c), 'condition', GEAR_CONDITIONS);
  // Anyone can report damage; only a rep can say it's fixed.
  if (condition !== 'Needs Repair' && !user.hsr) fail(403, 'Only HSRs and HReps can clear a damage flag');
  await mustChange(c.env.DB.prepare('UPDATE gear SET condition = ? WHERE id = ?').bind(condition, idParam(c)));
  return ok(c);
});
api.delete('/gear/:id', async (c) => {
  requireLevel(c, 'hsr');
  const id = idParam(c);
  const out = await c.env.DB.prepare('SELECT 1 FROM loans WHERE gear_id = ? AND returned_at IS NULL').bind(id).first();
  if (out) fail(409, 'Some of this gear is still issued. Mark it returned first.');
  return deleteRow(c, 'gear');
});

/** Residents borrow as themselves. Reps can log a loan for someone else. */
async function borrower(c: Ctx, user: User) {
  const body = await readBody(c);
  const self = { name: user.name, room: user.room ?? '' };
  if (!user.hsr) return self;
  const name = str(body, 'name', 80, true) || self.name;
  const room = str(body, 'room', 20, true) || self.room;
  return room ? { name, room } : fail(400, 'room is required');
}

api.post('/gear/:id/loans', async (c) => {
  const user = requireLevel(c, 'resident');
  const { name, room } = await borrower(c, user);
  // The stock check is inside the insert, so the last racket can't be issued twice.
  await mustChange(c.env.DB.prepare(
    `INSERT INTO loans (gear_id, item, user_id, name, room, issued_at)
     SELECT g.id, g.name, ?, ?, ?, ? FROM gear g
      WHERE g.id = ? AND g.total_qty > (SELECT COUNT(*) FROM loans l WHERE l.gear_id = g.id AND l.returned_at IS NULL)`,
  ).bind(user.id, name, room, nowIso(), idParam(c)), 'None left to borrow');
  return ok(c);
});
api.post('/pump/loans', async (c) => {
  const user = requireLevel(c, 'resident');
  const { name, room } = await borrower(c, user);
  await mustChange(c.env.DB.prepare(
    `INSERT INTO loans (gear_id, item, user_id, name, room, issued_at)
     SELECT NULL, 'Cycle air pump', ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM loans WHERE gear_id IS NULL AND returned_at IS NULL)`,
  ).bind(user.id, name, room, nowIso()), 'Someone already has the air pump');
  return ok(c);
});
api.post('/loans/:id/return', async (c) => {
  const user = requireLevel(c, 'resident');
  await mustChange(c.env.DB.prepare('UPDATE loans SET returned_at = ? WHERE id = ? AND returned_at IS NULL AND (user_id = ? OR ?)')
    .bind(nowIso(), idParam(c), user.id, Number(user.hsr)), 'Only the borrower or a rep can mark this returned');
  return ok(c);
});

// ---- HRep settings ----

api.put('/fumigation', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  const value: Fumigation = { nextAt: date(body, 'nextAt'), lastAt: date(body, 'lastAt'), note: str(body, 'note', 300, true) };
  await saveSetting(c.env.DB, 'fumigation', JSON.stringify(value)).run();
  return ok(c);
});
api.put('/navmi', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  const value: Navmi = { goal: int(body, 'goal', 0, 10_000_000), raised: int(body, 'raised', 0, 10_000_000), note: str(body, 'note', 500, true) };
  await saveSetting(c.env.DB, 'navmi', JSON.stringify(value)).run();
  return ok(c);
});

function emails(body: Record<string, unknown>, key: string): string[] {
  const list = str(body, key, 2000, true).toLowerCase().split(/[\s,]+/).filter(Boolean);
  const bad = list.find((e) => !/^[^@\s]+@pilani\.bits-pilani\.ac\.in$/.test(e));
  return bad ? fail(400, `${bad} is not a @pilani.bits-pilani.ac.in address`) : [...new Set(list)];
}

api.put('/access', async (c) => {
  requireLevel(c, 'hrep');
  const body = await readBody(c);
  const joinCode = str(body, 'joinCode', 40);
  if (joinCode.length < 6) fail(400, 'Join code must be at least 6 characters');
  const db = c.env.DB;
  const role = (name: string, list: string[]) => list.map((e) => db.prepare('INSERT INTO roles (email, role) VALUES (?, ?)').bind(e, name));
  await db.batch([
    saveSetting(db, 'join_code', joinCode),
    saveSetting(db, 'residents_only', bool(body, 'residentsOnly') ? '1' : '0'),
    db.prepare('DELETE FROM roles'),
    ...role('hrep', emails(body, 'hrepEmails')),
    ...role('hsr', emails(body, 'hsrEmails')),
  ]);
  return ok(c);
});

api.get('/export', async (c) => {
  const user = requireLevel(c, 'hrep');
  const ledger = await readLedger(c.env, user);
  c.header('Content-Disposition', `attachment; filename="ram-bhawan-ledger-${nowIso().slice(0, 10)}.json"`);
  c.header('Cache-Control', 'no-store');
  return c.body(JSON.stringify(ledger, null, 2), 200, { 'Content-Type': 'application/json' });
});

// ---- Uploaded floor plans ----

const mapSlot = (c: Ctx) => MAP_SLOTS.find((s) => s === c.req.param('slot')) ?? fail(404, 'Not found');

api.get('/maps/:slot', async (c) => {
  const image = await c.env.DB.prepare('SELECT image FROM maps WHERE slot = ?').bind(mapSlot(c)).first<ArrayBuffer | number[]>('image');
  if (!image) return fail(404, 'Not found');
  // The page adds ?v=<upload time>, so a new upload gets a new URL.
  return c.body(new Uint8Array(image).buffer, 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=31536000, immutable' });
});
api.put('/maps/:slot', async (c) => {
  requireLevel(c, 'hrep');
  const slot = mapSlot(c);
  if (Number(c.req.header('content-length') ?? Infinity) > MAX_MAP_BYTES) fail(413, 'That image is too large');
  const image = await c.req.arrayBuffer();
  const [a, b, d] = new Uint8Array(image);
  if (image.byteLength > MAX_MAP_BYTES) fail(413, 'That image is too large');
  if (a !== 0xff || b !== 0xd8 || d !== 0xff) fail(400, 'Expected a JPEG image');
  await c.env.DB.prepare('INSERT INTO maps (slot, image, updated_at) VALUES (?, ?, ?) ON CONFLICT (slot) DO UPDATE SET image = excluded.image, updated_at = excluded.updated_at')
    .bind(slot, image, nowIso()).run();
  return ok(c);
});
api.delete('/maps/:slot', async (c) => {
  requireLevel(c, 'hrep');
  await c.env.DB.prepare('DELETE FROM maps WHERE slot = ?').bind(mapSlot(c)).run();
  return ok(c);
});
