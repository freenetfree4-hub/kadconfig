"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { COUNTRIES, PROTOCOL_FAMILIES, PROVIDERS, PROTOCOLS, TOTAL_COUNTRIES, TOTAL_PROVIDERS, TOTAL_SERVERS, countryByCode, protocolByKey, providerById } from "@/lib/catalog";
import { FAQ, I18N, LANGS, t, type Lang } from "@/lib/i18n";
import { APP_VERSION_LABEL } from "@/lib/version";
import { daysLeft, detectConfigLink, generateAccount, isRealConfigLink, uid, type ChannelMessage, type ChannelSource, type HistoryEntry, type ImportedFile, type SavedAccount, type SendEntry, type Space } from "@/lib/accounts";
import type { ApiCatalog, ApiCountry, ApiCreateResponse, ApiServer } from "@/lib/siteApi";
import { OOREDOO_APPS, OPEN_IN_APPS, OOREDOO_PROVIDER_NAMES, HOST_SNI_PRESETS, bestPing, checkIp, defaultProviderStatus, detectNetwork, groupTopByProtocol, pingHost, rankOoredooTests, rankOoredooTestsWithSpeed, runOoredooTests, speedByHost, testHosts, type OoredooCompare, type OoredooCompareSlot, type OoredooDataPlan, type OoredooIpCheck, type OoredooSim, type OoredooSpeed, type OoredooStatus, type OoredooTestResult, type TestTarget } from "@/lib/ooredoo";

// ---------- persistance locale (navigateur) ----------
// Sans base de données, tout est ici. Avec Vercel Postgres, le
// serveur garde aussi une copie (envoi, Canal, rappels).
function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage plein */ }
}
const K = {
  accounts: "kadconfig_accounts", spaces: "kadconfig_spaces", history: "kadconfig_history",
  canal: "kadconfig_canal", sources: "kadconfig_sources", sends: "kadconfig_sends",
  favServers: "kadconfig_fav_servers", lang: "kadconfig_lang", theme: "kadconfig_theme",
  pin: "kadconfig_pin", siteToken: "kadconfig_site_token", settings: "kadconfig_settings",
  ooredooProviders: "kadconfig_ooredoo_providers", ooredooSim: "kadconfig_ooredoo_sim",
  ooredooTests: "kadconfig_ooredoo_tests", appTests: "kadconfig_app_tests",
  ooredooSpeeds: "kadconfig_ooredoo_speeds", ooredooCompare: "kadconfig_ooredoo_compare",
  ooredooIp: "kadconfig_ooredoo_ip", ooredooApnChecks: "kadconfig_ooredoo_apn_checks",
  importedFiles: "kadconfig_imported_files", ooredooPlan: "kadconfig_ooredoo_plan",
  youtubeRenew: "kadconfig_youtube_renew",
};
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
const fmtDateTime = (ms: number) => new Date(ms).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Navigation basse : 5 rubriques. Statistiques, Historique et FAQ
// vivent dans Réglages (sous-pages).
type Tab = "create" | "accounts" | "spaces" | "canal" | "settings";
type SettingsSub = "main" | "stats" | "history" | "faq";

export default function Home() {
  const [lang, setLang] = useState<Lang>("fr");
  const [dark, setDark] = useState(true);
  const [tab, setTab] = useState<Tab>("create");
  const [settingsSub, setSettingsSub] = useState<SettingsSub>("main");
  const [accounts, setAccounts] = useState<SavedAccount[]>([]);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [canal, setCanal] = useState<ChannelMessage[]>([]);
  const [sources, setSources] = useState<ChannelSource[]>([]);
  const [sends, setSends] = useState<SendEntry[]>([]);
  const [favServers, setFavServers] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState("");
  const [lastErrors, setLastErrors] = useState<{ at: number; msg: string }[]>([]);

  // --- création ---
  const [providerId, setProviderId] = useState("sshs8");
  const [protocolKey, setProtocolKey] = useState("vless");
  const [continent, setContinent] = useState("Europe");
  const [countryCc, setCountryCc] = useState("FR");
  const [serverHost, setServerHost] = useState("");
  const [showFavServers, setShowFavServers] = useState(false);
  const [result, setResult] = useState<SavedAccount | null>(null);
  const [qr, setQr] = useState("");
  const [qrFull, setQrFull] = useState(false);

  // --- création d'un VRAI compte via l'API du site original (v1.1.0) ---
  // Tout vient du catalogue du site : fournisseurs, services, pays, serveurs.
  // Le jeton reste dans le navigateur ; le serveur ne fait que le relayer.
  const [realMode, setRealMode] = useState(false);
  const [apiCatalog, setApiCatalog] = useState<ApiCatalog | null>(null);
  const [apiCatalogBusy, setApiCatalogBusy] = useState(false);
  const [apiCatalogError, setApiCatalogError] = useState("");
  const [apiSite, setApiSite] = useState("");
  const [apiService, setApiService] = useState("");
  const [apiRegion, setApiRegion] = useState("");
  const [apiCountries, setApiCountries] = useState<ApiCountry[]>([]);
  const [apiCountry, setApiCountry] = useState("");
  const [apiServers, setApiServers] = useState<ApiServer[]>([]);
  const [apiServerIdx, setApiServerIdx] = useState(0);
  const [apiListBusy, setApiListBusy] = useState(false);
  const [apiBusy, setApiBusy] = useState(false);
  const [apiMsg, setApiMsg] = useState("");
  const [apiAutoCreds, setApiAutoCreds] = useState(true);
  const [apiUsername, setApiUsername] = useState("");
  const [apiPassword, setApiPassword] = useState("");
  const [apiSni, setApiSni] = useState("");
  const [apiVkProtocol, setApiVkProtocol] = useState("");
  const apiSiteObj = apiCatalog?.sites.find((s) => s.key === apiSite);
  const apiCountryObj = apiCountries.find((c) => countryKey(c) === apiCountry);
  const apiServerObj = apiServers[apiServerIdx];

  // --- mes comptes ---
  const [accSearch, setAccSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [showPass, setShowPass] = useState<Record<string, boolean>>({});
  const [pin, setPin] = useState("");
  const [pinInput, setPinInput] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [groupDelete, setGroupDelete] = useState("");
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  // --- espaces ---
  const [spaceView, setSpaceView] = useState("all");
  const [spaceSearch, setSpaceSearch] = useState("");
  const [newSpace, setNewSpace] = useState("");

  // --- canal ---
  const [canalView, setCanalView] = useState("all");
  const [canalSearch, setCanalSearch] = useState("");
  const [canalShown, setCanalShown] = useState(10);
  const [canalSel, setCanalSel] = useState<number[]>([]);
  const [canalNoteOpen, setCanalNoteOpen] = useState(false);
  const [canalMsg, setCanalMsg] = useState("");
  const [newSourceName, setNewSourceName] = useState("");
  const [newSourceId, setNewSourceId] = useState("");
  const [openMsgs, setOpenMsgs] = useState<Record<number, boolean>>({});

  // --- Assistant Sources (Canal) : guide une question à la fois ---
  type AsstStep = "idle" | "askBot" | "askLink" | "resolved" | "tested" | "done";
  const [asstOpen, setAsstOpen] = useState(false);
  const [asstStep, setAsstStep] = useState<AsstStep>("idle");
  const [asstInput, setAsstInput] = useState("");
  const [asstBusy, setAsstBusy] = useState(false);
  const [asstMsg, setAsstMsg] = useState("");
  const [asstResolved, setAsstResolved] = useState<{ id: string; title: string; type: string; botIsMember: boolean; botStatus: string | null } | null>(null);
  const [asstManual, setAsstManual] = useState(false);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // --- réglages ---
  const [settings, setSettings] = useState({ channelName: "MesconfigsKad", chatId: "-1005771383158", dnd: false, reminderHour: 9 });
  const [siteToken, setSiteToken] = useState("");
  const [newPin, setNewPin] = useState("");
  const [wipeSel, setWipeSel] = useState<string[]>([]);
  const [lastSync, setLastSync] = useState("");
  const deletedIdsRef = useRef<string[]>([]);
  const [testResult, setTestResult] = useState("");
  const [siteTokenResult, setSiteTokenResult] = useState("");

  // --- Espace Ooredoo ---
  const [ooredooProviders, setOoredooProviders] = useState<Record<string, OoredooStatus>>({});
  const [ooredooSim, setOoredooSim] = useState<OoredooSim>("");
  const [ooredooTests, setOoredooTests] = useState<OoredooTestResult[]>([]);
  // « Tester les applis » : état marche / ne marche pas / pas testé
  // pour chacune des 9 applis (gardé en localStorage).
  const [appTests, setAppTests] = useState<Record<string, OoredooStatus>>({});
  const [ooredooBusy, setOoredooBusy] = useState(false);
  const [ooredooFilter, setOoredooFilter] = useState(false);
  const [ooredooAuto, setOoredooAuto] = useState<OoredooTestResult[]>([]);
  const [ooredooAutoBusy, setOoredooAutoBusy] = useState(false);
  const [ooredooManual, setOoredooManual] = useState<OoredooTestResult[]>([]);
  const ooredooRunRef = useRef(0);

  // --- 1.2.0 : améliorations Ooredoo ---
  const [allTestCountry, setAllTestCountry] = useState("FR");
  const [ooredooAll, setOoredooAll] = useState<OoredooTestResult[]>([]);
  const [allBusy, setAllBusy] = useState(false);
  const [ooredooSpeeds, setOoredooSpeeds] = useState<OoredooSpeed[]>([]);
  const [speedInput, setSpeedInput] = useState("");
  const [ooredooCompare, setOoredooCompare] = useState<OoredooCompare>({ host: "", wifi: null, mobile: null });
  const [compareBusy, setCompareBusy] = useState<"wifi" | "mobile" | "">("");
  const [ooredooIp, setOoredooIp] = useState<OoredooIpCheck | null>(null);
  const [ipBusy, setIpBusy] = useState(false);
  const [ipError, setIpError] = useState("");
  const [apnChecks, setApnChecks] = useState<Record<number, boolean>>({});
  // --- 1.3.0 : fichiers importés, forfait YouTube, Host/SNI, test sur la puce ---
  const [importedFiles, setImportedFiles] = useState<ImportedFile[]>([]);
  const [ooredooPlan, setOoredooPlan] = useState<OoredooDataPlan>("");
  const [youtubeRenew, setYoutubeRenew] = useState("");
  const [sniPreset, setSniPreset] = useState("");
  const [sniAutoBusy, setSniAutoBusy] = useState(false);
  const [sniAutoMsg, setSniAutoMsg] = useState("");
  const [simStep, setSimStep] = useState(0);
  const [simAccId, setSimAccId] = useState("");
  const [simIpBefore, setSimIpBefore] = useState("");
  const [simChecked, setSimChecked] = useState(false);
  const [allWifiWarn, setAllWifiWarn] = useState(false);
  // Assistant Ooredoo : guide une question à la fois.
  type OoAsstStep = "test" | "apn" | "phone" | "mark" | "done";
  const [ooAsstOpen, setOoAsstOpen] = useState(false);
  const [ooAsstStep, setOoAsstStep] = useState<OoAsstStep>("test");
  const [ooAsstMsg, setOoAsstMsg] = useState("");
  // Bouton Assistant général (flottant, visible sur toutes les pages).
  type GenTrack = "create" | "source" | "apps" | "ooredoo" | "reminders" | "sni";
  const [genAsstOpen, setGenAsstOpen] = useState(false);
  const [genAsstTrack, setGenAsstTrack] = useState<GenTrack | null>(null);
  const [genAsstStep, setGenAsstStep] = useState(0);

  // --- autodiagnostic ---
  const [diagOpen, setDiagOpen] = useState(false);
  const [diagText, setDiagText] = useState("");
  const [diagBusy, setDiagBusy] = useState(false);
  // Bouton « Mode local » : le message complet ne s'affiche que
  // quand on touche le bouton (pas de texte affiché par défaut).
  const [showLocalMode, setShowLocalMode] = useState(false);

  // --- barre d'état (date, heure, Internet ; IP et DNS vivent dans Réglages) ---
  const [now, setNow] = useState(Date.now());
  const [online, setOnline] = useState<boolean | null>(null);
  const [publicIp, setPublicIp] = useState<string | null>(null);
  const [serverDns, setServerDns] = useState<string[] | null>(null);

  const provider = providerById(providerId)!;
  const protocols = PROTOCOLS.filter((p) => provider.protocols.includes(p.key));
  const protocol = protocolByKey(protocolKey) || protocols[0];
  const countries = COUNTRIES.filter((c) => c.continent === continent);
  const servers = useMemo(() => {
    let list = provider.servers.filter((s) => s.cc === countryCc);
    if (showFavServers) list = list.filter((s) => favServers.includes(s.host));
    return [...list].sort((a, b) => Number(favServers.includes(b.host)) - Number(favServers.includes(a.host)));
  }, [provider, countryCc, showFavServers, favServers]);
  const effectiveServer = serverHost || servers[0]?.host || "";

  useEffect(() => {
    setLang(load(K.lang, "fr")); setDark(load(K.theme, true));
    setAccounts(load(K.accounts, [])); setSpaces(load(K.spaces, []));
    setHistory(load(K.history, [])); setCanal(load(K.canal, []));
    setSources(load(K.sources, [])); setSends(load(K.sends, []));
    setFavServers(load(K.favServers, []));
    setPin(load(K.pin, "")); setSiteToken(load(K.siteToken, ""));
    setSettings(load(K.settings, { channelName: "MesconfigsKad", chatId: "-1005771383158", dnd: false, reminderHour: 9 }));
    setOoredooProviders(load(K.ooredooProviders, {}));
    setOoredooSim(load(K.ooredooSim, ""));
    setOoredooTests(load(K.ooredooTests, []));
    setAppTests(load(K.appTests, {}));
    setOoredooSpeeds(load(K.ooredooSpeeds, []));
    setOoredooCompare(load(K.ooredooCompare, { host: "", wifi: null, mobile: null }));
    setOoredooIp(load(K.ooredooIp, null));
    setApnChecks(load(K.ooredooApnChecks, {}));
    setImportedFiles(load(K.importedFiles, []));
    setOoredooPlan(load(K.ooredooPlan, ""));
    setYoutubeRenew(load(K.youtubeRenew, ""));
    // Espace Ooredoo pré-créé à la première ouverture (jamais sauvegardé
    // avant) : si l'utilisateur le supprime, il ne revient pas tout seul.
    const savedSpacesRaw = (() => { try { return localStorage.getItem(K.spaces); } catch { return null; } })();
    if (savedSpacesRaw === null) setSpaces([{ id: "ooredoo", name: "Ooredoo", createdAt: Date.now() }]);
    setLoaded(true);
  }, []);

  // Au démarrage : si un jeton est enregistré, on charge le catalogue du
  // site original ; dès qu'il répond (jeton opérationnel), l'appli se met
  // en mode « Compte réel ». Sinon (jeton absent ou refusé, site
  // injoignable) on reste en mode local, sans message d'erreur.
  useEffect(() => {
    if (!loaded || !siteToken || apiCatalog || apiCatalogBusy) return;
    loadApiCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, siteToken]);
  useEffect(() => { if (apiCatalog) setRealMode(true); }, [apiCatalog]);

  // ---------- bouton Retour Android : navigation par historique ----------
  // Chaque changement de rubrique pousse un état dans l'historique du
  // navigateur ; le bouton Retour revient donc à la rubrique précédente
  // au lieu de fermer l'application. Sur la rubrique d'entrée (Créer),
  // Retour quitte normalement.
  const viewKey = (tb: Tab, sub: SettingsSub) => (tb === "settings" ? `settings:${sub}` : tb);
  const applyView = (view: string) => {
    if (view.startsWith("settings:")) { setTab("settings"); setSettingsSub(view.slice(9) as SettingsSub); }
    else if (["create", "accounts", "spaces", "canal", "settings"].includes(view)) setTab(view as Tab);
  };
  const goTab = (next: Tab, sub: SettingsSub = "main") => {
    if (next === tab && (next !== "settings" || sub === settingsSub)) return;
    try { window.history.pushState({ view: viewKey(next, sub) }, ""); } catch {}
    setTab(next); if (next === "settings") setSettingsSub(sub);
    window.scrollTo({ top: 0 });
  };
  const goSub = (sub: SettingsSub) => { goTab("settings", sub); };
  useEffect(() => {
    try { window.history.replaceState({ view: "create" }, ""); } catch {}
    const onPop = (e: PopStateEvent) => {
      const v = (e.state as { view?: string } | null)?.view;
      if (v) { applyView(v); window.scrollTo({ top: 0 }); }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // ---------- effacement sélectif : supprime les clés choisies du stockage
  // ET remet les états à zéro (sinon les effets de sauvegarde les réécriraient).
  const eraseSelected = (keys: string[]) => {
    const reset: Record<string, () => void> = {
      [K.accounts]: () => { setAccounts([]); },
      [K.spaces]: () => { setSpaces([]); },
      [K.history]: () => { setHistory([]); },
      [K.canal]: () => { setCanal([]); setCanalSel([]); },
      [K.pin]: () => { setPin(""); setUnlocked(false); },
      [K.siteToken]: () => { setSiteToken(""); },
    };
    keys.forEach((k) => { try { localStorage.removeItem(k); } catch {} reset[k]?.(); });
  };

  // ---------- synchro des comptes (rappels d'expiration) ----------
  // Envoie au serveur les champs du rappel seulement (ni identifiant, ni
  // mot de passe, ni lien) pour que le cron 09:24 puisse envoyer les
  // rappels J-3/J-1. À l'ouverture et à chaque changement de comptes.
  useEffect(() => {
    if (!loaded) return;
    const list = accounts.map((a) => ({ id: a.id, provider: a.provider, protocol: a.protocol, country: a.country, serverHost: a.serverHost, expiresAt: a.expiresAt, archived: a.archived, remind: a.remind !== false }));
    const gone = deletedIdsRef.current;
    deletedIdsRef.current = [];
    fetch("/api/accounts/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accounts: list, deletedIds: gone }) })
      .then((r) => r.json().catch(() => ({})))
      .then((d: any) => setLastSync(d?.ok ? new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "échec"))
      .catch(() => setLastSync("échec"));
  }, [accounts, loaded]);
  useEffect(() => { if (loaded) save(K.accounts, accounts); }, [accounts, loaded]);
  useEffect(() => { if (loaded) save(K.spaces, spaces); }, [spaces, loaded]);
  useEffect(() => { if (loaded) save(K.history, history); }, [history, loaded]);
  useEffect(() => { if (loaded) save(K.canal, canal); }, [canal, loaded]);
  useEffect(() => { if (loaded) save(K.sources, sources); }, [sources, loaded]);
  useEffect(() => { if (loaded) save(K.sends, sends); }, [sends, loaded]);
  useEffect(() => { if (loaded) save(K.favServers, favServers); }, [favServers, loaded]);
  useEffect(() => { if (loaded) save(K.lang, lang); }, [lang, loaded]);
  useEffect(() => { if (loaded) save(K.theme, dark); }, [dark, loaded]);
  useEffect(() => { if (loaded) save(K.settings, settings); }, [settings, loaded]);
  useEffect(() => { if (loaded) save(K.siteToken, siteToken); }, [siteToken, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooProviders, ooredooProviders); }, [ooredooProviders, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooSim, ooredooSim); }, [ooredooSim, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooTests, ooredooTests); }, [ooredooTests, loaded]);
  useEffect(() => { if (loaded) save(K.appTests, appTests); }, [appTests, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooSpeeds, ooredooSpeeds); }, [ooredooSpeeds, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooCompare, ooredooCompare); }, [ooredooCompare, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooIp, ooredooIp); }, [ooredooIp, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooApnChecks, apnChecks); }, [apnChecks, loaded]);
  useEffect(() => { if (loaded) save(K.importedFiles, importedFiles); }, [importedFiles, loaded]);
  useEffect(() => { if (loaded) save(K.ooredooPlan, ooredooPlan); }, [ooredooPlan, loaded]);
  useEffect(() => { if (loaded) save(K.youtubeRenew, youtubeRenew); }, [youtubeRenew, loaded]);

  useEffect(() => {
    if (result?.link) {
      QRCode.toDataURL(result.link, { width: 640, margin: 1, errorCorrectionLevel: "L" }).then(setQr).catch(() => setQr(""));
    } else setQr("");
  }, [result]);

  // (7) Autotest automatique au choix du pays : l'appli teste les
  // serveurs du pays choisi toute seule et propose le meilleur pour
  // Ooredoo. Résultats affichés dans « Créer », pas dans l'historique.
  useEffect(() => {
    if (!loaded || tab !== "create") return;
    let targets: TestTarget[] = [];
    if (!realMode) {
      const countryName = countryByCode(countryCc)?.name || countryCc;
      targets = servers.slice(0, 8).map((sv) => ({ host: sv.host, provider: provider.name, country: countryName, protocol: protocol.label }));
    } else {
      if (apiServers.length === 0) { setOoredooAuto([]); return; }
      const countryName = apiCountryObj?.label || apiCountryObj?.name || apiCountry;
      const protoLabel = apiSite === "vpnkeep" ? (apiVkProtocol || apiService) : (apiSiteObj?.services.find((x) => x.slug === apiService)?.label || apiService || "—");
      targets = apiServers.slice(0, 8).map((sv) => ({
        host: sv.host || sv.name || sv.slug || "", provider: apiSiteObj?.name || apiSite,
        country: countryName, protocol: protoLabel,
        online: sv.online, full: sv.full,
        slots: typeof sv.slots === "number" ? sv.slots : typeof sv.accounts === "number" ? sv.accounts : (typeof sv.slots === "string" ? parseInt(sv.slots, 10) || null : null),
        apiPing: typeof sv.ping === "number" ? sv.ping : (typeof sv.ping === "string" ? parseInt(sv.ping, 10) || null : null),
      })).filter((tg) => tg.host);
    }
    if (targets.length === 0) { setOoredooAuto([]); return; }
    const runId = ++ooredooRunRef.current;
    setOoredooAutoBusy(true);
    runOoredooTests(targets).then((res) => {
      if (ooredooRunRef.current === runId) { setOoredooAuto(res); setOoredooAutoBusy(false); }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, tab, realMode, countryCc, providerId, apiCountry, apiServers]);

  // Horloge de la barre d'état : mise à jour chaque seconde.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // État Internet : vrai test (fetch /api/version, délai 5 s) toutes les 10 s,
  // combiné à navigator.onLine. L'IP publique et le DNS du serveur sont lus
  // une fois au chargement via /api/network (l'IP locale et les DNS de
  // l'utilisateur ne sont pas lisibles par un navigateur).
  useEffect(() => {
    let cancelled = false;
    async function checkOnline() {
      if (!navigator.onLine) { if (!cancelled) setOnline(false); return; }
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        const res = await fetch("/api/version", { signal: ctrl.signal, cache: "no-store" });
        clearTimeout(timer);
        if (!cancelled) setOnline(res.ok);
      } catch { if (!cancelled) setOnline(false); }
    }
    async function loadNetwork() {
      try {
        const res = await fetch("/api/network", { cache: "no-store" });
        const d = await res.json();
        if (!cancelled && d.ok) {
          setPublicIp(typeof d.ip === "string" && d.ip ? d.ip : null);
          setServerDns(Array.isArray(d.dnsServers) && d.dnsServers.length ? d.dnsServers : null);
        }
      } catch { /* IP / DNS affichés « non disponible » */ }
    }
    checkOnline(); loadNetwork();
    const id = setInterval(checkOnline, 10000);
    return () => { cancelled = true; clearInterval(id); };
  }, []);

  function say(msg: string) { setToast(msg); setTimeout(() => setToast(""), 3500); }
  function logError(msg: string) {
    setLastErrors((prev) => [{ at: Date.now(), msg }, ...prev].slice(0, 5));
  }
  async function copy(text: string, msg: string) {
    try { await navigator.clipboard.writeText(text); say(msg); }
    catch { say("Copie impossible : sélectionne le texte à la main."); }
  }
  function download(name: string, content: string, mime = "text/plain;charset=utf-8") {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([content], { type: mime }));
    a.download = name; a.click(); URL.revokeObjectURL(a.href);
  }
  // (7) Ouvrir un .dark dans Dark Tunnel : dans l'APK, le pont natif
  // KadBridge ouvre le fichier directement (ACTION_VIEW, via FileProvider)
  // ; sinon (navigateur) re-téléchargement classique.
  function openDarkInApp(f: ImportedFile) {
    const bridge = (window as unknown as { KadBridge?: { openDarkFile: (b64: string, name: string) => void } }).KadBridge;
    if (bridge) {
      try { bridge.openDarkFile(btoa(f.content), f.fileName); return; } catch { /* repli téléchargement */ }
    }
    download(f.fileName, f.content, "application/octet-stream");
  }
  function exportAccounts(list: SavedAccount[], base: string) {
    const txt = list.map((a) => `${a.provider} — ${a.protocol}\n${a.country} • ${a.serverHost}:${a.port}\nUtilisateur : ${a.username}\nMot de passe : ${a.password}\nExpire le : ${fmtDate(a.expiresAt)}\nLien : ${a.link || "(pas de lien, saisie manuelle)"}\nNote : ${a.note || "-"}\n`).join("\n---\n");
    download(`${base}.txt`, txt);
    download(`${base}.json`, JSON.stringify(list.map((a) => ({ provider: a.provider, protocol: a.protocol, country: a.country, server: a.serverHost, port: a.port, username: a.username, password: a.password, expires: fmtDate(a.expiresAt), link: a.link, note: a.note, test: a.testStatus })), null, 2));
    say("Export téléchargé (.txt et .json) ✓");
  }

  function createAccount(preset?: { provider: string; protocol: string; country: string; serverHost: string }) {
    const p = preset?.provider || providerId;
    const pr = preset?.protocol || protocolKey;
    const cc = preset?.country || countryCc;
    const host = preset?.serverHost || serverHost || provider.servers.find((s) => s.cc === cc)?.host || provider.servers[0].host;
    const g = generateAccount(p, pr, cc, host);
    const prov = providerById(p)!;
    const acc: SavedAccount = {
      id: uid(), provider: prov.name, protocol: protocolByKey(pr)!.label, country: countryByCode(cc)?.name || cc,
      serverHost: host, port: protocolByKey(pr)!.port, username: g.username, password: g.password,
      config: g.config, link: g.link, days: prov.days, expiresAt: g.expiresAt, createdAt: Date.now(),
      favorite: false, tested: false, testStatus: "", testedAt: 0, note: "", archived: false, spaceIds: [],
    };
    setAccounts((prev) => [acc, ...prev]);
    setResult(acc);
    say("Compte créé ✓");
  }

  // ---------- création d'un VRAI compte via l'API du site original ----------
  // Le catalogue, les pays et les serveurs viennent du site original.
  // Le jeton est envoyé au serveur qui le relaie (jamais stocké).
  // Erreur de l'API du site original : on montre le vrai message du site quand il y en a un.
  function apiErrorText(d: { error?: string }): string {
    if (d.error === "invalid_token") return t(lang, "siteTokenInvalid");
    if (d.error === "empty" || d.error === "invalid_format") return t(lang, "siteTokenInvalidFormat");
    if (d.error === "unreachable") return t(lang, "siteTokenUnknown");
    if (d.error && d.error !== "upstream") return d.error;
    return t(lang, "realCatalogError");
  }
  // Pays du site original : certains n'ont ni « slug » ni « code », seulement un nom.
  // Le script officiel utilise slug → code → nom : on fait pareil, sinon la liste
  // des serveurs reste vide (« paramètres manquants ») et l'option affiche « (undefined) ».
  function countryKey(c: ApiCountry): string { return c.slug || c.code || c.name || c.label || c.ar_name || ""; }
  function countryLabel(c: ApiCountry): string {
    const label = c.ar_name || c.label || c.name || c.slug || c.code || "?";
    const key = countryKey(c);
    return key && key !== label ? `${label} (${key})` : label;
  }
  // VPNKeep : un protocole peut être une chaîne ("vless") ou un objet {slug, label}.
  function vkProtoSlug(p: string | { slug: string; label?: string }): string { return typeof p === "string" ? p : p.slug; }
  function vkProtoLabel(p: string | { slug: string; label?: string }): string { return typeof p === "string" ? p : (p.label || p.slug); }
  // VPNKeep : les serveurs peuvent être un dictionnaire {protocole: [...]} ou une liste (filtrée par protocole).
  function vkServersFor(proto: string): ApiServer[] {
    const raw = apiCatalog?.vpnkeep_servers;
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter((s) => !proto || s.protocol === proto || !s.protocol);
    return (raw[proto] as ApiServer[]) || [];
  }
  // Les « payloads » de l'API peuvent être des chaînes, des paires [libellé, valeur] ou des objets {value}.
  function payloadValue(x: unknown): string {
    if (typeof x === "string") return x;
    if (Array.isArray(x) && x.length >= 2) return String(x[1] ?? "");
    if (x && typeof x === "object") { const o = x as Record<string, unknown>; const v = o.value ?? o.text ?? ""; return typeof v === "string" ? v : String(v ?? ""); }
    return "";
  }
  function detailsToObj(details?: Record<string, unknown> | [string, unknown][] | Record<string, unknown>[]): Record<string, unknown> {
    if (!details) return {};
    if (Array.isArray(details)) {
      const o: Record<string, unknown> = {};
      for (const item of details) {
        if (Array.isArray(item) && item.length >= 2) o[String(item[0])] = item[1];
        else if (item && typeof item === "object") for (const [k, v] of Object.entries(item)) o[k] = v;
      }
      return o;
    }
    return details;
  }
  function strVal(o: Record<string, unknown>, keys: string[]): string {
    for (const k of keys) { const v = o[k]; if (typeof v === "string" && v) return v; }
    return "";
  }
  function parseDays(v: unknown): number | null {
    if (typeof v === "number" && v > 0) return Math.round(v);
    if (typeof v === "string") { const m = v.match(/(\d+)/); if (m) return parseInt(m[1], 10); }
    return null;
  }
  function parsePort(link: string): number | null {
    const m = link.match(/@[^:/]+:(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }
  async function loadApiCatalog() {
    if (!siteToken) { setApiCatalogError(t(lang, "realNeedToken")); return; }
    setApiCatalogBusy(true); setApiCatalogError(""); setApiMsg("");
    try {
      const res = await fetch("/api/site/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: siteToken }) });
      const d = await res.json();
      if (!d.ok || !Array.isArray(d.sites) || d.sites.length === 0) {
        setApiCatalog(null); setApiCatalogError(apiErrorText(d));
        logError(`Catalogue du site original : ${d.error || "échec"}`);
      } else {
        const cat = d as ApiCatalog;
        setApiCatalog(cat);
        const first = cat.sites[0];
        setApiSite(first.key);
        setApiService(first.services[0]?.slug || "");
        const regions = cat.sshs8_regions || [];
        if (first.key === "sshs8" && regions[0]) setApiRegion(regions[0].slug);
        // Charge les pays du premier fournisseur tout de suite.
        // v2nodes : les pays sont DANS le catalogue, pas d'appel /countries (script officiel).
        if (first.key === "vpnkeep") {
          const protos = cat.vpnkeep_protocols || [];
          const firstProto = protos[0] ? vkProtoSlug(protos[0]) : "";
          setApiVkProtocol(firstProto);
          setApiServers(vkServersFor(firstProto));
          setApiServerIdx(0);
        } else if (first.key === "v2nodes") {
          const list = (cat.v2nodes_countries as ApiCountry[]) || [];
          setApiCountries(list);
          if (list.length === 0) setApiMsg(t(lang, "realNoCountry"));
          const c0 = list[0];
          if (c0) { setApiCountry(countryKey(c0)); loadApiServers(first.key, first.services[0]?.slug || "", c0); }
        } else {
          loadApiCountries(first.key, first.services[0]?.slug || "", first.key === "sshs8" ? regions[0]?.slug : undefined);
        }
      }
    } catch { setApiCatalog(null); setApiCatalogError(t(lang, "siteTokenUnknown")); }
    setApiCatalogBusy(false);
  }
  async function loadApiCountries(siteKey: string, service: string, region?: string) {
    // v2nodes : les pays sont dans le catalogue (script officiel) — pas d'appel /countries.
    if (siteKey === "v2nodes") {
      const list = (apiCatalog?.v2nodes_countries as ApiCountry[]) || [];
      setApiCountries(list); setApiServers([]); setApiCountry(""); setApiServerIdx(0);
      if (list.length === 0) setApiMsg(t(lang, "realNoCountry"));
      const first = list[0];
      if (first) { setApiCountry(countryKey(first)); loadApiServers(siteKey, service, first); }
      return;
    }
    setApiListBusy(true); setApiCountries([]); setApiServers([]); setApiCountry(""); setApiServerIdx(0);
    try {
      const res = await fetch("/api/site/countries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: siteToken, site: siteKey, service, ...(region ? { region } : {}) }) });
      const d = await res.json();
      if (!d.ok || !Array.isArray(d.countries)) { setApiMsg(apiErrorText(d)); logError(`Pays du site original : ${d.error || "échec"}`); }
      else {
        const list = d.countries as ApiCountry[];
        setApiCountries(list);
        if (list.length === 0) setApiMsg(t(lang, "realNoCountry"));
        const first = list[0];
        if (first) { setApiCountry(countryKey(first)); loadApiServers(siteKey, service, first); }
      }
    } catch { setApiMsg(t(lang, "siteTokenUnknown")); }
    setApiListBusy(false);
  }
  async function loadApiServers(siteKey: string, service: string, country: ApiCountry) {
    setApiListBusy(true); setApiServers([]); setApiServerIdx(0);
    // Comme le script officiel : slug → code → nom (certains pays n'ont que le nom).
    const countryVal = siteKey === "v2nodes" ? (country.code || country.slug || country.name || "") : (country.slug || country.code || country.name || "");
    if (!countryVal) { setApiListBusy(false); setApiMsg(t(lang, "realNoCountryId")); logError("Serveurs du site original : pays sans identifiant."); return; }
    try {
      const res = await fetch("/api/site/servers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: siteToken, site: siteKey, service, country: countryVal, ...(country.url ? { country_url: country.url } : {}) }) });
      const d = await res.json();
      if (!d.ok || !Array.isArray(d.servers)) { setApiMsg(apiErrorText(d)); logError(`Serveurs du site original : ${d.error || "échec"}`); }
      // On garde TOUS les serveurs renvoyés : le script officiel n'en filtre aucun
      // (certains n'ont pas de « host », seulement un nom — les filtrer vidait la liste).
      else setApiServers((d.servers as ApiServer[]).filter((s) => s && (s.name || s.slug || s.host)));
    } catch { setApiMsg(t(lang, "siteTokenUnknown")); }
    setApiListBusy(false);
  }
  function pickApiSite(key: string) {
    const site = apiCatalog?.sites.find((s) => s.key === key);
    if (!site) return;
    setApiSite(key);
    const svc = site.services[0]?.slug || "";
    setApiService(svc);
    setApiMsg("");
    if (key === "vpnkeep") {
      const protos = apiCatalog?.vpnkeep_protocols || [];
      const firstProto = protos[0] ? vkProtoSlug(protos[0]) : "";
      setApiVkProtocol(firstProto);
      setApiServers(vkServersFor(firstProto));
      setApiServerIdx(0);
      setApiCountries([]);
      setApiCountry("");
    } else if (key === "v2nodes") {
      // Pays du catalogue, pas d'appel /countries (script officiel).
      const list = (apiCatalog?.v2nodes_countries as ApiCountry[]) || [];
      setApiCountries(list);
      if (list.length === 0) setApiMsg(t(lang, "realNoCountry"));
      const c0 = list[0];
      if (c0) { setApiCountry(countryKey(c0)); loadApiServers(key, svc, c0); }
    } else {
      const regions = apiCatalog?.sshs8_regions || [];
      const region = key === "sshs8" ? (regions[0]?.slug || "") : undefined;
      if (key === "sshs8") setApiRegion(region || "");
      loadApiCountries(key, svc, region);
    }
  }
  function pickApiService(slug: string) {
    setApiService(slug); setApiMsg("");
    loadApiCountries(apiSite, slug, apiSite === "sshs8" ? apiRegion : undefined);
  }
  function pickApiCountry(slugOrCode: string) {
    setApiCountry(slugOrCode); setApiMsg("");
    const c = apiCountries.find((x) => countryKey(x) === slugOrCode);
    if (c) loadApiServers(apiSite, apiService, c);
  }
  function pickApiVkProtocol(proto: string) {
    setApiVkProtocol(proto); setApiMsg("");
    setApiServers(vkServersFor(proto));
    setApiServerIdx(0);
  }
  async function createRealAccount() {
    if (!apiSiteObj || !apiServerObj || apiBusy) return;
    // Règles du script officiel : identifiant 3-20 lettres/chiffres (minuscules),
    // mot de passe SSHS8 6-30, VPNKeep 5-10, autres 3-30 — sinon l'API refuse.
    if (!apiAutoCreds) {
      const u = apiUsername.trim().toLowerCase();
      const p = apiPassword;
      const uOk = /^[a-z0-9]{3,20}$/.test(u);
      const pMax = apiSite === "sshs8" ? 30 : apiSite === "vpnkeep" ? 10 : 30;
      const pMin = apiSite === "sshs8" ? 6 : apiSite === "vpnkeep" ? 5 : 3;
      const pOk = new RegExp(`^[A-Za-z0-9]{${pMin},${pMax}}$`).test(p);
      if (!uOk || !pOk) { setApiMsg(t(lang, "realInvalidCreds")); logError("Création du vrai compte : identifiants invalides (règles du site original)."); return; }
    }
    setApiBusy(true); setApiMsg(t(lang, "realCreating"));
    try {
      const isVk = apiSite === "vpnkeep";
      // Règle reprise du rapport de Claude (matrice de fusion) : on ne réessaie
      // JAMAIS après un résultat incertain (pas de réponse) — le compte a
      // peut-être déjà été créé, une nouvelle tentative ferait un doublon.
      // On ne bascule vers le serveur suivant que quand le site a RÉPONDU
      // que ce serveur a échoué (result.success === false).
      const startIdx = apiServerIdx;
      const tried: number[] = [];
      let done: ApiCreateResponse | null = null;
      let lastErr = "";
      let uncertain = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        const idx = startIdx + attempt;
        const srv = apiServers[idx];
        if (!srv) break;
        tried.push(idx);
        if (attempt > 0) setApiMsg(t(lang, "realRetrying"));
        const countryVal = isVk
          ? (srv.slug || srv.name)
          : apiSite === "v2nodes"
            ? (apiCountryObj?.code || apiCountryObj?.slug || apiCountryObj?.name || apiCountry)
            : (apiCountryObj?.slug || apiCountryObj?.code || apiCountryObj?.name || apiCountry);
        const payload: Record<string, unknown> = {
          token: siteToken,
          site: apiSite,
          service: isVk ? apiVkProtocol : apiService,
          country: countryVal,
          server: srv,
          // VPNKeep : le script n'envoie que le serveur choisi, index 0.
          server_idx: isVk ? 0 : idx,
          servers: isVk ? [srv] : apiServers,
          username: apiAutoCreds ? "auto" : apiUsername.trim().toLowerCase(),
          password: apiAutoCreds ? "auto" : apiPassword,
          sni_bug: apiSni || "",
        };
        if (isVk) payload.vk_slug = srv.slug;
        let d: ApiCreateResponse & { error?: string };
        try {
          const res = await fetch("/api/site/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
          d = (await res.json()) as ApiCreateResponse & { error?: string };
        } catch {
          // Pas de réponse du tout : résultat incertain, on ARRÊTE (pas de doublon).
          uncertain = true;
          logError("Création du vrai compte : pas de réponse (résultat incertain, aucune nouvelle tentative).");
          break;
        }
        if (!d.ok) {
          // Le relais a répondu : « upstream » / « unreachable » = le site n'a pas
          // répondu (incertain) ; les autres erreurs sont certaines et ne
          // changeront pas sur un autre serveur (jeton, paramètres).
          if (d.error === "upstream" || d.error === "unreachable") {
            uncertain = true;
            logError("Création du vrai compte : le site n'a pas répondu (résultat incertain, aucune nouvelle tentative).");
          } else {
            lastErr = apiErrorText(d);
            logError(`Création du vrai compte : ${d.error || "échec"}`);
          }
          break;
        }
        if (!d.result?.success) { lastErr = d.result?.message || t(lang, "realFailed"); logError(`Création du vrai compte refusée : ${lastErr}`); continue; }
        done = d;
        setApiServerIdx(idx);
        break;
      }
      if (uncertain) { setApiMsg(t(lang, "realUncertain")); }
      else if (!done) { setApiMsg(lastErr || t(lang, "realFailed")); }
      else {
        const d = done;
        const srv = apiServers[tried[tried.length - 1]] || apiServerObj;
        const details = detailsToObj(d.result!.details);
        const texts = [...(d.result!.configs || []), ...(d.result!.payloads || []).map(payloadValue)].filter((x) => typeof x === "string" && x);
        const link = texts.map((x) => detectConfigLink(x)).find(Boolean) || texts.map((x) => x.trim()).find((x) => /^(vless|vmess|trojan|ss):\/\//.test(x) && isRealConfigLink(x)) || "";
        const configText = texts.join("\n\n") || link;
        const username = strVal(details, ["username", "user", "login"]) || (apiAutoCreds ? "" : apiUsername.trim().toLowerCase());
        const password = strVal(details, ["password", "pass"]) || (apiAutoCreds ? "" : apiPassword);
        const days = parseDays(details.validity ?? details.expire ?? srv.validity) ?? providerById(apiSite)?.days ?? 30;
        const port = parsePort(link) ?? 443;
        const protoLabel = isVk ? (apiVkProtocol || apiService) : (apiSiteObj.services.find((s) => s.slug === apiService)?.label || apiService || "—");
        const countryLabel = isVk ? (srv.name || "—") : (apiCountryObj?.label || apiCountryObj?.name || apiCountry);
        const acc: SavedAccount = {
          id: uid(), provider: apiSiteObj.name, protocol: protoLabel, country: countryLabel,
          serverHost: srv.host || srv.name || srv.slug || "", port, username, password,
          config: configText, link, days, expiresAt: Date.now() + days * 24 * 60 * 60 * 1000, createdAt: Date.now(),
          favorite: false, tested: false, testStatus: "", testedAt: 0, note: "", archived: false, spaceIds: [], real: true,
        };
        setAccounts((prev) => [acc, ...prev]);
        setResult(acc);
        setApiMsg(t(lang, "realCreated"));
        say(t(lang, "realCreated"));
      }
    } catch { setApiMsg(t(lang, "realUncertain")); logError("Création du vrai compte : pas de réponse du serveur."); }
    setApiBusy(false);
  }

  function deleteAccount(id: string) {
    const acc = accounts.find((a) => a.id === id);
    if (acc) setHistory((prev) => [{ id: Date.now(), provider: acc.provider, protocol: acc.protocol, country: acc.country, serverHost: acc.serverHost, createdAt: acc.createdAt, deletedAt: Date.now() }, ...prev]);
    deletedIdsRef.current.push(id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    if (result?.id === id) setResult(null);
  }
  function deleteAccountsByIds(ids: string[]) {
    const gone = accounts.filter((a) => ids.includes(a.id));
    setHistory((prev) => [...gone.map((acc) => ({ id: Date.now() + Math.random(), provider: acc.provider, protocol: acc.protocol, country: acc.country, serverHost: acc.serverHost, createdAt: acc.createdAt, deletedAt: Date.now() })), ...prev]);
    deletedIdsRef.current.push(...ids);
    setAccounts((prev) => prev.filter((a) => !ids.includes(a.id)));
    setSelected([]);
  }
  function patchAccount(id: string, patch: Partial<SavedAccount>) {
    setAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    setResult((r) => (r && r.id === id ? { ...r, ...patch } : r));
  }

  // ---------- autotest Ooredoo ----------
  // Enregistre un résultat dans l'historique local (30 derniers max).
  function recordOoredooTests(results: OoredooTestResult[]) {
    setOoredooTests((prev) => [...results, ...prev].slice(0, 30));
  }
  // (5) Tester UN compte : son serveur, ping mesuré, résultat gardé.
  async function testOoredooAccount(acc: SavedAccount) {
    const net = detectNetwork();
    const at = Date.now();
    const r = await pingHost(acc.serverHost);
    const res: OoredooTestResult = {
      id: `${at}-${acc.id}`, at, network: net, host: acc.serverHost,
      provider: acc.provider, country: acc.country, protocol: acc.protocol,
      pingMs: r.pingMs, httpOk: r.httpOk,
    };
    recordOoredooTests([res]);
    say(r.pingMs !== null
      ? `Serveur ${acc.serverHost} : ${r.pingMs} ms (${net === "mobile" ? t(lang, "ooredooMobile") : net === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")})`
      : `${acc.serverHost} : ${t(lang, "ooredooNoHttp")}`);
  }
  // Autotest manuel de l'Espace Ooredoo : les serveurs des comptes marqués.
  async function runOoredooManual() {
    const flagged = accounts.filter((a) => a.worksOnOoredoo);
    const seen = new Set<string>();
    const targets: TestTarget[] = [];
    for (const a of flagged) {
      if (a.serverHost && !seen.has(a.serverHost)) {
        seen.add(a.serverHost);
        targets.push({ host: a.serverHost, provider: a.provider, country: a.country, protocol: a.protocol });
      }
    }
    if (targets.length === 0) { say(t(lang, "ooredooNoServer")); return; }
    setOoredooBusy(true);
    const res = await runOoredooTests(targets.slice(0, 10));
    setOoredooManual(res);
    recordOoredooTests(res);
    setOoredooBusy(false);
    const best = rankOoredooTests(res)[0];
    if (best) say(`${t(lang, "ooredooBestOne")} : ${best.host} — ${bestPing(best) !== null ? `${bestPing(best)} ms` : t(lang, "ooredooNoHttp")}`);
  }

  // ---------- 1.2.0 : améliorations Ooredoo ----------
  // (1) « Tout tester » : tous les serveurs du pays choisi, tous
  // fournisseurs confondus (12 maximum), classés du meilleur au pire.
  async function runOoredooAll() {
    if (allBusy) return;
    const seen = new Set<string>();
    const targets: TestTarget[] = [];
    for (const p of PROVIDERS) {
      for (const sv of p.servers) {
        if (sv.cc !== allTestCountry) continue;
        if (seen.has(sv.host)) continue;
        seen.add(sv.host);
        const proto = p.protocols.map((k) => protocolByKey(k)?.label || k)[0] || "";
        targets.push({ host: sv.host, provider: p.name, country: countryByCode(sv.cc)?.name || sv.cc, protocol: proto });
        if (targets.length >= 12) break;
      }
      if (targets.length >= 12) break;
    }
    if (targets.length === 0) { say(t(lang, "ooredooNoServer")); return; }
    // (10) 1.3.0 : on retient si le test a été fait en WiFi.
    setAllWifiWarn(detectNetwork() === "wifi");
    setAllBusy(true);
    const res = await runOoredooTests(targets);
    setOoredooAll(res);
    recordOoredooTests(res);
    setAllBusy(false);
    const best = rankOoredooTests(res)[0];
    if (best) say(`${t(lang, "ooredooBestOne")} : ${best.host} — ${bestPing(best) !== null ? `${bestPing(best)} ms` : t(lang, "ooredooNoHttp")}`);
  }
  // (6) Vérifier que le VPN marche vraiment : IP publique actuelle.
  async function checkMyIp() {
    if (ipBusy) return;
    setIpBusy(true); setIpError("");
    const r = await checkIp();
    if (!r) setIpError(t(lang, "ooredooIpFail"));
    else setOoredooIp({ at: Date.now(), ip: r.ip, country: r.country, city: r.city, network: detectNetwork() });
    setIpBusy(false);
  }
  // (5) Enregistrer une vitesse mesurée dans l'appli tunnel (fast.com).
  // 1.3.0 : on attache le serveur du moment pour que le classement
  // Ooredoo puisse tenir compte des vitesses réelles.
  function saveSpeed() {
    const v = parseFloat(speedInput.replace(",", "."));
    if (!v || v <= 0) { say(t(lang, "ooredooSpeedBad")); return; }
    setOoredooSpeeds((prev) => [{ id: `${Date.now()}`, at: Date.now(), mbps: v, network: detectNetwork(), host: ooredooBestNow?.host || ooredooServers[0]?.host || "" }, ...prev].slice(0, 20));
    setSpeedInput("");
    say(t(lang, "ooredooSpeedSaved"));
  }
  // (8) Comparer WiFi et Ooredoo : le même serveur, deux réseaux.
  async function compareTest(which: "wifi" | "mobile") {
    const host = ooredooServers[0]?.host || "";
    if (!host || compareBusy) return;
    setCompareBusy(which);
    const r = await pingHost(host);
    const slot: OoredooCompareSlot = { at: Date.now(), pingMs: r.pingMs, host };
    setOoredooCompare((prev) => ({ host, wifi: which === "wifi" ? slot : prev.wifi, mobile: which === "mobile" ? slot : prev.mobile }));
    setCompareBusy("");
    say(r.pingMs !== null ? `${host} : ${r.pingMs} ms` : `${host} : ${t(lang, "ooredooNoHttp")}`);
  }
  // (10) Exporter la liste Ooredoo (.txt) : serveurs et comptes qui
  // marchent, sans jamais le mot de passe ni le lien de configuration.
  // quiet = sans toast (utilisé par l'export complet 1.3.0).
  function exportOoredooList(quiet = false) {
    const works = accounts.filter((a) => a.worksOnOoredoo);
    if (works.length === 0) { say(t(lang, "ooredooExportEmpty")); return; }
    const lines: string[] = [];
    lines.push("KadConfig — Ooredoo");
    lines.push(`Exporté le ${fmtDateTime(Date.now())}`);
    lines.push("");
    lines.push(`${t(lang, "ooredooAccounts")} (${works.length}) :`);
    for (const a of works) {
      const test = ooredooTestByHost.get(a.serverHost);
      lines.push(`- ${a.provider} — ${a.protocol} — ${a.country} — ${a.serverHost}:${a.port} — ${t(lang, "expires")} ${fmtDate(a.expiresAt)}${test && bestPing(test) !== null ? ` — ping ${bestPing(test)} ms` : ""}`);
    }
    lines.push("");
    lines.push(`${t(lang, "ooredooServers")} :`);
    for (const sv of ooredooServers) lines.push(`- ${sv.host} — ${sv.country} • ${sv.protocol} (${sv.provider})`);
    const best = ooredooManualBest[0] || ooredooAutoBest;
    if (best) { lines.push(""); lines.push(`${t(lang, "ooredooBestOne")} : ${best.host} — ${best.country} • ${best.protocol}`); }
    download("kadconfig-ooredoo.txt", lines.join("\n"));
    if (!quiet) say(t(lang, "ooredooExportDone"));
  }
  // (11) Assistant Ooredoo : une question à la fois.
  const ooAsstReset = () => { setOoAsstStep("test"); setOoAsstMsg(""); };
  async function ooAsstTest() {
    const flagged = accounts.filter((a) => a.worksOnOoredoo);
    if (flagged.length === 0) { setOoAsstMsg(t(lang, "ooredooNoServer")); return; }
    setOoAsstMsg("");
    await runOoredooManual();
    setOoAsstMsg(t(lang, "ooredooAsstTested"));
    setOoAsstStep("apn");
  }
  function ooAsstMark() {
    const best = rankOoredooTests(ooredooManual)[0] || ooredooAutoBest;
    if (!best) { setOoAsstStep("done"); return; }
    for (const a of accounts.filter((x) => x.serverHost === best.host)) patchAccount(a.id, { worksOnOoredoo: true });
    setOoAsstMsg(t(lang, "ooredooAsstMarked"));
    setOoAsstStep("done");
  }

  // ---------- 1.3.0 : fichiers importés, SNI, test sur la puce ----------
  // Nom affiché d'un fichier importé : le « name » du JSON base64 après
  // « darktunnel:// » quand il existe, sinon le nom du fichier sans extension.
  function decodeImportedName(fileName: string, content: string): string {
    const txt = content.trim();
    if (txt.startsWith("darktunnel://")) {
      try {
        let b = txt.slice("darktunnel://".length).replace(/-/g, "+").replace(/_/g, "/");
        b += "=".repeat((-b.length % 4 + 4) % 4);
        const bin = atob(b);
        const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
        if (json && typeof json.name === "string" && json.name.trim()) return json.name.trim();
      } catch { /* nom du fichier */ }
    }
    return fileName.replace(/\.(dark|npv|hc)$/i, "") || fileName;
  }
  // (1) Importer des fichiers .dark / .npv / .hc : lus en texte, gardés
  // en localStorage seulement — jamais envoyés au serveur.
  async function importConfigFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const added: ImportedFile[] = [];
    for (const f of Array.from(files)) {
      const m = f.name.match(/\.(dark|npv|hc)$/i);
      if (!m) continue;
      try {
        const content = await f.text();
        if (!content.trim()) continue;
        added.push({ id: uid(), name: decodeImportedName(f.name, content), fileName: f.name, ext: m[1].toLowerCase() as "dark" | "npv" | "hc", content, createdAt: Date.now(), internetConfig: true });
      } catch { /* fichier illisible, on passe au suivant */ }
    }
    if (added.length === 0) { say(t(lang, "importFilesNone")); return; }
    setImportedFiles((prev) => [...added, ...prev]);
    say(t(lang, "importFilesDone"));
  }
  // (9) Export complet : la liste .txt + chaque fichier importé
  // (téléchargements séparés, sans mot de passe ni lien).
  function exportOoredooFull() {
    const works = accounts.filter((a) => a.worksOnOoredoo);
    if (works.length === 0 && importedFiles.length === 0) { say(t(lang, "ooredooExportEmpty")); return; }
    if (works.length > 0) exportOoredooList(true);
    for (const f of importedFiles) download(f.fileName, f.content, "application/octet-stream");
    say(t(lang, "exportFullDone"));
  }
  // (4 + 11) Réglage optimal automatique : teste chaque host de la liste
  // et remplit le SNI avec le plus rapide (jamais présenté comme vérifié).
  async function autoSni() {
    if (sniAutoBusy) return;
    setSniAutoBusy(true); setSniAutoMsg(t(lang, "sniAutoTesting"));
    const res = await testHosts(HOST_SNI_PRESETS);
    const ok = res.filter((r) => r.ms !== null).sort((a, b) => (a.ms as number) - (b.ms as number));
    if (ok.length === 0) setSniAutoMsg(t(lang, "sniAutoFail"));
    else { setApiSni(ok[0].host); setSniPreset(ok[0].host); setSniAutoMsg(t(lang, "sniAutoDone").replace("{host}", ok[0].host)); }
    setSniAutoBusy(false);
  }
  // (6) « Tester sur la puce » : marque le compte choisi comme
  // « Ça marche sur Ooredoo » + « Config internet ».
  function simMark() {
    const acc = accounts.find((a) => a.id === simAccId) || accounts[0];
    if (!acc) return;
    patchAccount(acc.id, { worksOnOoredoo: true, internetConfig: true });
    say(t(lang, "testOnSimMarked"));
    setSimStep(0); setSimChecked(false);
  }

  async function sendViaBot(acc: SavedAccount) {
    const text = `🔐 KadConfig — Nouveau compte\n\nFournisseur : ${acc.provider}\nProtocole : ${acc.protocol}\nPays : ${acc.country}\nServeur : ${acc.serverHost}:${acc.port}\nUtilisateur : ${acc.username}\nMot de passe : ${acc.password}\nExpire le : ${fmtDate(acc.expiresAt)}\n\nLien : ${acc.link || "(saisie manuelle)"}`;
    try {
      const res = await fetch("/api/telegram/send", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: settings.chatId, text, accountLabel: `${acc.provider} — ${acc.protocol} (${acc.serverHost})` }) });
      const data = await res.json();
      setSends((prev) => [{ id: Date.now(), accountLabel: `${acc.provider} — ${acc.protocol} (${acc.serverHost})`, destination: settings.chatId, method: "Bot (relais serveur)", ok: Boolean(data.ok), detail: data.ok ? "Envoyé" : (data.error || "Échec"), sentAt: Date.now() }, ...prev]);
      if (!data.ok) logError(`Envoi par bot refusé : ${data.error || "échec"}`);
      say(data.ok ? `Envoyé automatiquement par le bot dans ${settings.chatId} ✓` : `Échec de l'envoi par bot : ${data.error || ""}`);
    } catch { logError("Envoi par bot : pas de réponse du serveur."); say("Échec de l'envoi par bot : pas de réponse du serveur."); }
  }
  async function testConnection() {
    setTestResult("Test en cours…");
    try {
      const res = await fetch("/api/telegram/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: settings.chatId }) });
      const d = await res.json();
      if (!d.ok) logError(`Test de connexion Telegram : ${d.error || "échec"}`);
      setTestResult(d.ok ? `✓ Connexion OK : le serveur joint Telegram, token valide et canal accessible. Bot @${d.bot?.username} — ${d.bot?.name}. Canal accessible : ${d.chat?.title} [${d.chat?.type}, id ${d.chat?.id}]. Aucun message de test n'a été posté.` : `✗ ${d.error || "Échec du test."}`);
    } catch { logError("Test de connexion Telegram : pas de réponse du serveur."); setTestResult("✗ Échec du test : pas de réponse du serveur."); }
  }
  // Test du jeton du site original (différent du jeton Telegram du bot).
  // Le jeton n'est jamais affiché ni enregistré par le test : il est
  // envoyé au serveur qui le vérifie auprès du site original, puis l'oublie.
  async function testSiteToken() {
    setSiteTokenResult(t(lang, "siteTokenTesting"));
    try {
      const res = await fetch("/api/site-token/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: siteToken }) });
      const d = await res.json();
      const key = d.status === "valid" ? "siteTokenValid" : d.status === "unverified" ? "siteTokenUnverified" : d.status === "invalid" ? "siteTokenInvalid" : d.status === "empty" ? "siteTokenEmpty" : d.status === "invalid_format" ? "siteTokenInvalidFormat" : "siteTokenUnknown";
      setSiteTokenResult(t(lang, key));
    } catch { logError("Test du jeton du site : pas de réponse du serveur."); setSiteTokenResult(t(lang, "siteTokenUnknown")); }
  }

  async function refreshCanal() {
    setCanalMsg("Lecture du canal…");
    try {
      const res = await fetch(`/api/canal?sources=${encodeURIComponent(JSON.stringify(sources.filter((s) => s.enabled && !s.isDefault).map((s) => ({ id: s.id, name: s.name, chatId: s.chatId }))))}`);
      const d = await res.json();
      if (d.ok) {
        const incoming: ChannelMessage[] = d.messages || [];
        setCanal((prev) => {
          const known = new Set(prev.map((m) => m.updateId));
          const merged = [...incoming.filter((m) => !known.has(m.updateId)), ...prev];
          return merged.sort((a, b) => b.date - a.date);
        });
        setCanalMsg(d.fetched > 0 ? `✓ ${d.fetched} nouveau(x) message(s) du canal récupéré(s) via le relais serveur` : "✓ Aucun nouveau message du canal depuis la dernière lecture.");
      } else { logError(`Lecture du canal : ${d.error || "échec"}`); setCanalMsg(`✗ ${d.error || "Lecture impossible : vérifie le token dans les variables d'environnement Vercel."}`); }
    } catch { logError("Lecture du canal : pas de réponse du serveur."); setCanalMsg("✗ Lecture impossible : pas de réponse du serveur."); }
  }

  // ---------- Assistant Sources : ajout guidé d'une chaîne ----------
  const asstReset = () => { setAsstStep("idle"); setAsstInput(""); setAsstMsg(""); setAsstResolved(null); setAsstManual(false); };
  async function asstVerify() {
    const v = asstInput.trim();
    if (!v || asstBusy) return;
    setAsstBusy(true); setAsstMsg("");
    try {
      const r = await fetch("/api/canal/resolve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: v }) });
      const d = await r.json();
      if (!d.ok) { setAsstMsg(d.error || t(lang, "asstNotFound")); setAsstBusy(false); return; }
      setAsstResolved({ id: String(d.chat.id), title: d.chat.title || v, type: d.chat.type || "", botIsMember: !!d.botIsMember, botStatus: d.botStatus || null });
      setAsstMsg(d.message || "");
      setAsstStep("resolved");
    } catch { setAsstMsg("Test impossible : pas de réponse du serveur."); }
    setAsstBusy(false);
  }
  async function asstTest() {
    if (!asstResolved || asstBusy) return;
    setAsstBusy(true);
    try {
      const r = await fetch("/api/sources/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: asstResolved.id }) });
      const d = await r.json();
      if (!d.ok) { setAsstMsg(d.error || "Test impossible."); setAsstBusy(false); return; }
      setAsstResolved((prev) => prev ? { ...prev, botIsMember: !!d.botIsMember, botStatus: d.botStatus || prev.botStatus } : prev);
      setAsstMsg(d.message || "");
      setAsstStep("tested");
    } catch { setAsstMsg("Test impossible : pas de réponse du serveur."); }
    setAsstBusy(false);
  }
  async function asstAdd() {
    if (!asstResolved) return;
    const s: ChannelSource = { id: uid(), name: asstResolved.title, chatId: asstResolved.id, isDefault: false, enabled: true, createdAt: Date.now() };
    setSources((prev) => [...prev, s]);
    try {
      const r = await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, chatId: s.chatId }) });
      const d = await r.json(); if (!d.ok) say(d.error || "Source ajoutée localement seulement.");
    } catch { /* ajout local */ }
    setAsstStep("done");
  }
  async function renameSource(id: string, name: string) {
    setSources((prev) => prev.map((s) => s.id === id ? { ...s, name } : s));
    try { await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "rename", id, name }) }); } catch { /* local */ }
  }
  async function toggleSource(id: string, enabled: boolean) {
    setSources((prev) => prev.map((s) => s.id === id ? { ...s, enabled } : s));
    try { await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle", id, enabled }) }); } catch { /* local */ }
  }
  async function deleteSource(id: string) {
    setSources((prev) => prev.filter((x) => x.id !== id));
    try { await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", id }) }); } catch { /* local */ }
  }

  const visibleAccounts = useMemo(() => {
    const q = accSearch.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((a) => [a.provider, a.protocol, a.country, a.serverHost, a.note].join(" ").toLowerCase().includes(q));
  }, [accounts, accSearch]);

  const expiring = accounts.filter((a) => !a.archived && daysLeft(a.expiresAt) <= 3);
  const ooredooAutoBest = rankOoredooTests(ooredooAuto)[0];
  // 1.3.0 : classement par vitesse réelle quand elle existe.
  const ooredooSpeedMap = useMemo(() => speedByHost(ooredooSpeeds), [ooredooSpeeds]);
  const ooredooManualBest = rankOoredooTestsWithSpeed(ooredooManual, ooredooSpeedMap).slice(0, 3);
  // 1.2.0 : meilleurs par protocole (d'après les derniers tests :
  // manuel, automatique du pays choisi, « Tout tester »).
  const ooredooTopProto = useMemo(() => {
    const seen = new Set<string>();
    const all: OoredooTestResult[] = [];
    for (const r of [...ooredooManual, ...ooredooAuto, ...ooredooAll]) {
      if (!seen.has(r.host)) { seen.add(r.host); all.push(r); }
    }
    return groupTopByProtocol(all, ooredooSpeedMap);
  }, [ooredooManual, ooredooAuto, ooredooAll, ooredooSpeedMap]);
  // 1.2.0 : statut en direct du site original (quand il est chargé).
  const ooredooLiveByHost = useMemo(() => {
    const m = new Map<string, { online?: boolean; full?: boolean; slots?: number | null; ping?: number | null }>();
    for (const sv of apiServers) {
      const host = sv.host || sv.name || sv.slug || "";
      if (host) m.set(host, { online: sv.online, full: sv.full, slots: typeof sv.slots === "number" ? sv.slots : typeof sv.accounts === "number" ? sv.accounts : null, ping: typeof sv.ping === "number" ? sv.ping : null });
    }
    return m;
  }, [apiServers]);
  // 1.2.0 : carte Ooredoo (page Créer) — meilleur serveur du moment,
  // comptes qui marchent, prochain compte qui expire.
  const ooredooBestNow = ooredooManualBest[0] || ooredooAutoBest || (ooredooTests.length > 0 ? rankOoredooTests(ooredooTests)[0] : undefined);
  const ooredooWorksCount = accounts.filter((a) => a.worksOnOoredoo).length;
  const ooredooNextExpiry = useMemo(() => {
    const list = accounts.filter((a) => a.worksOnOoredoo && !a.archived).sort((x, y) => x.expiresAt - y.expiresAt);
    return list[0] || null;
  }, [accounts]);
  // 1.2.0 : historique groupé par serveur (dernier test + nombre).
  const historyByServer = useMemo(() => {
    const counts = new Map<string, number>();
    const last = new Map<string, OoredooTestResult>();
    for (const r of ooredooTests) {
      counts.set(r.host, (counts.get(r.host) || 0) + 1);
      if (!last.has(r.host)) last.set(r.host, r);
    }
    return [...last.entries()].slice(0, 8).map(([host, r]) => ({ host, count: counts.get(host) || 0, last: r }));
  }, [ooredooTests]);
  // 1.3.0 : jours restants avant le renouvellement du forfait YouTube.
  const youtubeRenewInfo = useMemo(() => {
    if (!youtubeRenew) return null;
    const m = youtubeRenew.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return { days: Math.max(0, Math.ceil((target.getTime() - today.getTime()) / 86400000)), at: target.getTime() };
  }, [youtubeRenew]);
  // 1.3.0 : compte choisi pour « Tester sur la puce ».
  const simAccount = accounts.find((a) => a.id === simAccId) || accounts[0];
  // Bouton Assistant général : pistes d'aide, une par une.
  const GEN_TRACKS: { id: GenTrack; labelKey: string; steps: string[]; go: () => void }[] = [
    { id: "create", labelKey: "genAsstCreate", steps: ["genAsstCreateS1", "genAsstCreateS2", "genAsstCreateS3"], go: () => goTab("create") },
    { id: "source", labelKey: "genAsstSource", steps: ["genAsstSourceS1", "genAsstSourceS2", "genAsstSourceS3"], go: () => goTab("canal") },
    { id: "apps", labelKey: "genAsstApps", steps: ["genAsstAppsS1", "genAsstAppsS2", "genAsstAppsS3"], go: () => { goTab("spaces"); setSpaceView("ooredoo"); } },
    { id: "ooredoo", labelKey: "genAsstOoredoo", steps: ["genAsstOoredooS1", "genAsstOoredooS2", "genAsstOoredooS3"], go: () => { goTab("spaces"); setSpaceView("ooredoo"); } },
    { id: "reminders", labelKey: "genAsstReminders", steps: ["genAsstRemindersS1", "genAsstRemindersS2", "genAsstRemindersS3"], go: () => goTab("settings") },
    { id: "sni", labelKey: "genAsstSni", steps: ["genAsstSniS1", "genAsstSniS2", "genAsstSniS3"], go: () => { setRealMode(true); goTab("create"); } },
  ];
  const genTrack = GEN_TRACKS.find((x) => x.id === genAsstTrack) || null;
  const ooredooServers = useMemo(() => {
    const seen = new Set<string>();
    const list: { host: string; country: string; protocol: string; provider: string }[] = [];
    for (const a of accounts.filter((x) => x.worksOnOoredoo)) {
      const k = `${a.serverHost}|${a.country}|${a.protocol}`;
      if (a.serverHost && !seen.has(k)) { seen.add(k); list.push({ host: a.serverHost, country: a.country, protocol: a.protocol, provider: a.provider }); }
    }
    return list;
  }, [accounts]);
  const ooredooTestByHost = useMemo(() => {
    const m = new Map<string, OoredooTestResult>();
    for (const r of ooredooTests) if (!m.has(r.host)) m.set(r.host, r);
    return m;
  }, [ooredooTests]);
  const unreadCount = canal.filter((m) => !m.read).length;
  const canalFiltered = useMemo(() => {
    let list = [...canal];
    const now = new Date(); const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (canalView === "accounts") list = list.filter((m) => m.configLink);
    else if (canalView === "infos") list = list.filter((m) => !m.configLink);
    else if (canalView === "unread") list = list.filter((m) => !m.read);
    else if (canalView === "read") list = list.filter((m) => m.read);
    else if (canalView === "today") list = list.filter((m) => m.date >= startDay);
    else if (canalView === "yesterday") list = list.filter((m) => m.date >= startDay - 86400000 && m.date < startDay);
    else if (canalView === "week") list = list.filter((m) => m.date >= startDay - 6 * 86400000);
    else if (canalView === "older") list = list.filter((m) => m.date < startDay - 6 * 86400000);
    else if (canalView.startsWith("prov:")) list = list.filter((m) => m.text.includes(canalView.slice(5)));
    else if (canalView.startsWith("country:")) list = list.filter((m) => m.text.includes(canalView.slice(8)));
    else if (canalView.startsWith("proto:")) list = list.filter((m) => m.configLink.toLowerCase().startsWith(canalView.slice(6).toLowerCase()));
    else if (canalView.startsWith("src:")) list = list.filter((m) => m.sourceId === canalView.slice(4));
    const q = canalSearch.trim().toLowerCase();
    if (q) list = list.filter((m) => m.text.toLowerCase().includes(q) || m.sourceName.toLowerCase().includes(q));
    return list;
  }, [canal, canalView, canalSearch]);
  const canalPageItems = canalFiltered.slice(0, canalShown);

  const spaceAccounts = useMemo(() => {
    if (spaceView === "ooredoo") return accounts.filter((a) => a.worksOnOoredoo || a.spaceIds.includes("ooredoo"));
    if (spaceView === "all") return accounts;
    if (spaceView === "fav") return accounts.filter((a) => a.favorite);
    if (spaceView === "totest") return accounts.filter((a) => !a.tested);
    if (spaceView === "tested") return accounts.filter((a) => a.tested);
    if (spaceView === "soon") return accounts.filter((a) => !a.archived && daysLeft(a.expiresAt) <= 3);
    if (spaceView === "expired") return accounts.filter((a) => daysLeft(a.expiresAt) === 0 && a.expiresAt < Date.now());
    if (spaceView === "archived") return accounts.filter((a) => a.archived);
    if (spaceView.startsWith("prov:")) return accounts.filter((a) => a.provider === spaceView.slice(5));
    if (spaceView.startsWith("country:")) return accounts.filter((a) => a.country === spaceView.slice(8));
    if (spaceView.startsWith("proto:")) return accounts.filter((a) => a.protocol.includes(spaceView.slice(6)));
    if (spaceView.startsWith("space:")) return accounts.filter((a) => a.spaceIds.includes(spaceView.slice(6)));
    return accounts;
  }, [accounts, spaceView]);
  const spaceVisible = useMemo(() => {
    let list = spaceAccounts;
    if (spaceView === "ooredoo" && ooredooFilter) list = list.filter((a) => a.worksOnOoredoo);
    const q = spaceSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((a) => [a.provider, a.protocol, a.country, a.serverHost, a.note].join(" ").toLowerCase().includes(q));
  }, [spaceAccounts, spaceSearch, spaceView, ooredooFilter]);

  const spaceLabel = (v: string): string => {
    if (v === "ooredoo") return `📶 Ooredoo (${accounts.filter((a) => a.worksOnOoredoo || a.spaceIds.includes("ooredoo")).length})`;
    if (v === "all") return `Tous les comptes (${accounts.length})`;
    if (v === "fav") return `Favoris (${accounts.filter((a) => a.favorite).length})`;
    if (v === "totest") return `🧪 ${t(lang, "toTest")} (${accounts.filter((a) => !a.tested).length})`;
    if (v === "tested") return `✓ ${t(lang, "tested")} (${accounts.filter((a) => a.tested).length})`;
    if (v === "soon") return `Bientôt expirés (${expiring.length})`;
    if (v === "expired") return `Expirés (${accounts.filter((a) => a.expiresAt < Date.now()).length})`;
    if (v === "archived") return `Archives (${accounts.filter((a) => a.archived).length})`;
    if (v.startsWith("prov:")) return `${v.slice(5)} (${accounts.filter((a) => a.provider === v.slice(5)).length})`;
    if (v.startsWith("country:")) return `${v.slice(8)} (${accounts.filter((a) => a.country === v.slice(8)).length})`;
    if (v.startsWith("proto:")) return `${v.slice(6)} (${accounts.filter((a) => a.protocol.includes(v.slice(6))).length})`;
    if (v.startsWith("space:")) { const s = spaces.find((x) => x.id === v.slice(6)); return s ? `${s.name} (${accounts.filter((a) => a.spaceIds.includes(s.id)).length})` : v; }
    return v;
  };

  // ---------- autodiagnostic ----------
  // Le rapport ne contient JAMAIS de secret : ni token du bot, ni jeton
  // du site, ni mot de passe, ni lien de configuration complet, ni
  // identifiant de canal. Seulement des libellés, des états et des compteurs.
  function localDataSize(): string {
    let bytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || "";
        if (k.startsWith("kadconfig_")) bytes += (localStorage.getItem(k) || "").length;
      }
    } catch { /* stockage illisible */ }
    return bytes < 1024 ? `${bytes} o` : `${(bytes / 1024).toFixed(1)} Ko`;
  }
  async function openDiag() {
    setDiagBusy(true);
    let tokenConfigured: boolean | null = null;
    let serverVersion = "";
    try {
      const r = await fetch("/api/settings", { cache: "no-store" });
      const d = await r.json();
      tokenConfigured = typeof d.tokenConfigured === "boolean" ? d.tokenConfigured : null;
    } catch { logError("Autodiagnostic : /api/settings sans réponse."); }
    try {
      const r = await fetch("/api/version", { cache: "no-store" });
      const d = await r.json();
      serverVersion = d.label || "";
    } catch { /* la version affichée sert de secours */ }
    const botAdmin = testResult.startsWith("✓ Connexion OK")
      ? "oui (dernier test de connexion réussi)"
      : "non testé (appuie sur « Tester la connexion » dans Réglages)";
    const btnState = (visible: boolean, enabled: boolean) => `${visible ? "visible" : "masqué"}, ${enabled ? "activé" : "désactivé"}`;
    const lines: string[] = [];
    lines.push("# Autodiagnostic — KadConfig");
    lines.push("");
    lines.push(`- Version de l'application : ${APP_VERSION_LABEL}`);
    lines.push(`- Version du serveur : ${serverVersion || "non lue (même version que l'application)"}`);
    lines.push(`- Date et heure du rapport : ${new Date().toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}`);
    lines.push(`- Langue de l'application : ${lang} — Thème : ${dark ? "sombre" : "clair"}`);
    lines.push("");
    lines.push("## Réseau");
    lines.push(`- En ligne : ${online === null ? "vérification en cours" : online ? "oui" : "non"}`);
    lines.push(`- IP publique : ${publicIp || "non disponible"}`);
    lines.push(`- DNS du serveur : ${serverDns ? serverDns.join(", ") : "non disponible"}`);
    lines.push("");
    lines.push("## Pages et rubriques");
    const tabs: { id: Tab; label: string; extra?: string }[] = [
      { id: "create", label: "➕ Créer" }, { id: "accounts", label: "📋 Comptes" },
      { id: "spaces", label: "📁 Espaces" }, { id: "canal", label: "📨 Canal", extra: `${unreadCount} message(s) non lu(s)` },
      { id: "settings", label: "⚙️ Réglages" },
    ];
    for (const tb of tabs) lines.push(`- ${tb.label} : visible, ${tab === tb.id ? "rubrique active" : "rubrique inactive"}${tb.extra ? ` — ${tb.extra}` : ""}`);
    lines.push(`- Statistiques : dans Réglages (sous-page, ${settingsSub === "stats" ? "ouverte" : "fermée"})`);
    lines.push(`- Historique : dans Réglages (sous-page, ${settingsSub === "history" ? "ouverte" : "fermée"})`);
    lines.push(`- FAQ : dans Réglages (sous-page, ${settingsSub === "faq" ? "ouverte" : "fermée"})`);
    lines.push("");
    lines.push("## Boutons et contrôles");
    lines.push(`- Navigation basse : Créer / Comptes / Espaces / Canal / Réglages — toutes visibles, activées`);
    lines.push(`- Bouton Retour Android : navigation par historique — Retour revient à la rubrique précédente (et à la sous-page Réglages), et quitte l'application sur « Créer »`);
    lines.push(`- En-tête : thème (${dark ? "sombre, bouton « ☀️ Thème clair »" : "clair, bouton « 🌙 Thème sombre »"}), langue (${lang})`);
    lines.push(`- Créer — Fournisseurs : ${PROVIDERS.map((p) => p.name).join(", ")} — actif : ${provider.name}`);
    lines.push(`- Créer — Protocoles : ${protocols.map((p) => p.label).join(", ")} — actif : ${protocol.label}`);
    lines.push(`- Créer — Continents : Europe, Afrique, Asie, Amérique du Nord, Amérique du Sud, Océanie — actif : ${continent}`);
    lines.push(`- Créer — Pays (menu déroulant) : ${countryByCode(countryCc)?.name || countryCc} — ${btnState(true, countries.length > 0)}`);
    lines.push(`- Créer — Serveur (menu déroulant) : ${effectiveServer || "aucun"} — ${btnState(true, servers.length > 0)}`);
    lines.push(`- Créer — « ★ Serveurs favoris » : ${btnState(true, true)} — filtre ${showFavServers ? "activé" : "désactivé"} (${favServers.length} serveur(s) favori(s))`);
    lines.push(`- Créer — « Serveur au hasard » : ${btnState(true, true)}`);
    lines.push(`- Créer — « Créer le compte » : ${btnState(true, servers.length > 0)}`);
    lines.push(`- Créer — Mode : ${realMode ? "réel (API)" : "local (test)"} — boutons « ✓ Compte réel (API) » / « Compte local (test) » : visibles, activés`);
    lines.push(`- Créer (réel) — Catalogue : ${apiCatalog ? `chargé (${apiCatalog.sites.length} fournisseurs)` : "non chargé"}${apiCatalogError ? ` — erreur : ${apiCatalogError}` : ""}`);
    lines.push(`- Créer (réel) — Fournisseur : ${apiSite || "—"} — Service : ${apiService || "—"} — Région : ${apiRegion || "—"} — Pays : ${apiCountryObj ? countryLabel(apiCountryObj) : (apiCountry || "—")} (${apiCountries.length} chargé(s)) — Serveur : ${apiServerObj ? (apiServerObj.name || apiServerObj.host || apiServerObj.slug || "?") : "aucun"} (${apiServers.length} chargé(s))`);
    lines.push(`- Créer (réel) — « Créer le vrai compte » : ${btnState(true, !!apiServerObj && !apiBusy && !apiListBusy)} — identifiants auto : ${apiAutoCreds ? "oui" : "non"} — SNI : ${apiSni ? "saisi" : "vide"}`);
    lines.push(`- Créer (réel) — Dernier message de l'API : ${apiMsg || apiCatalogError || "aucun"}`);
    lines.push(`- Mes comptes — Recherche : ${btnState(true, true)} — texte : ${accSearch ? "« " + accSearch + " »" : "vide"}`);
    lines.push(`- Mes comptes — « Exporter » (.txt + .json) : ${btnState(true, accounts.length > 0)}`);
    lines.push(`- Mes comptes — « Supprimer la sélection » : ${btnState(true, selected.length > 0)} (${selected.length} sélectionné(s))`);
    lines.push(`- Mes comptes — « Supprimer par groupe » : ${btnState(true, !!groupDelete)}`);
    lines.push(`- Mes comptes — « Supprimer TOUS les comptes » : ${btnState(true, accounts.length > 0)}`);
    lines.push(`- Mes comptes — Code d'accès : ${pin ? "défini (4 à 8 chiffres, valeur jamais affichée)" : "non défini"} — ${pin && !unlocked ? "comptes verrouillés en attente du code" : "comptes déverrouillés"}`);
    lines.push(`- Mes comptes — par carte de compte (repliée par défaut) : « Copier », « Envoyer » visibles ; « Favori », « Ça marche », « Ça ne marche pas », « Dupliquer », « Archiver », « Supprimer », « Déplacer vers un espace » visibles après dépliage`);
    lines.push(`- Espaces — « Créer l'espace » : ${btnState(true, true)} — texte : ${newSpace ? "« " + newSpace + " »" : "vide"}`);
    lines.push(`- Espaces — « Choisir un espace » (menu déroulant) : ${spaceLabel(spaceView)} — ${btnState(true, true)}`);
    lines.push(`- Espaces — Recherche : ${btnState(true, true)}`);
    lines.push(`- Canal — « Actualiser » : ${btnState(true, true)}`);
    lines.push(`- Canal — « Supprimer TOUS les messages » : ${btnState(true, canal.length > 0)} (${canal.length} message(s))`);
    lines.push(`- Canal — « Supprimer la sélection » : ${btnState(true, canalSel.length > 0)} (${canalSel.length} sélectionné(s))`);
    lines.push(`- Canal — « Ajouter une source » : ${btnState(true, true)} — nom : ${newSourceName || "vide"}, identifiant : ${newSourceId ? "saisi (valeur jamais affichée dans ce rapport)" : "vide"}`);
    lines.push(`- Canal — Filtres (pastilles, une ligne) : actif : ${canalView} — recherche : ${canalSearch || "vide"}`);
    lines.push(`- Canal — « Charger plus de messages » : ${btnState(true, canalFiltered.length > canalShown)} (${canalPageItems.length} affiché(s) sur ${canalFiltered.length})`);
    lines.push(`- Réglages — « Enregistrer les réglages » : ${btnState(true, true)}`);
    lines.push(`- Réglages — « Tester la connexion » : ${btnState(true, true)} — dernier résultat : ${testResult ? "voir ci-dessous (Réglages Telegram)" : "aucun test fait"}`);
    lines.push(`- Réglages — « Tester le jeton » : ${btnState(true, !!siteToken)} — jeton saisi : ${siteToken ? "oui (valeur jamais affichée)" : "non"}`);
    lines.push(`- Réglages — « Sauvegarder mes réglages » / « Restaurer mes réglages » : ${btnState(true, true)}`);
    lines.push(`- Réglages — « Effacer des données » : ${btnState(true, true)} — cases à cocher par donnée (comptes, espaces, historique, Canal, code, jeton) + « Tout effacer » ; protégé par le code d'accès quand il est défini (sinon, simple confirmation)`);
    lines.push(`- Réglages — « 🔍 Autodiagnostic » : visible, activé (ce rapport)`);
    lines.push("");
    lines.push("## Compteurs");
    lines.push(`- Comptes sauvegardés : ${accounts.length} (favoris : ${accounts.filter((a) => a.favorite).length}, testés : ${accounts.filter((a) => a.tested).length}, bientôt expirés : ${expiring.length}, expirés : ${accounts.filter((a) => a.expiresAt <= Date.now()).length}, archivés : ${accounts.filter((a) => a.archived).length})`);
    lines.push(`- Comptes réels (API du site original) : ${accounts.filter((a) => a.real).length} / ${accounts.length} — mode de création : ${realMode ? "réel (API)" : "local (test)"}`);
    lines.push(`- Synchro des comptes (rappels J-3/J-1) : dernière synchro ${lastSync || "jamais"} — ${accounts.length} compte(s) envoyé(s) au serveur (sans identifiant, sans mot de passe, sans lien)`);
    lines.push(`- Comptes avec rappel activé : ${accounts.filter((a) => a.remind !== false).length} / ${accounts.length}`);
    lines.push(`- Catalogue du site original : ${apiCatalog ? `chargé (${apiCatalog.sites.length} fournisseurs)` : "non chargé"} — pays chargés : ${apiCountries.length} — serveurs chargés : ${apiServers.length}`);
    lines.push(`- Choix réel actuel : fournisseur ${apiSite || "—"} / service ${apiService || "—"} / pays ${apiCountryObj ? countryLabel(apiCountryObj) : (apiCountry || "—")} / serveur n° ${apiServerIdx}`);
    lines.push(`- Dernier message de l'API du site : ${apiMsg || apiCatalogError || "aucun"}`);
    lines.push(`- Espaces personnalisés : ${spaces.length}${spaces.length ? " (" + spaces.map((s) => s.name).join(", ") + ")" : ""}`);
    lines.push(`- Espace Ooredoo : ${accounts.filter((a) => a.worksOnOoredoo).length} compte(s) marqué(s) « Ça marche sur Ooredoo » — ${accounts.filter((a) => a.internetConfig).length} « Config internet » — fournisseurs testés : ${OOREDOO_PROVIDER_NAMES.filter((n) => (ooredooProviders[n] || defaultProviderStatus(n)) !== "untested").length} / 9 — puce Ooredoo : ${ooredooSim ? `SIM ${ooredooSim}` : "non renseignée"} — forfait : ${ooredooPlan === "youtube" ? "YouTube seulement" : ooredooPlan === "full" ? "Internet complet" : "non renseigné"} — fichiers importés : ${importedFiles.length} — tests Ooredoo gardés : ${ooredooTests.length}`);
    lines.push(`- Messages du Canal : ${canal.length} (non lus : ${unreadCount})`);
    lines.push(`- Historique des comptes supprimés : ${history.length} entrée(s)`);
    lines.push(`- Envois Telegram enregistrés : ${sends.length}`);
    lines.push("");
    lines.push("## Réglages Telegram");
    lines.push(`- Canal configuré : ${settings.channelName ? `oui (nom : ${settings.channelName})` : "non"}`);
    lines.push(`- Ne pas déranger : ${settings.dnd ? "oui (aucun rappel Telegram envoyé)" : "non"}`);
    lines.push(`- Heure du rappel : ${String(settings.reminderHour ?? 9).padStart(2, "0")}:00 (heure d'Alger)`);
    lines.push(`- Token du bot configuré côté serveur : ${tokenConfigured === null ? "inconnu (le serveur n'a pas répondu)" : tokenConfigured ? "oui" : "non"}`);
    lines.push(`- Bot administrateur du canal : ${botAdmin}`);
    lines.push(`- Jeton du site original saisi : ${siteToken ? "oui (valeur jamais affichée)" : "non"}`);
    lines.push(`- Dernier test de connexion : ${testResult || "aucun test fait"}`);
    lines.push("");
    lines.push("## Dernières erreurs");
    if (lastErrors.length === 0) lines.push("- Aucune erreur enregistrée depuis l'ouverture de l'application.");
    else for (const e of lastErrors) lines.push(`- ${fmtDateTime(e.at)} — ${e.msg}`);
    lines.push("");
    lines.push("## Données locales");
    lines.push(`- Taille des données KadConfig dans ce navigateur : ${localDataSize()}`);
    lines.push(`- Comptes dans la mémoire du navigateur : ${accounts.length} — messages du Canal : ${canal.length}`);
    lines.push("");
    lines.push("## Secrets");
    lines.push("- Ce rapport ne contient aucun secret : ni token du bot, ni jeton du site, ni mot de passe, ni lien de configuration complet, ni identifiant de canal.");
    lines.push("");
    lines.push("Dis-moi ce qui ne va pas dans cette application et comment le corriger, étape par étape, en français simple.");
    setDiagText(lines.join("\n"));
    setDiagBusy(false);
    setDiagOpen(true);
  }

  const dir = LANGS.find((l) => l.code === lang)?.dir || "ltr";
  const unreadBadge = unreadCount > 0 ? unreadCount : null;
  if (!loaded) return <main className="wrap"><p>Chargement…</p></main>;
  return (
    <div dir={dir} data-theme={dark ? "dark" : "light"} className="app">
      <header className="top">
        <h1 role="button" tabIndex={0} title="Accueil — Créer" aria-label="Accueil — Créer" style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }} onClick={() => goTab("create")} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goTab("create"); } }}><ShieldLogo />KadConfig</h1>
        <div className="topBtns">
          <button className="iconBtn" onClick={() => setDark(!dark)} aria-label={dark ? t(lang, "themeLight") : t(lang, "themeDark")}>{dark ? "☀️" : "🌙"}</button>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label="Langue">
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </div>
      </header>
      <div className="statusBar">
        <span>{new Date(now).toLocaleString(lang === "ar" ? "ar" : "fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
        <span className={online === false ? "dotOff" : "dotOn"}>● {online === null ? t(lang, "statusChecking") : online ? t(lang, "statusOnline") : t(lang, "statusOffline")}</span>
        <span className="right">IP et DNS : voir Réglages</span>
      </div>
      {toast && <div className="toast">{toast}</div>}
      <main className="wrap">
        {tab === "create" && (
          <section>
            <h2>{t(lang, "create")}</h2>
            <p className="note muted" style={{ margin: "2px 0 0" }}>{realMode && apiCatalog ? `${apiCatalog.sites.length} fournisseurs (site original)` : `${TOTAL_PROVIDERS} fournisseurs · ${TOTAL_SERVERS} serveurs · ${TOTAL_COUNTRIES} pays`}</p>
            <div className="chip-row" style={{ marginTop: 10 }}>
              <button className={realMode ? "chip active" : "chip"} onClick={() => { setRealMode(true); if (!apiCatalog && !apiCatalogBusy) loadApiCatalog(); }}>✓ {t(lang, "realMode")}</button>
              <button className={!realMode ? "chip active" : "chip"} onClick={() => setRealMode(false)}>{t(lang, "localMode")}</button>
            </div>
            {realMode && !siteToken && <p className="warn-line" style={{ marginTop: 8 }}>{t(lang, "realNeedToken")}</p>}
            <div className="box" style={{ marginTop: 10 }}>
              <b>📶 {t(lang, "ooredooCard")}</b>
              {ooredooWorksCount === 0 && !ooredooBestNow ? <p className="note">{t(lang, "ooredooCardNone")}</p> : (<>
                {ooredooBestNow && <p className="note">🏆 {t(lang, "ooredooCardBest")} : {ooredooBestNow.host} — {bestPing(ooredooBestNow) !== null ? `${bestPing(ooredooBestNow)} ms` : t(lang, "ooredooNoHttp")}</p>}
                <p className="note">📶 {ooredooWorksCount} {t(lang, "ooredooCardWorks")}</p>
                {ooredooNextExpiry && <p className="note">⏳ {t(lang, "ooredooCardNext")} : {ooredooNextExpiry.provider} — {ooredooNextExpiry.country} — {t(lang, "expires")} {fmtDate(ooredooNextExpiry.expiresAt)} ({daysLeft(ooredooNextExpiry.expiresAt)} j)</p>}
              </>)}
              <button className="primary" onClick={() => { goTab("spaces"); setSpaceView("ooredoo"); }}>📶 {t(lang, "ooredooCardGo")}</button>
            </div>
            {!realMode && <p className="field-label">{t(lang, "provider")}</p>}
            {!realMode && (<>
            <div className="chip-row">{PROVIDERS.map((p) => (
              <button key={p.id} className={providerId === p.id ? "chip active" : "chip"} onClick={() => { setProviderId(p.id); setProtocolKey(p.protocols[0]); setServerHost(""); }}>
                {p.name} · {p.days} j
              </button>))}</div>
            <p className="field-label">{t(lang, "protocol")}</p>
            <div className="chip-row">{protocols.map((p) => (
              <button key={p.key} className={protocolKey === p.key ? "chip active" : "chip"} onClick={() => setProtocolKey(p.key)}>{p.label} · {p.port}</button>))}</div>
            <p className="field-label">{t(lang, "continent")}</p>
            <div className="chip-row">{["Europe", "Afrique", "Asie", "Amérique du Nord", "Amérique du Sud", "Océanie"].map((c) => (
              <button key={c} className={continent === c ? "chip active" : "chip"} onClick={() => { setContinent(c); const first = COUNTRIES.find((x) => x.continent === c); if (first) { setCountryCc(first.cc); setServerHost(""); } }}>{c}</button>))}</div>
            <p className="field-label">{t(lang, "country")}</p>
            <div className="select-wrap">
              <select className="field" value={countryCc} onChange={(e) => { setCountryCc(e.target.value); setServerHost(""); }} aria-label={t(lang, "country")}>
                {countries.map((c) => <option key={c.cc} value={c.cc}>{c.name} ({c.cc})</option>)}
              </select>
            </div>
            <p className="field-label">{t(lang, "server")}</p>
            <div className="row">
              <button className="small-btn" onClick={() => setShowFavServers(!showFavServers)}>{showFavServers ? `★ ${t(lang, "favServers")}` : `☆ ${t(lang, "favServers")}`}</button>
              <button className="small-btn" onClick={() => { const list = provider.servers; if (list.length) { const s = list[Math.floor(Math.random() * list.length)]; setCountryCc(s.cc); setContinent(countryByCode(s.cc)?.continent || "Europe"); setServerHost(s.host); } }}>{t(lang, "random")}</button>
            </div>
            <div className="select-wrap">
              <select className="field" value={effectiveServer} onChange={(e) => setServerHost(e.target.value)} aria-label={t(lang, "server")}>
                {servers.map((s) => <option key={s.host} value={s.host}>{favServers.includes(s.host) ? "★ " : ""}{s.host}{s.verified ? " ✓" : ""}</option>)}
              </select>
            </div>
            {servers.length === 0 && <p>Aucun serveur pour ce pays chez ce fournisseur.</p>}
            <AutoTestBox lang={lang} busy={ooredooAutoBusy} results={ooredooAuto} best={ooredooAutoBest} />
            <div className="cta-sticky">
              <button className="cta" disabled={servers.length === 0} onClick={() => createAccount()}>{t(lang, "createBtn")}</button>
            </div>
            </>)}
            {realMode && (
              <>
                <p className="note" style={{ marginTop: 8 }}>{t(lang, "realNote")}</p>
                {siteToken && !apiCatalog && (
                  <div className="row" style={{ marginTop: 8 }}>
                    <button className="small-btn" disabled={apiCatalogBusy} onClick={loadApiCatalog}>{apiCatalogBusy ? t(lang, "realLoadingCatalog") : t(lang, "refresh")}</button>
                  </div>
                )}
                {apiCatalogError && <p className="warn-line">{apiCatalogError}</p>}
                {apiCatalog && (
                  <>
                    <p className="field-label">{t(lang, "provider")}</p>
                    <div className="chip-row">{apiCatalog.sites.map((s) => (
                      <button key={s.key} className={apiSite === s.key ? "chip active" : "chip"} onClick={() => pickApiSite(s.key)}>{s.name}</button>))}</div>
                    {apiSite !== "vpnkeep" && (
                      <>
                        <p className="field-label">{t(lang, "realService")}</p>
                        <div className="chip-row">{(apiSiteObj?.services || []).map((s) => (
                          <button key={s.slug} className={apiService === s.slug ? "chip active" : "chip"} onClick={() => pickApiService(s.slug)}>{s.label}</button>))}</div>
                      </>
                    )}
                    {apiSite === "sshs8" && apiCatalog.sshs8_regions && apiCatalog.sshs8_regions.length > 0 && (
                      <>
                        <p className="field-label">{t(lang, "realRegion")}</p>
                        <div className="select-wrap">
                          <select className="field" value={apiRegion} onChange={(e) => { setApiRegion(e.target.value); setApiMsg(""); loadApiCountries(apiSite, apiService, e.target.value); }}>
                            {apiCatalog.sshs8_regions.map((r) => <option key={r.slug} value={r.slug}>{r.label}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                    {apiSite === "vpnkeep" && apiCatalog.vpnkeep_protocols && apiCatalog.vpnkeep_protocols.length > 0 && (
                      <>
                        <p className="field-label">{t(lang, "protocol")}</p>
                        <div className="select-wrap">
                          <select className="field" value={apiVkProtocol} onChange={(e) => pickApiVkProtocol(e.target.value)}>
                            {(apiCatalog.vpnkeep_protocols || []).map((p) => <option key={vkProtoSlug(p)} value={vkProtoSlug(p)}>{vkProtoLabel(p)}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                    {apiSite !== "vpnkeep" && (
                      <>
                        <p className="field-label">{t(lang, "country")}</p>
                        <div className="select-wrap">
                          <select className="field" value={apiCountry} disabled={apiListBusy || apiCountries.length === 0} onChange={(e) => pickApiCountry(e.target.value)}>
                            {apiCountries.map((c) => <option key={countryKey(c)} value={countryKey(c)}>{countryLabel(c)}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                    <p className="field-label">{t(lang, "server")}</p>
                    <div className="select-wrap">
                      <select className="field" value={String(apiServerIdx)} disabled={apiListBusy || apiServers.length === 0} onChange={(e) => setApiServerIdx(Number(e.target.value))}>
                        {apiServers.map((s, i) => <option key={`${s.host || s.name || s.slug}-${i}`} value={String(i)}>{s.name || s.slug || s.host}{s.online === false ? " — hors ligne" : ""}{s.full ? " — complet" : ""}{s.slots || s.accounts ? ` — ${s.slots || s.accounts} places` : s.ping ? ` — ${s.ping} ms` : ""}{s.validity ? ` — ${s.validity}` : ""}</option>)}
                      </select>
                    </div>
                    {apiServers.length === 0 && !apiListBusy && <p>{t(lang, "realNoServer")}</p>}
                    {apiServers.length === 0 && !apiListBusy && apiCountryObj && <p><button className="small-btn" onClick={() => loadApiServers(apiSite, apiService, apiCountryObj)}>{t(lang, "realRetryServers")}</button></p>}
                    <label className="field-label" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <input type="checkbox" checked={apiAutoCreds} onChange={(e) => setApiAutoCreds(e.target.checked)} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> {t(lang, "realAutoCreds")}
                    </label>
                    {!apiAutoCreds && (
                      <>
                        <p className="field-label">{t(lang, "realUsername")}</p>
                        <input className="field" value={apiUsername} onChange={(e) => setApiUsername(e.target.value)} placeholder="kad…" />
                        <p className="field-label">{t(lang, "realPassword")}</p>
                        <input className="field" type="password" value={apiPassword} onChange={(e) => setApiPassword(e.target.value)} />
                      </>
                    )}
                    <p className="field-label">{t(lang, "realSni")}</p>
                    <input className="field" value={apiSni} onChange={(e) => { setApiSni(e.target.value); setSniPreset(""); }} placeholder="ex. cdn.example.com" />
                    <p className="field-label">{t(lang, "sniPreset")}</p>
                    <div className="select-wrap">
                      <select className="field" value={sniPreset} onChange={(e) => { const v = e.target.value; setSniPreset(v); if (v) setApiSni(v); }}>
                        <option value="">{t(lang, "sniPresetCustom")}</option>
                        {HOST_SNI_PRESETS.map((h) => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <p className="note">{t(lang, "sniPresetNote")}</p>
                    <div className="row">
                      <button className="small-btn" onClick={() => { setApiSni("www.youtube.com"); setSniPreset("www.youtube.com"); }}>▶ {t(lang, "sniYoutube")}</button>
                      <button className="small-btn" disabled={sniAutoBusy} onClick={autoSni}>{sniAutoBusy ? t(lang, "sniAutoTesting") : `⚡ ${t(lang, "sniAuto")}`}</button>
                    </div>
                    {sniAutoMsg && <p className="note">{sniAutoMsg}</p>}
                    <div className="cta-sticky">
                      <button className="cta" disabled={!apiServerObj || apiBusy || apiListBusy} onClick={createRealAccount}>{apiBusy ? t(lang, "realCreating") : t(lang, "realCreateBtn")}</button>
                    </div>
                    {apiMsg && <p className="note" style={{ marginTop: 8 }}>{apiMsg}</p>}
                    <AutoTestBox lang={lang} busy={ooredooAutoBusy} results={ooredooAuto} best={ooredooAutoBest} />
                  </>
                )}
              </>
            )}
            {result && <ResultCard acc={result} qr={qr} lang={lang} onCopy={copy} onDownload={download} onSend={sendViaBot} onQrFull={() => setQrFull(true)} onTest={(r) => patchAccount(result.id, { tested: true, testStatus: r, testedAt: Date.now() })} onTestOoredoo={testOoredooAccount} />}
            {qrFull && result?.link && (
              <div className="modal" onClick={() => setQrFull(false)}>
                <div className="modalBox" onClick={(e) => e.stopPropagation()}>
                  <h3>{t(lang, "qrFull")}</h3>
                  {qr && <img src={qr} alt="QR" style={{ width: "100%", maxWidth: 640 }} />}
                  <div className="row">
                    <button onClick={() => copy(result.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>
                    <button onClick={() => { const a = document.createElement("a"); a.href = qr; a.download = "kadconfig-qr.png"; a.click(); }}>{t(lang, "downloadPng")}</button>
                    <button onClick={() => setQrFull(false)}>{t(lang, "close")}</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        )}

        {tab === "accounts" && (
          <section>
            <h2>📋 {t(lang, "myAccounts")}</h2>
            <div className="box">
              <b>⬇ {t(lang, "exportAll")}</b>
              <p className="note">{t(lang, "exportNote")}</p>
              <button disabled={accounts.length === 0} onClick={() => exportAccounts(accounts, "kadconfig-mes-comptes")}>{t(lang, "exportAll")} (.txt + .json)</button>
            </div>
            <label>🔎 {t(lang, "search")} {t(lang, "myAccounts")}</label>
            <input value={accSearch} onChange={(e) => setAccSearch(e.target.value)} placeholder={t(lang, "search")} />
            <p className="note">{visibleAccounts.length} compte(s) affiché(s) sur {accounts.length}</p>
            <div className="box">
              <b>🗑 {t(lang, "deleteSel")}</b>
              <p className="note">{selected.length} compte(s) sélectionné(s)</p>
              <div className="row">
                <button disabled={selected.length === 0} onClick={() => { if (confirm(`${t(lang, "deleteSel")} (${selected.length}) ?`)) deleteAccountsByIds(selected); }}>{t(lang, "deleteSel")}</button>
                <select value={groupDelete} onChange={(e) => setGroupDelete(e.target.value)}>
                  <option value="">{t(lang, "deleteGroup")}</option>
                  {PROVIDERS.map((p) => <option key={p.id} value={`prov:${p.name}`}>{p.name}</option>)}
                  {COUNTRIES.map((c) => <option key={c.cc} value={`country:${c.name}`}>{c.name}</option>)}
                </select>
                <button disabled={!groupDelete} onClick={() => {
                  const [kind, val] = groupDelete.split(":");
                  const ids = accounts.filter((a) => kind === "prov" ? a.provider === val : a.country === val).map((a) => a.id);
                  if (ids.length && confirm(`Supprimer ${ids.length} compte(s) (${val}) ?`)) deleteAccountsByIds(ids);
                }}>{t(lang, "deleteGroup")}</button>
                <button disabled={accounts.length === 0} onClick={() => setConfirmDeleteAll(true)}>{t(lang, "deleteAllAccounts")}</button>
              </div>
              {confirmDeleteAll && <p>Supprimer TOUS les comptes ({accounts.length}) ? <button onClick={() => { deleteAccountsByIds(accounts.map((a) => a.id)); setConfirmDeleteAll(false); }}>Oui, tout supprimer</button> <button onClick={() => setConfirmDeleteAll(false)}>Annuler</button></p>}
            </div>
            {pin && !unlocked ? (
              <div className="box">
                <b>🔒 {t(lang, "pin")}</b>
                <input type="password" inputMode="numeric" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="••••" />
                <button onClick={() => { if (pinInput === pin) setUnlocked(true); else say("Code faux."); }}>Ouvrir</button>
              </div>
            ) : visibleAccounts.length === 0 ? <p>{t(lang, "noAccount")}</p> : visibleAccounts.map((a) => (
              <AccountCard key={a.id} acc={a} lang={lang} spaces={spaces} selected={selected.includes(a.id)}
                showPass={!!showPass[a.id]}
                onToggleSelect={() => setSelected((prev) => prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id])}
                onTogglePass={() => setShowPass((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                onCopy={copy} onDownload={download} onSend={sendViaBot}
                onPatch={(p) => patchAccount(a.id, p)} onDelete={() => { if (confirm(t(lang, "confirmDeleteAccount"))) deleteAccount(a.id); }}
                onDuplicate={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onRenew={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onTestOoredoo={testOoredooAccount} ooredooTest={ooredooTestByHost.get(a.serverHost)}
              />
            ))}
            <p className="hint">Touche une carte pour voir ses détails. Les actions secondaires sont cachées tant que la carte est repliée.</p>
            <h3>Historique des envois Telegram</h3>
            {sends.length === 0 ? <p className="note">Aucun envoi pour le moment.</p> : sends.map((s) => (
              <p key={s.id} className="note">{fmtDateTime(s.sentAt)} — {s.accountLabel} → {s.destination} — {s.method} — {s.ok ? "✓ Envoyé" : "✗ Échec"}</p>
            ))}
            {expiring.length > 0 && (
              <p className="alert">🟡 {expiring.length} {t(lang, "expiringSoon")} : {expiring.map((a) => `${a.provider} ${a.country}`).join(", ")}.</p>
            )}
          </section>
        )}

        {tab === "spaces" && (
          <section>
            <h2>📁 {t(lang, "spaces")}</h2>
            <div className="box">
              <button className="primary" style={{ width: "100%" }} onClick={() => { setSpaceView("ooredoo"); setTimeout(() => document.getElementById("oo-space-top")?.scrollIntoView({ behavior: "smooth" }), 80); }}>{t(lang, "ooredooGoBtn")}</button>
              <p className="note" style={{ marginTop: 6 }}>{t(lang, "ooredooGoNote")}</p>
            </div>
            <div className="box">
              <b>Créer mon espace</b>
              <div className="row">
                <input value={newSpace} onChange={(e) => setNewSpace(e.target.value)} placeholder="Nom de l'espace — ex. Ooredoo, France, Pour le téléphone" />
                <button onClick={() => { if (!newSpace.trim()) return; setSpaces((prev) => [...prev, { id: uid(), name: newSpace.trim(), createdAt: Date.now() }]); setNewSpace(""); say("Espace créé ✓"); }}>+ Créer l'espace</button>
              </div>
            </div>
            <p className="field-label">Choisir un espace</p>
            <div className="select-wrap">
              <select className="field" value={spaceView} onChange={(e) => setSpaceView(e.target.value)} aria-label="Choisir un espace">
                <optgroup label="Spécial">
                  <option value="ooredoo">📶 Ooredoo ({accounts.filter((a) => a.worksOnOoredoo || a.spaceIds.includes("ooredoo")).length})</option>
                </optgroup>
                <optgroup label="Vues">
                  <option value="all">Tous les comptes ({accounts.length})</option>
                  <option value="fav">Favoris ({accounts.filter((a) => a.favorite).length})</option>
                  <option value="totest">🧪 {t(lang, "toTest")} ({accounts.filter((a) => !a.tested).length})</option>
                  <option value="tested">✓ {t(lang, "tested")} ({accounts.filter((a) => a.tested).length})</option>
                  <option value="soon">Bientôt expirés ({expiring.length})</option>
                  <option value="expired">Expirés ({accounts.filter((a) => a.expiresAt < Date.now()).length})</option>
                  <option value="archived">Archives ({accounts.filter((a) => a.archived).length})</option>
                </optgroup>
                <optgroup label="Par fournisseur">
                  {PROVIDERS.map((p) => <option key={p.id} value={`prov:${p.name}`}>{p.name} ({accounts.filter((a) => a.provider === p.name).length})</option>)}
                </optgroup>
                <optgroup label="Par pays">
                  {COUNTRIES.filter((c) => accounts.some((a) => a.country === c.name)).map((c) => <option key={c.cc} value={`country:${c.name}`}>{c.name} ({accounts.filter((a) => a.country === c.name).length})</option>)}
                </optgroup>
                <optgroup label="Par protocole">
                  {PROTOCOL_FAMILIES.map((f) => <option key={f} value={`proto:${f}`}>{f} ({accounts.filter((a) => a.protocol.includes(f)).length})</option>)}
                </optgroup>
                {spaces.filter((x) => x.id !== "ooredoo").length > 0 && (
                  <optgroup label="Mes espaces">
                    {spaces.filter((x) => x.id !== "ooredoo").map((s) => <option key={s.id} value={`space:${s.id}`}>{s.name} ({accounts.filter((a) => a.spaceIds.includes(s.id)).length})</option>)}
                  </optgroup>
                )}
              </select>
            </div>
            {spaces.length > 0 && (
              <div className="box">
                <b>Mes espaces</b>
                {spaces.map((s) => (
                  <p key={s.id} style={{ fontSize: 14 }}>{s.name} ({accounts.filter((a) => a.spaceIds.includes(s.id)).length})
                    {" "}<button className="small-btn" title="Supprimer l'espace (les comptes ne sont pas supprimés)" onClick={() => { if (confirm(`Supprimer l'espace « ${s.name} » ? Les comptes retournent dans « Tous les comptes ».`)) { setSpaces((prev) => prev.filter((x) => x.id !== s.id)); setAccounts((prev) => prev.map((a) => ({ ...a, spaceIds: a.spaceIds.filter((x) => x !== s.id) }))); } }}>✕ Supprimer</button>
                  </p>
                ))}
              </div>
            )}
            {spaceView === "ooredoo" && (
              <>
                <p className="note" id="oo-space-top">{t(lang, "ooredooNote")}</p>
                {ooredooPlan === "youtube" && <p className="note">📺 {t(lang, "ooredooPlanTip")}</p>}
                <div className="chip-row" style={{ margin: "10px 0" }}>
                  <button className="chip" onClick={() => document.getElementById("oo-asst")?.scrollIntoView({ behavior: "smooth" })}>🤖 {t(lang, "ooredooAsstTitle")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-test")?.scrollIntoView({ behavior: "smooth" })}>📶 {t(lang, "ooredooTest")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-top")?.scrollIntoView({ behavior: "smooth" })}>🏆 {t(lang, "ooredooTopProto")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-providers")?.scrollIntoView({ behavior: "smooth" })}>📶 {t(lang, "ooredooProviders")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-apn")?.scrollIntoView({ behavior: "smooth" })}>📡 {t(lang, "ooredooApn")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-apps")?.scrollIntoView({ behavior: "smooth" })}>📲 {t(lang, "ooredooApps")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-settings")?.scrollIntoView({ behavior: "smooth" })}>📱 {t(lang, "ooredooSettings")}</button>
                  <button className="chip" onClick={() => document.getElementById("oo-history")?.scrollIntoView({ behavior: "smooth" })}>🕘 {t(lang, "ooredooHistory")}</button>
                </div>
                <h3 id="oo-asst">🤖 {t(lang, "ooredooAsstTitle")}</h3>
                <div className="box">
                  {!ooAsstOpen ? (
                    <>
                      <p className="note">{t(lang, "ooredooAsstHello")}</p>
                      <button className="primary" onClick={() => { setOoAsstOpen(true); ooAsstReset(); }}>{t(lang, "ooredooAsstStart")}</button>
                    </>
                  ) : (
                    <>
                      {ooAsstStep === "test" && (
                        <>
                          <p><b>🤖 {t(lang, "ooredooAsstStepTest")}</b></p>
                          {ooAsstMsg && <p className="note">{ooAsstMsg}</p>}
                          <div className="btn-row">
                            <button className="primary" onClick={ooAsstTest}>📶 {t(lang, "ooredooAsstTestRun")}</button>
                            <button onClick={() => setOoAsstStep("apn")}>{t(lang, "ooredooAsstSkip")}</button>
                            <button onClick={() => setOoAsstOpen(false)}>{t(lang, "close")}</button>
                          </div>
                        </>
                      )}
                      {ooAsstStep === "apn" && (
                        <>
                          <p><b>🤖 {t(lang, "ooredooAsstStepApn")}</b></p>
                          {ooAsstMsg && <p className="note">{ooAsstMsg}</p>}
                          <div className="btn-row">
                            <button className="primary" onClick={() => setOoAsstStep("phone")}>{t(lang, "ooredooAsstNext")}</button>
                            <button onClick={() => setOoAsstStep("phone")}>{t(lang, "ooredooAsstSkip")}</button>
                          </div>
                        </>
                      )}
                      {ooAsstStep === "phone" && (
                        <>
                          <p><b>🤖 {t(lang, "ooredooAsstStepPhone")}</b></p>
                          <div className="btn-row">
                            <button className="primary" onClick={() => setOoAsstStep("mark")}>✅ {t(lang, "ooredooAsstPhoneOk")}</button>
                            <button onClick={() => setOoAsstStep("mark")}>❌ {t(lang, "ooredooAsstPhoneNo")}</button>
                          </div>
                        </>
                      )}
                      {ooAsstStep === "mark" && (
                        <>
                          <p><b>🤖 {t(lang, "ooredooAsstStepMark")}</b></p>
                          <div className="btn-row">
                            <button className="primary" onClick={ooAsstMark}>📶 {t(lang, "ooredooAsstMarkBtn")}</button>
                            <button onClick={() => setOoAsstStep("done")}>{t(lang, "ooredooAsstSkip")}</button>
                          </div>
                        </>
                      )}
                      {ooAsstStep === "done" && (
                        <>
                          <p><b>🤖 {t(lang, "ooredooAsstDone")}</b></p>
                          {ooAsstMsg && <p className="note">{ooAsstMsg}</p>}
                          <div className="btn-row">
                            <button className="primary" onClick={ooAsstReset}>{t(lang, "ooredooAsstAgain")}</button>
                            <button onClick={() => setOoAsstOpen(false)}>{t(lang, "close")}</button>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
                <h3 id="oo-test">📶 {t(lang, "ooredooTest")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooNetNote")}</p>
                  <div className="row">
                    <button className="primary" disabled={ooredooBusy} onClick={runOoredooManual}>{ooredooBusy ? t(lang, "ooredooTesting") : t(lang, "ooredooTestRun")}</button>
                  </div>
                  {ooredooManualBest.length > 0 && (
                    <>
                      <p><b>🏆 {t(lang, "ooredooBest")} :</b></p>
                      {ooredooManualBest.map((r, i) => (
                        <p key={r.id} className="note">{i + 1}. {r.host} — {r.country} • {r.protocol} — {bestPing(r) !== null ? `${bestPing(r)} ms` : t(lang, "ooredooNoHttp")}{typeof r.slots === "number" && r.slots ? ` — ${r.slots} ${t(lang, "ooredooPlaces")}` : ""} — {r.network === "mobile" ? t(lang, "ooredooMobile") : r.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>
                      ))}
                    </>
                  )}
                  <p className="note muted" style={{ fontSize: 12 }}>{t(lang, "ooredooLimit")}</p>
                </div>
                <h3>📱 {t(lang, "testOnSim")}</h3>
                <div className="box">
                  <label>{t(lang, "testOnSimAccount")}</label>
                  <div className="select-wrap">
                    <select className="field" value={simAccId || (simAccount?.id || "")} onChange={(e) => setSimAccId(e.target.value)}>
                      {accounts.map((a) => <option key={a.id} value={a.id}>{a.provider} — {a.protocol} — {a.country} • {a.serverHost}</option>)}
                    </select>
                  </div>
                  {accounts.length === 0 ? <p className="note">{t(lang, "noAccount")}</p> : (
                    <>
                      <p className="note">{simStep === 0 ? t(lang, "testOnSimS1") : simStep === 1 ? t(lang, "testOnSimS2") : t(lang, "testOnSimS3")}</p>
                      <div className="row">
                        {simStep === 0 && <button className="primary" onClick={() => { setSimIpBefore(ooredooIp?.ip || ""); setSimStep(1); }}>{t(lang, "testOnSimWifiOff")}</button>}
                        {simStep === 1 && <button className="primary" onClick={() => setSimStep(2)}>{t(lang, "testOnSimConnected")}</button>}
                        {simStep === 2 && <button className="primary" disabled={ipBusy} onClick={async () => { await checkMyIp(); setSimChecked(true); }}>{ipBusy ? t(lang, "ooredooIpChecking") : t(lang, "testOnSimCheckIp")}</button>}
                        {simStep > 0 && <button onClick={() => { setSimStep(0); setSimChecked(false); }}>{t(lang, "close")}</button>}
                      </div>
                      {simChecked && ooredooIp && (
                        <>
                          <p className="note">IP : {ooredooIp.ip}{ooredooIp.country ? ` — ${ooredooIp.country}` : ""}</p>
                          <p className="note">{simIpBefore && ooredooIp.ip !== simIpBefore ? t(lang, "testOnSimIpChanged") : simIpBefore ? t(lang, "testOnSimIpSame") : t(lang, "testOnSimIpFirst")}</p>
                          <div className="row">
                            <button className="primary" onClick={simMark}>✅ {t(lang, "testOnSimMark")}</button>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </div>
                <h3>📺 {t(lang, "youtubeRenew")}</h3>
                <div className="box">
                  {youtubeRenewInfo ? (
                    <p className="note">{youtubeRenewInfo.days <= 0 ? t(lang, "youtubeRenewToday") : youtubeRenewInfo.days === 1 ? t(lang, "youtubeRenewSoon") : `${t(lang, "youtubeRenewOk")} ${fmtDate(youtubeRenewInfo.at)} — ${youtubeRenewInfo.days} ${t(lang, "youtubeRenewDays")}`}</p>
                  ) : <p className="note">{t(lang, "youtubeRenewNone")}</p>}
                  <p className="note muted" style={{ fontSize: 12 }}>{t(lang, "ooredooPlanTip")}</p>
                </div>
                <h3>🧪 {t(lang, "ooredooAllTest")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooAllTestNote")}</p>
                  <label>{t(lang, "ooredooAllTestCountry")}</label>
                  <div className="select-wrap">
                    <select className="field" value={allTestCountry} onChange={(e) => setAllTestCountry(e.target.value)}>
                      {COUNTRIES.map((c) => <option key={c.cc} value={c.cc}>{c.name} ({c.cc})</option>)}
                    </select>
                  </div>
                  <div className="row">
                    <button className="primary" disabled={allBusy} onClick={runOoredooAll}>{allBusy ? t(lang, "ooredooAllTestTesting") : t(lang, "ooredooAllTestRun")}</button>
                  </div>
                  {ooredooAll.length > 0 && rankOoredooTests(ooredooAll).map((r, i) => (
                    <p key={r.id} className="note">{i + 1}. {r.host} — {r.provider} • {r.protocol} — {bestPing(r) !== null ? `${bestPing(r)} ms` : t(lang, "ooredooNoHttp")}{typeof r.slots === "number" && r.slots ? ` — ${r.slots} ${t(lang, "ooredooPlaces")}` : ""} — {r.network === "mobile" ? t(lang, "ooredooMobile") : r.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>
                  ))}
                  {ooredooAll.length > 0 && allWifiWarn && <p className="note">{t(lang, "wifiTestWarn")}</p>}
                </div>
                <h3 id="oo-top">🏆 {t(lang, "ooredooTopProto")}</h3>
                <div className="box">
                  {(["vless", "trojan", "ssh"] as const).map((fam) => (
                    <div key={fam}>
                      <p style={{ fontSize: 14 }}><b>{fam === "vless" ? "VLESS" : fam === "trojan" ? "Trojan" : "SSH"}</b></p>
                      {ooredooTopProto[fam].length === 0 ? <p className="note">{t(lang, "ooredooNoTest")}</p> : ooredooTopProto[fam].map((r, i) => (
                        <p key={r.id} className="note">{i + 1}. {r.host} — {r.country} — {bestPing(r) !== null ? `${bestPing(r)} ms` : t(lang, "ooredooNoHttp")} — {r.network === "mobile" ? t(lang, "ooredooMobile") : r.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}{ooredooSpeedMap.get(r.host) !== undefined ? ` — ⚡ ${ooredooSpeedMap.get(r.host)} Mbps` : ""}</p>
                      ))}
                    </div>
                  ))}
                </div>
                <h3 id="oo-providers">📶 {t(lang, "ooredooProviders")}</h3>
                <div className="box">
                  {OOREDOO_PROVIDER_NAMES.map((name) => {
                    const st = ooredooProviders[name] || defaultProviderStatus(name);
                    return (
                      <p key={name} style={{ fontSize: 14 }}>{name} — {st === "works" ? `✅ ${t(lang, "ooredooStatusWorks")}` : st === "fails" ? `❌ ${t(lang, "ooredooStatusFails")}` : `❓ ${t(lang, "ooredooStatusUntested")}`}
                        {" "}<button className="small-btn" onClick={() => setOoredooProviders((prev) => ({ ...prev, [name]: st === "works" ? "fails" : st === "fails" ? "untested" : "works" }))}>Changer</button>
                      </p>
                    );
                  })}
                  <p className="note">Touche « Changer » pour passer de « Pas testé » à « Marche » puis « Ne marche pas ».</p>
                </div>
                <h3>📡 {t(lang, "ooredooLive")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooLiveNote")}</p>
                  <div className="row">
                    <button className="primary" disabled={ooredooBusy} onClick={runOoredooManual}>{ooredooBusy ? t(lang, "ooredooTesting") : t(lang, "ooredooLiveRefresh")}</button>
                  </div>
                  {ooredooServers.length === 0 ? <p className="note">{t(lang, "ooredooNoTest")}</p> : ooredooServers.map((sv) => {
                    const live = ooredooLiveByHost.get(sv.host);
                    const test = ooredooTestByHost.get(sv.host);
                    const online = live?.online ?? test?.online;
                    const full = live?.full ?? test?.full;
                    const slots = live?.slots ?? test?.slots ?? null;
                    const ping = live?.ping ?? (test ? bestPing(test) : null);
                    return (
                      <p key={sv.host} className="note">{sv.host} — {sv.country} • {sv.protocol} — {online === false ? `❌ ${t(lang, "ooredooOffline")}` : full ? `⚠️ ${t(lang, "ooredooFull")}` : online === true ? `✅ ${t(lang, "ooredooOnline")}` : `❓ ${t(lang, "ooredooLiveUnknown")}`}{typeof slots === "number" && slots ? ` — ${slots} ${t(lang, "ooredooPlaces")}` : ""}{ping !== null && ping !== undefined ? ` — ${ping} ms` : ""}</p>
                    );
                  })}
                </div>
                <h3>🖥️ {t(lang, "ooredooServers")}</h3>
                {ooredooServers.length === 0 ? <p className="note">{t(lang, "ooredooNoTest")}</p> : ooredooServers.map((sv) => (
                  <p key={sv.host} className="note">{sv.host} — {sv.country} • {sv.protocol} ({sv.provider})</p>
                ))}
                <h3 id="oo-apn">📡 {t(lang, "ooredooApn")}</h3>
                <div className="box">
                  <p style={{ fontSize: 14 }}><b>{t(lang, "ooredooApnValue")}</b> <button className="small-btn" onClick={() => copy("internet", t(lang, "copied"))}>📋 {t(lang, "copyLink")}</button></p>
                  <p className="note">{t(lang, "ooredooApnHow")}</p>
                  <p style={{ fontSize: 14 }}><b>✅ {t(lang, "ooredooApnGuide")}</b></p>
                  <p className="note">{t(lang, "ooredooApnNote2")}</p>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <label key={n} style={{ display: "block", fontSize: 14, margin: "4px 0" }}>
                      <input type="checkbox" checked={!!apnChecks[n]} onChange={(e) => setApnChecks((prev) => ({ ...prev, [n]: e.target.checked }))} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> {t(lang, `ooredooApnStep${n}`)}
                    </label>
                  ))}
                </div>
                <h3 id="oo-settings">📱 {t(lang, "ooredooSettings")}</h3>
                <div className="box">
                  <label>{t(lang, "ooredooSim")}</label>
                  <div className="select-wrap">
                    <select className="field" value={ooredooSim} onChange={(e) => setOoredooSim(e.target.value as OoredooSim)}>
                      <option value="">{t(lang, "ooredooSimNone")}</option>
                      <option value="1">{t(lang, "ooredooSim1")}</option>
                      <option value="2">{t(lang, "ooredooSim2")}</option>
                    </select>
                  </div>
                  <p className="note">{t(lang, "ooredooSimNote")}</p>
                  <label>{t(lang, "ooredooPlan")}</label>
                  <div className="select-wrap">
                    <select className="field" value={ooredooPlan} onChange={(e) => setOoredooPlan(e.target.value as OoredooDataPlan)}>
                      <option value="">{t(lang, "ooredooPlanNone")}</option>
                      <option value="youtube">{t(lang, "ooredooPlanYoutube")}</option>
                      <option value="full">{t(lang, "ooredooPlanFull")}</option>
                    </select>
                  </div>
                  {ooredooPlan === "youtube" && <p className="note">📺 {t(lang, "ooredooPlanTip")}</p>}
                  <label>{t(lang, "youtubeRenew")}</label>
                  <input type="date" className="field" value={youtubeRenew} onChange={(e) => setYoutubeRenew(e.target.value)} />
                </div>
                <h3 id="oo-apps">📲 {t(lang, "ooredooApps")}</h3>
                {OOREDOO_APPS.map((app) => (
                  <div key={app.name} className="box">
                    <p style={{ fontSize: 14 }}><b>{app.name}</b> — {app.qrScan ? `✅ ${t(lang, "ooredooQrYes")}` : `❌ ${t(lang, "ooredooQrNo")}`}</p>
                    <p className="note">{lang === "ar" ? app.useAr : app.useFr}</p>
                    {app.url && <a href={app.url} target="_blank" rel="noreferrer">{t(lang, "ooredooInstall")} — Google Play</a>}
                  </div>
                ))}
                <h3>🧪 {t(lang, "testApps")}</h3>
                <p className="note">{t(lang, "testAppsNote")}</p>
                <div className="box">
                  {OPEN_IN_APPS.map((app) => {
                    const st = appTests[app.name] || "untested";
                    return (
                      <p key={app.name} style={{ fontSize: 14 }}>{app.name} — {st === "works" ? `✅ ${t(lang, "ooredooStatusWorks")}` : st === "fails" ? `❌ ${t(lang, "ooredooStatusFails")}` : `❓ ${t(lang, "ooredooStatusUntested")}`}
                        {" "}<button className="small-btn" onClick={() => setAppTests((prev) => ({ ...prev, [app.name]: st === "works" ? "fails" : st === "fails" ? "untested" : "works" }))}>Changer</button>
                      </p>
                    );
                  })}
                  <p className="note">Touche « Changer » pour passer de « Pas testé » à « Marche » puis « Ne marche pas ».</p>
                </div>
                <h3>📥 {t(lang, "importFiles")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "importFilesNote")}</p>
                  <label className="fileBtn">{t(lang, "importFilesPick")}
                    <input type="file" accept=".dark,.npv,.hc" multiple hidden onChange={(e) => { importConfigFiles(e.target.files); e.target.value = ""; }} />
                  </label>
                  {importedFiles.length === 0 ? <p className="note">{t(lang, "importFilesNone")}</p> : importedFiles.map((f) => (
                    <div key={f.id} className="box">
                      <p style={{ fontSize: 14 }}><b>{f.name}</b> — .{f.ext} <span className="pill green">🌐 {t(lang, "internetConfig")}</span></p>
                      <p className="note">{f.fileName} — {fmtDate(f.createdAt)}</p>
                      <div className="btn-row">
                        <button className="small-btn" onClick={() => download(f.fileName, f.content, "application/octet-stream")}>⬇ {t(lang, "importFilesDownload")}</button>
                        {f.ext === "dark" && <button className="small-btn" onClick={() => openDarkInApp(f)}>📲 {t(lang, "importFilesOpenDark")}</button>}
                        <button className="small-btn" onClick={() => { if (confirm(`${t(lang, "importFilesDelete")} « ${f.name} » ?`)) setImportedFiles((prev) => prev.filter((x) => x.id !== f.id)); }}>🗑 {t(lang, "delete")}</button>
                      </div>
                    </div>
                  ))}
                </div>
                <h3 id="oo-history">🕘 {t(lang, "ooredooHistory")}</h3>
                {ooredooTests.length === 0 ? <p className="note">{t(lang, "ooredooNoTest")}</p> : ooredooTests.slice(0, 10).map((r) => (
                  <p key={r.id} className="note">{fmtDateTime(r.at)} — {r.host} — {bestPing(r) !== null ? `${bestPing(r)} ms` : t(lang, "ooredooNoHttp")} — {r.network === "mobile" ? t(lang, "ooredooMobile") : r.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>
                ))}
                <h3>🗂️ {t(lang, "ooredooHistoryByServer")}</h3>
                {historyByServer.length === 0 ? <p className="note">{t(lang, "ooredooNoTest")}</p> : historyByServer.map((h) => (
                  <div key={h.host} className="box">
                    <p style={{ fontSize: 14 }}><b>{h.host}</b> — {h.count} {t(lang, "ooredooHistoryCount")}</p>
                    <p className="note">{t(lang, "ooredooTestedOn")} {fmtDateTime(h.last.at)} : {bestPing(h.last) !== null ? `${bestPing(h.last)} ms` : t(lang, "ooredooNoHttp")} — {h.last.network === "mobile" ? t(lang, "ooredooMobile") : h.last.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>
                  </div>
                ))}
                <h3>📋 {t(lang, "ooredooAccounts")}</h3>
                <label><input type="checkbox" checked={ooredooFilter} onChange={(e) => setOoredooFilter(e.target.checked)} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> {t(lang, "ooredooOnly")}</label>
                <h3>⚡ {t(lang, "ooredooSpeed")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooSpeedNote")}</p>
                  <div className="row">
                    <a href="https://fast.com" target="_blank" rel="noreferrer"><button>{t(lang, "ooredooSpeedOpen")}</button></a>
                  </div>
                  <input value={speedInput} onChange={(e) => setSpeedInput(e.target.value)} placeholder={t(lang, "ooredooSpeedPh")} inputMode="decimal" />
                  <div className="row">
                    <button className="primary" onClick={saveSpeed}>{t(lang, "ooredooSpeedSave")}</button>
                  </div>
                  {ooredooSpeeds.length === 0 ? <p className="note">{t(lang, "ooredooSpeedNone")}</p> : ooredooSpeeds.slice(0, 5).map((s) => (
                    <p key={s.id} className="note">{fmtDateTime(s.at)} — {s.mbps} Mbps{s.host ? ` — ${s.host}` : ""} — {s.network === "mobile" ? t(lang, "ooredooMobile") : s.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>
                  ))}
                </div>
                <h3>🌍 {t(lang, "ooredooIp")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooIpNote")}</p>
                  <div className="row">
                    <button className="primary" disabled={ipBusy} onClick={checkMyIp}>{ipBusy ? t(lang, "ooredooIpChecking") : t(lang, "ooredooIpCheck")}</button>
                  </div>
                  {ipError && <p className="note">{ipError}</p>}
                  {ooredooIp && <p className="note">IP : {ooredooIp.ip}{ooredooIp.city ? ` — ${ooredooIp.city}` : ""}{ooredooIp.country ? ` — ${ooredooIp.country}` : ""}<br />{t(lang, "ooredooTestedOn")} {fmtDateTime(ooredooIp.at)} — {ooredooIp.network === "mobile" ? t(lang, "ooredooMobile") : ooredooIp.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>}
                </div>
                <h3>🔀 {t(lang, "ooredooCompare")}</h3>
                <div className="box">
                  <p className="note">{t(lang, "ooredooCompareNote")}</p>
                  {ooredooServers.length === 0 ? <p className="note">{t(lang, "ooredooCompareNoServer")}</p> : (
                    <>
                      <p style={{ fontSize: 14 }}><b>{t(lang, "ooredooCompareServer")} :</b> {ooredooServers[0].host} — {ooredooServers[0].country} • {ooredooServers[0].protocol}</p>
                      <div className="row">
                        <button disabled={compareBusy !== ""} onClick={() => compareTest("wifi")}>{compareBusy === "wifi" ? t(lang, "ooredooTesting") : t(lang, "ooredooCompareWifi")}</button>
                        <button disabled={compareBusy !== ""} onClick={() => compareTest("mobile")}>{compareBusy === "mobile" ? t(lang, "ooredooTesting") : t(lang, "ooredooCompareMobile")}</button>
                      </div>
                      <p className="note">📶 WiFi : {ooredooCompare.wifi ? `${ooredooCompare.wifi.pingMs !== null ? `${ooredooCompare.wifi.pingMs} ms` : t(lang, "ooredooNoHttp")} — ${fmtDateTime(ooredooCompare.wifi.at)}` : t(lang, "ooredooNoTest")}</p>
                      <p className="note">📱 {t(lang, "ooredooMobile")} : {ooredooCompare.mobile ? `${ooredooCompare.mobile.pingMs !== null ? `${ooredooCompare.mobile.pingMs} ms` : t(lang, "ooredooNoHttp")} — ${fmtDateTime(ooredooCompare.mobile.at)}` : t(lang, "ooredooNoTest")}</p>
                    </>
                  )}
                </div>
                <div className="row">
                  <button onClick={() => exportOoredooList()}>⬇ {t(lang, "ooredooExport")}</button>
                  <button onClick={exportOoredooFull}>⬇ {t(lang, "exportFull")}</button>
                </div>
              </>
            )}
            <input value={spaceSearch} onChange={(e) => setSpaceSearch(e.target.value)} placeholder={t(lang, "search")} />
            <p className="note">{spaceVisible.length} compte(s) dans cet espace.</p>
            {spaceVisible.length === 0 ? <p>Aucun compte dans cet espace.</p> : spaceVisible.map((a) => (
              <AccountCard key={a.id} acc={a} lang={lang} spaces={spaces} selected={false} hideSelect
                showPass={!!showPass[a.id]}
                onToggleSelect={() => {}} onTogglePass={() => setShowPass((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}
                onCopy={copy} onDownload={download} onSend={sendViaBot}
                onPatch={(p) => patchAccount(a.id, p)} onDelete={() => { if (confirm(t(lang, "confirmDeleteAccount"))) deleteAccount(a.id); }}
                onDuplicate={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onRenew={() => createAccount({ provider: PROVIDERS.find((p) => p.name === a.provider)?.id || "sshs8", protocol: PROTOCOLS.find((p) => p.label === a.protocol)?.key || "vless", country: COUNTRIES.find((c) => c.name === a.country)?.cc || "FR", serverHost: a.serverHost })}
                onTestOoredoo={testOoredooAccount} ooredooTest={ooredooTestByHost.get(a.serverHost)}
              />
            ))}
          </section>
        )}

        {tab === "canal" && (
          <section>
            <h2>📨 {t(lang, "canal")} — {settings.channelName}</h2>
            <p className="msg-note">{t(lang, "canalNoteShort")} <button className="small-btn" onClick={() => setCanalNoteOpen(!canalNoteOpen)}>{canalNoteOpen ? t(lang, "reduce") : t(lang, "learnMore")}</button></p>
            {canalNoteOpen && <p className="note">⚠️ Limite honnête de Telegram : un bot ne peut pas relire l'ancien historique d'un canal. Les messages écrits avant — comme les « test MesconfigsKad » — ne peuvent pas être récupérés par le bot. Seuls les nouveaux messages postés dans le canal à partir de maintenant, et reçus par le bot, apparaissent ici (Telegram ne garde ces mises à jour qu'environ 24 h : actualise régulièrement). Pour tout retrouver de façon complète et fiable, « Mes comptes » et l'historique des envois restent la source de référence.</p>}
            <div className="row">
              <button className="primary" onClick={refreshCanal}>{t(lang, "refresh")}</button>
              <button onClick={() => { if (confirm("Supprimer TOUS les messages du Canal ? Seule la copie dans l'application est supprimée.")) { setCanal([]); fetch("/api/canal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "deleteAll" }) }).catch(() => {}); } }}>{t(lang, "deleteAll")} ({canal.length})</button>
              <button disabled={canalSel.length === 0} onClick={() => { if (confirm(`Supprimer ${canalSel.length} message(s) sélectionné(s) ?`)) { setCanal((prev) => prev.filter((m) => !canalSel.includes(m.id))); fetch("/api/canal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete", ids: canalSel }) }).catch(() => {}); setCanalSel([]); } }}>{t(lang, "deleteSel")} ({canalSel.length})</button>
            </div>
            {canalMsg && <p className="note">{canalMsg}</p>}
            <h3>🤖 {t(lang, "asstTitle")}</h3>
            <div className="box">
              {!asstOpen ? (
                <>
                  <p className="note">{t(lang, "asstHello")}</p>
                  <button className="primary" onClick={() => { setAsstOpen(true); setAsstStep("askBot"); }}>{t(lang, "asstStart")}</button>
                </>
              ) : (
                <>
                  {asstStep === "askBot" && (
                    <>
                      <p><b>🤖 {t(lang, "asstStep1")}</b></p>
                      <div className="btn-row">
                        <button className="primary" onClick={() => setAsstStep("askLink")}>{t(lang, "asstDoneBot")}</button>
                        <button onClick={() => { setAsstOpen(false); asstReset(); }}>{t(lang, "close")}</button>
                      </div>
                    </>
                  )}
                  {asstStep === "askLink" && (
                    <>
                      <p><b>🤖 {t(lang, "asstStep2")}</b></p>
                      <input value={asstInput} onChange={(e) => setAsstInput(e.target.value)} placeholder="t.me/... ou @..." />
                      {asstMsg && <p className="note">{asstMsg}</p>}
                      <div className="btn-row">
                        <button className="primary" disabled={asstBusy || !asstInput.trim()} onClick={asstVerify}>{asstBusy ? t(lang, "asstResolving") : t(lang, "asstVerify")}</button>
                        <button className="small-btn" onClick={() => setAsstManual((v) => !v)}>{t(lang, "asstManualLink")}</button>
                      </div>
                      {asstManual && (
                        <div className="box">
                          <b>➕ {t(lang, "addSource")}</b>
                          <input value={newSourceName} onChange={(e) => setNewSourceName(e.target.value)} placeholder={t(lang, "sourceName")} />
                          <input value={newSourceId} onChange={(e) => setNewSourceId(e.target.value)} placeholder={t(lang, "sourceId")} />
                          <p className="note">{t(lang, "sourceIdHint")}</p>
                          <button onClick={async () => {
                            if (!newSourceName.trim() || !newSourceId.trim()) return;
                            const s: ChannelSource = { id: uid(), name: newSourceName.trim(), chatId: newSourceId.trim(), isDefault: false, enabled: true, createdAt: Date.now() };
                            setSources((prev) => [...prev, s]);
                            try {
                              const r = await fetch("/api/sources", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: s.name, chatId: s.chatId }) });
                              const d = await r.json(); if (!d.ok) say(d.error || "Source ajoutée localement seulement.");
                            } catch { /* ajout local */ }
                            setNewSourceName(""); setNewSourceId(""); setAsstManual(false); say("Source ajoutée ✓");
                          }}>{t(lang, "addSource")}</button>
                        </div>
                      )}
                    </>
                  )}
                  {(asstStep === "resolved" || asstStep === "tested") && asstResolved && (
                    <>
                      <p><b>🤖 {t(lang, "asstFound")} {asstResolved.title}</b></p>
                      <p className="note">{asstResolved.botIsMember ? `✅ ${t(lang, "asstBotIn")}` : `❌ ${t(lang, "asstBotNotIn")}`}</p>
                      {asstMsg && <p className="note">{asstMsg}</p>}
                      <div className="btn-row">
                        {asstStep === "resolved" && asstResolved.botIsMember && <button className="primary" disabled={asstBusy} onClick={asstTest}>{asstBusy ? t(lang, "asstTesting") : t(lang, "asstTest")}</button>}
                        {asstStep === "resolved" && !asstResolved.botIsMember && <button className="primary" disabled={asstBusy} onClick={asstVerify}>{asstBusy ? t(lang, "asstResolving") : t(lang, "asstRetry")}</button>}
                        {asstStep === "tested" && <button className="primary" onClick={asstAdd}>{t(lang, "asstAdd")}</button>}
                        <button onClick={() => setAsstStep("askLink")}>← {t(lang, "asstBack")}</button>
                      </div>
                    </>
                  )}
                  {asstStep === "done" && (
                    <>
                      <p><b>🤖 {t(lang, "asstAdded")}</b></p>
                      <div className="btn-row">
                        <button className="primary" onClick={asstReset}>{t(lang, "asstAgain")}</button>
                        <button onClick={() => { setAsstOpen(false); asstReset(); }}>{t(lang, "close")}</button>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            <h3>{t(lang, "mySources")}</h3>
            {[{ id: "default", name: settings.channelName, chatId: settings.chatId, isDefault: true, enabled: true, createdAt: 0 }, ...sources].map((s) => (
              <div key={s.id} className="box">
                <p style={{ fontSize: 14 }}><b>{s.name}</b> {s.isDefault ? "(Par défaut)" : ""} — {canal.filter((m) => (s.isDefault ? m.sourceId === "default" || m.sourceName === s.name : m.sourceId === s.id)).length} élément(s) — {s.enabled ? `🟢 ${t(lang, "srcEnabled")}` : `⚪ ${t(lang, "srcDisabled")}`}</p>
                {renameId === s.id ? (
                  <div className="row">
                    <input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
                    <button className="primary" onClick={() => { if (renameValue.trim()) renameSource(s.id, renameValue.trim()); setRenameId(null); }}>{t(lang, "srcSave")}</button>
                    <button onClick={() => setRenameId(null)}>{t(lang, "srcCancel")}</button>
                  </div>
                ) : (
                  <div className="btn-row">
                    <button className="small-btn" onClick={async () => {
                      try {
                        const r = await fetch("/api/sources/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatId: s.chatId }) });
                        const d = await r.json(); say(d.ok ? `${d.chat?.title || s.name} [${d.chat?.type}, id ${d.chat?.id}] — ${d.message}` : `✗ ${d.error || "Test impossible."}`);
                      } catch { say("Test impossible : pas de réponse du serveur."); }
                    }}>{t(lang, "testSource")}</button>
                    {!s.isDefault && <button className="small-btn" onClick={() => { setRenameId(s.id); setRenameValue(s.name); }}>{t(lang, "srcRename")}</button>}
                    {!s.isDefault && <button className="small-btn" onClick={() => toggleSource(s.id, !s.enabled)}>{s.enabled ? t(lang, "srcDisable") : t(lang, "srcEnable")}</button>}
                    {!s.isDefault && <button className="small-btn" onClick={() => { if (confirm(`Supprimer la source « ${s.name} » ?`)) deleteSource(s.id); }}>✕ {t(lang, "delete")}</button>}
                  </div>
                )}
              </div>
            ))}
            <div className="chip-row">
              {(["all", "accounts", "infos", "unread", "read", "today", "yesterday", "week", "older"] as const).map((v) => (
                <button key={v} className={canalView === v ? "chip active" : "chip"} onClick={() => { setCanalView(v); setCanalShown(10); }}>
                  {v === "all" ? `${t(lang, "all")} (${canal.length})` : v === "accounts" ? `${t(lang, "accounts")} (${canal.filter((m) => m.configLink).length})` : v === "infos" ? `${t(lang, "infos")} (${canal.filter((m) => !m.configLink).length})` : v === "unread" ? `${t(lang, "unread")} (${canal.filter((m) => !m.read).length})` : v === "read" ? `${t(lang, "read")} (${canal.filter((m) => m.read).length})` : t(lang, v)}
                </button>
              ))}
              {PROVIDERS.map((p) => <button key={p.id} className={canalView === `prov:${p.name}` ? "chip active" : "chip"} onClick={() => { setCanalView(`prov:${p.name}`); setCanalShown(10); }}>{p.name}</button>)}
              {COUNTRIES.map((c) => <button key={c.cc} className={canalView === `country:${c.name}` ? "chip active" : "chip"} onClick={() => { setCanalView(`country:${c.name}`); setCanalShown(10); }}>{c.name}</button>)}
              {["VLESS", "VMess", "Trojan", "SSH", "Shadowsocks", "WireGuard", "OpenVPN"].map((f) => <button key={f} className={canalView === `proto:${f}` ? "chip active" : "chip"} onClick={() => { setCanalView(`proto:${f}`); setCanalShown(10); }}>{f}</button>)}
              {[{ id: "default", name: settings.channelName }, ...sources].map((s) => <button key={s.id} className={canalView === `src:${s.id}` ? "chip active" : "chip"} onClick={() => { setCanalView(`src:${s.id}`); setCanalShown(10); }}>{s.name}</button>)}
            </div>
            <input value={canalSearch} onChange={(e) => { setCanalSearch(e.target.value); setCanalShown(10); }} placeholder={t(lang, "search")} />
            <p className="note">{canalFiltered.length} résultat(s) — {canalPageItems.length} affiché(s)</p>
            {canalPageItems.length === 0 ? <p>Aucun message dans cette sous-page.</p> : canalPageItems.map((m) => {
              const proto = m.configLink ? m.configLink.split("://")[0].toUpperCase() : "";
              const initial = (m.sourceName || "?").trim().charAt(0).toUpperCase() || "?";
              const open = !!openMsgs[m.id];
              return (
                <article key={m.id} className={m.read ? "msg" : "msg unread"} onClick={() => setOpenMsgs((prev) => ({ ...prev, [m.id]: !prev[m.id] }))}>
                  <span className="dot" aria-hidden="true"></span>
                  <span className="avatar" aria-hidden="true">{initial}</span>
                  <div className="msg-body">
                    <div className="msg-top">
                      <span className="msg-src">{m.sourceName}</span>
                      <span className="msg-time">{fmtDateTime(m.date)}</span>
                    </div>
                    <p className={open ? "msg-text open" : "msg-text"}>{m.text}</p>
                    {m.configLink && <button className="link-pill" type="button" onClick={(e) => { e.stopPropagation(); copy(m.configLink, t(lang, "linkCopied")); }}>🔗 Lien {proto} — Copier</button>}
                    {!m.configLink && open && <p className="note muted">Aucun lien de configuration détecté dans ce message.</p>}
                    {open && (
                      <div className="btn-row" style={{ marginTop: 10 }}>
                        <input type="checkbox" checked={canalSel.includes(m.id)} onChange={() => setCanalSel((prev) => prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id])} onClick={(e) => e.stopPropagation()} aria-label="Sélectionner" style={{ width: "auto", minHeight: "auto", margin: 0 }} />
                        {!m.read && <button className="small-btn" onClick={(e) => { e.stopPropagation(); setCanal((prev) => prev.map((x) => x.id === m.id ? { ...x, read: true } : x)); }}>Marquer lu</button>}
                        <button className="small-btn" onClick={(e) => { e.stopPropagation(); if (confirm(t(lang, "confirmDelete"))) setCanal((prev) => prev.filter((x) => x.id !== m.id)); }}>{t(lang, "delete")}</button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
            {canalFiltered.length > canalShown && (
              <div className="load-more-wrap">
                <button className="load-more" onClick={() => setCanalShown((n) => n + 10)}>Charger plus de messages ({canalFiltered.length - canalShown} restant(s))</button>
              </div>
            )}
            <p className="hint">Touche un message pour le lire en entier. Les messages non lus ont un point bleu et le nom en gras.</p>
          </section>
        )}

        {tab === "settings" && settingsSub === "main" && (
          <section>
            <h2>⚙️ {t(lang, "settings")} — Telegram</h2>
            <label>Canal dédié</label>
            <input value={settings.channelName} onChange={(e) => setSettings((s) => ({ ...s, channelName: e.target.value }))} />
            <label>Identifiant du canal</label>
            <input value={settings.chatId} onChange={(e) => setSettings((s) => ({ ...s, chatId: e.target.value }))} placeholder="-100..." />
            <p className="note">{t(lang, "tokenHint")}</p>
            <p className="note">Token du bot : configuré côté serveur par la variable d'environnement <code>TELEGRAM_BOT_TOKEN</code> sur Vercel. Il n'est jamais affiché ici.</p>
            <div className="row">
              <button onClick={async () => {
                try {
                  const r = await fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channelName: settings.channelName, chatId: settings.chatId, dnd: settings.dnd, reminderHour: settings.reminderHour }) });
                  const d = await r.json();
                  say(d.ok ? (d.savedLocally ? "Réglages enregistrés dans le navigateur (serveur injoignable)." : "Réglages enregistrés ✓ (serveur + navigateur)") : "Réglages non enregistrés.");
                } catch { say("Réglages gardés dans le navigateur (serveur injoignable)."); }
              }}>{t(lang, "saveSettings")}</button>
              <button onClick={testConnection}>{t(lang, "testConn")}</button>
            </div>
            {testResult && <p className="note">{testResult}</p>}
            <label><input type="checkbox" checked={settings.dnd} onChange={(e) => setSettings((s) => ({ ...s, dnd: e.target.checked }))} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> {t(lang, "dnd")}</label>
            <p className="note">{t(lang, "dndNote")}</p>
            <label>{t(lang, "reminderHour")}</label>
            <select value={settings.reminderHour} onChange={(e) => setSettings((s) => ({ ...s, reminderHour: Number(e.target.value) }))}>
              {Array.from({ length: 24 }, (_, h) => (<option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>))}
            </select>
            <p className="note">{t(lang, "reminderHourNote")}</p>
            <h3>{t(lang, "remindList")}</h3>
            {accounts.length === 0 ? (
              <p className="note">{t(lang, "noAccount")}</p>
            ) : (
              <>
                <div className="row">
                  <button onClick={() => { accounts.filter((a) => a.testStatus === "works").forEach((a) => patchAccount(a.id, { remind: true })); }}>{t(lang, "remindWorks")}</button>
                </div>
                {accounts.map((a) => (
                  <label key={a.id}><input type="checkbox" checked={a.remind !== false} onChange={(e) => patchAccount(a.id, { remind: e.target.checked })} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> {a.provider} — {a.protocol} ({a.country}) · {a.serverHost}{a.testStatus === "works" ? " ✓" : ""}</label>
                ))}
              </>
            )}
            <label>{t(lang, "siteToken")}</label>
            <input type="password" value={siteToken} onChange={(e) => setSiteToken(e.target.value)} placeholder="••••••••" />
            <p className="note">{t(lang, "siteTokenHint")}</p>
            <div className="row">
              <button disabled={!siteToken} onClick={testSiteToken}>{t(lang, "testSiteToken")}</button>
            </div>
            {siteTokenResult && <p className="note">{siteTokenResult}</p>}
            <label>{t(lang, "pin")}</label>
            <p className="note">{t(lang, "pinHint")}</p>
            <div className="row">
              <input type="password" inputMode="numeric" value={newPin} onChange={(e) => setNewPin(e.target.value)} placeholder="4 à 8 chiffres" />
              <button onClick={() => { if (/^\d{4,8}$/.test(newPin)) { setPin(newPin); save(K.pin, newPin); say("Code enregistré ✓"); setNewPin(""); } else say("Le code doit avoir 4 à 8 chiffres."); }}>Enregistrer le code</button>
              {pin && <button onClick={() => { setPin(""); save(K.pin, ""); say("Code retiré."); }}>Retirer le code</button>}
            </div>
            <h3>📶 {t(lang, "publicIp")} et {t(lang, "serverDns")}</h3>
            <div className="box">
              <p style={{ fontSize: 14 }}>{t(lang, "publicIp")} : {publicIp ?? t(lang, "notAvailable")}</p>
              <p style={{ fontSize: 14 }}>{t(lang, "serverDns")} : {serverDns ? serverDns.join(", ") : t(lang, "notAvailable")}</p>
              <p className="note muted">C'est l'IP publique et le DNS du serveur Vercel, pas ceux de ton téléphone.</p>
            </div>
            <h3>🔍 Autodiagnostic</h3>
            <div className="box">
              <p className="note">Le bouton génère un rapport détaillé de l'application (version, réseau, boutons, compteurs, réglages, erreurs) à coller à Muse ou à une autre IA pour diagnostiquer un problème. Le rapport ne contient aucun secret : ni token, ni mot de passe, ni lien de configuration complet.</p>
              <button className="primary" disabled={diagBusy} onClick={openDiag}>{diagBusy ? "Rapport en cours…" : "🔍 Autodiagnostic"}</button>
            </div>
            <h3>💾 {t(lang, "backup")}</h3>
            <p className="note">{t(lang, "backupNote")}</p>
            <div className="row">
              <button onClick={() => download("kadconfig-reglages.json", JSON.stringify({ channelName: settings.channelName, chatId: settings.chatId, sources: sources.map((s) => ({ name: s.name, chatId: s.chatId })), spaces: spaces.map((s) => s.name), lang }, null, 2))}>{t(lang, "backupBtn")}</button>
              <label className="fileBtn">{t(lang, "restoreBtn")}
                <input type="file" accept=".json" hidden onChange={async (e) => {
                  const f = e.target.files?.[0]; if (!f) return;
                  try {
                    const d = JSON.parse(await f.text());
                    if (d.channelName) setSettings((s) => ({ ...s, channelName: d.channelName, chatId: d.chatId || s.chatId, dnd: d.dnd === true, reminderHour: d.reminderHour == null ? s.reminderHour : Number(d.reminderHour) }));
                    if (Array.isArray(d.sources)) setSources((prev) => [...prev, ...d.sources.filter((ns: any) => !prev.some((p) => p.chatId === ns.chatId)).map((ns: any) => ({ id: uid(), name: ns.name, chatId: ns.chatId, isDefault: false, enabled: true, createdAt: Date.now() }))]);
                    if (Array.isArray(d.spaces)) setSpaces((prev) => [...prev, ...d.spaces.filter((n: string) => !prev.some((p) => p.name === n)).map((n: string) => ({ id: uid(), name: n, createdAt: Date.now() }))]);
                    say("Réglages restaurés ✓ (le token du bot n'est pas dans le fichier, il reste celui de Vercel).");
                  } catch { say("Fichier de sauvegarde invalide."); }
                }} />
              </label>
            </div>
            <h3>Plus</h3>
            <div className="subnav">
              <button onClick={() => goSub("stats")}>📊 {t(lang, "stats")}</button>
              <button onClick={() => goSub("history")}>🕘 {t(lang, "history")}</button>
              <button onClick={() => goSub("faq")}>❓ {t(lang, "faq")}</button>
            </div>
            <h3>🗑️ {t(lang, "wipeTitle")}</h3>
            {pin && !unlocked ? (
              <>
                <p className="note">{t(lang, "wipeLocked")}</p>
                <div className="row">
                  <input type="password" inputMode="numeric" value={pinInput} onChange={(e) => setPinInput(e.target.value)} placeholder="••••" />
                  <button onClick={() => { if (pinInput === pin) setUnlocked(true); else say("Code faux."); }}>Ouvrir</button>
                </div>
              </>
            ) : (
              <>
                <p className="note">{t(lang, "wipeAllNote")}</p>
                {[
                  { k: K.accounts, label: t(lang, "myAccounts") },
                  { k: K.spaces, label: t(lang, "spaces") },
                  { k: K.history, label: t(lang, "history") },
                  { k: K.canal, label: t(lang, "canal") },
                  { k: K.pin, label: t(lang, "pin") },
                  { k: K.siteToken, label: t(lang, "siteToken") },
                ].map((c) => (
                  <label key={c.k} style={{ display: "block", padding: "6px 0" }}>
                    <input type="checkbox" checked={wipeSel.includes(c.k)} onChange={(e) => setWipeSel((prev) => e.target.checked ? [...prev, c.k] : prev.filter((x) => x !== c.k))} /> {c.label}
                  </label>
                ))}
                <div className="row">
                  <button onClick={() => { if (wipeSel.length === 0) { say(t(lang, "wipeNone")); return; } if (confirm(t(lang, "wipeSelectConfirm"))) { eraseSelected(wipeSel); setWipeSel([]); say(t(lang, "wipeDone")); } }}>🗑️ {t(lang, "wipeSelect")}</button>
                  <button onClick={() => { if (confirm(t(lang, "wipeAllConfirm"))) { try { Object.keys(localStorage).filter((k) => k.startsWith("kadconfig_")).forEach((k) => localStorage.removeItem(k)); } catch {} location.reload(); } }}>🗑️ {t(lang, "wipeAll")}</button>
                </div>
              </>
            )}
          </section>
        )}

        {tab === "settings" && settingsSub === "stats" && (
          <section>
            <button className="small-btn" onClick={() => goSub("main")}>← Réglages</button>
            <h2>📊 {t(lang, "stats")}</h2>
            <p>{accounts.length} compte(s) sauvegardé(s).</p>
            <ul>
              <li>Valides : {accounts.filter((a) => a.expiresAt > Date.now()).length}</li>
              <li>Expirant cette semaine : {accounts.filter((a) => daysLeft(a.expiresAt) <= 7 && a.expiresAt > Date.now()).length}</li>
              <li>Expirés : {accounts.filter((a) => a.expiresAt <= Date.now()).length}</li>
              <li>Testés : {accounts.filter((a) => a.tested).length} — dont « Ça marche » : {accounts.filter((a) => a.testStatus === "works").length}, « Ça ne marche pas » : {accounts.filter((a) => a.testStatus === "fails").length}</li>
            </ul>
            <h3>Par fournisseur</h3>
            <ul>{PROVIDERS.map((p) => <li key={p.id}>{p.name} : {accounts.filter((a) => a.provider === p.name).length}</li>)}</ul>
            <h3>Par pays</h3>
            <ul>{COUNTRIES.filter((c) => accounts.some((a) => a.country === c.name)).map((c) => <li key={c.cc}>{c.name} : {accounts.filter((a) => a.country === c.name).length}</li>)}</ul>
            <button onClick={() => exportAccounts(accounts, "kadconfig-mes-comptes")}>⬇ {t(lang, "exportAll")}</button>
          </section>
        )}

        {tab === "settings" && settingsSub === "history" && (
          <section>
            <button className="small-btn" onClick={() => goSub("main")}>← Réglages</button>
            <h2>🕘 {t(lang, "history")}</h2>
            <p>Trace des comptes supprimés (sans mot de passe ni lien).</p>
            {history.length > 0 && <button onClick={() => { if (confirm("Vider tout l'historique ?")) setHistory([]); }}>{t(lang, "clearHistory")} ({history.length})</button>}
            {history.length === 0 ? <p>Aucun compte supprimé pour le moment.</p> : history.map((h) => (
              <p key={h.id} className="note">{h.provider} — {h.protocol} — {h.country} • {h.serverHost} — {t(lang, "created")} {fmtDate(h.createdAt)} — {t(lang, "deletedOn")} {fmtDate(h.deletedAt)}</p>
            ))}
          </section>
        )}

        {tab === "settings" && settingsSub === "faq" && (
          <section>
            <button className="small-btn" onClick={() => goSub("main")}>← Réglages</button>
            <h2>❓ {t(lang, "faq")}</h2>
            {FAQ[lang].map((f, i) => <details key={i}><summary>{f.q}</summary><p style={{ fontSize: 14 }}>{f.a}</p></details>)}
            <p className="note">Site original : <a href="https://darkvpn.vercel.app/" target="_blank" rel="noreferrer">darkvpn.vercel.app</a> — Bot Telegram : @kad777bot</p>
          </section>
        )}
      </main>
      <nav className="tabbar" aria-label="Navigation principale">
        <button className={tab === "create" ? "tab active" : "tab"} onClick={() => goTab("create")}><span className="ico">➕</span><span>Créer</span></button>
        <button className={tab === "accounts" ? "tab active" : "tab"} onClick={() => goTab("accounts")}><span className="ico">📋</span><span>Comptes</span></button>
        <button className={tab === "spaces" ? "tab active" : "tab"} onClick={() => goTab("spaces")}><span className="ico">📁</span><span>Espaces</span></button>
        <button className={tab === "canal" ? "tab active" : "tab"} onClick={() => goTab("canal")}><span className="ico">📨</span><span>Canal</span>{unreadBadge !== null && <span className="badge">{unreadBadge}</span>}</button>
        <button className={tab === "settings" ? "tab active" : "tab"} onClick={() => goTab("settings", "main")}><span className="ico">⚙️</span><span>Réglages</span></button>
      </nav>
      {/* Bouton Assistant général : flottant, visible sur toutes les pages. */}
      <button
        onClick={() => { setGenAsstOpen(true); setGenAsstTrack(null); setGenAsstStep(0); }}
        aria-label={t(lang, "genAsstTitle")}
        style={{ position: "fixed", right: 12, bottom: 74, zIndex: 50, width: 52, height: 52, borderRadius: "50%", fontSize: 24, background: "#2563eb", color: "#fff", border: "none", boxShadow: "0 2px 10px rgba(0,0,0,.35)" }}
      >🤖</button>
      {genAsstOpen && (
        <div className="modal" onClick={() => setGenAsstOpen(false)}>
          <div className="modalBox" onClick={(e) => e.stopPropagation()}>
            <h3>🤖 {t(lang, "genAsstTitle")}</h3>
            {!genTrack ? (
              <>
                <p><b>{t(lang, "genAsstAsk")}</b></p>
                {GEN_TRACKS.map((tr) => (
                  <p key={tr.id}><button className="primary" style={{ width: "100%" }} onClick={() => { setGenAsstTrack(tr.id); setGenAsstStep(0); }}>{t(lang, tr.labelKey)}</button></p>
                ))}
                <div className="row" style={{ justifyContent: "center" }}>
                  <button onClick={() => setGenAsstOpen(false)}>{t(lang, "close")}</button>
                </div>
              </>
            ) : (
              <>
                <p><b>{t(lang, genTrack.labelKey)}</b></p>
                <p className="note">{t(lang, genTrack.steps[genAsstStep])}</p>
                <div className="row" style={{ justifyContent: "center" }}>
                  {genAsstStep < genTrack.steps.length - 1
                    ? <button className="primary" onClick={() => setGenAsstStep((s) => s + 1)}>{t(lang, "genAsstNext")}</button>
                    : <button className="primary" onClick={() => { const tr = genTrack; setGenAsstOpen(false); setGenAsstTrack(null); tr.go(); }}>{t(lang, "genAsstGo")}</button>}
                  <button onClick={() => { setGenAsstTrack(null); setGenAsstStep(0); }}>{t(lang, "genAsstBack")}</button>
                  <button onClick={() => setGenAsstOpen(false)}>{t(lang, "close")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {diagOpen && (
        <div className="modal" onClick={() => setDiagOpen(false)}>
          <div className="modalBox" onClick={(e) => e.stopPropagation()}>
            <h3>🔍 Autodiagnostic — KadConfig</h3>
            <p className="note">Copie ce rapport et colle-le à Muse ou à une autre IA pour diagnostiquer l'application. Il ne contient aucun secret.</p>
            <pre className="diag-pre">{diagText}</pre>
            <div className="row" style={{ justifyContent: "center" }}>
              <button className="primary" onClick={() => copy(diagText, "Rapport copié ✓")}>📋 Copier le rapport</button>
              <button onClick={() => { download("kadconfig-autodiagnostic.txt", diagText); say("Rapport téléchargé (.txt) ✓"); }}>⬇ Télécharger (.txt)</button>
              <button onClick={() => setDiagOpen(false)}>{t(lang, "close")}</button>
            </div>
          </div>
        </div>
      )}
      {/* Pied de page : en bas de page, juste avant le bouton « Mode local ». */}
      <footer className="foot">
        <p>© 2026 KadConfig — KadConfig · Telegram : @kad777bot · {APP_VERSION_LABEL}</p>
        <p><button className="small-btn" onClick={openDiag}>🔍 Autodiagnostic</button></p>
      </footer>
      {/* Bouton « Mode local » : dernier élément de la page, en bas à droite. */}
      <p className="warn" style={{ textAlign: "right" }}>
        <button className="small-btn" onClick={() => setShowLocalMode((v) => !v)}>ⓘ {t(lang, "localModeBtn")}</button>
        {showLocalMode && <><br /><span style={{ display: "block", textAlign: "center" }}>{t(lang, "localWarning")}</span></>}
      </p>
    </div>
  );
}

// ---------- carte de compte : repliée par défaut (~90 px), toucher pour déplier ----------
function AccountCard(props: {
  acc: SavedAccount; lang: Lang; spaces: Space[]; selected: boolean; showPass: boolean; hideSelect?: boolean;
  onToggleSelect: () => void; onTogglePass: () => void;
  onCopy: (text: string, msg: string) => void; onDownload: (name: string, content: string) => void;
  onSend: (acc: SavedAccount) => void; onPatch: (p: Partial<SavedAccount>) => void;
  onDelete: () => void; onDuplicate: () => void; onRenew: () => void;
  onTestOoredoo?: (acc: SavedAccount) => void; ooredooTest?: OoredooTestResult;
}) {
  const { acc, lang } = props;
  const [qr, setQr] = useState("");
  const [confirmDel, setConfirmDel] = useState(false);
  const [open, setOpen] = useState(false);
  // QR affiché par le menu « Ouvrir dans » : celui du lien, sauf
  // WireGuard (QR du texte .conf, généré à la demande).
  const [openQr, setOpenQr] = useState("");
  const [openQrFor, setOpenQrFor] = useState("");
  const showOpenQr = (appName: string) => {
    if (appName === "WireGuard") {
      QRCode.toDataURL(acc.config, { width: 320, margin: 1, errorCorrectionLevel: "L" }).then((u) => { setOpenQr(u); setOpenQrFor(appName); }).catch(() => setOpenQr(""));
    } else if (qr) { setOpenQr(qr); setOpenQrFor(appName); }
  };
  useEffect(() => {
    if (acc.link && (acc.link.startsWith("vless://") || acc.link.startsWith("vmess://") || acc.link.startsWith("trojan://") || acc.link.startsWith("ss://"))) {
      QRCode.toDataURL(acc.link, { width: 320, margin: 1, errorCorrectionLevel: "L" }).then(setQr).catch(() => setQr(""));
    } else setQr("");
  }, [acc.link]);
  const left = daysLeft(acc.expiresAt);
  const pillClass = left <= 0 ? "pill red" : left <= 3 ? "pill yellow" : "pill green";
  return (
    <article className={open ? "accCard open" : "accCard"} onClick={() => setOpen(!open)}>
      <div className="card-top">
        {!props.hideSelect && <><input type="checkbox" checked={props.selected} onChange={props.onToggleSelect} onClick={(e) => e.stopPropagation()} aria-label={t(lang, "select")} style={{ width: "auto", minHeight: "auto", margin: 0 }} />{" "}</>}
        <button className="heart" onClick={(e) => { e.stopPropagation(); props.onPatch({ favorite: !acc.favorite }); }} title={t(lang, "favorite")}>{acc.favorite ? "❤️" : "🤍"}</button>
        {" "}<span className="name">{acc.provider} — {acc.protocol}</span>
        {acc.real && <span className="pill green">✓ {t(lang, "realBadge")}</span>}
        {acc.worksOnOoredoo && <span className="pill green">📶 Ooredoo</span>}
        {acc.internetConfig && <span className="pill green">🌐 {t(lang, "internetConfig")}</span>}
        <span className={pillClass}>{left} j</span>
      </div>
      <p className="card-sub">{acc.country} • {acc.serverHost}:{acc.port}{acc.tested ? (acc.testStatus === "works" ? " ✅ Ça marche" : acc.testStatus === "fails" ? " ❌ Ça ne marche pas" : " 🧪 Testé") : ""}</p>
      {left <= 3 && left > 0 && <p className="warn-line">Expire dans {left} jour(s) ⚠️</p>}
      {left <= 0 && <p className="warn-line">Expiré ⚠️</p>}
      <div className="acct-mid">
        {qr ? <img className="qr-mini" src={qr} alt="QR" /> : <span className="noqr-note">Pas de QR (saisie manuelle)</span>}
        <div className="btn-row">
          {acc.link && <button className="small-btn" onClick={(e) => { e.stopPropagation(); props.onCopy(acc.link, t(lang, "linkCopied")); }}>📋 Copier</button>}
          <button className="small-btn" onClick={(e) => { e.stopPropagation(); props.onSend(acc); }}>✈️ Envoyer</button>
        </div>
      </div>
      <div className="acct-details" onClick={(e) => e.stopPropagation()}>
        <div className="detail-line">{t(lang, "username")} : {acc.username}</div>
        <div className="detail-line">{t(lang, "password")} : {props.showPass ? acc.password : "••••••••"} <button className="show-btn" onClick={props.onTogglePass}>{props.showPass ? t(lang, "hide") : t(lang, "show")}</button>
          {" "}<button className="show-btn" onClick={() => props.onCopy(acc.password, t(lang, "passCopied"))}>{t(lang, "copyPass")}</button></div>
        <div className="detail-line">⏳ {left} {t(lang, "daysLeft")} — {t(lang, "expires")} : {fmtDate(acc.expiresAt)}</div>
        {qr && <p><img src={qr} alt="QR" width={220} /> <button className="small-btn" onClick={() => window.open(qr, "_blank")}>{t(lang, "qrFull")}</button></p>}
        <label><input type="checkbox" checked={!!acc.worksOnOoredoo} onChange={() => props.onPatch({ worksOnOoredoo: !acc.worksOnOoredoo })} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> 📶 {t(lang, "worksOnOoredoo")}</label>
        <label><input type="checkbox" checked={!!acc.internetConfig} onChange={() => props.onPatch({ internetConfig: !acc.internetConfig })} style={{ width: "auto", minHeight: "auto", margin: 0 }} /> 🌐 {t(lang, "internetConfigLabel")}</label>
        {props.ooredooTest && <p className="note">📶 {t(lang, "ooredooTestedOn")} {fmtDateTime(props.ooredooTest.at)} : {bestPing(props.ooredooTest) !== null ? `${bestPing(props.ooredooTest)} ms` : t(lang, "ooredooNoHttp")} — {props.ooredooTest.network === "mobile" ? t(lang, "ooredooMobile") : props.ooredooTest.network === "wifi" ? t(lang, "ooredooWifi") : t(lang, "ooredooUnknownNet")}</p>}
        <label>📝 {t(lang, "note")}</label>
        <input value={acc.note} onChange={(e) => props.onPatch({ note: e.target.value })} placeholder={t(lang, "notePh")} />
        <div className="btn-row">
          {acc.link && <button className="small-btn" onClick={() => props.onCopy(acc.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>}
          <button className="small-btn" onClick={() => props.onSend(acc)}>{t(lang, "sendBot")}</button>
          <button className="small-btn" onClick={() => props.onDownload(`${acc.provider}-${acc.serverHost}.txt`, acc.config)}>⬇ .txt</button>
        </div>
        <details><summary>📲 {t(lang, "openIn")}</summary>
          <p className="note">{t(lang, "openInNote")}</p>
          {OPEN_IN_APPS.map((app) => {
            // .conf seulement pour un compte WireGuard, .ovpn seulement
            // pour un compte OpenVPN : sinon le fichier contiendrait un
            // lien VLESS/SS, illisible par ces applis. .dark/.npv/.hc
            // sont des formats propriétaires : le fichier téléchargé est
            // le texte de configuration, l'ouverture automatique dans
            // l'appli reste à vérifier sur le téléphone.
            const isWg = /wireguard/i.test(acc.protocol);
            const isOvpn = /openvpn/i.test(acc.protocol);
            const ext = app.fileExt === "conf" ? (isWg ? "conf" : undefined) : app.fileExt === "ovpn" ? (isOvpn ? "ovpn" : undefined) : app.fileExt;
            const qrOk = app.qr && (app.name === "WireGuard" ? isWg : !!qr);
            const copyOk = app.copy && !!acc.link;
            const fileUnverified = ext === "dark" || ext === "npv" || ext === "hc";
            return (
              <div key={app.name} className="box">
                <p style={{ fontSize: 14 }}><b>{app.name}</b></p>
                <div className="btn-row">
                  {qrOk && <button className="small-btn" onClick={() => showOpenQr(app.name)}>📷 {t(lang, "openInQrBtn")}</button>}
                  {ext && <button className="small-btn" onClick={() => props.onDownload(`${acc.provider}-${acc.serverHost}.${ext}`, acc.config)}>⬇ .{ext}</button>}
                  {copyOk && <button className="small-btn" onClick={() => props.onCopy(acc.link, t(lang, "linkCopied"))}>📋 {t(lang, "copyLink")}</button>}
                </div>
                <p className="note">
                  {qrOk && <>{t(lang, "openInQrInstr").replace("{app}", app.name)}<br /></>}
                  {ext && <>{t(lang, "openInFileInstr")}<br /></>}
                  {fileUnverified && <>{t(lang, "openInFileUnverified")}<br /></>}
                  {copyOk && <>{t(lang, "openInCopyInstr")}</>}
                  {!qrOk && !ext && !copyOk && <>{t(lang, "openInManual")}</>}
                </p>
              </div>
            );
          })}
          {openQr && <p><img src={openQr} alt="QR" width={220} /> <button className="small-btn" onClick={() => window.open(openQr, "_blank")}>{t(lang, "qrFull")}</button><br /><span className="note">{t(lang, "openInQrInstr").replace("{app}", openQrFor)}</span></p>}
        </details>
        <details><summary>🧪 {t(lang, "guidePhone")}</summary>
          <ol className="note">
            <li>Ouvre NPV Tunnel sur ton téléphone (ou v2rayNG / NekoBox).</li>
            <li>Touche « + » puis « Scanner le QR » (ou « Importer par QR »).</li>
            <li>Scanne le QR de ce compte, puis touche le compte pour te connecter.</li>
            <li>Dis ici si ça marche : boutons ci-dessous.</li>
          </ol>
        </details>
        <div className="btn-row">
          <button className="small-btn" onClick={() => props.onPatch({ tested: true, testStatus: "works", testedAt: Date.now() })}>✅ {t(lang, "works")}</button>
          <button className="small-btn" onClick={() => props.onPatch({ tested: true, testStatus: "fails", testedAt: Date.now() })}>❌ {t(lang, "fails")}</button>
          <button className="small-btn" onClick={() => props.onPatch({ tested: !acc.tested })}>{acc.tested ? t(lang, "toTest") : t(lang, "tested")}</button>
          {props.onTestOoredoo && <button className="small-btn" onClick={() => props.onTestOoredoo!(acc)}>📶 {t(lang, "ooredooTestThis")}</button>}
        </div>
        <div className="btn-row">
          {left <= 7 && <button className="small-btn" onClick={props.onRenew}>🔄 {t(lang, "renew")}</button>}
          <button className="small-btn" onClick={props.onDuplicate}>📋 {t(lang, "duplicate")}</button>
          <button className="small-btn" onClick={() => props.onPatch({ archived: !acc.archived })}>{acc.archived ? "Désarchiver" : t(lang, "archive")}</button>
          {!confirmDel ? <button className="small-btn" onClick={() => setConfirmDel(true)}>🗑 {t(lang, "delete")}</button>
            : <span className="note">{t(lang, "confirmDeleteAccount")} <button className="small-btn" onClick={props.onDelete}>Oui, supprimer</button> <button className="small-btn" onClick={() => setConfirmDel(false)}>Annuler</button></span>}
        </div>
        <label>📁 Déplacer vers un espace</label>
        <div className="btn-row">
          {props.spaces.map((s) => (
            acc.spaceIds.includes(s.id)
              ? <button className="small-btn" key={s.id} onClick={() => props.onPatch({ spaceIds: acc.spaceIds.filter((x) => x !== s.id) })}>✕ Retirer de {s.name}</button>
              : <button className="small-btn" key={s.id} onClick={() => props.onPatch({ spaceIds: [...acc.spaceIds, s.id] })}>📁 Déplacer vers {s.name}</button>
          ))}
          {props.spaces.length === 0 && <span className="note">Aucun espace personnalisé pour le moment.</span>}
        </div>
        {acc.testedAt > 0 && <p className="note">Testé le {fmtDate(acc.testedAt)}</p>}
      </div>
    </article>
  );
}

// ---------- carte de résultat après création ----------
function ResultCard(props: { acc: SavedAccount; qr: string; lang: Lang;
  onCopy: (text: string, msg: string) => void; onDownload: (name: string, content: string) => void;
  onSend: (acc: SavedAccount) => void; onQrFull: () => void; onTest: (r: "works" | "fails") => void;
  onTestOoredoo: (acc: SavedAccount) => void; }) {
  const { acc, lang } = props;
  return (
    <div className="box result">
      <h3>✅ Compte créé : {acc.provider} — {acc.protocol}</h3>
      <p>{acc.country} • {acc.serverHost}:{acc.port} — {t(lang, "expires")} : {fmtDate(acc.expiresAt)}</p>
      <p>{t(lang, "username")} : {acc.username}</p>
      <p>{t(lang, "password")} : {acc.password}</p>
      {props.qr && <p><img src={props.qr} alt="QR" width={220} /> <button onClick={props.onQrFull}>{t(lang, "qrFull")}</button></p>}
      {!acc.link && <p>SSH : pas de QR, saisie manuelle</p>}
      {acc.link && <p style={{ overflowWrap: "anywhere" }}>{acc.link.slice(0, 120)}…</p>}
      <div className="row">
        {acc.link && <button onClick={() => props.onCopy(acc.link, t(lang, "linkCopied"))}>{t(lang, "copyLink")}</button>}
        <button onClick={() => props.onCopy(acc.password, t(lang, "passCopied"))}>{t(lang, "copyPass")}</button>
        <button onClick={() => props.onSend(acc)}>{t(lang, "sendBot")}</button>
        <a href={`https://t.me/share/url?url=${encodeURIComponent(acc.link || acc.config)}&text=${encodeURIComponent(`KadConfig — ${acc.provider} ${acc.protocol} ${acc.country}`)}`} target="_blank" rel="noreferrer">{t(lang, "shareClassic")}</a>
        <button onClick={() => props.onDownload(`${acc.provider}-${acc.serverHost}.txt`, acc.config)}>⬇ .txt</button>
      </div>
      <div className="row">
        <button onClick={() => props.onTest("works")}>✅ {t(lang, "works")}</button>
        <button onClick={() => props.onTest("fails")}>❌ {t(lang, "fails")}</button>
        <button onClick={() => props.onTestOoredoo(acc)}>📶 {t(lang, "ooredooTestThis")}</button>
      </div>
    </div>
  );
}

// ---------- boîte d'autotest Ooredoo (Créer : meilleur serveur du pays choisi) ----------
function AutoTestBox(props: { lang: Lang; busy: boolean; results: OoredooTestResult[]; best?: OoredooTestResult }) {
  const { lang } = props;
  return (
    <div className="box">
      <b>📶 {t(lang, "ooredooTest")} — {t(lang, "ooredooAuto")}</b>
      {props.busy && <p className="note">{t(lang, "ooredooTesting")}</p>}
      {!props.busy && props.best && (
        <p className="note">🏆 {t(lang, "ooredooBestOne")} : {props.best.host} — {props.best.country} • {props.best.protocol} — {bestPing(props.best) !== null ? `${bestPing(props.best)} ms` : t(lang, "ooredooNoHttp")}{props.best.online === false ? ` — ${t(lang, "ooredooOffline")}` : ""}{props.best.full ? ` — ${t(lang, "ooredooFull")}` : ""}{typeof props.best.slots === "number" && props.best.slots ? ` — ${props.best.slots} ${t(lang, "ooredooPlaces")}` : ""}</p>
      )}
      {!props.busy && !props.best && <p className="note">{t(lang, "ooredooNoServer")}</p>}
      <p className="note muted" style={{ fontSize: 12 }}>{t(lang, "ooredooLimit")}</p>
    </div>
  );
}

// ---------- logo KadConfig : bouclier bleu avec un K ----------
function ShieldLogo() {
  return (
    <svg width="26" height="26" viewBox="0 0 512 512" aria-hidden="true" style={{ flex: "none" }}>
      <path d="M256 48 L416 112 V256 C416 360 344 440 256 464 C168 440 96 360 96 256 V112 Z" fill="#2563eb" />
      <path d="M256 76 L388 132 V256 C388 344 328 414 256 436 C184 414 124 344 124 256 V132 Z" fill="#1e3a8a" />
      <text x="256" y="330" font-size="190" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-weight="bold">K</text>
    </svg>
  );
}
