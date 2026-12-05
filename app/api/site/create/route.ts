export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { callSiteApi, invalidTokenResponse, validSiteToken } from "@/lib/siteApi";

// POST /api/site/create { token, site, service, country, server, server_idx,
//   servers, username, password, sni_bug?, vk_slug? } -> crée un VRAI compte
// sur le site original et renvoie le résultat (détails + configurations).
// Le jeton n'est ni stocké, ni journalisé, ni renvoyé.
export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { body = {}; }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!validSiteToken(token)) return NextResponse.json({ ok: false, error: "invalid_token" });
  const { token: _t, ...payload } = body;
  if (typeof payload.site !== "string" || !payload.site
    || typeof payload.service !== "string" || !payload.service
    || typeof payload.country !== "string" || !payload.country
    || typeof payload.server !== "object" || payload.server === null) {
    return NextResponse.json({ ok: false, error: "missing_params" });
  }
  try {
    const { status, data } = await callSiteApi("/create", token, "POST", payload);
    if (status === 401 || status === 403) return NextResponse.json(invalidTokenResponse());
    if (!data) return NextResponse.json({ ok: false, error: "upstream" });
    // Le site renvoie ok:false + error sur les échecs (même en 200).
    return NextResponse.json({ ok: true, ...(data as object) });
  } catch {
    return NextResponse.json({ ok: false, error: "unreachable" });
  }
}
