CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sites (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name       TEXT NOT NULL,
  domain     TEXT NOT NULL UNIQUE,
  api_key    TEXT NOT NULL UNIQUE DEFAULT uuid_generate_v4()::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS visitors (
  id          UUID PRIMARY KEY,
  site_id     UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  first_seen  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  country     TEXT,
  device_type TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id           UUID PRIMARY KEY,
  visitor_id   UUID NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  site_id      UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at     TIMESTAMPTZ,
  utm_source   TEXT,
  utm_medium   TEXT,
  utm_campaign TEXT,
  utm_content  TEXT,
  utm_term     TEXT,
  referrer     TEXT,
  landing_page TEXT,
  fbclid       TEXT,
  gclid        TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id           BIGSERIAL PRIMARY KEY,
  site_id      UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  visitor_id   UUID NOT NULL REFERENCES visitors(id) ON DELETE CASCADE,
  session_id   UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  event_type   TEXT NOT NULL,
  page_url     TEXT,
  element      TEXT,
  properties   JSONB NOT NULL DEFAULT '{}',
  occurred_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  derived_from BIGINT REFERENCES events(id)
);

CREATE INDEX IF NOT EXISTS idx_events_site_occurred ON events(site_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_events_session       ON events(session_id);
CREATE INDEX IF NOT EXISTS idx_events_type          ON events(site_id, event_type);

CREATE TABLE IF NOT EXISTS leads (
  id          BIGSERIAL PRIMARY KEY,
  site_id     UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  visitor_id  UUID NOT NULL REFERENCES visitors(id),
  session_id  UUID REFERENCES sessions(id),
  email       TEXT,
  phone       TEXT,
  name        TEXT,
  properties  JSONB NOT NULL DEFAULT '{}',
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversions (
  id           BIGSERIAL PRIMARY KEY,
  site_id      UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  visitor_id   UUID NOT NULL REFERENCES visitors(id),
  session_id   UUID REFERENCES sessions(id),
  event_id     BIGINT REFERENCES events(id),
  rule_id      UUID,
  value        NUMERIC(12,2),
  currency     TEXT DEFAULT 'BRL',
  converted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rules (
  id             UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  site_id        UUID NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  trigger_event  TEXT NOT NULL,
  conditions     JSONB NOT NULL DEFAULT '[]',
  action_type    TEXT NOT NULL,
  action_data    JSONB NOT NULL DEFAULT '{}',
  priority       INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rules_site_active ON rules(site_id, is_active);
