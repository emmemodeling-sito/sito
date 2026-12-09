# emmemodeling.com

Sito statico di Emme Modeling (progettazione e modellazione 3D).

- `index.html`, `css/`, `js/`, `img/`, `fonts/`: il sito.
- `_lavori-in-corso/`: pagina temporanea "nuovo sito in arrivo" (non viene pubblicata).
- Pubblicazione: GitHub Pages dal branch `main` (dominio in `CNAME`). DNS su Aruba: record A verso GitHub Pages, CNAME `www` verso `emmemodeling-sito.github.io`.
- `.github/workflows/deploy.yml`: pubblicazione FTP su Aruba, solo manuale (per un eventuale hosting futuro).

## Configurazione pubblicazione
In GitHub > Settings > Secrets and variables > Actions:
- Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (dal pannello Aruba).
- Variabile opzionale `FTP_DIR`: cartella sul server (default `/`, radice dello spazio web). `FTP_SERVER` deve essere quello di emmemodeling.com (es. `ftp.emmemodeling.com`).

**Vincolo: ekoscoatings.it non va mai toccato.** Il workflow si ferma se il server FTP non è quello di emmemodeling.com o se riguarda ekoscoatings. Se l'account Aruba ospita anche ekoscoatings.it, usare un utente FTP limitato alla sola cartella di emmemodeling.com.

## SEO e indicizzazione
- **Configurazione unica: `seo.json`** (titoli, descrizioni, immagini social, robots/noindex, codici di verifica Google Search Console e Bing, dati aziendali, profilo Google Business, indirizzo).
- `tools/seo.py build` genera in ogni pagina il blocco tra `<!-- SEO:START -->` e `<!-- SEO:END -->` (title, description, robots, canonical, Open Graph, Twitter/X, JSON-LD), le immagini WebP/AVIF con `<picture>`, `sitemap.xml` (con immagini) e `robots.txt`. Non modificare a mano quel blocco.
- `tools/seo.py check` segnala metadati mancanti o duplicati, lunghezze, H1, alt, link interni rotti, JSON-LD e sitemap non validi.
- Il workflow `.github/workflows/seo.yml` esegue build + check a ogni push su `main` e committa da solo le modifiche (`[seo-bot]`). Una nuova pagina `.html` entra in sitemap automaticamente; per escluderla: `"robots": "noindex"` o `"sitemap": false` in `seo.json`.
- URL puliti: le pagine si raggiungono senza `.html` (`/progetti`, `/recensioni`, `/sitemap`); canonical, sitemap e link interni usano solo quelli. GitHub Pages serve `/progetti` dal file `progetti.html`. `check` segnala come errore ogni link interno con `.html`.
- `sitemap.html` (= `/sitemap`, "Mappa del sito"): la lista è generata da `seo.py` tra `<!-- MAPPA:START -->` e `<!-- MAPPA:END -->` e si aggiorna da sola quando si aggiungono o tolgono pagine o progetti.
- `_config.yml` evita che README, `seo.json` e `tools/` vengano pubblicati su GitHub Pages.
