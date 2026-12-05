-- KadConfig — schéma de base (Vercel Postgres)
-- À exécuter une fois, après avoir créé la base dans Vercel :
-- Storage > Postgres > ".sql" ou via le tableau de bord.
-- Le code appelle aussi CREATE TABLE IF NOT EXISTS au premier usage.
CREATE TABLE IF NOT EXISTS telegram_settings (
  id INT PRIMARY KEY DEFAULT 1,
  channel_name TEXT, chat_id TEXT, token_hash TEXT,
  site_token TEXT, pin_hash TEXT, updated_at BIGINT
);
CREATE TABLE IF NOT EXISTS saved_accounts (
  id TEXT PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
  server_host TEXT, port INT, username TEXT, password TEXT,
  config TEXT, link TEXT, days INT, expires_at BIGINT,
  created_at BIGINT, favorite BOOLEAN DEFAULT FALSE,
  tested BOOLEAN DEFAULT FALSE, test_status TEXT DEFAULT '',
  tested_at BIGINT DEFAULT 0, note TEXT DEFAULT '',
  archived BOOLEAN DEFAULT FALSE, space_ids TEXT DEFAULT '[]',
  reminded3 BOOLEAN DEFAULT FALSE, reminded1 BOOLEAN DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS spaces (
  id TEXT PRIMARY KEY, name TEXT, created_at BIGINT
);
CREATE TABLE IF NOT EXISTS channel_sources (
  id TEXT PRIMARY KEY, name TEXT, chat_id TEXT,
  is_default BOOLEAN DEFAULT FALSE, enabled BOOLEAN DEFAULT TRUE,
  created_at BIGINT
);
CREATE TABLE IF NOT EXISTS channel_messages (
  id SERIAL PRIMARY KEY, update_id BIGINT UNIQUE, message_id BIGINT,
  source_id TEXT, source_name TEXT, chat_title TEXT,
  text TEXT, config_link TEXT, date BIGINT, read BOOLEAN DEFAULT FALSE,
  archived BOOLEAN DEFAULT FALSE
);
CREATE TABLE IF NOT EXISTS send_history (
  id SERIAL PRIMARY KEY, account_label TEXT, destination TEXT,
  method TEXT, ok BOOLEAN, detail TEXT, sent_at BIGINT
);
CREATE TABLE IF NOT EXISTS account_history (
  id SERIAL PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
  server_host TEXT, created_at BIGINT, deleted_at BIGINT
);
