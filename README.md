# emmemodeling.com

Sito statico di Emme Modeling (progettazione e modellazione 3D).

- `index.html`, `css/`, `js/`, `img/`, `fonts/`: il sito.
- `_lavori-in-corso/`: pagina temporanea "nuovo sito in arrivo" (non viene pubblicata).
- `.github/workflows/deploy.yml`: pubblica su Aruba via FTP a ogni push su `main`.

## Configurazione pubblicazione
In GitHub > Settings > Secrets and variables > Actions:
- Secrets: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (dal pannello Aruba).
- Variabile opzionale `FTP_DIR`: cartella sul server (default `/`, radice dello spazio web). `FTP_SERVER` deve essere quello di emmemodeling.com (es. `ftp.emmemodeling.com`).

**Vincolo: ekoscoatings.it non va mai toccato.** Il workflow si ferma se il server FTP non è quello di emmemodeling.com o se riguarda ekoscoatings. Se l'account Aruba ospita anche ekoscoatings.it, usare un utente FTP limitato alla sola cartella di emmemodeling.com.
