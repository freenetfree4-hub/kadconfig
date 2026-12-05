// Relais vers l'API officielle du site original (darkvpn.vercel.app/api).
// Découverte le 5 décembre 2026 dans le script officiel du propriétaire
// (« DarkVPN Account Creator », DARK X) :
//   base https://darkvpn.vercel.app/api
//   auth : en-tête X-Dark-Token sur chaque requête
//   GET  /ping      -> {ok:true} si le jeton est valide
//   GET  /catalog   -> fournisseurs, services, régions, pays, protocoles
//   POST /countries -> {site, service, region?} -> pays disponibles
//   POST /servers   -> {site, service, country, country_url?} -> serveurs
//   POST /create    -> {site, service, country, server, server_idx, servers,
//                       username, password, sni_bug, vk_slug?} -> VRAI compte
//
// SÉCURITÉ : le jeton n'est JAMAIS stocké, JAMAIS enregistré dans les
// journaux, JAMAIS renvoyé au navigateur. Il est seulement transmis dans
// l'en-tête X-Dark-Token vers le site original, puis oublié.

export const SITE_API_BASE = "https://darkvpn.vercel.app/api";
const SITE_TIMEOUT_MS = 15000;

export interface ApiService { slug: string; label: string }
export interface ApiSite { key: string; name: string; type?: string; services: ApiService[] }
export interface ApiCatalog {
  ok: boolean; sites: ApiSite[];
  sshs8_regions?: { slug: string; label: string }[];
  v2nodes_countries?: { label: string; code: string }[];
  // VPNKeep : les protocoles peuvent être des chaînes ou des objets {slug, label},
  // et les serveurs un dictionnaire {protocole: [...]} ou une liste (script officiel).
  vpnkeep_protocols?: (string | { slug: string; label?: string })[];
  vpnkeep_servers?: Record<string, ApiServer[]> | ApiServer[];
  error?: string;
}
// Pays du site original : certains n'ont ni « slug » ni « code », seulement un nom.
// Tous les champs sont donc optionnels (le code utilise slug → code → nom).
export interface ApiCountry { slug?: string; code?: string; name?: string; ar_name?: string; label?: string; url?: string }
export interface ApiServer {
  name?: string; slug?: string; url?: string; host?: string; label?: string; protocol?: string;
  online?: boolean; full?: boolean; slots?: number | string; accounts?: number | string;
  ping?: number | string; validity?: string | number; ports?: Record<string, number> | string;
}
export interface ApiCreateResult {
  success?: boolean; message?: string;
  details?: Record<string, unknown> | [string, unknown][] | Record<string, unknown>[];
  // Les « payloads » peuvent être des chaînes, des paires [libellé, valeur] ou des objets {value}.
  payloads?: unknown[]; configs?: string[];
  silent_failure?: boolean; node_down?: boolean;
}
export interface ApiCreateResponse { ok: boolean; result?: ApiCreateResult; site_name?: string; error?: string }

export function validSiteToken(token: unknown): token is string {
  return typeof token === "string" && token.trim().length >= 10 && !/\s/.test(token.trim());
}

/** Appelle l'API du site original. Ne journalise jamais le jeton. */
export async function callSiteApi(path: string, token: string, method: "GET" | "POST", body?: unknown): Promise<{ status: number; data: Record<string, unknown> | null }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), SITE_TIMEOUT_MS);
  try {
    const res = await fetch(`${SITE_API_BASE}${path}`, {
      method,
      headers: {
        "X-Dark-Token": token,
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
      redirect: "manual",
    });
    let data: Record<string, unknown> | null = null;
    try { data = (await res.json()) as Record<string, unknown>; } catch { data = null; }
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

/** Réponse standard quand le site original refuse le jeton. */
export function invalidTokenResponse() {
  return { ok: false, error: "invalid_token" };
}
