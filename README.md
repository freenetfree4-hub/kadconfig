# KadConfig

Application web pour créer des comptes VPN gratuits (SSH, V2Ray,
Trojan, Shadowsocks, WireGuard, OpenVPN) et les envoyer sur Telegram
avec le bot **@kad777bot**, vers le canal privé **MesconfigsKad**.

> ⚠️ **Important, à lire d'abord :** avec le jeton du site original
> (dans Réglages → « Jeton du site original »), l'appli crée de
> **vrais comptes** sur le site original via `/api/site/create`.
> Sans jeton, la création reste en mode local (test) : les
> configurations générées ne sont alors pas de vrais comptes.
>
> ⚠️ **Le token du bot ne doit jamais être écrit dans le code, ni
> dans un message, ni dans un fichier partagé.** Il va uniquement
> dans les variables d'environnement Vercel (étape 4 ci-dessous).

## Ce qui est dans l'appli

- **Créer un compte** : fournisseur → protocole → continent → pays →
  serveur → création. 9 fournisseurs vérifiés, 91 serveurs, 32 pays.
  QR, téléchargements par application (.txt, .json, .conf, .ovpn),
  guide de test sur téléphone, boutons « Ça marche » / « Ça ne marche pas ».
- **Mes comptes** : sauvegardés avec expiration, favoris (cœur),
  notes, renouveler, dupliquer, archiver, recherche, export
  .txt / .json, suppression par lot (sélection, par groupe, tout),
  bandeau d'alerte quand un compte expire dans 3 jours ou moins,
  code d'accès de 4 à 8 chiffres.
- **Espaces** : vraies pages complètes par fournisseur, pays,
  protocole, favoris, à tester, testés, bientôt expirés, expirés,
  archives, et espaces personnalisés (ex. « Ooredoo ») avec un vrai
  bouton « Déplacer vers … ».
- **Canal** : lit les nouveaux messages Telegram via le bot, avec
  **sources multiples** (MesconfigsKad + d'autres échanges que tu
  suis, comme ShatArapoy — le bot doit y être ajouté), vraies
  sous-pages (Tous, Comptes, Informations, Non lus, Lus, par date,
  par fournisseur, par pays, par protocole, par source), recherche,
  pagination 10 par page, suppression par message / par lot / tout.
- **Statistiques** : comptes par fournisseur et par pays, valides,
  expirant cette semaine, testés.
- **Historique** : trace des comptes supprimés (sans mot de passe).
- **Rappels** : le bot prévient dans le canal 3 jours avant
  l'expiration, puis un dernier rappel la veille (tâche quotidienne
  à 09:24, voir `vercel.json`).
- **Réglages** : canal, identifiant, test de connexion, jeton du
  site original (en attente, ne se connecte à rien), sauvegarde et
  restauration des réglages **sans le token**.
- **Langues** : français et arabe, au choix (arabe RTL).
  Thème sombre / clair en un toucher.

## Déploiement pas à pas sur Vercel

### Étape 1 — Préparer le code

1. Mets ce dossier dans un dépôt Git (GitHub, GitLab ou Bitbucket),
   par exemple sous le nom `kadconfig`.
2. Ne mets **jamais** de fichier `.env` ou `.env.local` dans le dépôt.
   Seul `.env.example` (sans valeur réelle) est fourni.

### Étape 2 — Créer un compte Vercel

1. Va sur <https://vercel.com/> et crée un compte (tu peux te
   connecter avec ton compte GitHub).
2. Clique sur **Add New… → Project**.
3. Choisis le dépôt `kadconfig` et clique sur **Import**.
4. Vercel détecte **Next.js** tout seul. Laisse les réglages par
   défaut et clique sur **Deploy** pour un premier test.
5. Tu obtiens une adresse comme
   `https://kadconfig-xxxx.vercel.app/`. Tu pourras la renommer
   ensuite dans **Settings → Domains** (par exemple
   `kadconfig-tonnom.vercel.app`).

### Étape 3 — Ajouter la base de données (recommandé)

Sans base, l'appli marche quand même, mais les comptes, les
messages du Canal et les rappels ne sont gardés que dans le
navigateur, sur un seul appareil.

1. Dans ton projet Vercel : **Storage → Create Database → Postgres → Create**.
2. Vercel ajoute tout seul les variables `POSTGRES_URL`, etc.
3. Redéploie le projet (**Deployments → … → Redeploy**).
4. Les tables sont créées automatiquement au premier usage
   (le fichier `schema.sql` contient le même schéma, au cas où).

### Étape 4 — Mettre le token du bot (très important)

1. Récupère le token de **@kad777bot** dans Telegram : **@BotFather →
   /mybots → @kad777bot → API Token**. Ne le colle **jamais** dans
   une discussion, ni dans le code.
2. Dans ton projet Vercel : **Settings → Environment Variables**.
3. Ajoute :
   - `TELEGRAM_BOT_TOKEN` = le token copié depuis BotFather
   - `TELEGRAM_CHAT_ID` = l'identifiant numérique de ton canal
     MesconfigsKad (tu le trouves dans les Réglages Telegram de
     l'appli Muse ; format `-100…`)
   - `TELEGRAM_CHANNEL_NAME` = `MesconfigsKad`
   - `CRON_SECRET` = une longue phrase au hasard (pour protéger
     les rappels automatiques)
4. Redéploie le projet pour que les variables soient prises en compte.

### Étape 5 — Tester

1. Ouvre ton adresse `https://kadconfig-xxxx.vercel.app/`.
2. Crée un compte test (par exemple SSHS8 → VLESS → Europe →
   Pays-Bas), puis touche **« Envoyer automatiquement par le bot »**.
3. Vérifie que le message arrive dans **MesconfigsKad**.
4. Dans **Réglages → Tester la connexion** : tu dois voir
   « Connexion OK ».
5. Dans **Canal → Actualiser** : le message doit apparaître.
6. Pour un autre échange (ex. ShatArapoy) : ajoute d'abord
   **@kad777bot** dedans (administrateur dans un canal), puis
   ajoute la source dans **Sources du Canal** et touche
   **« Tester cette source »**. Sans le bot dans l'échange, le
   test dira que le bot n'en est pas membre : c'est normal, seul
   le propriétaire de l'échange peut l'y ajouter.

### Étape 6 — Tester en local (facultatif)

```bash
npm install
cp .env.example .env.local
# Mets tes vraies valeurs dans .env.local (jamais dans Git)
npm run dev
# Ouvre http://localhost:3000
```

## Limites honnêtes

- Les comptes générés localement ne sont **pas de vrais comptes**
  chez les fournisseurs (voir plus haut).
- Les serveurs non marqués « ✓ » dans le catalogue ne sont pas
  vérifiés : voir `CATALOGUE.md`.
- Telegram ne donne au bot que les **nouveaux** messages
  (environ 24 h), jamais l'ancien historique.
- Les rappels d'expiration ont besoin de la base de données
  (étape 3) et du token (étape 4).
- **Les données actuelles de l'appli dans Muse ne sont pas
  transférées automatiquement.** Pour les retrouver ici, exporte
  tes comptes depuis l'appli Muse (Statistiques ou Mes comptes →
  Exporter, .json), puis recrée-les ici ; ou garde les deux
  applis en parallèle le temps de la transition.
- Un compte envoyé à un **contact** par le bot exige que ce contact
  ait d'abord démarré @kad777bot (contrainte Telegram).

## Fichiers importants

| Fichier | Rôle |
|---|---|
| `app/page.tsx` | Toute l'interface (création, comptes, espaces, canal, stats, réglages, FAQ) |
| `lib/catalog.ts` | Fournisseurs, pays, serveurs, protocoles |
| `lib/i18n.ts` | Traductions FR / EN / DE / AR + FAQ |
| `lib/telegram.ts` | Appels API Telegram, côté serveur uniquement |
| `lib/db.ts` | Base Vercel Postgres (optionnelle) |
| `app/api/...` | Relais Telegram, lecture du Canal, sources, rappels |
| `vercel.json` | Réglage Vercel + rappel quotidien à 09:24 |
| `schema.sql` | Schéma de la base |
| `CATALOGUE.md` | Ce qui est vérifié / reconstruit dans le catalogue |
| `.env.example` | Modèle des variables, **sans valeur réelle** |
