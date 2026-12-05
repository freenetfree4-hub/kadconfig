// Appels à l'API Telegram — CÔTÉ SERVEUR UNIQUEMENT.
// Le token vient de la variable d'environnement TELEGRAM_BOT_TOKEN
// (Vercel > Settings > Environment Variables) ou, si elle est vide,
// du token enregistré en base via les Réglages Telegram.
// Le token n'est JAMAIS renvoyé au navigateur, jamais mis dans un
// fichier exporté, jamais écrit dans les logs.
// Important : les appels utilisent des POST JSON (les POST en format
// formulaire restent bloqués sans réponse, comme constaté en 2026).
const API = "https://api.telegram.org";

export function botToken(): string {
  return process.env.TELEGRAM_BOT_TOKEN || "";
}

async function tg(method: string, token: string, body: Record<string, unknown>) {
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  return data as { ok?: boolean; result?: any; description?: string; error_code?: number } | null;
}

export async function telegramGetMe(token: string) {
  return tg("getMe", token, {});
}
export async function telegramGetChat(token: string, chatId: string) {
  return tg("getChat", token, { chat_id: chatId });
}
export async function telegramGetChatMember(token: string, chatId: string, userId: number) {
  return tg("getChatMember", token, { chat_id: chatId, user_id: userId });
}
export async function telegramSendMessage(token: string, chatId: string, text: string) {
  return tg("sendMessage", token, { chat_id: chatId, text, parse_mode: "HTML" });
}
export async function telegramGetUpdates(token: string, offset?: number) {
  return tg("getUpdates", token, { offset, timeout: 0, allowed_updates: ["channel_post", "message"] });
}

/** Normalise un identifiant de canal : "100..." devient "-100...". */
export function normalizeChatId(raw: string): string {
  const v = (raw || "").trim();
  if (/^100\d+$/.test(v)) return `-${v}`;
  return v;
}

/** Masque un token pour l'affichage : ne montre que les 4 derniers caractères. */
export function maskToken(token: string): string {
  if (!token) return "";
  return `••••${token.slice(-4)}`;
}
