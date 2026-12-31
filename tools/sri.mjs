// Vérifie (ou corrige avec --write) les empreintes SRI et les versions d'URL (?v=) de toutes les pages à la racine du dépôt.
// Supprime la principale source d'erreur de publication : un hash oublié après une
// modification de style.css / script.js / tests.js bloque silencieusement la ressource.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const write = process.argv.includes('--write');
let bad = 0, total = 0;

const sha384 = ref => crypto.createHash('sha384').update(fs.readFileSync(path.join(SITE, ref)));

for (const page of fs.readdirSync(SITE).filter(f => f.endsWith('.html'))) {
  const file = path.join(SITE, page);
  const html = fs.readFileSync(file, 'utf8');
  const fixed = html.replace(/<(?:link|script)\b[^>]*\b(?:href|src)="\/([^"?]+\.(?:css|js))(?:\?[^"]*)?"[^>]*>/g, (tag, ref) => {
    // ?v= : nouvelle URL à chaque nouveau contenu, sinon le cache « immutable » (1 an) ressert
    // l'ancien fichier aux visiteurs récurrents et le navigateur le bloque (SRI différent).
    const expected = tag
      .replace(/(href|src)="[^"]+"/, `$1="/${ref}?v=${sha384(ref).digest('hex').slice(0, 8)}"`)
      .replace(/integrity="[^"]*"/, () => `integrity="sha384-${sha384(ref).digest('base64')}"`);
    total++;
    if (expected === tag) return tag;
    bad++;
    console.log(`${write ? 'CORRIGÉ' : 'ÉCART  '} ${page} → ${ref}`);
    return expected;
  });
  if (write && fixed !== html) fs.writeFileSync(file, fixed);
}

console.log(`SRI : ${total - (write ? 0 : bad)}/${total} empreintes à jour${bad && write ? ` (${bad} corrigée(s))` : ''}`);
process.exit(bad && !write ? 1 : 0);
