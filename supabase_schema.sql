CREATE TABLE IF NOT EXISTS catering_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','manager','staff')),
  email         TEXT UNIQUE,
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catering_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code       TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  description     TEXT,
  category_name   TEXT,
  emoji           TEXT,
  qty_available   INTEGER DEFAULT 0 CHECK (qty_available >= 0),
  qty_out         INTEGER DEFAULT 0 CHECK (qty_out >= 0),
  qty_damaged     INTEGER DEFAULT 0 CHECK (qty_damaged >= 0),
  qty_missing     INTEGER DEFAULT 0 CHECK (qty_missing >= 0),
  bin_code        TEXT,
  status          TEXT DEFAULT 'IN STORE',
  purchase_price  NUMERIC(12,2),
  last_scanned_at TIMESTAMPTZ,
  last_scanned_by TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catering_clients (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name    TEXT NOT NULL,
  contact_person TEXT,
  phone          TEXT,
  email          TEXT,
  address        TEXT,
  notes          TEXT,
  is_active      BOOLEAN DEFAULT TRUE,
  created_at     TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catering_movements (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_code         TEXT NOT NULL,
  item_name         TEXT,
  action            TEXT NOT NULL CHECK (action IN ('CHECK_OUT','CHECK_IN','ADJUST','DAMAGE','MISSING','FOUND')),
  qty               INTEGER NOT NULL CHECK (qty > 0),
  qty_damaged       INTEGER DEFAULT 0,
  qty_missing       INTEGER DEFAULT 0,
  client_name       TEXT,
  event_name        TEXT,
  event_date        DATE,
  return_date       DATE,
  driver_name       TEXT,
  vehicle_reg       TEXT,
  notes             TEXT,
  performed_by_name TEXT,
  performed_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS catering_notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type        TEXT NOT NULL CHECK (type IN ('OVERDUE','MISSING','LOW_STOCK','DAMAGED','INFO')),
  title       TEXT NOT NULL,
  message     TEXT,
  is_read     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ci_item_code ON catering_items(item_code);
CREATE INDEX IF NOT EXISTS idx_ci_status    ON catering_items(status);
CREATE INDEX IF NOT EXISTS idx_cm_item_code ON catering_movements(item_code);
CREATE INDEX IF NOT EXISTS idx_cm_action    ON catering_movements(action);

ALTER TABLE catering_users         ENABLE ROW LEVEL SECURITY;
ALTER TABLE catering_items         ENABLE ROW LEVEL SECURITY;
ALTER TABLE catering_clients       ENABLE ROW LEVEL SECURITY;
ALTER TABLE catering_movements     ENABLE ROW LEVEL SECURITY;
ALTER TABLE catering_notifications ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_users'         AND policyname='srole_users')  THEN CREATE POLICY srole_users         ON catering_users         FOR ALL USING (true); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_items'         AND policyname='srole_items')  THEN CREATE POLICY srole_items         ON catering_items         FOR ALL USING (true); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_clients'       AND policyname='srole_clients')THEN CREATE POLICY srole_clients       ON catering_clients       FOR ALL USING (true); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_movements'     AND policyname='srole_mov')    THEN CREATE POLICY srole_mov           ON catering_movements     FOR ALL USING (true); END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='catering_notifications' AND policyname='srole_notif')  THEN CREATE POLICY srole_notif         ON catering_notifications FOR ALL USING (true); END IF;
END $$;

SELECT 'Schema ready' AS result;
