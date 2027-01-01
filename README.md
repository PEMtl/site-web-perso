# 🌐 pe-monreal.com — Site Web Personnel

Site vitrine one-page de Pierre-Etienne Monreal, Consultant Product Owner Senior basé à Montpellier.

**Live** : [https://pe-monreal.com](https://pe-monreal.com)  
**Version** : 2.8.2  
**Stack** : HTML5 · CSS3 · JS vanilla · Formspree · OVH — outillage de test local en Node (jamais déployé)

---

## ⚠️ AVANT DE DÉPLOYER — lire impérativement

1. **`.htaccess` est un fichier caché (dotfile).** Active "Afficher les fichiers cachés" en permanence dans FileZilla (`Serveur → Forcer l'affichage des fichiers cachés`) — sinon aucune règle de sécurité, cache ou 404 ne s'applique.
2. **Tous les fichiers texte doivent être en fins de ligne LF (Unix), jamais CRLF (Windows).** Ce projet ne passe pas par Git pour le déploiement (upload manuel FileZilla) — `.gitattributes` n'a donc **aucun effet** ici, il ne protège que le dépôt Git local. La vraie protection est le mode de transfert FileZilla (voir workflow ci-dessous) + l'éditeur configuré en LF.
3. **Vérifie l'orthographe exacte du domaine avant de tester quoi que ce soit** : `pe-monreal.com` (avec un tiret). `pe.monreal.com` (point, sans tiret) est un domaine tiers totalement différent.
4. **Ne jamais éditer les hash SRI à la main** : `cd tools && npm run sri:write` les recalcule et les corrige dans toutes les pages (`npm test` échoue si un hash est désynchronisé). Un hash faux bloque silencieusement le chargement du fichier.
5. **Ne jamais déployer fichier par fichier** — toujours l'ensemble des fichiers publics (voir ci-dessous), pour éviter tout état intermédiaire incohérent.
6. **Le dépôt est à plat : site et outillage cohabitent à la racine.** Sur le serveur ne vont **ni** `tools/`, `README.md`, `node_modules/`, `.git/`, `.gitignore`, `.gitattributes`. Filtre FileZilla conseillé (`Affichage → Filtres de noms de fichiers → Modifier`, filtre « Dépôt » appliqué en local) : exclure les noms `README.md`, `.gitignore`, `.gitattributes`, `.git`, `node_modules` et le dossier `tools`. Filet de sécurité : `.htaccess` renvoie 403 sur `tools/`, `README.md` et `package*.json` si l'un d'eux est uploadé par erreur (ça ne dispense pas de les exclure).

---

## 🔁 Workflow de déploiement recommandé (OVH + FileZilla + GitHub Desktop, sans CI/CD)

Ce projet n'a pas de déploiement automatisé — tout est manuel entre la machine locale et le serveur OVH. Ce workflow garde les mêmes outils mais réduit fortement le risque d'erreur (CRLF, fichier oublié, contenu divergent) constaté à plusieurs reprises sur ce projet.

### Réglages à faire une seule fois

| Où | Réglage |
|---|---|
| FileZilla | `Édition → Paramètres → Transferts → Type de transfert de fichier` → **Binaire** (jamais "Auto") |
| FileZilla | `Serveur → Forcer l'affichage des fichiers cachés` → activé en permanence |
| Éditeur (VS Code) | `"files.eol": "\n"` dans les settings globaux, ou bouton `CRLF`→`LF` en bas à droite |
| Git (via terminal ou GitHub Desktop) | `git config --global core.autocrlf false` — laisse `.gitattributes` seul maître des fins de ligne, sans double conversion |
| Node.js (une fois) | `cd tools && npm install && npx playwright install chromium` — outillage de test local uniquement |

### Cycle de travail à chaque modification

1. Modifier les fichiers en local uniquement (jamais directement sur le serveur via l'éditeur intégré de FileZilla)
2. GitHub Desktop → commit avec un message clair
3. Si `style.css`, `script.js`, `tests.js` ou `tests.css` ont changé : `cd tools && npm run sri:write`. Puis **`npm test`** (vérifie les hash SRI + les tests de comportement dans un vrai navigateur, avec les en-têtes de sécurité de production). Corriger avant de déployer si un test échoue
4. FileZilla → uploader tous les fichiers publics, `.htaccess` compris (jamais un seul fichier isolé)
5. Lancer la checklist post-déploiement ci-dessous
6. Si tout est vert : noter la version déployée (tag GitHub Desktop ou mention dans le dernier commit, ex. "✅ déployé le 13/09")

### Checklist post-déploiement (30 secondes)

```bash
curl -I https://pe-monreal.com/                            # doit renvoyer 200
curl -I http://pe-monreal.com/                              # doit rediriger 301 vers https
curl -I https://pe-monreal.com/url-qui-nexiste-pas           # doit renvoyer 404
curl -I https://pe-monreal.com/.git/config                  # doit renvoyer 403
curl -I https://pe-monreal.com/tools/serve.mjs              # doit renvoyer 403
curl -I https://pe-monreal.com/README.md                    # doit renvoyer 403
curl -sI https://pe-monreal.com/style.css | grep -i cache-control  # doit contenir "immutable"
```

Sans terminal sous la main : ouvrir directement `https://pe-monreal.com/tests.html` sur le vrai domaine couvre une bonne partie de ces vérifications automatiquement.

**✅ Vérifié en conditions réelles le 13/09** (sur le vrai domaine, pas en local) : les 5 points ci-dessus + `/.well-known/security.txt` (200, doit rester public) sont tous conformes. Détail d'architecture noté au passage : OVH place un load-balancer (headers `x-iplb-*`) et un frontal OpenResty devant Apache — ça n'affecte aucune des règles `.htaccess` de ce projet, qui restent bien appliquées par Apache en bout de chaîne.

---

## 🔒 HTTPS forcé + blocage des dotfiles (v2.2.0)

**Question : le HTTP redirige-t-il systématiquement vers HTTPS ?**

Avant v2.1.0 : non. L'ancienne règle ne testait que le sous-domaine (`www` ou non), jamais le protocole — `http://pe-monreal.com/` (domaine nu, HTTP) n'était **jamais** redirigé. Corrigé avec une règle combinée en un seul saut :

```apache
RewriteCond %{HTTPS} off [OR]
RewriteCond %{HTTP_HOST} ^www\. [NC]
RewriteRule ^ https://pe-monreal.com%{REQUEST_URI} [R=301,L]
```

Vérification après déploiement :
```bash
curl -I http://pe-monreal.com/          # doit renvoyer 301 vers https://pe-monreal.com/
curl -I http://www.pe-monreal.com/      # doit renvoyer 301 vers https://pe-monreal.com/
curl -I https://www.pe-monreal.com/     # doit renvoyer 301 vers https://pe-monreal.com/
```

**Question : `.git` et `.gitattributes` doivent-ils être sur le serveur ?**

Non, jamais pour `.git/` — c'est un vrai risque de sécurité. Si ce dossier était exposé publiquement, tout l'historique du dépôt (structure, anciens commits, éventuels secrets jamais nettoyés) deviendrait téléchargeable via des outils automatisés qui scannent `/.git/config` ou `/.git/HEAD` en masse sur tout le web. `.gitattributes` n'est pas dangereux en soi (fichier de config Git sans effet côté serveur), mais n'a aucune utilité une fois déployé — à garder uniquement en local/dans le dépôt Git.

**Filet de sécurité ajouté** (ne dispense pas de simplement ne jamais les uploader) : toute requête vers un fichier ou dossier commençant par un point renvoie désormais un 403, sauf `/.well-known/` qui doit rester public :

```apache
RewriteCond %{REQUEST_URI} !^/\.well-known/
RewriteRule "(^|/)\." - [F]
```

Vérification après déploiement :
```bash
curl -I https://pe-monreal.com/.git/config       # doit renvoyer 403 Forbidden
curl -I https://pe-monreal.com/.gitattributes    # doit renvoyer 403 Forbidden
curl -I https://pe-monreal.com/.well-known/security.txt  # doit renvoyer 200 OK
```

---

## 📤 Pourquoi FileZilla en particulier — détail technique

Complète le workflow ci-dessus : en mode de transfert "Auto" (celui qu'on vient de désactiver), FileZilla décide fichier par fichier s'il transfère en ASCII (avec conversion de fins de ligne) ou en Binaire (octets tels quels), selon une liste d'extensions reconnues. Un fichier comme `.htaccess` n'a pas d'extension classique et peut tomber hors de cette liste — comportement imprévisible, cause probable des retours récurrents de CRLF observés sur ce projet avant le passage en mode Binaire forcé.

**Vérifier l'intégrité de `.htaccess` après upload** — il est bloqué en accès direct (403 par design, voir sécurité plus bas), donc pas de `curl` direct possible. Vérification indirecte : si les tests HTTP→HTTPS et blocage dotfiles ci-dessous passent, `.htaccess` a été correctement interprété par Apache (un CRLF pathologique aurait cassé ces deux mécanismes).

## 📁 Structure du projet

```
/                          # racine du dépôt Git = racine du site (dépôt à plat, voulu)
├── index.html · mentions-legales.html · 404.html
├── style.css · script.js
├── robots.txt · sitemap.xml
├── .htaccess              # Sécurité Apache + cache + compression + 404 + refus des fichiers de dev — DOTFILE CACHÉ
├── .well-known/security.txt   # Contact sécurité (RFC 9116)
├── tests.html · tests.js · tests.css   # Smoke tests, utilisables aussi en ligne
├── fonts/manrope-v20-latin-{300,regular,600}.woff2
├── images/                # photo-profil-v2.webp · favicon-{16x16,32x32}.png · apple-touch-icon.png (180×180)
├── signature/             # Signature email HTML autonome — HORS PÉRIMÈTRE du site, styles inline
│                          # volontaires (clients mail), ne pas y appliquer la CSP ni les correctifs du site
│
│  ── NON DÉPLOYÉS ──
├── tools/                 # OUTILLAGE LOCAL (403 en prod même si uploadé)
│   ├── package.json       # scripts : serve · sri · sri:write · test
│   ├── serve.mjs          # serveur de dev : en-têtes de prod ET refus [F] lus dans .htaccess, + 404
│   ├── sri.mjs            # vérifie / corrige (--write) les empreintes SRI et les ?v= des URL
│   └── e2e.test.mjs       # tests de comportement (Playwright/Chromium), Formspree intercepté
├── README.md              # (403 en prod même si uploadé)
├── .gitattributes         # Force LF sur tous les fichiers texte du repo (local uniquement)
└── .gitignore             # node_modules/
```

⚠️ **À supprimer du serveur via FileZilla (v2.5.0)** — ne font plus partie du site, voir section Audit ci-dessous :
`manifest.json`, `sw.js`, `images/icon-192x192.png`, `images/icon-512x512.png`, et le dossier `images/logos/` (3 fichiers morts, jamais référencés dans le HTML — reliquat de l'ancien chantier "logos SVG" resté en suspens).

---

## ⚙️ Stack technique

| Techno | Rôle |
|---|---|
| HTML5 sémantique | Structure · Schema.org (`Person`, `WebSite`, `ProfilePage`) · Open Graph · Twitter Card |
| CSS3 vanilla (`style.css`) | Variables · dark mode · nav sticky (masquée ≤480px) · tooltip accessible · print · responsive |
| JS vanilla (`script.js`) | Nav sticky sans reflow forcé, désactivée sur petit mobile · compteurs animés · dark mode · AJAX form |
| Manrope woff2 (auto-hébergé) | Police — 3 weights (300/400/600) — zéro Google Fonts |
| Formspree | Backend formulaire contact — ID `xjkejbdp` |
| Apache `.htaccess` | HSTS · CSP durcie · Cache-Control explicite + immutable · compression · 404 · redirection www→non-www |
| SRI (`integrity`) | Hash SHA-384 sur `style.css`, `script.js`, `tests.js`, `tests.css` — générés par `tools/sri.mjs` |
| Outillage local (`tools/`) | Node + Playwright : tests de comportement navigateur, serveur fidèle à la prod, vérif SRI. Aucune dépendance côté site |
| `.gitattributes` | Force LF sur tout le repo, quel que soit l'OS de la machine qui clone/commit |

---

## 🔍 Audit externe (`analyse-pe-monreal.md`) — traitement v2.5.0

Un audit tiers, basé uniquement sur l'URL publique (sans accès au code), a soulevé plusieurs points techniques. Analyse point par point avant action :

| Constat de l'audit | Verdict | Action |
|---|---|---|
| Manifest PWA / Service Worker / préchargements : inutiles pour une page vitrine | ✅ Juste | **Supprimés** : `manifest.json`, `sw.js`, icônes 192/512, lien `rel="manifest"`, enregistrement SW dans `script.js`, règles cache `.htaccess` associées |
| Formulaire sans honeypot ni anti-spam | ❌ Faux | Le honeypot `_gotcha` existe depuis l'origine (masqué via classe CSS, pas de `style=""`, exprès pour rester CSP-compliant) — invisible à une revue purement visuelle, donc raté par un audit sans accès au DOM/JS |
| Menu absent/peu visible sur mobile | ❌ Faux | Masquage mobile (`display:none` ≤480px) est un choix **délibéré**, demandé explicitement sur une session précédente, pas un oubli |
| Pas de mentions légales ni RGPD | ✅ Juste | **Ajouté** : `mentions-legales.html` (identité éditeur à compléter par le propriétaire, hébergement OVH, traitement Formspree, droits RGPD) + lien en footer |
| CSS "minuscule", chargement différé = sur-ingénierie inutile | ❌ Faux | `style.css` fait 600+ lignes ; le chargement non-bloquant corrige un vrai finding PageSpeed Insights mesuré (render-blocking resources) — conservé à l'époque, **retiré en v2.8.0** : il causait le CLS (voir l'audit Lighthouse) |
| SRI manuel "inutile hors CDN, casse à chaque modif" | ⚠️ Partiellement juste | Le raisonnement technique est faux (le SRI protège aussi contre une altération du fichier entre le poste et le serveur, pas seulement contre un CDN tiers) mais le coût opérationnel réel (recalcul manuel à chaque upload FTP, sans CI/CD) est un vrai point de friction vécu sur ce projet — **conservé pour l'instant**, à rediscuter si la charge de maintenance devient trop lourde |

Détail complet de cette analyse disponible dans l'historique de conversation du 2026-10-08.

---

## 🔬 Audit technique sur le code (v2.5.0 → v2.6.0)

Second audit, fait cette fois sur le code complet. Chaque constat a été reproduit dans un navigateur avant correction. Le plus important : **135/135 tests verts ne validaient aucun comportement** (présence d'attributs et de chaînes seulement).

| # | Défaut (reproduit) | Correction v2.6.0 |
|---|---|---|
| 1 | Formulaire : `novalidate` sans validation JS → un formulaire vide partait vers Formspree avec un "succès" | `novalidate` retiré : validation native (`required`, `type=email`, `minlength`) |
| 2 | `localStorage` non protégé : un accès refusé stoppait l'initialisation, le formulaire AJAX n'était jamais installé | `readTheme()` / `saveTheme()` tolérants aux erreurs (thème en mémoire si stockage bloqué) |
| 3 | Nav invisible (`opacity:0`) mais atteignable au clavier | `visibility:hidden` tant que cachée (sort de l'ordre de tabulation) |
| 4 | Sans JavaScript : sections à `opacity:0` + compteurs à 0 | `@media (scripting: none)` affiche tout ; valeurs finales écrites dans le HTML |
| 5 | Mode sombre : bouton principal bleu sur blanc (2,28:1) | Règle de lien restreinte à `a:not(.cta-button)` |
| 6 | `prefers-reduced-motion` ignoré par les compteurs | Pas d'animation si la préférence est active |
| 7 | Copie e-mail : "Copié !" affiché même si la copie échouait | Résultat de `execCommand` pris en compte, message "Erreur" sinon |
| 8 | Impression : le thème sombre fuyait (titres blancs sur fond clair) | Bloc dark mode encapsulé dans `@media screen` |
| 9 | `tests.html` : style inline généré par `tests.js` bloqué par la CSP en prod depuis la v2.0.0 (cosmétique, invisible en local) | Classe `.count` dans `tests.css` |
| 10 | Mock `localhost` dans le code livré : contournait le chemin réseau réel et masquait le défaut n°1 | Supprimé — les tests interceptent eux-mêmes Formspree |
| 11 | CSS mort (`.entity-logo`, `.reference-link`) après suppression des logos | Supprimé |

**Contre-épreuve** : la suite de 23 tests navigateur a été exécutée sur la v2.5.0 → **11 échecs** (un par défaut) ; sur la v2.6.0 → 23/23. Un test (envoi bloqué) a aussi été vérifié en réintroduisant volontairement `novalidate` : il échoue bien.

**Limite connue (levée en v2.7.0)** : si `script.js` était bloqué, les sections restaient masquées. Voir l'audit v2.6.0 → v2.7.0.

---

## 🔬 Audit v2.6.0 → v2.7.0

| # | Constat (reproduit) | Correction v2.7.0 |
|---|---|---|
| B1 | `npm run sri`, `sri:write`, `serve` et `test` cherchaient `../site/` : dossier inexistant dans le dépôt à plat → outillage inutilisable | Les outils visent la racine du dépôt. **Pas de scission site / tools** (choix assumé) |
| B2 | Dépôt à plat : un upload « dossier entier » exposait `tools/` et `README.md` | `.htaccess` : 403 sur `tools/`, `node_modules/`, `README.md`, `package*.json`. Vérifié sur un vrai Apache 2.4. `serve.mjs` lit ces règles dans `.htaccess` (aucune copie à maintenir) |
| R2/R3 | Si `script.js` ne se chargeait pas (SRI, CSP, réseau), les cartes restaient à `opacity:0` ; `@media (scripting: none)` ne couvre que JS désactivé et n'existe pas avant Safari 17 | Cartes **visibles par défaut**. `script.js` pose `.js-reveal` sur `<html>` seulement s'il peut les révéler (IntersectionObserver + animations autorisées). Masquage limité à `@media screen`, donc l'impression est toujours complète. `scripting: none` supprimé |
| R2 bis | Si `script.js` échouait, le CSS non bloquant (swap `media=print` → `all`) n'était jamais appliqué : page sans style | Swap isolé dans `loadcss.js` (avec SRI), indépendant de `script.js` — supprimé en v2.8.0, le CSS est chargé normalement |
| R1 | Échec d'envoi : `err.message` brut affiché (« Failed to fetch ») | Message fixe lisible ; l'erreur technique reste dans la console |
| R4 | Libellé « 🚀 Envoyer » dupliqué dans le JS | Libellé lu dans le HTML au chargement puis restauré |
| R5 | « 19 tests » (audit) vs 23 (README) | Mesuré : la v2.6.0 exécute bien 23 tests (une lecture statique du fichier en compte moins, car des tests sont générés par boucle). **Les totaux ne sont plus écrits dans la doc** : `npm test` fait foi |
| — | Masquer les cartes à l'application tardive du script les faisait disparaître en fondu | Masquage instantané (`transition: none`), seule la révélation est animée |
| — | Test « nav cachée » instable (appui sur Tab pendant la transition de `visibility` au swap CSS) | Le test attend l'état stable |

Code supprimé au passage : branche `else` de révélation des cartes, `reduceMotion` dupliqué, `style.display` (redondant avec `#form-status.success/.error`), parsing JSON des erreurs Formspree, règle `nth-child(even)` identique à sa règle de base, `opacity/transform` redondants dans le bloc d'impression, `.card:hover` qui ne s'appliquait de fait qu'au hero (rendu explicite : `.card.hero:hover`).

**Contre-épreuve** : les nouveaux tests exécutés sur la v2.6.0 aplatie échouent (erreur serveur, échec réseau, script altéré, reduced-motion, révélation, fichiers de dev servis). Le test d'impression est un garde-fou : il ne détecte rien sur la v2.6.0 (qui forçait `opacity:1`) mais échoue si le masquage sort de `@media screen`.

---

## 🤖 Audit Lighthouse 13 et navigation agentique (v2.7.1 → v2.8.0)

Rapport PageSpeed mobile du 31/12/2026 : Performances 91, Accessibilité 97, Navigation agentique 0/2. Chaque constat a été reproduit avant correction.

| Constat | Cause | Correction v2.8.0 |
|---|---|---|
| CLS 0,186 (`<body>`) | Le CSS différé (`media=print` puis `loadcss.js`) affichait d'abord la page **sans style**. S'y ajoutait le remplacement tardif de la police | CSS chargé normalement, `loadcss.js` supprimé ; `font-display: optional` sur les polices préchargées |
| Arbre d'accessibilité mal formé | `<article role="listitem">` | `<ul>` / `<li>` natifs |
| Contraste du badge (4,0:1) | Orange trop clair. Même défaut, non signalé, en thème sombre (2,7:1) et sur le badge « available » (3,8:1) | Variables `--busy` et `--available` ajustées, ≥ 5,6:1 dans les deux thèmes |
| Photo 72 Kio | Trop peu compressée | 480×480, 16 Kio. Renommée `photo-profil-v2.webp` (cache d'un an) |
| 39 animations non composées | Transitions déclenchées par l'application tardive du CSS | Disparues avec le CSS différé |

**Trouvé en plus de l'audit**

- **Visiteurs récurrents sans style après chaque publication** (reproduit dans Chromium) : l'ancien `style.css` restait en cache un an, son empreinte ne correspondait plus au nouveau HTML, et le navigateur le bloquait. Même risque pour `script.js`. `npm run sri:write` ajoute désormais `?v=<empreinte>` aux URL, et `npm test` échoue si c'est périmé.
- **« 0 apps pilotées »** : les compteurs hors écran étaient remis à 0. Un agent qui lit la page sans défiler lisait un chiffre faux. Ils gardent leur valeur jusqu'à leur entrée à l'écran.
- **Cinq liens « Voir le détail » identiques** : le nom de la mission est ajouté en `.sr-only`. À tenir à jour avec le `<h3>` si une mission change.
- Champ piège `_gotcha` : `autocomplete="off"`, pour qu'un remplissage automatique ne fasse pas rejeter un vrai message.

**v2.8.1** : au déploiement de la v2.8.0, `images/photo-profil-v2.webp` n'a pas été envoyée et `tests.html` passait quand même. `tests.html` vérifie désormais que chaque fichier appelé par la page (image, police, icône, CSS, JS) répond sur le serveur.

**Contrepartie assumée** : PageSpeed signale de nouveau le CSS comme « bloquant pour le rendu » (information non notée). Sur réseau bridé, le premier affichage passe d'environ 0,4 s à 0,8 s, mais il est stylé et complet ; le LCP baisse d'environ 1,1 s à 0,8 s. Ne pas remettre le CSS en différé.

**Évalué et écarté**

| Piste | Raison |
|---|---|
| WebMCP (`toolname` / `tooldescription` sur le formulaire) | API en cours de renommage, attributs déclaratifs retirés de la spécification en octobre 2026, lancement Chrome estimé en février 2027. Le formulaire est déjà utilisable par un agent (labels, types, `required`). À réexaminer une fois l'API stable |
| `llms.txt` | « Non applicable » pour Lighthouse, donc sans pénalité. Presque jamais lu par les robots IA ; le site tient en une page HTML déjà lisible sans JavaScript |
| Catalogue ARD (`/.well-known/ai-catalog.json`) | Sert à déclarer des outils ou API pour agents : il n'y en a pas ici |
| COOP, Trusted Types | Aucun gain réel sans session, sans données privées et sans injection HTML dans `script.js` |

---

## 🐛 Bug 404 — diagnostic complet (v1.9.0)

**Symptôme rapporté à plusieurs reprises** : URL inexistante ne redirige jamais vers `404.html`.

**Trois causes possibles identifiées, dans l'ordre de probabilité :**

1. **Fins de ligne CRLF découvertes dans l'archive réelle du site** — tous les fichiers texte (`.htaccess` inclus) étaient en CRLF (Windows). Le déploiement de ce projet se faisant uniquement via FileZilla (pas de Git), la cause la plus probable est le mode de transfert FileZilla — voir la section "Déploiement manuel via FileZilla" plus haut pour le détail et le correctif.
2. **Typo de domaine** : `pe.monreal.com` (testé dans les échanges précédents) n'est pas le site — c'est un domaine tiers sans rapport. Le bon domaine est `pe-monreal.com` (avec tiret).
3. **`.htaccess` jamais réellement déployé** — fichier caché souvent oublié par les clients FTP.

La directive `ErrorDocument 404 /404.html` elle-même était et reste correcte. `404.html` ne contient aucun style inline (vérifié — la CSP stricte du site les aurait bloqués).

**Test de vérification à lancer après déploiement, sur le BON domaine :**
```bash
curl -I https://pe-monreal.com/url-qui-nexiste-pas
# Doit renvoyer : HTTP/1.1 404 Not Found
```

---

## 🔒 HTTP → HTTPS : faille trouvée et corrigée (v2.1.0)

**Question posée** : le SSL est-il OK, le HTTP redirige-t-il toujours vers HTTPS ?

**Réponse avant fix : non, pas dans tous les cas.** L'ancien `.htaccess` ne contenait qu'une redirection `www → non-www`, qui ciblait `https://` en dur — donc `http://www.pe-monreal.com` finissait bien en HTTPS non-www par effet de bord. **Mais `http://pe-monreal.com` (sans www, en clair) n'était intercepté par aucune règle** : la condition ne matchait que les hosts commençant par `www.`. Le header HSTS présent par ailleurs ne force rien non plus — il ne s'applique qu'une fois qu'un navigateur a déjà visité le site en HTTPS au moins une fois (`env=HTTPS`), donc inopérant sur un tout premier accès en HTTP.

**Corrigé** : une règle combinée unique (`RewriteCond %{HTTPS} off [OR] RewriteCond %{HTTP_HOST} ^www\.`) redirige en un seul saut HTTP 301 vers `https://pe-monreal.com`, quel que soit le point d'entrée (HTTP nu, HTTPS www, HTTP www). Réduit aussi le nombre de redirections en cascade par rapport à une version à deux règles séparées (meilleur pour le SEO et la performance).

**Non testable automatiquement** : `tests.html` ne peut pas vérifier ce point de façon fiable — un test en JS depuis une page chargée en HTTPS ne peut pas taper le domaine en HTTP en clair (bloqué comme contenu mixte par le navigateur). Seule une vérification manuelle externe fait foi :

```bash
curl -I http://pe-monreal.com/          # doit renvoyer 301 → https://pe-monreal.com/
curl -I http://www.pe-monreal.com/      # doit renvoyer 301 → https://pe-monreal.com/
curl -I https://www.pe-monreal.com/     # doit renvoyer 301 → https://pe-monreal.com/
curl -I https://pe-monreal.com/         # doit renvoyer 200 directement, aucune redirection
```

**⚠️ Point de vigilance à tester en premier après déploiement** : sur certains hébergements avec un proxy/CDN en amont d'Apache, `%{HTTPS}` peut rester bloqué à "off" en interne même quand le visiteur est bien en HTTPS, ce qui provoquerait une **boucle de redirection infinie**. OVH mutualisé classique termine généralement le SSL directement au niveau Apache (pas de proxy intermédiaire), donc ce risque est faible ici, mais teste bien la commande `curl -I https://pe-monreal.com/` en premier après déploiement pour t'assurer qu'elle renvoie du 200 et pas une boucle de 301.

**Régression CRLF constatée à nouveau** : le fichier `.htaccess` que tu m'as fourni pour ce diagnostic était de nouveau intégralement en CRLF. Cause corrigée dans la compréhension du problème : ce projet se déploie exclusivement via FileZilla, jamais via Git — le `.gitattributes` du repo n'a donc jamais pu jouer le moindre rôle protecteur ici. Voir la section "Déploiement manuel via FileZilla" pour le vrai correctif (mode de transfert Binaire). Le fichier livré ici est de nouveau en LF propre.

## 🎯 404.html page blanche — bug trouvé et corrigé (v2.0.1)

**Symptôme rapporté** : le mécanisme 404 fonctionne enfin (statut HTTP correct), mais la page s'affiche totalement blanche.

**Cause réelle** : `.card` (classe réutilisée sur toutes les sections du site, y compris `404.html`) démarre à `opacity: 0` par défaut. Sur `index.html`, `script.js` bascule cette opacité à 1 via la classe `.is-visible`, ajoutée dynamiquement par un `IntersectionObserver` au scroll. **`404.html` ne charge volontairement aucun script** (pour garantir qu'elle s'affiche même si du JS casse ailleurs sur le site) — la classe `.is-visible` n'est donc jamais ajoutée, et le contenu de la card reste invisible pour toujours.

**Corrigé** : ajout statique de la classe `is-visible` directement dans le HTML de `404.html` (`class="card content-section error-page is-visible"`) — aucune dépendance à du JS, la card s'affiche immédiatement.

**Vérifié** : le CSS fourni par l'utilisateur pour diagnostic a été comparé ligne à ligne avec `style.css` — aucune dérive trouvée, confirmant que le problème n'était pas une désynchronisation CSS mais bien cette classe manquante.

Un test placebo qui ne testait rien (`() => true`) a été retiré de la suite "Page 404" dans `tests.js`, remplacé par un vrai test qui vérifie la présence de `.is-visible` sur `.card` — protège contre toute régression future de ce bug précis.

## 🚨 `tests.html` bloqué en prod — bug CSP critique trouvé (v2.0.0)

**Symptôme rapporté** : `tests.html` reste bloqué indéfiniment sur "⏳ Chargement..." sur le vrai domaine, alors qu'il fonctionnait dans mes tests locaux.

**Cause réelle** : `tests.html` contenait son code JS et son CSS directement en **inline** (`<script>...</script>` et `<style>...</style>` dans le fichier). Or la CSP du site (`script-src 'self'`, `style-src 'self'`, appliquée à **toutes** les pages via `.htaccess`) interdit tout script/style inline sans `unsafe-inline`, nonce ou hash. Sur le vrai domaine, le navigateur bloque silencieusement ce code — aucune erreur visible sauf dans la console développeur — et la page reste figée sur son état HTML statique initial.

**Pourquoi mes tests précédents ne l'ont pas détecté** : je testais via un serveur Python local basique qui n'envoie aucun header CSP, donc le script inline s'exécutait sans problème dans cet environnement — faux positif. Erreur de méthode de ma part.

**Corrigé** :
- Code JS extrait dans `tests.js`, chargé via `<script src="/tests.js">`
- CSS extrait dans `tests.css`, chargé via `<link rel="stylesheet" href="/tests.css">`
- SRI ajoutée sur les deux, cohérent avec le reste du site
- Nouveaux tests ajoutés qui vérifient qu'aucun script/style inline ne revient jamais dans `tests.html`
- Audit exhaustif du reste du site : le seul autre `<script>` sans `src=` est le bloc JSON-LD (`application/ld+json`) dans `index.html`, qui n'est pas exécutable et est explicitement exempté de `script-src` par tous les navigateurs — aucune action requise

## 🧪 `tests.html` — bug de rendu trouvé et corrigé (v1.9.0)

**Doute exprimé** : "pas sûr qu'il fonctionne".

**Vérification réelle effectuée** cette session (exécution du fichier dans un environnement DOM réel via jsdom + serveur local, pas une simple relecture de code) : un vrai bug a été trouvé. Certains libellés de test contiennent des chevrons HTML littéraux (`<html lang="fr">`, `pas de <style> inline dans head`, `tous les <img> ont un alt`…). Insérés sans échappement via `innerHTML`, le navigateur les interprète comme du vrai HTML — une balise `<style>` ouverte non refermée avalait silencieusement tout le contenu suivant, cachant visuellement 25 tests sur 27 dans la suite "Structure HTML" (ils s'exécutaient et réussissaient réellement, mais ne s'affichaient jamais).

**Corrigé** : fonction `escapeHtml()` ajoutée, appliquée systématiquement avant toute insertion dans le DOM. Ré-exécuté et vérifié : **131/131 tests désormais affichés correctement, cohérence totale entre le résumé et le rendu.**

---

## 📱 Nav sticky supprimée sur petit mobile (v1.9.0)

Sur un écran de téléphone étroit (≤480px), la nav sticky empiétait en permanence sur le contenu. Supprimée définitivement :
- CSS : `.site-nav { display: none; }` sous 480px, `--nav-h: 0` pour ne pas laisser de vide sur les ancres de section
- JS : `updateNav()` ne calcule plus rien sur ces écrans (`matchMedia('(max-width: 480px)')`), économie de calcul à chaque frame de scroll

---

## 🐌 Défilement lourd : cause supprimée (v2.8.2)

**Symptôme** : défilement lent et « adhérent » sur ordinateur, déjà signalé sous Firefox/macOS en v1.8.0, où le flou avait seulement été réduit.

**Cause mesurée** : `backdrop-filter: blur()` sur les cartes, la nav et le bouton de retour en haut. Le navigateur recalcule ce flou à chaque image du défilement.

| Défilement sans carte graphique, 1440 px | v2.8.1 | v2.8.2 |
|---|---|---|
| Chromium | environ 21 images/s | 60 images/s |
| Firefox 162 | environ 11 images/s | environ 37 images/s |

Ces mesures représentent un cas défavorable : avec une carte graphique, les valeurs sont plus hautes, mais le calcul supprimé est le même.

**Correction** : plus aucun `backdrop-filter`. Les cartes gardent leur aspect (elles n'avaient derrière elles qu'un dégradé déjà flou), la nav, le bouton de retour en haut et le lien d'évitement ont désormais un fond plein.

**Règle** : ne pas remettre de `backdrop-filter`, `tests.html` échoue s'il revient. Écartés après mesure, sans effet notable : le flou du fond décoratif et les ombres. Conservés de la v1.8.0 : `contain: layout style paint` sur les cartes et l'unique listener `scroll`.

---

## 🔐 Sécurité (`.htaccess` + SRI)

| Mesure | Détail |
|---|---|
| HSTS | `max-age=31536000; includeSubDomains; preload` |
| CSP durcie | `default-src 'self'`, zéro `unsafe-inline` |
| Cache-Control | Explicite + `immutable` sur assets statiques |
| SRI | `integrity` sha384 + `crossorigin="anonymous"` — `style.css`, `script.js`, `tests.js`, `tests.css`. L'URL porte `?v=<empreinte>` pour ne jamais resservir une ancienne copie en cache |
| `.gitattributes` | LF forcé sur tout fichier texte |

**Régénérer les empreintes et les `?v=` après chaque modification CSS/JS** : `cd tools && npm run sri:write`.

---

## 🧪 Tests de non-régression

Trois niveaux, du plus rapide au plus fidèle :

| Niveau | Commande | Ce que ça prouve |
|---|---|---|
| SRI | `cd tools && npm run sri` | Chaque `integrity` correspond au fichier réel (`npm run sri:write` corrige) |
| Comportement | `cd tools && npm test` | Formulaire (champs invalides, succès, erreur serveur, échec réseau), stockage bloqué, clavier, sans JS, `script.js` altéré, révélation des cartes, CLS sur réseau lent, contenu lisible sans défiler, contraste clair et dark, reduced-motion, copie e-mail, impression, 404, fichiers de dev refusés, absence d'erreur CSP/SRI, et exécution de `tests.html` — dans Chromium, avec les en-têtes de production ; Formspree est intercepté (aucun message réel envoyé) |
| Smoke statique | `tests.html` (local via `npm run serve`, ou en ligne) | Présence et cohérence des éléments, attributs et règles — utile en production après upload, mais **ne prouve pas** les comportements |

Ce que `tests.html` en ligne ne couvre pas, et reste à vérifier avec la checklist `curl` : les règles `.htaccess` (redirection HTTPS, 404, dotfiles, `tools/`, en-têtes). `serve.mjs` en émule une partie (en-têtes et refus `[F]`), mais seul un vrai Apache fait foi.

---

## 🔍 Dépannage

| Symptôme | Solution |
|---|---|
| 404 ne s'affiche jamais | Vérifier le domaine testé (tiret !), les fins de ligne LF, et que `.htaccess` est bien déployé |
| Fins de ligne CRLF réapparues | Ce projet se déploie via FileZilla, pas Git — `.gitattributes` n'a aucun effet. Passer le type de transfert FileZilla en "Binaire" (pas "Auto") et vérifier que l'éditeur local sauvegarde bien en LF |
| Site ne charge plus (CSS/JS blancs) | Hash SRI ou `?v=` désynchronisé — `npm run sri:write`, puis renvoyer ensemble les pages HTML et les fichiers CSS/JS |
| Nav sticky visible sur petit téléphone | Vérifier `@media (max-width: 480px) { .site-nav { display: none; } }` dans `style.css` |
| `tests.html` : compte affiché ≠ compte réel | Vérifier que tous les libellés passent par `escapeHtml()` avant insertion DOM |
| `tests.html` : « … présent sur le serveur » en échec | Fichier oublié lors de l'envoi : le renvoyer au même emplacement, puis recharger avec Ctrl+F5 (la réponse 404 peut rester une heure en cache) |
| Tooltip illisible en dark mode | Couleurs fixes `#1a202c`/`#f7fafc`, jamais `var(--accent)` |
| `tests.html` en ligne : FAILs concentrés sur perf/nav mobile (listener scroll, backdrop-filter, contain, matchMedia) | `style.css` et/ou `script.js` en ligne sont une version antérieure — réuploader les DEUX fichiers ensemble depuis le dernier zip (jamais un seul isolé, cause de désynchronisation SRI) |
| `npm test` : « ÉCART » sur une empreinte SRI | `npm run sri:write` puis relancer — ne jamais éditer les hash à la main |
| `tests.html` en ligne : FAILs sur des fichiers pourtant à jour sur le serveur | Cache navigateur (assets `immutable` 1 an). Depuis la v2.7.1, `tests.js` lit les fichiers avec `cache: 'reload'`. Si ça persiste : fenêtre de navigation privée |
| `tools/` ou `README.md` accessibles en ligne (200) | `.htaccess` absent ou ancien sur le serveur — le réuploader (fichier caché) |
| `npm test` : Chromium introuvable | `npx playwright install chromium` (ou variable `PLAYWRIGHT_CHROMIUM_PATH`) |
| `mentions-legales.html` : identité éditeur incomplète | Placeholders `[À compléter]` dans le fichier — statut juridique, SIRET, adresse. Non fictifs par choix : à remplir avec tes vraies informations avant mise en ligne officielle |

---

## 🗑️ Démantèlement

1. Supprimer les fichiers via FTP/OVH Manager (penser aux dotfiles)
2. Résilier le domaine `pe-monreal.com` dans OVH
3. Supprimer le form Formspree `xjkejbdp`
4. Archiver le repo GitHub

---

*v2.8.2 · Janvier 2027*
