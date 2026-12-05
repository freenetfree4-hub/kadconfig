// Base de données — Vercel Postgres (optionnel).
// Choix expliqué dans README.md : Vercel Postgres, gratuit au début,
// est la base la plus simple à ajouter sur Vercel (Storage > Postgres).
// Si POSTGRES_URL n'est pas défini, TOUTES les fonctions ci-dessous
// renvoient simplement "non disponible" et l'appli continue en mode
// local : les comptes, les espaces et les messages du Canal sont
// alors sauvegardés dans le navigateur (localStorage), sur un seul
// appareil. Les rappels d'expiration par cron ont besoin de la base.
//
// IMPORTANT : @vercel/postgres 0.10 est construit sur le pilote
// HTTP de Neon (@neondatabase/serverless) : il ne parle PAS le
// protocole Postgres TCP. Or la base créée dans Vercel est une
// base Prisma Postgres (db.prisma.io:5432), un vrai serveur
// Postgres TCP : @vercel/postgres lui renvoie
// "Unexpected server response: 404". On utilise donc le pilote
// classique `pg` (Pool TCP), qui parle bien à Prisma Postgres.
// Chaînes Prisma Postgres (vérifié par /api/db-diag) : toutes en
// postgres://, hôte db.prisma.io:5432, et DATABASE_URL_POOLED en
// pooled.db.prisma.io:5432 — on préfère la chaîne poolée, faite
// pour les fonctions serverless.
import { Pool } from "pg";

const connectionString =
  process.env.DATABASE_URL_POOLED ||
  process.env.POSTGRES_URL ||
  "";

export const hasDb = Boolean(connectionString);

// Pool unique, créé une seule fois. Délai de connexion de 5 s :
// sans lui, une base injoignable bloque la fonction 300 s.
let _pool: Pool | null = null;
function getPool(): Pool {
  if (!_pool) {
    _pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false },
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
    _pool.on("error", () => { /* une connexion cassée ne doit pas faire planter la fonction */ });
  }
  return _pool;
}

// Même signature que le `sql` de @vercel/postgres : gabarit
// `sql\`SELECT ... \${val} ...\`` -> requête paramétrée
// ($1, $2, ...) qui renvoie { rows }.
export const sql: any = async (strings: TemplateStringsArray, ...values: any[]) => {
  let text = "";
  for (let i = 0; i < strings.length; i++) {
    text += strings[i];
    if (i < values.length) text += `$${i + 1}`;
  }
  return getPool().query(text, values);
};

const TABLES: string[] = [
  `CREATE TABLE IF NOT EXISTS telegram_settings (
    id INT PRIMARY KEY DEFAULT 1,
    channel_name TEXT, chat_id TEXT, token_hash TEXT,
    site_token TEXT, pin_hash TEXT, updated_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS saved_accounts (
    id TEXT PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
    server_host TEXT, port INT, username TEXT, password TEXT,
    config TEXT, link TEXT, days INT, expires_at BIGINT,
    created_at BIGINT, favorite BOOLEAN DEFAULT FALSE,
    tested BOOLEAN DEFAULT FALSE, test_status TEXT DEFAULT '',
    tested_at BIGINT DEFAULT 0, note TEXT DEFAULT '',
    archived BOOLEAN DEFAULT FALSE, space_ids TEXT DEFAULT '[]',
    reminded3 BOOLEAN DEFAULT FALSE, reminded1 BOOLEAN DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS spaces (
    id TEXT PRIMARY KEY, name TEXT, created_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS channel_sources (
    id TEXT PRIMARY KEY, name TEXT, chat_id TEXT,
    is_default BOOLEAN DEFAULT FALSE, enabled BOOLEAN DEFAULT TRUE,
    created_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS channel_messages (
    id SERIAL PRIMARY KEY, update_id BIGINT UNIQUE, message_id BIGINT,
    source_id TEXT, source_name TEXT, chat_title TEXT,
    text TEXT, config_link TEXT, date BIGINT, read BOOLEAN DEFAULT FALSE,
    archived BOOLEAN DEFAULT FALSE
  )`,
  `CREATE TABLE IF NOT EXISTS send_history (
    id SERIAL PRIMARY KEY, account_label TEXT, destination TEXT,
    method TEXT, ok BOOLEAN, detail TEXT, sent_at BIGINT
  )`,
  `CREATE TABLE IF NOT EXISTS account_history (
    id SERIAL PRIMARY KEY, provider TEXT, protocol TEXT, country TEXT,
    server_host TEXT, created_at BIGINT, deleted_at BIGINT
  )`,
];

// La base Prisma ne répond parfois jamais (connexion bloquée) :
// sans délai maximum, la fonction Vercel attend 300 s puis coupe.
// On limite chaque requête à 5 s : en cas de blocage, l'erreur
// remonte vite et l'appelant peut utiliser son repli (par exemple
// les réglages renvoient les variables d'environnement).
export function withTimeout<T>(p: Promise<T>, ms = 5000): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_resolve, reject) =>
      setTimeout(() => reject(new Error("Base de donnees : delai depasse (5 s)")), ms)
    ),
  ]);
}

export async function initDb(): Promise<void> {
  if (!hasDb) return;
  // Une requête par table : une seule requête multi-instructions
  // n'est pas acceptée par le pilote.
  const pool = getPool();
  for (const stmt of TABLES) {
    await withTimeout(pool.query(stmt));
  }
  // Migration : « Ne pas déranger » (rappels Telegram) — la table existe
  // déjà en production, CREATE TABLE IF NOT EXISTS ne l'ajouterait pas.
  await withTimeout(pool.query("ALTER TABLE telegram_settings ADD COLUMN IF NOT EXISTS dnd BOOLEAN DEFAULT FALSE"));
  // Migration : heure du rappel réglable (heure d'Alger, 0-23).
  await withTimeout(pool.query("ALTER TABLE telegram_settings ADD COLUMN IF NOT EXISTS reminder_hour INT DEFAULT 9"));
  // Migration : rappel par compte (la liste personnalisée des rappels).
  await withTimeout(pool.query("ALTER TABLE saved_accounts ADD COLUMN IF NOT EXISTS remind BOOLEAN DEFAULT TRUE"));
}
