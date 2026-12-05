# Catalogue — ce qui est vérifié, ce qui est reconstruit

L'application affiche **9 fournisseurs, 91 serveurs et 32 pays**, comme le
site original `darkvpn.vercel.app`.

## Vérifié sur le site original / dans l'usage réel

- **Fournisseurs (9)** : SSHS8, SSHMax, SSHOcean, VPNHack, AuronVPN,
  GreenSSH, CyberTunnel, VPNKeep, V2Nodes.
- **Serveurs vérifiés (7 noms)** :
  `pl1.sshs8.net`, `nl1.sshs8.net`, `de1.sshs8.net`,
  `es1.sshocean.net`, `nz1.sshocean.net`, `ng1.vpnhack.net`,
  `fr1.greenssh.net`.
- **Durées** : SSHS8 30 jours ; SSHOcean et V2Nodes 7 jours ;
  GreenSSH et CyberTunnel 7 jours ; les autres 30 jours.
- **Particularités** : VPNHack est le seul avec SlowDNS (port 53) et
  UDP Custom (port 36712), et n'a pas OpenVPN. V2Nodes propose
  VLESS et Outline / Shadowsocks.
- **Pays africains** : Afrique du Sud, Nigeria, Égypte, Maroc.
  **Il n'y a aucun serveur en Algérie** sur le site original.

## Reconstruit (à vérifier avant usage réel)

Les autres noms de serveurs du fichier `lib/catalog.ts` sont
reconstruits sur le modèle vérifié : code pays en minuscules +
numéro + domaine du fournisseur (ex. `fr1.sshs8.net`).
Ils font fonctionner le parcours complet de l'appli, mais ils ne
sont **pas** des serveurs réels vérifiés. Le code marque chaque
serveur vérifié par `verified: true` ; l'interface affiche un « ✓ »
à côté de ceux-là seulement.

**Comment corriger le catalogue :** ouvre le site original,
note les vrais noms de serveurs par fournisseur et par pays, puis
modifie les listes dans `lib/catalog.ts` (fonction `servers()`).
Ne change pas les totaux affichés tant que le catalogue n'est pas
re-vérifié.

## Rappel important

Même avec un vrai nom de serveur, une configuration générée par
cette appli est générée **localement** : ce n'est pas un vrai compte
créé sur le serveur du fournisseur. Pour un compte qui se connecte
vraiment, il faut le créer sur le site original. L'appli le dit
sur chaque page.
