export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { callSiteApi, invalidTokenResponse, validSiteToken } from "@/lib/siteApi";

// POST /api/site/catalog { token } -> catalogue du site original.
// Le jeton n'est ni stocké, ni journalisé, ni renvoyé.
export async function POST(req: NextRequest) {
  let body: { token?: unknown } = {};
  try { body = await req.json(); } catch { body = {}; }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!validSiteToken(token)) {
    return NextResponse.json(!token ? { ok: false, error: "empty" } : { ok: false, error: "invalid_format" });
  }
  try {
    const { status, data } = await callSiteApi("/catalog", token, "GET");
    if (status === 401 || status === 403) return NextResponse.json(invalidTokenResponse());
    if (status !== 200 || !data) return NextResponse.json({ ok: false, error: "upstream" });
    return NextResponse.json({ ok: true, ...(data as object) });
  } catch {
    return NextResponse.json({ ok: false, error: "unreachable" });
  }
}
