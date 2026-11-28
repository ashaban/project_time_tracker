CREATE TABLE IF NOT EXISTS projects (
  id       TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  seq      BIGSERIAL,
  name     TEXT NOT NULL UNIQUE,
  date     TIMESTAMPTZ NOT NULL,
  code     TEXT NOT NULL,
  status   TEXT,
  category TEXT NOT NULL DEFAULT 'side'
);

-- Upgrade path for databases created before the category column existed
ALTER TABLE projects ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'side';

CREATE TABLE IF NOT EXISTS hours (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  seq        BIGSERIAL,
  project_id TEXT NOT NULL REFERENCES projects(id),
  task       TEXT,
  time       TEXT NOT NULL,
  date       TIMESTAMPTZ NOT NULL,
  end_date   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS hours_date_idx ON hours(date);

-- One row per active tracking session, at most one per project
CREATE TABLE IF NOT EXISTS sessions (
  project_id TEXT PRIMARY KEY,
  time_data  JSONB NOT NULL
);

-- Upgrade path: move a single in-flight session out of the legacy
-- one-row-per-user progress table, then retire it.
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables
             WHERE table_schema = 'public' AND table_name = 'progress') THEN
    INSERT INTO sessions (project_id, time_data)
      SELECT time_data->>'project', time_data
      FROM progress
      WHERE COALESCE(time_data->>'project', '') <> ''
      ON CONFLICT (project_id) DO NOTHING;
    DROP TABLE progress;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS hours_project_id_idx ON hours(project_id);

-- Logins; managed with scripts/set-password.js
CREATE TABLE IF NOT EXISTS users (
  username      TEXT PRIMARY KEY,
  password_hash TEXT NOT NULL
);

-- Bumped on every write to a session; lets clients detect stale copies
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 0;
-- Sessions saved before versioning start at 1 (0 means "not created yet")
UPDATE sessions SET version = 1 WHERE version = 0;
