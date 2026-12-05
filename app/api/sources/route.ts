export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { hasDb, initDb, sql } from "@/lib/db";
import { normalizeChatId } from "@/lib/telegram";

// Sources du Canal — stockées en base (Vercel Postgres).
// MesconfigsKad est la source par défaut, créée automatiquement et
// non supprimable. Sans base, les sources vivent dans le navigateur.
export async function GET() {
  const def = {
    id: "default", name: process.env.TELEGRAM_CHANNEL_NAME || "MesconfigsKad",
    chatId: normalizeChatId(process.env.TELEGRAM_CHAT_ID || ""),
    isDefault: true, enabled: true, createdAt: Date.now(),
  };
  if (!hasDb) return NextResponse.json({ ok: true, sources: [def], noDb: true });
  await initDb();
  await sql`INSERT INTO channel_sources (id, name, chat_id, is_default, enabled, created_at)
    VALUES ('default', ${def.name}, ${def.chatId}, TRUE, TRUE, ${Date.now()})
    ON CONFLICT (id) DO NOTHING`;
  const q = await sql`SELECT id, name, chat_id AS "chatId", is_default AS "isDefault", enabled, created_at AS "createdAt" FROM channel_sources ORDER BY created_at`;
  const rows = q.rows;
  return NextResponse.json({ ok: true, sources: rows });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (!hasDb) return NextResponse.json({ ok: false, error: "La base de données est nécessaire pour enregistrer une source." }, { status: 400 });
  await initDb();
  if (body.action === "delete" && body.id && body.id !== "default") {
    await sql`DELETE FROM channel_sources WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }
  if (body.action === "toggle" && body.id) {
    await sql`UPDATE channel_sources SET enabled = ${Boolean(body.enabled)} WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }
  if (body.action === "rename" && body.id && body.name) {
    await sql`UPDATE channel_sources SET name = ${body.name} WHERE id = ${body.id}`;
    return NextResponse.json({ ok: true });
  }
  if (body.name && body.chatId) {
    const id = `src-${Date.now().toString(36)}`;
    const chatId = normalizeChatId(body.chatId);
    const dup = (await sql`SELECT id FROM channel_sources WHERE chat_id = ${chatId}`).rows;
    if (dup.length) return NextResponse.json({ ok: false, error: "Cette source existe déjà." }, { status: 400 });
    await sql`INSERT INTO channel_sources (id, name, chat_id, is_default, enabled, created_at) VALUES (${id}, ${body.name}, ${chatId}, FALSE, TRUE, ${Date.now()})`;
    return NextResponse.json({ ok: true, id });
  }
  return NextResponse.json({ ok: false, error: "Nom et identifiant requis." }, { status: 400 });
}
