// Types partagés + génération de la configuration (locale, côté client).
// La configuration est générée DANS LE NAVIGATEUR, sans appel serveur :
// ce n'est donc pas un vrai compte créé chez le fournisseur.
import { protocolByKey, providerById } from "./catalog";

export interface SavedAccount {
  id: string; provider: string; protocol: string; country: string;
  serverHost: string; port: number; username: string; password: string;
  config: string; link: string; days: number; expiresAt: number;
  createdAt: number; favorite: boolean; tested: boolean;
  testStatus: "" | "works" | "fails"; testedAt: number; note: string;
  archived: boolean; spaceIds: string[];
  real?: boolean; // true = vrai compte créé via l'API du site original (v1.1.0)
  worksOnOoredoo?: boolean; // true = ce compte marche sur le réseau Ooredoo (Espace Ooredoo)
  internetConfig?: boolean; // true = « Config internet » : marche sans données, forfait YouTube (1.3.0)
  reminded3?: boolean; reminded1?: boolean;
  remind?: boolean; // false = pas de rappel pour ce compte (défaut : oui)
}
export interface Space { id: string; name: string; createdAt: number }
export interface ChannelSource {
  id: string; name: string; chatId: string;
  isDefault: boolean; enabled: boolean; createdAt: number;
}
export interface ChannelMessage {
  id: number; updateId: number; messageId: number;
  sourceId: string; sourceName: string; chatTitle: string;
  text: string; configLink: string; date: number;
  read: boolean; archived: boolean;
}
export interface SendEntry {
  id: number; accountLabel: string; destination: string;
  method: string; ok: boolean; detail: string; sentAt: number;
}
export interface HistoryEntry {
  id: number; provider: string; protocol: string; country: string;
  serverHost: string; createdAt: number; deletedAt: number;
}

// Fichier de config importé (.dark / .npv / .hc) — 1.3.0.
// Le contenu reste DANS LE NAVIGATEUR (localStorage) : jamais envoyé
// au serveur, jamais inclus dans la synchro des rappels. Le nom est
// décodé du JSON base64 après « darktunnel:// » quand c'est possible,
// sinon c'est le nom du fichier sans extension.
export interface ImportedFile {
  id: string; name: string; fileName: string; ext: "dark" | "npv" | "hc";
  content: string; createdAt: number; internetConfig?: boolean;
}

function rand(n: number): string {
  const chars = "abcdefghjkmnpqrstuvwxyz23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  let s = "";
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  for (let i = 0; i < n; i++) s += chars[buf[i] % chars.length];
  return s;
}
export function uid(): string {
  return `${Date.now().toString(36)}-${rand(8)}`;
}

export interface GeneratedConfig {
  username: string; password: string; link: string; config: string;
  uuid: string; expiresAt: number;
}

export function generateAccount(providerId: string, protocolKey: string, countryCc: string, serverHost: string): GeneratedConfig {
  const provider = providerById(providerId)!;
  const protocol = protocolByKey(protocolKey)!;
  const uuid = crypto.randomUUID ? crypto.randomUUID() : `${rand(8)}-${rand(4)}-${rand(4)}-${rand(4)}-${rand(12)}`;
  const username = `kad${rand(7)}`.toLowerCase();
  const password = rand(10);
  const expiresAt = Date.now() + provider.days * 24 * 60 * 60 * 1000;
  const label = `${provider.name} ${countryCc} ${protocol.label}`;
  let link = "";
  let config = "";
  const hostPort = `${serverHost}:${protocol.port}`;
  if (protocolKey === "vless") {
    link = `vless://${uuid}@${serverHost}:${protocol.port}?encryption=none&security=tls&type=ws&host=${serverHost}&path=%2F#${encodeURIComponent(label)}`;
    config = link;
  } else if (protocolKey === "vmess") {
    const vm = { v: "2", ps: label, add: serverHost, port: protocol.port, id: uuid, aid: 0, net: "ws", type: "none", host: serverHost, path: "/", tls: "tls" };
    link = `vmess://${btoa(unescape(encodeURIComponent(JSON.stringify(vm))))}`;
    config = link;
  } else if (protocolKey === "trojan") {
    link = `trojan://${password}@${serverHost}:${protocol.port}?sni=${serverHost}#${encodeURIComponent(label)}`;
    config = link;
  } else if (protocolKey === "ss" || protocolKey === "outline") {
    link = `ss://${btoa(`${"aes-256-gcm"}:${password}@${serverHost}:${protocol.port}`)}#${encodeURIComponent(label)}`;
    config = link;
  } else if (protocolKey === "wg") {
    const key = rand(43);
    config = `[Interface]\nPrivateKey = ${key}\nAddress = 10.0.0.2/32\nDNS = 1.1.1.1\n\n[Peer]\nPublicKey = ${rand(43)}\nEndpoint = ${hostPort}\nAllowedIPs = 0.0.0.0/0`;
    link = config;
  } else if (protocolKey === "ovpn") {
    config = `client\ndev tun\nproto udp\nremote ${serverHost} ${protocol.port}\nresolv-retry infinite\nnobind\npersist-key\npersist-tun\nremote-cert-tls server\nauth-user-pass\n<auth-user-pass>\n${username}\n${password}\n</auth-user-pass>`;
    link = config;
  } else {
    // SSH et variantes : pas de lien, bloc de configuration texte.
    config = `# KadConfig — ${protocol.label}\n# Fournisseur : ${provider.name}\nServeur : ${serverHost}\nPort : ${protocol.port}\nUtilisateur : ${username}\nMot de passe : ${password}\nExpire le : ${new Date(expiresAt).toLocaleDateString("fr-FR")}\nApplication : HTTP Custom, NetMod`;
    link = "";
  }
  return { username, password, link, config, uuid, expiresAt };
}

export function detectConfigLink(text: string): string {
  const m = text.match(/(vless|vmess|trojan|ss):\/\/[^\s]+/);
  const link = m ? m[0] : "";
  return isRealConfigLink(link) ? link : "";
}

// Un vrai lien de config a toujours un identifiant (@), un port (:443),
// un chemin, une requête ou un long bloc base64. Un simple nom d'hôte
// (ex. « ss://bug.com », le SNI cité dans les instructions du site) n'est
// PAS un lien : v2rayNG le refuse (FAILURE) et il ne faut pas le présenter
// comme copiable.
export function isRealConfigLink(link: string): boolean {
  if (!link) return false;
  const after = link.split("://")[1] || "";
  if (!after) return false;
  if (/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(after)) return false;
  return true;
}

export function daysLeft(expiresAt: number): number {
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000)));
}
