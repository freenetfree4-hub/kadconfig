// Espace Ooredoo — données et autotest (KadConfig 1.0.0).
// Tout résultat affiché vient d'un vrai test fait par l'appli ou d'un
// état « pas testé » : rien n'est inventé.
// Limite honnête : l'autotest mesure si le serveur répond (HTTP) et sa
// vitesse de réponse, pas la vraie vitesse du VPN (visible seulement
// dans l'appli tunnel une fois connecté).

export type OoredooStatus = "works" | "fails" | "untested";
export type OoredooNetwork = "mobile" | "wifi" | "unknown";
export type OoredooSim = "" | "1" | "2";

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
