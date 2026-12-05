export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { botToken, normalizeChatId, telegramGetUpdates } from "@/lib/telegram";
import { hasDb, initDb, sql } from "@/lib/db";
import { detectConfigLink } from "@/lib/accounts";

// GET /api/canal — lit les nouveaux messages de toutes les sources
// activées (getUpdates) et renvoie les messages stockés, plus récents
// d'abord. Telegram ne rend que les nouveaux messages (~24 h) : les
// anciens ne sont pas récupérables. Sans base de données, seuls les
// messages fraîchement lus sont renvoyés (le navigateur les garde
// ensuite dans son localStorage).
export async function GET(req: NextRequest) {
  const token = botToken();
  if (!token) {
    return NextResponse.json({ ok: false, configured: false, error: "TELEGRAM_BOT_TOKEN n'est pas défini.", messages: [], total: 0, fetched: 0 });
  }
  const sourcesParam = req.nextUrl.searchParams.get("sources");
  const extraSources: { id: string; name: string; chatId: string }[] = sourcesParam ? JSON.parse(sourcesParam) : [];
  let stored: any[] = [];
  let offset: number | undefined;
  let fetched = 0;
  if (hasDb) {
    try {
      await initDb();
      const q = await sql`SELECT MAX(update_id) AS m FROM channel_messages`;
      offset = q.rows[0]?.m ? Number(q.rows[0].m) + 1 : undefined;
    } catch { /* on continue sans offset */ }
  }
  const upd = await telegramGetUpdates(token, offset);
  const fresh: any[] = [];
  if (upd?.ok && Array.isArray(upd.result)) {
    for (const u of upd.result) {
      const post = u.channel_post || u.message;
      if (!post) continue;
      const chatId = String(post.chat?.id || "");
      const allSources = [
        { id: "default", name: process.env.TELEGRAM_CHANNEL_NAME || "MesconfigsKad", chatId: normalizeChatId(process.env.TELEGRAM_CHAT_ID || "") },
        ...extraSources,
      ];
      const src = allSources.find((s) => normalizeChatId(s.chatId) === chatId) || allSources[0];
      const text = post.text || post.caption || "";
      const msg = {
        updateId: u.update_id, messageId: post.message_id,
        sourceId: src.id, sourceName: src.name, chatTitle: post.chat?.title || src.name,
        text, configLink: detectConfigLink(text), date: (post.date || 0) * 1000,
        read: false, archived: false,
      };
      fresh.push(msg);
      if (hasDb) {
        try {
          await sql`INSERT INTO channel_messages (update_id, message_id, source_id, source_name, chat_title, text, config_link, date)
            VALUES (${msg.updateId}, ${msg.messageId}, ${msg.sourceId}, ${msg.sourceName}, ${msg.chatTitle}, ${msg.text}, ${msg.configLink}, ${msg.date})
            ON CONFLICT (update_id) DO NOTHING`;
        } catch { /* doublon ignoré */ }
      }
    }
    fetched = fresh.length;
  }
  if (hasDb) {
    try {
      const q = await sql`SELECT id, update_id AS "updateId", message_id AS "messageId", source_id AS "sourceId", source_name AS "sourceName", chat_title AS "chatTitle", text, config_link AS "configLink", date, read, archived FROM channel_messages ORDER BY date DESC LIMIT 500`;
      stored = q.rows.map((r: any) => ({ ...r, id: Number(r.id), date: Number(r.date) }));
    } catch { stored = fresh; }
  } else {
    stored = fresh;
  }
  return NextResponse.json({ ok: true, configured: true, messages: stored, total: stored.length, fetched });
}

// POST /api/canal { action: "delete" | "deleteAll" | "markRead", id?, ids? }
// Supprime uniquement la copie stockée dans l'appli, jamais le message
// dans Telegram. Sans base, la suppression est faite par le navigateur.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (!hasDb) return NextResponse.json({ ok: true, deleted: 0, note: "Sans base de données, la suppression est faite dans le navigateur." });
  await initDb();
  if (body.action === "deleteAll") {
    const r = await sql`DELETE FROM channel_messages`;
    return NextResponse.json({ ok: true, deleted: r.rowCount ?? 0 });
  }
  if (body.action === "delete" && Array.isArray(body.ids)) {
    let n = 0;
    for (const id of body.ids) { const r = await sql`DELETE FROM channel_messages WHERE id = ${Number(id)}`; n += r.rowCount ?? 0; }
    return NextResponse.json({ ok: true, deleted: n });
  }
  if (body.action === "markRead" && body.id) {
    await sql`UPDATE channel_messages SET read = TRUE WHERE id = ${Number(body.id)}`;
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ ok: false, error: "Action inconnue." }, { status: 400 });
}
