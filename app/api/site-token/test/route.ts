export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";

// POST /api/site-token/test  { token }
// Teste le jeton du site original (darkvpn.vercel.app), SANS le stocker
// et SANS jamais le renvoyer (ni en clair, ni masqué) : la réponse ne
// contient que le statut et un message, jamais le jeton lui-même.
//
// Comment le test marche (découvert le 5 décembre 2026, script officiel
// du propriétaire) : l'API du site original est
// https://darkvpn.vercel.app/api/* et elle exige le jeton dans l'en-tête
// X-Dark-Token. GET /api/ping avec un jeton valide répond 200
// {ok:true}. Sans jeton : 403 "Valid site origin or X-Dark-Token
// required". Avec un faux jeton : 403 "Invalid API token".
// Ce test est donc un VRAI test de validité.
const API_PING = "https://darkvpn.vercel.app/api/ping";

export async function POST(req: NextRequest) {
  let body: { token?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!token) {
    return NextResponse.json({ ok: false, status: "empty", message: "Aucun jeton saisi : colle le jeton du propriétaire dans le champ « Jeton du site original »." });
  }
  if (token.length < 10 || /\s/.test(token)) {
    return NextResponse.json({ ok: false, status: "invalid_format", message: "Format invalide : le jeton est trop court ou contient des espaces. Vérifie que tu as copié le jeton complet." });
  }
  // Vrai test : GET /api/ping avec le jeton en X-Dark-Token.
  // Délai 8 s. Le jeton n'est envoyé qu'au site original, jamais ailleurs.
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    let res: Response;
    try {
      res = await fetch(API_PING, {
        method: "GET",
        headers: { "X-Dark-Token": token },
        signal: ctrl.signal,
        redirect: "manual",
      });
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 200) {
      let data: { ok?: unknown } = {};
      try { data = await res.json(); } catch { data = {}; }
      if (data.ok === true) {
        return NextResponse.json({ ok: true, status: "valid", message: "✓ Jeton valide : le site original l'a accepté." });
      }
      return NextResponse.json({ ok: false, status: "unknown", message: "Le site original a répondu 200 mais sans confirmation : réessaie plus tard." });
    }
    if (res.status === 401 || res.status === 403) {
      let err = "";
      try { const d = await res.json(); err = typeof d?.error === "string" ? d.error : ""; } catch { err = ""; }
      if (/invalid api token/i.test(err)) {
        return NextResponse.json({ ok: false, status: "invalid", message: "✗ Jeton refusé par le site original (jeton invalide). Vérifie le jeton ou demande un nouveau jeton au propriétaire." });
      }
      return NextResponse.json({ ok: false, status: "invalid", message: "✗ Jeton refusé par le site original (accès non autorisé). Vérifie le jeton ou demande un nouveau jeton au propriétaire." });
    }
    return NextResponse.json({ ok: false, status: "unknown", message: `Impossible de vérifier pour l'instant : le site original a répondu avec le code ${res.status}. Réessaie plus tard.` });
  } catch (e) {
    const reason = e instanceof Error && e.name === "AbortError"
      ? "le site original n'a pas répondu en 8 secondes"
      : "le site original est injoignable pour le moment";
    return NextResponse.json({ ok: false, status: "unknown", message: `Impossible de vérifier pour l'instant : ${reason}. Vérifie ta connexion et réessaie plus tard.` });
  }
}
