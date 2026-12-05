export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { callSiteApi, invalidTokenResponse, validSiteToken } from "@/lib/siteApi";

// POST /api/site/countries { token, site, service, region? } -> pays.
// Le jeton n'est ni stocké, ni journalisé, ni renvoyé.
export async function POST(req: NextRequest) {
  let body: { token?: unknown; site?: unknown; service?: unknown; region?: unknown } = {};
  try { body = await req.json(); } catch { body = {}; }
  const token = typeof body.token === "string" ? body.token.trim() : "";
  if (!validSiteToken(token)) return NextResponse.json({ ok: false, error: "invalid_token" });
  const site = typeof body.site === "string" ? body.site : "";
  const service = typeof body.service === "string" ? body.service : "";
  if (!site || !service) return NextResponse.json({ ok: false, error: "missing_params" });
  try {
    const payload: Record<string, unknown> = { site, service };
    if (typeof body.region === "string" && body.region) payload.region = body.region;
    const { status, data } = await callSiteApi("/countries", token, "POST", payload);
    if (status === 401 || status === 403) return NextResponse.json(invalidTokenResponse());
    if (status !== 200 || !data) return NextResponse.json({ ok: false, error: "upstream" });
    return NextResponse.json({ ok: true, ...(data as object) });
  } catch {
    return NextResponse.json({ ok: false, error: "unreachable" });
  }
}
