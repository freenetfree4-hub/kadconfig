export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { hasDb, initDb, sql, withTimeout } from "@/lib/db";
import { maskToken } from "@/lib/telegram";

// Réglages Telegram côté serveur (canal + identifiant).
// Le TOKEN, lui, ne passe JAMAIS par ici : il vient uniquement de la
// variable d'environnement TELEGRAM_BOT_TOKEN sur Vercel.
//
// La base Prisma peut ne jamais répondre : on construit donc la
// réponse d'abord depuis les variables d'environnement, et on ne
// lit la base que pour affiner, avec un délai de 2 s maximum.
// Les réglages répondent donc en moins de ~2 s, même base en panne,
// et n'affichent jamais "Token non configuré" à tort.
export async function GET() {
  const envReply = {
    ok: true,
    channelName: process.env.TELEGRAM_CHANNEL_NAME || "MesconfigsKad",
    chatId: process.env.TELEGRAM_CHAT_ID || "",
    tokenConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
    tokenMasked: maskToken(process.env.TELEGRAM_BOT_TOKEN || ""),
  };
  if (!hasDb) {
    return NextResponse.json({ ...envReply, noDb: true });
  }
  try {
    const rows: any = await withTimeout(
      (async () => {
        await initDb();
        const q: any = await sql`SELECT channel_name, chat_id, dnd, reminder_hour FROM telegram_settings WHERE id = 1`;
        return q.rows;
      })(),
      2000
    );
    return NextResponse.json({
      ...envReply,
      channelName: rows[0]?.channel_name || envReply.channelName,
      chatId: rows[0]?.chat_id || envReply.chatId,
      dnd: rows[0]?.dnd === true,
      reminderHour: rows[0]?.reminder_hour == null ? 9 : Number(rows[0].reminder_hour),
    });
  } catch (e) {
    return NextResponse.json({
      ...envReply,
      dbError: String((e as Error)?.message || e),
    });
  }
}

export async function POST(req: NextRequest) {
  const { channelName, chatId, dnd, reminderHour } = await req.json().catch(() => ({}));
  const hour = Math.min(23, Math.max(0, Number(reminderHour ?? 9) || 9));
  if (!hasDb) return NextResponse.json({ ok: true, savedLocally: true, note: "Sans base de données, ces réglages sont gardés dans le navigateur." });
  try {
    await withTimeout(
      (async () => {
        await initDb();
        await sql`INSERT INTO telegram_settings (id, channel_name, chat_id, dnd, reminder_hour, updated_at)
          VALUES (1, ${channelName || ""}, ${chatId || ""}, ${dnd === true}, ${hour}, ${Date.now()})
          ON CONFLICT (id) DO UPDATE SET channel_name = EXCLUDED.channel_name, chat_id = EXCLUDED.chat_id, dnd = EXCLUDED.dnd, reminder_hour = EXCLUDED.reminder_hour, updated_at = EXCLUDED.updated_at`;
      })(),
      5000
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true, savedLocally: true, note: "Base injoignable : ces réglages sont gardés dans le navigateur." });
  }
}
