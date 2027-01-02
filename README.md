# pe-monreal.com

Site vitrine d'une page de Pierre-Etienne Monreal, Consultant Product Owner Senior.
HTML, CSS et JavaScript sans framework ni build, hébergés sur OVH mutualisé. Formulaire via Formspree.

- **En ligne** : <https://pe-monreal.com> (avec un tiret : `pe.monreal.com` est un autre site)
- **Version** : constante `VERSION` de `script.js`. L'historique est dans Git, pas ici.
- **Choix actés, pistes écartées, points ouverts** : [page Notion](https://app.notion.com/p/3ae1281d03b28153a8d9e1d494eb1926)

## Structure

Le dépôt est à plat : sa racine est celle du site.

| Chemin | Rôle |
|---|---|
| `index.html`, `mentions-legales.html`, `404.html` | Pages |
| `style.css`, `script.js`, `fonts/`, `images/` | Style, comportement, police Manrope, images |
| `.htaccess` | HTTPS, en-têtes de sécurité, cache, 404, refus des fichiers de dev |
| `robots.txt`, `sitemap.xml`, `.well-known/security.txt` | Référencement, contact sécurité |
| `tests.html`, `tests.js`, `tests.css` | Contrôle rapide, utilisable en ligne |
| `signature/` | Signature e-mail autonome, hors périmètre : styles inline voulus |
| `tools/`, `README.md`, `.git*` | **Jamais envoyés sur le serveur** |

## Développer

Une seule fois : `cd tools`, `npm install`, `npx playwright install chromium`.

| Commande (dans `tools/`) | Effet |
|---|---|
| `npm run serve` | Serveur local avec les en-têtes de production, CSP comprise |
| `npm run sri:write` | Recalcule les empreintes SRI et les `?v=`, après toute modification CSS ou JS |
| `npm test` | Vérifie les empreintes, puis le comportement dans Chromium. Aucun message n'est envoyé à Formspree |

`tests.html` contrôle la présence et la cohérence des éléments, pas leur comportement : seul `npm test` le prouve.

### Pièges du code

- **CSS bloquant** : voulu. Différé, il affichait d'abord une page sans style (CLS de 0,186).
- **Cartes** : visibles par défaut. `script.js` ne les masque (`.js-reveal`) que s'il peut les révéler, et jamais à l'impression.
- **Compteurs** : la valeur finale est dans le HTML et n'est remise à 0 qu'à l'entrée à l'écran.
- **Infobulles** : couleurs fixes, jamais `var(--accent)`, qui s'inverse en thème sombre.
- **Liens « Voir le détail »** : le nom de la mission est répété en `.sr-only`, à modifier avec le `<h3>`.
- **`404.html`** : ni script ni SRI, pour s'afficher même si le reste est cassé.
- **Images et polices** : en cache un an. Pour en remplacer une, changer son nom.

## Déploiement manuel via FileZilla

### Réglages, une seule fois

- FileZilla, type de transfert : **Binaire**, jamais « Auto », qui peut convertir les fins de ligne en CRLF.
- FileZilla, `Serveur → Forcer l'affichage des fichiers cachés`, sinon `.htaccess` est oublié.
- FileZilla, filtre local excluant `tools`, `node_modules`, `.git`, `.gitignore`, `.gitattributes` et `README.md`.
- Éditeur et Git en LF : `"files.eol": "\n"` et `git config --global core.autocrlf false`.

### À chaque version

1. Fusionner la PR, puis récupérer `main` dans GitHub Desktop.
2. Envoyer **tous** les fichiers publics ensemble, `.htaccess` compris. Un envoi partiel désynchronise les empreintes et le navigateur bloque le CSS ou le JS.
3. Ouvrir <https://pe-monreal.com/tests.html> : tout doit être vert.
4. Lancer les contrôles du serveur, que `tests.html` ne peut pas faire :

```powershell
$attendu = [ordered]@{
  'https://pe-monreal.com/'                         = '200'
  'http://pe-monreal.com/'                          = '301'
  'https://www.pe-monreal.com/'                     = '301'
  'https://pe-monreal.com/url-qui-nexiste-pas'      = '404'
  'https://pe-monreal.com/.git/config'              = '403'
  'https://pe-monreal.com/tools/serve.mjs'          = '403'
  'https://pe-monreal.com/README.md'                = '403'
  'https://pe-monreal.com/images/'                  = '403'
  'https://pe-monreal.com/fonts/'                   = '403'
  'https://pe-monreal.com/images/photo-profil-v2.webp' = '200'
  'https://pe-monreal.com/fonts/manrope-v20-latin-regular.woff2' = '200'
  'https://pe-monreal.com/.well-known/security.txt' = '200'
}
foreach ($url in $attendu.Keys) {
  $code = curl.exe -s -o NUL -w '%{http_code}' $url
  $etat = if ($code -eq $attendu[$url]) { 'OK   ' } else { 'ECART' }
  "$etat $code (attendu $($attendu[$url])) $url"
}
(curl.exe -sI https://pe-monreal.com/style.css) -match 'immutable'   # une ligne attendue
```

## Dépannage

| Symptôme | Solution |
|---|---|
| Site sans style ou sans JavaScript | Empreinte désynchronisée : `npm run sri:write`, puis renvoyer ensemble HTML, CSS et JS |
| Erreur 500 sur tout le site | Directive de `.htaccess` refusée par l'hébergeur : renvoyer la version précédente de ce seul fichier |
| 404, redirection HTTPS ou refus 403 inactifs | `.htaccess` absent, ancien ou en CRLF : le renvoyer en binaire |
| `tests.html` : « … présent sur le serveur » en échec | Renvoyer le fichier oublié, puis Ctrl+F5 (la 404 peut rester une heure en cache) |
| `tests.html` : échecs sur des fichiers à jour | Cache du navigateur : réessayer en navigation privée |
| `tests.html` bloqué sur « Chargement » | Fichier ouvert en `file://` : passer par `npm run serve` ou par le site en ligne |
| `npm test` : Chromium introuvable | `npx playwright install chromium`, ou variable `PLAYWRIGHT_CHROMIUM_PATH` |
| Page d'accueil en boucle de 301 | `%{HTTPS}` mal transmis à Apache par l'hébergeur : revoir la règle de redirection de `.htaccess` |

## Fermer le site

Supprimer les fichiers du serveur (fichiers cachés compris), résilier le domaine chez OVH, supprimer le formulaire Formspree, archiver le dépôt.
