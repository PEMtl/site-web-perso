// Compare la production au dossier local et liste les fichiers à envoyer par FileZilla.
// Lecture seule : ne modifie ni le serveur, ni les fichiers locaux.
// Fichiers publics = tout ce que .htaccess ne refuse pas (mêmes règles que serve.mjs).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { SITE, securityHeaders, isDenied } from './serve.mjs';

const PROD = 'https://pe-monreal.com';
const TEXTE = /\.(html|css|js|xml|txt)$|^\.htaccess$/;
const sha384 = buf => crypto.createHash('sha384').update(buf).digest('base64');

const publics = fs.readdirSync(SITE, { recursive: true, withFileTypes: true })
  .filter(e => e.isFile())
  .map(e => path.relative(SITE, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
  .filter(f => !isDenied('/' + f))
  .sort();

export async function comparer(base = PROD) {
  const lire = async (url, options) => {
    const r = await fetch(url, { headers: { 'cache-control': 'no-cache' }, redirect: 'manual', signal: AbortSignal.timeout(20000), ...options });
    return { status: r.status, headers: r.headers, corps: Buffer.from(await r.arrayBuffer()) };
  };
  const enLigne = new Map(await Promise.all(publics.map(async f => [f, await lire(`${base}/${f}`)])));

  const aEnvoyer = [];
  for (const [f, { status, corps }] of enLigne) {
    if (status === 404) aEnvoyer.push({ fichier: f, raison: 'absent du serveur' });
    else if (status !== 200) throw new Error(`${f} : réponse ${status} inattendue, comparaison impossible`);
    else if (!corps.equals(fs.readFileSync(path.join(SITE, f)))) aEnvoyer.push({ fichier: f, raison: 'contenu différent' });
  }

  // Ressource dont le hash SRI ne correspond pas EN LIGNE : le navigateur la bloque.
  const bloques = new Set();
  for (const [page, { status, corps }] of enLigne) {
    if (status !== 200 || !page.endsWith('.html')) continue;
    for (const [tag, hash] of corps.toString('utf8').matchAll(/<(?:link|script)\b[^>]*\bintegrity="sha384-([^"]+)"[^>]*>/g)) {
      const ref = tag.match(/\b(?:href|src)="\/([^"]+)"/)?.[1];
      const cible = enLigne.get(ref);
      if (cible && (cible.status !== 200 || sha384(cible.corps) !== hash)) bloques.add(`${ref} (appelé par ${page})`);
    }
  }

  // .htaccess est illisible en ligne (403 voulu) : on contrôle ses effets.
  const htaccess = [];
  const accueil = await lire(`${base}/`);
  for (const [nom, valeur] of Object.entries(securityHeaders))
    if (accueil.headers.get(nom) !== valeur) htaccess.push(`en-tête ${nom} absent ou différent`);
  for (const [url, attendu] of [['.git/config', 403], ['README.md', 403], ['tools/serve.mjs', 403], ['url-inexistante', 404]]) {
    const { status } = await lire(`${base}/${url}`);
    if (status !== attendu) htaccess.push(`/${url} répond ${status} au lieu de ${attendu}`);
  }
  if (base.startsWith('https:')) {
    const { status, headers } = await lire(base.replace('https:', 'http:') + '/');
    if (status !== 301 || headers.get('location') !== `${base}/`) htaccess.push(`HTTP ne redirige pas en 301 vers ${base}/`);
  }

  // Un CRLF local partirait tel quel sur le serveur (transfert binaire).
  const crlf = [...publics, '.htaccess'].filter(f => TEXTE.test(f) && fs.readFileSync(path.join(SITE, f)).includes('\r'));

  return { total: publics.length, aEnvoyer, bloques: [...bloques], htaccess, crlf };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const liste = (titre, lignes) => lignes.length && console.log(`\n${titre}\n${lignes.map(l => `  - ${l}`).join('\n')}`);
  try {
    const r = await comparer();
    console.log(`${PROD} : ${r.total - r.aEnvoyer.length}/${r.total} fichiers publics identiques au dossier local`);
    liste('BLOQUÉ par le navigateur en production (hash SRI) :', r.bloques);
    liste('À ENVOYER ensemble, en mode binaire :', r.aEnvoyer.map(a => `${a.fichier} (${a.raison})`));
    if (r.aEnvoyer.length) console.log('\nSi tu as modifié un de ces fichiers directement sur le serveur, récupère-le avant de l\'écraser.');
    liste('.htaccess à renvoyer (fichier caché), ses règles ne répondent pas comme prévu :', r.htaccess);
    liste('Fins de ligne CRLF à convertir en LF avant l\'envoi :', r.crlf);
    const ok = !r.aEnvoyer.length && !r.bloques.length && !r.htaccess.length && !r.crlf.length;
    if (ok) console.log('TOUT EST OK : rien à envoyer.');
    process.exitCode = ok ? 0 : 1;
  } catch (e) {
    console.error(`Comparaison impossible : ${e.message}${e.cause ? ` (${e.cause.code || e.cause.message})` : ''}`);
    process.exitCode = 2;
  }
}
