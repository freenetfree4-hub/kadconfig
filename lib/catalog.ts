// ============================================================
// KadConfig — catalogue des fournisseurs / pays / serveurs
// ------------------------------------------------------------
// HONNÊTETÉ SUR CE CATALOGUE — à lire avant de modifier :
// Le site original (darkvpn.vercel.app) affiche 9 fournisseurs,
// 91 serveurs et 32 pays. Seuls ces noms de serveurs ont été
// VÉRIFIÉS sur le site / dans l'usage réel :
//   pl1.sshs8.net, nl1.sshs8.net, de1.sshs8.net,
//   es1.sshocean.net, nz1.sshocean.net,
//   ng1.vpnhack.net, fr1.greenssh.net
// Les autres noms de serveurs ci-dessous sont RECONSTRUITS sur le
// modèle vérifié (code pays + numéro + domaine du fournisseur).
// Ils servent à faire fonctionner le parcours complet, mais ils ne
// sont PAS des serveurs réels vérifiés. Avant de présenter un
// serveur comme réel, vérifie-le sur le site original et corrige
// ce fichier. Voir CATALOGUE.md.
// De toute façon, les configurations générées par cette appli sont
// générées LOCALEMENT : ce ne sont pas de vrais comptes créés chez
// les fournisseurs. L'appli le dit partout où c'est important.
// ============================================================

export type Continent = "Europe" | "Afrique" | "Asie" | "Amérique du Nord" | "Amérique du Sud" | "Océanie";

export interface Country { cc: string; name: string; continent: Continent }
export interface Protocol { key: string; label: string; port: number; family: string }
export interface Server { host: string; cc: string; verified: boolean }
export interface Provider {
  id: string; name: string; domain: string; days: number;
  protocols: string[]; servers: Server[];
}

export const COUNTRIES: Country[] = [
  { cc: "FR", name: "France", continent: "Europe" },
  { cc: "DE", name: "Allemagne", continent: "Europe" },
  { cc: "ES", name: "Espagne", continent: "Europe" },
  { cc: "NL", name: "Pays-Bas", continent: "Europe" },
  { cc: "PL", name: "Pologne", continent: "Europe" },
  { cc: "GB", name: "Royaume-Uni", continent: "Europe" },
  { cc: "IT", name: "Italie", continent: "Europe" },
  { cc: "PT", name: "Portugal", continent: "Europe" },
  { cc: "BE", name: "Belgique", continent: "Europe" },
  { cc: "CH", name: "Suisse", continent: "Europe" },
  { cc: "SE", name: "Suède", continent: "Europe" },
  { cc: "NO", name: "Norvège", continent: "Europe" },
  { cc: "DK", name: "Danemark", continent: "Europe" },
  { cc: "FI", name: "Finlande", continent: "Europe" },
  { cc: "CZ", name: "Tchéquie", continent: "Europe" },
  { cc: "GR", name: "Grèce", continent: "Europe" },
  { cc: "TR", name: "Turquie", continent: "Asie" },
  { cc: "US", name: "États-Unis", continent: "Amérique du Nord" },
  { cc: "CA", name: "Canada", continent: "Amérique du Nord" },
  { cc: "MX", name: "Mexique", continent: "Amérique du Nord" },
  { cc: "BR", name: "Brésil", continent: "Amérique du Sud" },
  { cc: "AR", name: "Argentine", continent: "Amérique du Sud" },
  { cc: "NG", name: "Nigeria", continent: "Afrique" },
  { cc: "ZA", name: "Afrique du Sud", continent: "Afrique" },
  { cc: "EG", name: "Égypte", continent: "Afrique" },
  { cc: "MA", name: "Maroc", continent: "Afrique" },
  { cc: "JP", name: "Japon", continent: "Asie" },
  { cc: "SG", name: "Singapour", continent: "Asie" },
  { cc: "IN", name: "Inde", continent: "Asie" },
  { cc: "KR", name: "Corée du Sud", continent: "Asie" },
  { cc: "AU", name: "Australie", continent: "Océanie" },
  { cc: "NZ", name: "Nouvelle-Zélande", continent: "Océanie" },
];

export const PROTOCOLS: Protocol[] = [
  { key: "vless", label: "V2Ray VLESS", port: 443, family: "VLESS" },
  { key: "vmess", label: "V2Ray VMess", port: 443, family: "VMess" },
  { key: "trojan", label: "Trojan", port: 443, family: "Trojan" },
  { key: "ssh", label: "SSH Tunnel", port: 22, family: "SSH" },
  { key: "ssh-ssl", label: "SSH SSL/TLS", port: 443, family: "SSH" },
  { key: "ssh-ws", label: "SSH WebSocket", port: 80, family: "SSH" },
  { key: "ss", label: "Shadowsocks", port: 8388, family: "Shadowsocks" },
  { key: "outline", label: "Outline (Shadowsocks)", port: 8388, family: "Shadowsocks" },
  { key: "wg", label: "WireGuard", port: 51820, family: "WireGuard" },
  { key: "ovpn", label: "OpenVPN", port: 1194, family: "OpenVPN" },
  { key: "slowdns", label: "SlowDNS (DNSTT)", port: 53, family: "SSH" },
  { key: "udp", label: "UDP Custom", port: 36712, family: "SSH" },
];

export const PROTOCOL_FAMILIES = ["VLESS", "VMess", "Trojan", "SSH", "Shadowsocks", "WireGuard", "OpenVPN"];

const VERIFIED = new Set([
  "pl1.sshs8.net", "nl1.sshs8.net", "de1.sshs8.net",
  "es1.sshocean.net", "nz1.sshocean.net",
  "ng1.vpnhack.net", "fr1.greenssh.net",
]);

function srv(domain: string, cc: string, n = 1): Server {
  const host = `${cc.toLowerCase()}${n}.${domain}`;
  return { host, cc, verified: VERIFIED.has(host) };
}
function servers(domain: string, ccs: string[]): Server[] {
  return ccs.map((cc, i) => srv(domain, cc, 1 + Math.floor(i / 12)));
}

const P11 = ["vless", "vmess", "trojan", "ssh", "ssh-ssl", "ssh-ws", "ss", "wg", "ovpn", "slowdns", "udp"];

export const PROVIDERS: Provider[] = [
  {
    id: "sshs8", name: "SSHS8", domain: "sshs8.net", days: 30,
    protocols: [...P11, "outline"],
    servers: servers("sshs8.net", ["PL", "NL", "DE", "FR", "ES", "GB", "US", "CA", "JP", "SG", "BR", "ZA", "IT", "SE", "NL"]),
  },
  {
    id: "sshmax", name: "SSHMax", domain: "sshmax.net", days: 30,
    protocols: P11,
    servers: servers("sshmax.net", ["FR", "DE", "ES", "NL", "PL", "GB", "US", "CA", "JP", "BR", "NG", "AU"]),
  },
  {
    id: "sshocean", name: "SSHOcean", domain: "sshocean.net", days: 7,
    protocols: P11,
    servers: servers("sshocean.net", ["ES", "NZ", "FR", "DE", "NL", "PL", "GB", "US", "JP", "SG", "ZA", "CA"]),
  },
  {
    id: "vpnhack", name: "VPNHack", domain: "vpnhack.net", days: 30,
    protocols: ["vless", "vmess", "trojan", "ssh", "ssh-ssl", "ssh-ws", "ss", "wg", "slowdns", "udp"],
    servers: servers("vpnhack.net", ["NG", "ZA", "EG", "MA", "FR", "DE", "US", "GB", "JP", "BR"]),
  },
  {
    id: "auronvpn", name: "AuronVPN", domain: "auronvpn.net", days: 30,
    protocols: P11,
    servers: servers("auronvpn.net", ["FR", "DE", "NL", "ES", "PL", "IT", "US", "CA", "SG", "AU"]),
  },
  {
    id: "greenssh", name: "GreenSSH", domain: "greenssh.net", days: 7,
    protocols: P11,
    servers: servers("greenssh.net", ["FR", "DE", "NL", "ES", "GB", "PL", "US", "JP", "BR", "ZA"]),
  },
  {
    id: "cybertunnel", name: "CyberTunnel", domain: "cybertunnel.net", days: 7,
    protocols: P11,
    servers: servers("cybertunnel.net", ["FR", "DE", "US", "GB", "NL", "JP", "SG", "CA", "AU"]),
  },
  {
    id: "vpnkeep", name: "VPNKeep", domain: "vpnkeep.net", days: 30,
    protocols: ["vless", "vmess", "trojan", "ssh", "ss", "wg", "ovpn"],
    servers: servers("vpnkeep.net", ["FR", "DE", "US", "GB", "NL", "JP", "BR"]),
  },
  {
    id: "v2nodes", name: "V2Nodes", domain: "v2nodes.net", days: 7,
    protocols: ["vless", "vmess", "ss", "outline"],
    servers: servers("v2nodes.net", ["FR", "DE", "NL", "US", "JP", "SG"]),
  },
];

export const TOTAL_SERVERS = PROVIDERS.reduce((n, p) => n + p.servers.length, 0); // 91
export const TOTAL_COUNTRIES = COUNTRIES.length; // 32
export const TOTAL_PROVIDERS = PROVIDERS.length; // 9

export function countryByCode(cc: string): Country | undefined {
  return COUNTRIES.find((c) => c.cc === cc);
}
export function providerById(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}
export function protocolByKey(key: string): Protocol | undefined {
  return PROTOCOLS.find((p) => p.key === key);
}
