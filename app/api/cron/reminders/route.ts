export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { botToken, normalizeChatId, telegramSendMessage } from "@/lib/telegram";
import { hasDb, initDb, sql } from "@/lib/db";

// GET /api/cron/reminders — appelé tous les jours à 09:24 par le cron
// Vercel (voir vercel.json). Envoie un rappel 3 jours avant l'expiration
// puis un dernier rappel la veille, un seul de chaque par compte, et
// ignore les comptes archivés. Nécessite la base de données (les
// comptes y sont lus) et TELEGRAM_BOT_TOKEN.
export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization");
  if (process.env.CRON_SECRET && auth !== `Bearer ${process.env.CRON_SECRET}` && !req.headers.get("x-vercel-cron")) {
    return NextResponse.json({ ok: false, error: "Non autorisé." }, { status: 401 });
  }
  if (!hasDb) return NextResponse.json({ ok: false, error: "Base de données absente : les rappels ont besoin de Vercel Postgres." });
  const token = botToken();
  if (!token) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN absent." });
  await initDb();
  const chatId = normalizeChatId(process.env.TELEGRAM_CHAT_ID || "");
  // Réglages des rappels : « Ne pas déranger » et heure choisie (heure
  // d'Alger). Le cron tourne toutes les heures (vercel.json) et n'envoie
  // que pendant l'heure choisie. Si « Ne pas déranger » est activé, aucun
  // rappel n'est envoyé (le rappel du jour est simplement sauté).
  const prefRows: any = await sql`SELECT dnd, reminder_hour FROM telegram_settings WHERE id = 1`;
  if (prefRows.rows[0]?.dnd === true) {
    return NextResponse.json({ ok: true, dnd: true, checked: 0, due3: 0, due1: 0, sent: 0 });
  }
  const reminderHour = prefRows.rows[0]?.reminder_hour == null ? 9 : Number(prefRows.rows[0].reminder_hour);
  const algiersHour = Number(new Date().toLocaleString("en-US", { timeZone: "Africa/Algiers", hour: "numeric", hourCycle: "h23" }));
  if (algiersHour !== reminderHour) {
    return NextResponse.json({ ok: true, skipped: true, hour: algiersHour, reminderHour, checked: 0, due3: 0, due1: 0, sent: 0 });
  }
  const q = await sql`SELECT * FROM saved_accounts WHERE archived = FALSE AND remind IS DISTINCT FROM FALSE`;
  const rows = q.rows;
  let due3 = 0, due1 = 0, sent = 0;
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  for (const a of rows as any[]) {
    const left = Math.ceil((Number(a.expires_at) - now) / day);
    const label = `${a.provider} — ${a.protocol} (${a.server_host})`;
    if (left === 3 && !a.reminded3) {
      due3++;
      const r = await telegramSendMessage(token, chatId, `⏰ Rappel KadConfig : le compte ${label} expire dans 3 jours (${new Date(Number(a.expires_at)).toLocaleDateString("fr-FR")}). Pense à le renouveler.`);
      if (r?.ok) { sent++; await sql`UPDATE saved_accounts SET reminded3 = TRUE WHERE id = ${a.id}`; }
    } else if (left === 1 && !a.reminded1) {
      due1++;
      const r = await telegramSendMessage(token, chatId, `⏰ Dernier rappel KadConfig : le compte ${label} expire DEMAIN (${new Date(Number(a.expires_at)).toLocaleDateString("fr-FR")}). Renouvelle-le vite.`);
      if (r?.ok) { sent++; await sql`UPDATE saved_accounts SET reminded1 = TRUE WHERE id = ${a.id}`; }
    }
  }
  return NextResponse.json({ ok: true, checked: rows.length, due3, due1, sent });
}
