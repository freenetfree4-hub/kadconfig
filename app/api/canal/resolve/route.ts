export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { botToken, normalizeChatId, telegramGetChat, telegramGetChatMember, telegramGetMe } from "@/lib/telegram";

// POST /api/canal/resolve { input }
// Trouve l'identifiant d'une chaîne toute seule à partir d'un lien
// t.me/..., d'un @ ou d'un identifiant numérique, en appelant getChat
// avec le jeton du bot. Le jeton n'est jamais affiché ni renvoyé.
// Ne poste aucun message. Pour une chaîne privée, getChat avec @ ne
// marche pas : l'erreur renvoie vers la saisie manuelle (-100...).
function parseInput(raw: string): { username?: string; chatId?: string; error?: string } {
  const v = (raw || "").trim();
  if (!v) return { error: "Colle le lien ou le @ de la chaîne." };
  if (/t\.me\/\+|t\.me\/joinchat/i.test(v)) {
    return { error: "Lien d'invitation privé : getChat ne peut pas le résoudre. Saisis l'identifiant -100... à la main." };
  }
  const m = v.match(/^(?:https?:\/\/)?(?:www\.)?t\.me\/([A-Za-z0-9_]{5,32})/i);
  if (m) return { username: m[1] };
  if (v.startsWith("@")) {
    const u = v.slice(1).trim();
    if (/^[A-Za-z0-9_]{5,32}$/.test(u)) return { username: u };
    return { error: "Ce @ n'est pas valide." };
  }
  if (/^-?\d+$/.test(v)) return { chatId: normalizeChatId(v) };
  if (/^[A-Za-z0-9_]{5,32}$/.test(v)) return { username: v };
  return { error: "Lien ou @ non reconnu : colle un lien t.me/... ou un @." };
}

export async function POST(req: NextRequest) {
  const token = botToken();
  if (!token) return NextResponse.json({ ok: false, error: "Le jeton du bot n'est pas configuré côté serveur (TELEGRAM_BOT_TOKEN). Le test est impossible pour l'instant." }, { status: 500 });
  const { input } = await req.json().catch(() => ({}));
  const parsed = parseInput(input || "");
  if (parsed.error) return NextResponse.json({ ok: false, error: parsed.error }, { status: 400 });
  const chatRef = parsed.username ? `@${parsed.username}` : parsed.chatId!;
  const chat = await telegramGetChat(token, chatRef);
  if (!chat?.ok) {
    return NextResponse.json({ ok: false, error: `Chaîne introuvable : ${chat?.description || "vérifie le lien ou le @."} Pour une chaîne privée, saisis l'identifiant -100... à la main.` });
  }
  const me = await telegramGetMe(token);
  const member = me?.result?.id
    ? await telegramGetChatMember(token, String(chat.result?.id), me.result.id)
    : null;
  const status = member?.result?.status;
  const isMember = member?.ok && ["creator", "administrator", "member"].includes(status || "");
  return NextResponse.json({
    ok: true,
    chat: { id: chat.result?.id, title: chat.result?.title, type: chat.result?.type, username: chat.result?.username || null },
    botIsMember: isMember, botStatus: status || null,
    message: isMember
      ? `Le bot est bien ${status === "administrator" ? "administrateur" : "membre"} de « ${chat.result?.title} ».`
      : "Le bot n'apparaît pas comme membre de cet échange : ajoute @kad777bot dedans (administrateur dans un canal ; membre ou administrateur dans un groupe), puis reteste.",
  });
}
