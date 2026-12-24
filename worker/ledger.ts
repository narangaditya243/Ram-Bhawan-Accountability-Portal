import type { Access, Ledger, Me } from '../shared/types';
import { emailList } from './auth';
import type { User } from './http';

type Row = Record<string, unknown>;

/** Turns SQLite's 0/1 into booleans for the named columns. */
function rows<T>(result: D1Result, ...flags: string[]): T[] {
  return (result.results as Row[]).map((row) => {
    const out = { ...row };
    for (const flag of flags) out[flag] = !!row[flag];
    return out as T;
  });
}

const votes = (kind: string, table: string) =>
  `(SELECT COUNT(*) FROM votes v WHERE v.kind = '${kind}' AND v.target_id = ${table}.id) AS votes,
   EXISTS (SELECT 1 FROM votes v WHERE v.kind = '${kind}' AND v.target_id = ${table}.id AND v.user_id = ?1) AS voted`;

export function publicUser({ email, name, room, hrep, hsr, resident }: User): Me {
  return { email, name, room, hrep, hsr, resident };
}

/** Everything the page shows, already trimmed to what this viewer may see. */
export async function readLedger(env: Env, user: User | null): Promise<Ledger> {
  const db = env.DB;
  const uid = user?.id ?? 0;
  const resident = !!user?.resident;
  const forUser = (sql: string) => db.prepare(sql).bind(uid);

  const [promises, complaints, twings, notices, vending, wishlist, gear, settings, maps, pump] = await db.batch([
    forUser(`SELECT id, category, text, status, note, proof_url AS proofUrl, updated_at AS updatedAt, ${votes('promise', 'promises')} FROM promises ORDER BY id`),
    forUser(`SELECT id, ticket_id AS ticketId, category, location, title, description, reporter, status, resolution_note AS resolutionNote,
                    created_at AS createdAt, ${votes('complaint', 'complaints')} FROM complaints ORDER BY id DESC`),
    db.prepare(`SELECT id, cleaner, morning_slot AS morningSlot, afternoon_slot AS afternoonSlot, last_cleaned_at AS lastCleanedAt,
                       supri_verified AS supriVerified, pvc_curtain AS pvcCurtain FROM twings ORDER BY CAST(substr(id, 3) AS INTEGER)`),
    db.prepare('SELECT id, category, title, body, created_at AS createdAt FROM notices ORDER BY id DESC'),
    forUser(`SELECT id, machine, name, price, status, ${votes('vending', 'vending')} FROM vending ORDER BY id`),
    forUser(`SELECT id, machine, name, ${votes('wishlist', 'wishlist')} FROM wishlist ORDER BY votes DESC, id`),
    db.prepare(`SELECT id, sport, name, total_qty AS totalQty, storage_room AS storageRoom, condition,
                       (SELECT COUNT(*) FROM loans l WHERE l.gear_id = gear.id AND l.returned_at IS NULL) AS issued FROM gear ORDER BY id DESC`),
    db.prepare('SELECT key, value FROM settings'),
    db.prepare('SELECT slot, updated_at AS updatedAt FROM maps'),
    db.prepare('SELECT 1 FROM loans WHERE gear_id IS NULL AND returned_at IS NULL'),
  ]);

  const setting = Object.fromEntries((settings.results as { key: string; value: string }[]).map((s) => [s.key, s.value]));
  const complaintRows = rows<Ledger['complaints'][number]>(complaints, 'voted');

  return {
    promises: rows(promises, 'voted'),
    complaints: resident ? complaintRows : complaintRows.map((c) => ({ ...c, reporter: '' })),
    twings: rows(twings, 'supriVerified'),
    notices: rows(notices),
    vending: rows(vending, 'voted'),
    wishlist: rows(wishlist, 'voted'),
    gear: rows(gear),
    fumigation: JSON.parse(setting.fumigation),
    navmi: JSON.parse(setting.navmi),
    pumpOut: pump.results.length > 0,
    maps: Object.fromEntries((maps.results as { slot: string; updatedAt: string }[]).map((m) => [m.slot, m.updatedAt])),
    private: resident ? await readPrivate(db, uid) : null,
    access: user?.hrep ? await readAccess(env, setting) : null,
  };
}

async function readPrivate(db: D1Database, uid: number): Promise<NonNullable<Ledger['private']>> {
  const [exchange, lostFound, contacts, reps, loans] = await db.batch([
    db.prepare(`SELECT id, type, title, price, details, room, contact, closed, created_at AS createdAt, user_id = ?1 AS mine FROM exchange ORDER BY id DESC`).bind(uid),
    db.prepare(`SELECT id, type, item, location, details, contact, resolved, created_at AS createdAt, user_id = ?1 AS mine FROM lost_found ORDER BY id DESC`).bind(uid),
    db.prepare('SELECT id, category, name, role, phone, location FROM contacts ORDER BY id'),
    db.prepare('SELECT id, name, room, phone, focus FROM reps ORDER BY id'),
    // Everything still out, plus recent returns for the log.
    db.prepare(`SELECT id, gear_id AS gearId, item, name, room, issued_at AS issuedAt, returned_at AS returnedAt, user_id = ?1 AS mine FROM loans
                 WHERE returned_at IS NULL OR id IN (SELECT id FROM loans ORDER BY id DESC LIMIT 30) ORDER BY id DESC`).bind(uid),
  ]);
  return {
    exchange: rows(exchange, 'closed', 'mine'),
    lostFound: rows(lostFound, 'resolved', 'mine'),
    contacts: rows(contacts),
    reps: rows(reps),
    loans: rows(loans, 'mine'),
  };
}

async function readAccess(env: Env, setting: Record<string, string>): Promise<Access> {
  const { results } = await env.DB.prepare('SELECT email, role FROM roles ORDER BY email').all<{ email: string; role: string }>();
  const emails = (role: string) => results.filter((r) => r.role === role).map((r) => r.email);
  return {
    joinCode: setting.join_code,
    residentsOnly: setting.residents_only === '1',
    hrepEmails: emails('hrep'),
    hsrEmails: emails('hsr'),
    permanentHreps: emailList(env.HREP_EMAILS),
  };
}
