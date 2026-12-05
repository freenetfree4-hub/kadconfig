export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { botToken, normalizeChatId, telegramGetChat, telegramGetChatMember, telegramGetMe } from "@/lib/telegram";

// POST /api/sources/test { chatId }
// Vérifie qu'une source existe et que le bot en est membre /
// administrateur, SANS poster de message.
export async function POST(req: NextRequest) {
  const token = botToken();
  if (!token) return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN n'est pas défini." }, { status: 500 });
  const { chatId } = await req.json().catch(() => ({}));
  const id = normalizeChatId(chatId || "");
  if (!id) return NextResponse.json({ ok: false, error: "Identifiant manquant." }, { status: 400 });
  const chat = await telegramGetChat(token, id);
  if (!chat?.ok) return NextResponse.json({ ok: false, error: `Canal / groupe introuvable : ${chat?.description || ""}` });
  const me = await telegramGetMe(token);
  const member = me?.result?.id
    ? await telegramGetChatMember(token, id, me.result.id)
    : null;
  const status = member?.result?.status;
  const isMember = member?.ok && ["creator", "administrator", "member"].includes(status || "");
  return NextResponse.json({
    ok: true,
    chat: { title: chat.result?.title, type: chat.result?.type, id: chat.result?.id },
    botIsMember: isMember, botStatus: status || null,
    message: isMember
      ? `Le bot est bien ${status === "administrator" ? "administrateur" : "membre"} de cette source : le serveur recevra ses nouveaux messages. Aucun message de test n'a été posté.`
      : "Le bot n'apparaît pas comme membre de cet échange : ajoute @kad777bot dedans (administrateur dans un canal ; membre ou administrateur dans un groupe), puis reteste.",
  });
}
