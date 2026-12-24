CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  room TEXT,                    -- set once the resident passes the join-code check
  created_at TEXT NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,  -- SHA-256 of the cookie, so a database leak can't be replayed
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions(expires_at);
CREATE TABLE roles (
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('hrep', 'hsr')),
  PRIMARY KEY (email, role)
);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

-- One row per person per thing: this is what makes votes un-stuffable.
CREATE TABLE votes (
  kind TEXT NOT NULL CHECK (kind IN ('promise', 'complaint', 'vending', 'wishlist')),
  target_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (kind, target_id, user_id)
);

CREATE TABLE promises (
  id INTEGER PRIMARY KEY,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Not Started',
  note TEXT NOT NULL DEFAULT '',
  proof_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT
);
CREATE TABLE ticket_counters (year INTEGER PRIMARY KEY, n INTEGER NOT NULL);
CREATE TABLE complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ticket_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  category TEXT NOT NULL,
  location TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  reporter TEXT NOT NULL,       -- what the resident chose to show; empty means anonymous
  status TEXT NOT NULL DEFAULT 'Logged',
  resolution_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
CREATE TABLE twings (
  id TEXT PRIMARY KEY,
  cleaner TEXT NOT NULL DEFAULT '',
  morning_slot TEXT NOT NULL DEFAULT '',
  afternoon_slot TEXT NOT NULL DEFAULT '',
  last_cleaned_at TEXT,
  supri_verified INTEGER NOT NULL DEFAULT 0,
  pvc_curtain TEXT NOT NULL DEFAULT 'Pending'
);
CREATE TABLE notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE vending (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine TEXT NOT NULL, name TEXT NOT NULL, price TEXT NOT NULL, status TEXT NOT NULL
);
CREATE TABLE wishlist (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE lost_found (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL, item TEXT NOT NULL, location TEXT NOT NULL, details TEXT NOT NULL, contact TEXT NOT NULL,
  resolved INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE exchange (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL, title TEXT NOT NULL, price TEXT NOT NULL, details TEXT NOT NULL, room TEXT NOT NULL, contact TEXT NOT NULL,
  closed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
);
CREATE TABLE contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL, phone TEXT NOT NULL, location TEXT NOT NULL
);
CREATE TABLE reps (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, room TEXT NOT NULL, phone TEXT NOT NULL, focus TEXT NOT NULL
);
CREATE TABLE gear (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sport TEXT NOT NULL, name TEXT NOT NULL, total_qty INTEGER NOT NULL, storage_room TEXT NOT NULL, condition TEXT NOT NULL
);
-- Loans keep the item name so the log survives the gear being deleted. gear_id NULL is the cycle air pump.
CREATE TABLE loans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gear_id INTEGER, item TEXT NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL, room TEXT NOT NULL, issued_at TEXT NOT NULL, returned_at TEXT
);
CREATE INDEX loans_open ON loans(gear_id) WHERE returned_at IS NULL;
CREATE TABLE maps (slot TEXT PRIMARY KEY, image BLOB NOT NULL, updated_at TEXT NOT NULL);

-- The old join code is in this public repo's history, so start from a random one. HReps can see and change it.
INSERT INTO settings (key, value) VALUES
  ('join_code', 'RM-' || hex(randomblob(4))),
  ('residents_only', '0'),
  ('fumigation', '{"nextAt":null,"lastAt":null,"note":""}'),
  ('navmi', '{"goal":0,"raised":0,"note":""}');

INSERT INTO twings (id) VALUES ('T-1'),('T-2'),('T-3'),('T-4'),('T-5'),('T-6'),('T-7'),('T-8'),('T-9'),('T-10'),('T-11'),('T-12');

-- RM_Manifesto_ATREY_RAJ_SINGH.pdf, word for word
INSERT INTO promises (id, category, text) VALUES
  (1, 'Common Room Facilities', 'Weekly sanitation of the Common room.'),
  (2, 'Common Room Facilities', 'Installation of TV in Common room.'),
  (3, 'Common Room Facilities', 'Addition of automatic refresheners to avoid odour.'),
  (4, 'Washroom Maintenance', 'Addition of Notice board in washrooms for regular cleaning and inspection by the Supervisor.'),
  (5, 'Washroom Maintenance', 'Addition of in-bowl fresheners in all toilets to maintain hygiene and prevent bad odor.'),
  (6, 'Washroom Maintenance', 'Regular maintenance of hostel septic tank to prevent clogging.'),
  (7, 'Washroom Maintenance', 'Addition of PVC strip curtains to prevent pigeons from entering washrooms.'),
  (8, 'Hostel Infrastructure', 'Replacement of Wooden Almirahs in double rooms to full sized Metal Almirahs.'),
  (9, 'Hostel Infrastructure', 'Installation of full-body mirror at hostel gate.'),
  (10, 'Hostel Infrastructure', 'Addition of more bug-zappers and repair existing ones.'),
  (11, 'Hostel Infrastructure', 'Improving Wi-Fi connectivity in hostel.'),
  (12, 'Hostel Infrastructure', 'Improve lighting in corner and back wings.'),
  (13, 'Hostel Infrastructure', 'Bug-repellent plants in QT for an environmentally friendly way of reducing bugs.'),
  (14, 'Hostel Infrastructure', 'Installation double-sided whiteboards and pin boards in all rooms.'),
  (15, 'Hostel Infrastructure', 'Closed laundromat shelves for safe keeping of student''s clothes against dogs.'),
  (16, 'Hostel Infrastructure', 'Insulation of water tanks for a constant temperature of water.'),
  (17, 'Hostel Infrastructure', 'First Aid boxes to be provided in chowki''s room in case of an emergency.'),
  (18, 'Initiatives', 'Installation of coffee vending machine in front of the chowki room.'),
  (19, 'Initiatives', 'QR code for complaints, with outcomes accessible to all hostel residents.'),
  (20, 'Initiatives', 'Communal Air Pump for Cycles.'),
  (21, 'Initiatives', 'Ram Navmi celebration through crowdfunding.'),
  (22, 'Initiatives', 'Promoting Intra-Bhawan competitions, including hackathons and Gaming tournaments in collaboration with Gaming club by bringing ps5 to the common room for a week.'),
  (23, 'Initiatives', 'Reviving the spirit of Intra-hostel Sports tournament through Ram Premier League.');
