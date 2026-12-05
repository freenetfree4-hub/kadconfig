export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { hasDb, initDb, sql } from "@/lib/db";

// POST /api/accounts/sync — l'application envoie la liste de ses comptes
// pour que le cron des rappels (tous les jours 09:24, /api/cron/reminders)
// puisse les lire dans saved_accounts.
// Champs du rappel SEULEMENT : id, fournisseur, protocole, pays, serveur,
// date d'expiration, archivé. Ni identifiant, ni mot de passe, ni lien de
// configuration — ils restent dans le navigateur et ne sont jamais envoyés.
// Upsert par id (plusieurs appareils peuvent synchroniser : leurs comptes
// ont des ids différents) ; les ids supprimés sur cet appareil sont effacés.
export async function POST(req: NextRequest) {
  if (!hasDb) return NextResponse.json({ ok: false, error: "Base de données absente." }, { status: 503 });
  let body: any = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "JSON invalide." }, { status: 400 });
  }
  const list = Array.isArray(body.accounts) ? body.accounts : [];
  const deletedIds = Array.isArray(body.deletedIds) ? body.deletedIds : [];
  await initDb();
  let upserted = 0;
  let deleted = 0;
  for (const a of list) {
    if (!a || typeof a.id !== "string" || !a.id) continue;
    const provider = String(a.provider || "").slice(0, 80);
    const protocol = String(a.protocol || "").slice(0, 80);
    const country = String(a.country || "").slice(0, 80);
    const serverHost = String(a.serverHost || "").slice(0, 120);
    const expiresAt = Number(a.expiresAt) || 0;
    const archived = a.archived === true;
    const remind = a.remind !== false;
    await sql`INSERT INTO saved_accounts (id, provider, protocol, country, server_host, expires_at, archived, remind, created_at)
      VALUES (${a.id}, ${provider}, ${protocol}, ${country}, ${serverHost}, ${expiresAt}, ${archived}, ${remind}, ${Date.now()})
      ON CONFLICT (id) DO UPDATE SET provider = EXCLUDED.provider, protocol = EXCLUDED.protocol, country = EXCLUDED.country, server_host = EXCLUDED.server_host, expires_at = EXCLUDED.expires_at, archived = EXCLUDED.archived, remind = EXCLUDED.remind`;
    upserted++;
  }
  for (const id of deletedIds) {
    if (typeof id !== "string" || !id) continue;
    await sql`DELETE FROM saved_accounts WHERE id = ${id}`;
    deleted++;
  }
  return NextResponse.json({ ok: true, upserted, deleted });
}
