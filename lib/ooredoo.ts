// Espace Ooredoo — données et autotest (KadConfig 1.0.0).
// Tout résultat affiché vient d'un vrai test fait par l'appli ou d'un
// état « pas testé » : rien n'est inventé.
// Limite honnête : l'autotest mesure si le serveur répond (HTTP) et sa
// vitesse de réponse, pas la vraie vitesse du VPN (visible seulement
// dans l'appli tunnel une fois connecté).

export type OoredooStatus = "works" | "fails" | "untested";
export type OoredooNetwork = "mobile" | "wifi" | "unknown";
export type OoredooSim = "" | "1" | "2";
// Forfait données de la puce (1.3.0) : « youtube » = pas d'internet
// général, seulement le forfait YouTube ; « full » = internet complet.
export type OoredooDataPlan = "youtube" | "full" | "";

// Les 9 fournisseurs, dans l'ordre du catalogue.
export const OOREDOO_PROVIDER_NAMES = [
  "SSHS8", "SSHMax", "SSHOcean", "VPNHack", "AuronVPN",
  "GreenSSH", "CyberTunnel", "VPNKeep", "V2Nodes",
];
// État par défaut : seul SSHOcean est « marche » (le compte SSHOcean
// VLESS Espagne d'atlas y vit). Tous les autres : « pas testé ».
export const OOREDOO_DEFAULT_STATUS: Record<string, OoredooStatus> = {
  SSHOcean: "works",
};
export function defaultProviderStatus(name: string): OoredooStatus {
  return OOREDOO_DEFAULT_STATUS[name] || "untested";
}

// ---------- applications compatibles Ooredoo ----------
// Liens vérifiés sur Google Play (décembre 2026). Les applications
// sans lien vérifié s'affichent sans lien (nom seulement).
export interface OoredooApp {
  name: string; useFr: string; useAr: string;
  qrScan: boolean; // true = scanne le QR (documenté)
  url?: string;
}
export const OOREDOO_APPS: OoredooApp[] = [
  {
    name: "NPV Tunnel",
    useFr: "VLESS, VMess, Trojan, SSH — le meilleur pour scanner le QR",
    useAr: "VLESS وVMess وTrojan وSSH — الأفضل لمسح رمز QR",
    qrScan: true,
    url: "https://play.google.com/store/apps/details?id=com.napsternetlabs.napsternetv",
  },
  {
    name: "Dark Tunnel",
    useFr: "SSH, DNSTT (SlowDNS), VMess, VLESS, Trojan — fichiers .dark",
    useAr: "SSH وDNSTT ‏(SlowDNS)‏ وVMess وVLESS وTrojan — ملفات .dark",
    qrScan: false,
    url: "https://play.google.com/store/apps/details?id=net.darktunnel.app",
  },
  {
    name: "HTTP Custom",
    useFr: "SSH avec SNI et payload — fichiers .hc",
    useAr: "SSH مع SNI وحمولة — ملفات .hc",
    qrScan: false,
    url: "https://play.google.com/store/apps/details?id=xyz.easypro.httpcustom",
  },
  {
    name: "NetMod",
    useFr: "SSH, V2Ray, Trojan — fichiers .npv",
    useAr: "SSH وV2Ray وTrojan — ملفات .npv",
    qrScan: false,
    url: "https://play.google.com/store/apps/details?id=bb.max.netmod",
  },
  {
    name: "v2rayNG",
    useFr: "VLESS, VMess, Trojan, Shadowsocks — scanne le QR",
    useAr: "VLESS وVMess وTrojan وShadowsocks — يمسح رمز QR",
    qrScan: true,
    url: "https://play.google.com/store/apps/details?id=com.v2ray.ang",
  },
  {
    name: "NekoBox",
    useFr: "VLESS, VMess, Trojan, Shadowsocks — scanne le QR",
    useAr: "VLESS وVMess وTrojan وShadowsocks — يمسح رمز QR",
    qrScan: true,
    url: "https://play.google.com/store/apps/details?id=moe.nb4a",
  },
  {
    name: "WireGuard",
    useFr: "WireGuard uniquement — fichiers .conf, import par QR",
    useAr: "WireGuard فقط — ملفات .conf، استيراد برمز QR",
    qrScan: true,
    url: "https://play.google.com/store/apps/details?id=com.wireguard.android",
  },
  {
    name: "OpenVPN Connect",
    useFr: "OpenVPN uniquement — fichiers .ovpn",
    useAr: "OpenVPN فقط — ملفات .ovpn",
    qrScan: false,
    url: "https://play.google.com/store/apps/details?id=net.openvpn.openvpn",
  },
  {
    name: "NoobzVPN",
    useFr: "NoobzVPN uniquement — import par lien copié",
    useAr: "NoobzVPN فقط — استيراد عبر الرابط المنسوخ",
    qrScan: false,
    // Pas de lien vérifié : s'affiche sans lien (nom seulement).
  },
];

// ---------- « Ouvrir dans » : la bonne méthode par appli ----------
// Ordre : NPV Tunnel, Dark Tunnel, HTTP Custom, NetMod, v2rayNG,
// NekoBox, WireGuard, OpenVPN Connect, NoobzVPN.
// qr = la méthode QR (le QR du lien, sauf WireGuard : QR du .conf) ;
// fileExt = téléchargement du fichier avec cette extension (contenu =
// le texte de configuration du compte) ; copy = copier le lien.
// .dark / .npv / .hc sont des formats propriétaires : le fichier
// téléchargé est le texte de configuration, l'ouverture automatique
// dans l'appli reste à tester sur le téléphone.
export interface OpenInApp {
  name: string; qr: boolean; fileExt?: string; copy: boolean;
}
export const OPEN_IN_APPS: OpenInApp[] = [
  { name: "NPV Tunnel", qr: true, fileExt: "npv", copy: true },
  { name: "Dark Tunnel", qr: false, fileExt: "dark", copy: true },
  { name: "HTTP Custom", qr: false, fileExt: "hc", copy: true },
  { name: "NetMod", qr: false, copy: true },
  { name: "v2rayNG", qr: true, copy: true },
  { name: "NekoBox", qr: true, copy: true },
  { name: "WireGuard", qr: true, fileExt: "conf", copy: false },
  { name: "OpenVPN Connect", qr: false, fileExt: "ovpn", copy: false },
  { name: "NoobzVPN", qr: false, copy: true },
];

// ---------- 1.3.0 : hosts / SNI à essayer (forfait YouTube) ----------
// Liste préconfigurée, JAMAIS présentée comme vérifiée : ce sont les
// hosts des services YouTube/Google que le forfait YouTube laisse
// passer. Lequel marche vraiment sur la puce d'atlas ne se sait qu'en
// testant sur le téléphone : le réglage automatique mesure chaque host
// (même fetch horodaté que pingHost) et choisit le plus rapide.
export const HOST_SNI_PRESETS = ["www.youtube.com", "youtube.com", "m.youtube.com", "www.google.com"];
export async function testHosts(hosts: string[]): Promise<{ host: string; ms: number | null }[]> {
  const out: { host: string; ms: number | null }[] = [];
  for (const h of hosts) {
    const r = await pingHost(h, 6000);
    out.push({ host: h, ms: r.pingMs });
  }
  return out;
}

// ---------- autotest ----------
// Réseau utilisé pour le test : navigator.connection quand il existe
// (Android/Chrome). On ne peut pas lire le nom de l'opérateur : un test
// en « données mobiles » vaut pour Ooredoo seulement si le téléphone
// est bien en données mobiles Ooredoo (pas en WiFi).
export function detectNetwork(): OoredooNetwork {
  try {
    const c = (navigator as unknown as { connection?: { type?: string; effectiveType?: string } }).connection;
    if (!c) return "unknown";
    if (c.type === "wifi") return "wifi";
    if (c.type === "cellular") return "mobile";
    return "unknown";
  } catch { return "unknown"; }
}

export interface OoredooTestResult {
  id: string; at: number; network: OoredooNetwork;
  host: string; provider: string; country: string; protocol: string;
  pingMs: number | null; httpOk: boolean;
  online?: boolean; full?: boolean; slots?: number | null; apiPing?: number | null;
}

// Un serveur à tester : données de l'API quand elles existent
// (online, full, slots, ping), sinon un hôte du catalogue local.
export interface TestTarget {
  host: string; provider: string; country: string; protocol: string;
  online?: boolean; full?: boolean; slots?: number | null; apiPing?: number | null;
}

// Ping par fetch horodaté (no-cors : la réponse est opaque, mais le
// temps aller-retour est mesuré). Un serveur VPN n'a en général pas de
// serveur HTTP : l'échec du fetch donne pingMs = null et httpOk = false,
// ce qui est normal — on l'affiche comme tel, pas comme « serveur mort ».
export async function pingHost(host: string, timeoutMs = 8000): Promise<{ pingMs: number | null; httpOk: boolean }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const t0 = performance.now();
  try {
    await fetch(`https://${host}/`, { mode: "no-cors", signal: ctrl.signal, cache: "no-store" });
    return { pingMs: Math.round(performance.now() - t0), httpOk: true };
  } catch {
    return { pingMs: null, httpOk: false };
  } finally { clearTimeout(timer); }
}

export async function runOoredooTests(targets: TestTarget[]): Promise<OoredooTestResult[]> {
  const network = detectNetwork();
  const at = Date.now();
  const results = await Promise.all(targets.map(async (tg, i) => {
    const p = await pingHost(tg.host);
    return {
      id: `${at}-${i}`, at, network,
      host: tg.host, provider: tg.provider, country: tg.country, protocol: tg.protocol,
      pingMs: p.pingMs, httpOk: p.httpOk,
      online: tg.online, full: tg.full, slots: tg.slots ?? null, apiPing: tg.apiPing ?? null,
    } as OoredooTestResult;
  }));
  return results;
}

// Meilleur ping connu : celui de l'API d'abord, sinon le ping mesuré.
export function bestPing(r: OoredooTestResult): number | null {
  if (typeof r.apiPing === "number" && r.apiPing > 0) return r.apiPing;
  return r.pingMs;
}

// ---------- 1.3.0 : classement par vitesse réelle ----------
// Meilleure vitesse réelle enregistrée par serveur (fast.com, notée
// par l'utilisateur après connexion). Un serveur avec une vitesse
// réelle mesurée passe devant les autres à ping égal : c'est la vraie
// vitesse du VPN, pas juste la réponse du serveur.
export function speedByHost(speeds: OoredooSpeed[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const s of speeds) {
    if (!s.host) continue;
    const prev = m.get(s.host);
    if (prev === undefined || s.mbps > prev) m.set(s.host, s.mbps);
  }
  return m;
}
// Même classement que rankOoredooTests, mais les serveurs avec une
// vitesse réelle mesurée passent devant (meilleure vitesse d'abord),
// puis le ping comme avant.
export function rankOoredooTestsWithSpeed(results: OoredooTestResult[], speeds: Map<string, number>): OoredooTestResult[] {
  const score = (r: OoredooTestResult): number => {
    if (r.online === false) return 3;
    if (r.full) return 2;
    return 0;
  };
  return [...results].sort((a, b) => {
    const d = score(a) - score(b);
    if (d !== 0) return d;
    const sa = speeds.get(a.host), sb = speeds.get(b.host);
    if (sa !== undefined && sb !== undefined && sa !== sb) return sb - sa;
    if (sa !== undefined && sb === undefined) return -1;
    if (sa === undefined && sb !== undefined) return 1;
    const pa = bestPing(a), pb = bestPing(b);
    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return pa - pb;
  });
}

// Classement « Meilleurs pour Ooredoo » : hors ligne et complets en
// dernier, puis par meilleur ping connu (les sans-ping après les mesurés).
export function rankOoredooTests(results: OoredooTestResult[]): OoredooTestResult[] {
  const score = (r: OoredooTestResult): number => {
    if (r.online === false) return 3;
    if (r.full) return 2;
    return 0;
  };
  return [...results].sort((a, b) => {
    const d = score(a) - score(b);
    if (d !== 0) return d;
    const pa = bestPing(a), pb = bestPing(b);
    if (pa === null && pb === null) return 0;
    if (pa === null) return 1;
    if (pb === null) return -1;
    return pa - pb;
  });
}

export function fmtPing(ms: number | null): string {
  return ms === null ? "—" : `${ms} ms`;
}

// ---------- 1.2.0 : améliorations Ooredoo ----------

// Vitesse réelle mesurée par l'utilisateur (après connexion dans
// l'appli tunnel) : l'appli web ne peut pas mesurer la vitesse du
// VPN elle-même, l'utilisateur note ici ce que fast.com lui donne.
// host (1.3.0) : le serveur pour lequel la vitesse a été mesurée, pour
// que le classement Ooredoo puisse en tenir compte.
export interface OoredooSpeed { id: string; at: number; mbps: number; network: OoredooNetwork; host?: string; }
// Comparaison WiFi / données mobiles : le même serveur testé sur les
// deux réseaux (l'utilisateur change de réseau entre les deux tests).
export interface OoredooCompareSlot { at: number; pingMs: number | null; host: string; }
export interface OoredooCompare { host: string; wifi: OoredooCompareSlot | null; mobile: OoredooCompareSlot | null; }
// Dernier contrôle d'IP : l'IP affichée est celle que voit Internet.
// Si le VPN est actif, c'est l'IP du serveur VPN ; sinon celle d'Ooredoo.
// L'IP n'est jamais envoyée nulle part, ni mise dans l'autodiagnostic.
export interface OoredooIpCheck { at: number; ip: string; country: string; city: string; network: OoredooNetwork; }

// Famille du protocole d'un résultat (le libellé porte la famille :
// « V2Ray VLESS », « Trojan », « SSH Tunnel »…).
function protoFamilyOf(label: string): "vless" | "trojan" | "ssh" | null {
  const l = (label || "").toLowerCase();
  if (l.includes("vless")) return "vless";
  if (l.includes("trojan")) return "trojan";
  if (l.includes("ssh")) return "ssh";
  return null;
}

// Top 3 par protocole (VLESS, Trojan, SSH) d'après les derniers tests.
// Avec speeds (1.3.0), le classement tient compte des vitesses réelles.
export interface TopByProtocol { vless: OoredooTestResult[]; trojan: OoredooTestResult[]; ssh: OoredooTestResult[]; }
export function groupTopByProtocol(results: OoredooTestResult[], speeds?: Map<string, number>): TopByProtocol {
  const ranked = speeds ? rankOoredooTestsWithSpeed(results, speeds) : rankOoredooTests(results);
  const out: TopByProtocol = { vless: [], trojan: [], ssh: [] };
  for (const r of ranked) {
    const f = protoFamilyOf(r.protocol);
    if (f && out[f].length < 3) out[f].push(r);
  }
  return out;
}

// Vérification de l'IP publique (service public ipapi.co, sans clé).
// Renvoie null si le service ne répond pas : l'appelant affiche alors
// un message clair au lieu d'inventer une IP.
// Vérification de l'IP publique : ipapi.co d'abord, puis ipwho.is en
// secours (ipapi.co limite son offre gratuite : 429 RateLimited, même en
// WiFi — ce n'est pas la connexion qui est en cause). Les deux services
// sont publics, sans clé, en HTTPS avec CORS.
export async function checkIp(timeoutMs = 8000): Promise<{ ip: string; country: string; city: string } | null> {
  const attempt = async (url: string, ms: number): Promise<{ ip: string; country: string; city: string } | null> => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
      if (!res.ok) return null;
      const d = await res.json();
      if (typeof d?.ip !== "string") return null;
      if (d.success === false) return null;
      return {
        ip: d.ip,
        country: typeof d?.country_name === "string" ? d.country_name : typeof d?.country === "string" ? d.country : "",
        city: typeof d?.city === "string" ? d.city : "",
      };
    } catch { return null; } finally { clearTimeout(timer); }
  };
  return (await attempt("https://ipapi.co/json/", 6000))
    || (await attempt("https://ipwho.is/", 6000))
    || null;
}
