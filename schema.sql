-- Ozvena D1 schema. Apply with: npx wrangler d1 execute ozvena --remote --file schema.sql

CREATE TABLE IF NOT EXISTS days (
  day TEXT PRIMARY KEY,           -- YYYY-MM-DD, Europe/Bratislava
  num INTEGER NOT NULL,           -- game number shown to players
  source TEXT,                    -- ai | mixed | fallback
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,            -- day-mode-idx
  day TEXT NOT NULL,
  mode TEXT NOT NULL,             -- stado | jaskyna | vlak
  idx INTEGER NOT NULL,
  prompt TEXT NOT NULL,
  category TEXT,
  unit TEXT,
  target INTEGER,                 -- vlak: target year
  tau REAL,                       -- vlak: tolerance
  treasure TEXT,                  -- jaskyna: hidden treasure answer
  source TEXT
);
CREATE INDEX IF NOT EXISTS idx_questions_day ON questions(day, mode);

-- Known answers for each question: seeds from the AI plus answers the AI accepted live.
CREATE TABLE IF NOT EXISTS answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  qid TEXT NOT NULL,
  canonical TEXT NOT NULL,
  norm TEXT NOT NULL,
  alts TEXT DEFAULT '[]',
  pop REAL DEFAULT 1,
  year INTEGER,
  tricky INTEGER DEFAULT 0,
  count INTEGER DEFAULT 0,
  source TEXT,
  UNIQUE (qid, norm)
);

-- Cache: what a given typed text (normalized) was judged as, so everyone gets the same verdict.
CREATE TABLE IF NOT EXISTS verdicts (
  qid TEXT NOT NULL,
  norm TEXT NOT NULL,
  answer_id INTEGER,              -- null = invalid
  PRIMARY KEY (qid, norm)
);

-- Players have no e-mail or login. secret_hash = SHA-256 of a random device secret.
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  secret_hash TEXT UNIQUE NOT NULL,
  nick TEXT NOT NULL,
  created_at INTEGER,
  last_day TEXT,
  streak INTEGER DEFAULT 0,
  best_streak INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS plays (
  player_id TEXT NOT NULL,
  qid TEXT NOT NULL,
  day TEXT NOT NULL,
  mode TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  answered_at INTEGER,
  raw TEXT,                       -- typed text, wiped after 30 days
  answer_id INTEGER,
  score INTEGER,
  result TEXT,                    -- JSON shown again on reload
  blurred INTEGER DEFAULT 0,      -- left the tab while the timer ran
  tries INTEGER DEFAULT 0,        -- rejected answers so far (max 3)
  paused_ms INTEGER DEFAULT 0,    -- clock stopped while the AI checked
  PRIMARY KEY (player_id, qid)
);
CREATE INDEX IF NOT EXISTS idx_plays_day ON plays(day, player_id);

CREATE TABLE IF NOT EXISTS leagues (
  id TEXT PRIMARY KEY,            -- invite code
  name TEXT NOT NULL,
  owner TEXT NOT NULL,
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS league_members (
  league_id TEXT NOT NULL,
  player_id TEXT NOT NULL,
  joined_at INTEGER,
  PRIMARY KEY (league_id, player_id)
);
CREATE INDEX IF NOT EXISTS idx_members_player ON league_members(player_id);

CREATE TABLE IF NOT EXISTS reports (
  qid TEXT NOT NULL,
  player_id TEXT NOT NULL,
  raw TEXT,
  created_at INTEGER,
  PRIMARY KEY (qid, player_id)
);

CREATE TABLE IF NOT EXISTS ai_usage (
  day TEXT PRIMARY KEY,           -- UTC day, matches the Workers AI free-tier reset
  neurons REAL DEFAULT 0,
  calls INTEGER DEFAULT 0
);

-- Abuse limits. key is a salted hash that changes every day; rows are deleted after 2 days.
CREATE TABLE IF NOT EXISTS limits (
  key TEXT PRIMARY KEY,
  day TEXT NOT NULL,
  n INTEGER DEFAULT 0
);
