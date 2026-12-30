// Pagina privata di Maico (/richieste): legge le richieste inviate da /friends e crea gli accessi a Emme Friends.
import cfg, { ADMIN_EMAIL } from './firebase-config.js';
import { esc, dove, codice, FRIENDS_URL, CDN } from './richieste-comune.js?v=202612301030';

const $ = i => document.getElementById(i), STATI = ['Nuova', 'In corso', 'Chiusa'];
const em = $('em'), gr = $('gr');
let A, F, auth, db, richieste = [], clienti = [], aperta = null;

const quando = r => { const d = r.data && r.data.toDate ? r.data.toDate() : new Date(); return d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' }) + ', ' + d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }); };
const imm = n => n ? n + (n === 1 ? ' immagine' : ' immagini') : 'nessuna immagine';
const url = b => URL.createObjectURL(new Blob([b.toUint8Array()], { type: 'image/jpeg' }));
function avviso(t) { em.className = 'rp-em'; em.innerHTML = '<p>' + esc(t) + '</p>'; }

/* ---------- accesso: basta la password, l'email è sempre quella di Maico */
function accesso(t) {
  em.className = '';
  em.innerHTML = '<form class="rp-lg rp-c fine" id="lg"><input type="email" name="email" value="' + esc(ADMIN_EMAIL) + '" autocomplete="username" hidden>' +
    '<label for="pw">Password</label><input type="password" id="pw" autocomplete="current-password" required><p class="rp-e" id="le" role="alert" hidden></p>' +
    '<button class="btn" type="submit">Entra</button><button type="button" class="rp-ln" id="ps">Ho dimenticato la password</button></form>';
  const dillo = x => { $('le').textContent = x; $('le').hidden = !x; };
  dillo(t || '');
  $('lg').onsubmit = async e => {
    e.preventDefault(); dillo(''); const b = e.target.querySelector('.btn'); b.disabled = true;
    try { await A.signInWithEmailAndPassword(auth, ADMIN_EMAIL, $('pw').value); }
    catch (x) {
      const c = x.code || ''; b.disabled = false;
      dillo(/credential|password|user-not-found/.test(c) ? 'Password non corretta.' : /too-many/.test(c) ? 'Troppi tentativi. Riprova tra qualche minuto.' : 'Non riesco a collegarmi. Controlla la connessione e riprova.');
    }
  };
  $('ps').onclick = async () => {
    try { await A.sendPasswordResetEmail(auth, ADMIN_EMAIL); dillo('Ti ho mandato un’email per scegliere una nuova password.'); }
    catch (x) { dillo('Non sono riuscito a mandare l’email. Riprova tra poco.'); }
  };
}

/* ---------- elenco */
async function aggiorna() {
  const s = await F.getDocs(F.query(F.collection(db, 'richieste'), F.orderBy('data', 'desc'), F.limit(200)));
  richieste.forEach(r => { if (r.mu) URL.revokeObjectURL(r.mu); });
  richieste = s.docs.map(d => ({ id: d.id, rif: d.ref, ...d.data() }));
  richieste.forEach(r => { r.mu = r.mini ? url(r.mini) : ''; });
}
function elenco() {
  aperta = null; em.className = 'rp-em';
  em.innerHTML = '<div class="rp-hd"><button type="button" class="rp-ln" id="cl">Emme Friends</button><button type="button" class="rp-ln" id="ag">Aggiorna</button><button type="button" class="rp-ln" id="us">Esci</button></div>' +
    (richieste.length ? '<div class="rp-em li">' + richieste.map((r, i) => '<button type="button" class="rp-it" data-i="' + i + '"><span class="rp-min">' + (r.mu ? '<img src="' + r.mu + '" alt="">' : esc(r.nome.charAt(0).toUpperCase())) + '</span><span><b>' + esc(r.nome) + '</b><span class="tx">' + esc(r.testo) + '</span><small><i>' + esc(r.stato) + '</i> · ' + (r.cliente ? 'Emme Friends · ' : '') + quando(r) + ' · ' + imm(r.nfoto) + '</small></span></button>').join('') + '</div>' : '<p>Nessuna richiesta, per ora.</p>');
  $('cl').onclick = apriClienti; $('ag').onclick = apri; $('us').onclick = () => A.signOut(auth);
  em.querySelectorAll('.rp-it').forEach(b => { b.onclick = () => { dettaglio(richieste[+b.dataset.i]); scrollTo(0, 0); }; });
}
async function apri() {
  try { await aggiorna(); elenco(); }
  catch (e) { avviso('Non riesco a caricare le richieste. Controlla la connessione e ricarica la pagina.'); }
}

/* ---------- una richiesta */
function dettaglio(r) {
  aperta = r; const c = dove(r), m = 'Ciao ' + r.nome.split(/\s+/)[0] + ', ho guardato il tuo progetto. ';
  em.className = 'rp-em';
  em.innerHTML = '<div><button type="button" class="rp-ln" id="bk">Tutte le richieste</button></div><div class="rp-dt"><div><h2>' + esc(r.nome) + '</h2><p>' + quando(r) + '</p></div><div><p class="or">' + esc(r.testo) + '</p></div>' +
    (r.nfoto ? '<div class="ft" id="ft"><p>Carico le immagini…</p></div>' : '') +
    '<div class="rp-ac">' + (!c ? (r.cliente ? '<p>Fa parte di Emme Friends: rispondi dove vi sentite di solito.</p>' : '<p>Il cliente non ha lasciato un recapito.</p>') : c.t === 'tel' ? '<a class="btn" href="tel:' + esc(c.n) + '">Chiama</a><span>' + esc(c.v) + '</span>' : '<a class="btn" href="mailto:' + encodeURIComponent(c.v).replace('%40', '@') + '?subject=' + encodeURIComponent('Il tuo progetto, Emme Modeling') + '&body=' + encodeURIComponent(m) + '">Rispondi via email</a><span>' + esc(c.v) + '</span>') + '</div>' +
    '<div class="rp-ac"><div class="rp-st" role="group" aria-label="Stato">' + STATI.map(x => '<button type="button" data-s="' + x + '" aria-pressed="' + (r.stato === x) + '">' + x + '</button>').join('') + '</div><button type="button" class="rp-ln" id="el">Elimina</button></div><p class="rp-e" id="de" role="alert" style="padding:0 20px 18px" hidden>Non sono riuscito a salvare. Controlla la connessione e riprova.</p></div>';
  const errore = v => { $('de').hidden = !v; };
  $('bk').onclick = elenco;
  em.querySelectorAll('[data-s]').forEach(b => { b.onclick = async () => {
    errore(false);
    try { await F.updateDoc(r.rif, { stato: b.dataset.s }); r.stato = b.dataset.s; if (aperta === r) em.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    catch (e) { if (aperta === r) errore(true); }
  }; });
  let sicuro = false;
  $('el').onclick = async e => {
    if (!sicuro) { sicuro = true; e.target.textContent = 'Tocca ancora per eliminare'; return; }
    e.target.disabled = true; errore(false);
    try {
      const b = F.writeBatch(db); for (let i = 0; i < r.nfoto; i++) b.delete(F.doc(r.rif, 'foto', String(i)));
      b.delete(r.rif); await b.commit(); richieste = richieste.filter(x => x !== r); elenco();
    } catch (x) { e.target.disabled = false; errore(true); }
  };
  if (r.nfoto) foto(r);
}
async function foto(r) {
  try {
    if (!r.foto) r.foto = (await F.getDocs(F.collection(r.rif, 'foto'))).docs.map(d => url(d.data().img));
    if (aperta !== r) return;
    $('ft').innerHTML = r.foto.map((u, i) => '<button type="button" data-f="' + i + '" aria-label="Ingrandisci immagine ' + (i + 1) + '"><img src="' + u + '" alt=""></button>').join('');
    $('ft').querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { gr.querySelector('img').src = r.foto[+b.dataset.f]; gr.showModal(); }; });
  } catch (e) { if (aperta === r) $('ft').innerHTML = '<p>Non riesco a caricare le immagini. Riprova tra poco.</p>'; }
}
gr.onclick = () => gr.close();

/* ---------- Emme Friends: Maico sceglie i clienti, la password la prepara la pagina */
const PAROLE = 'acero ambra anello aquila arco argine bosco brezza bussola cactus campo canoa carta cedro cigno ciliegia cobalto conca corallo cometa cubo delta duna edera elica faro felce fiume foglia gabbiano gelso ghiro giada ginepro girasole grano iris isola lago lampo lancia larice lepre lince luna magnete mandorla mare melo menta miele mirto monte neve nocciola nuvola oliva onda opale orca orso palma perla piuma pino ponte prato quarzo quercia radice ramo riccio riva rubino sabbia salice scoglio seme sole stella sughero tigre timone torre trama tulipano ulivo vela vento viola volpe zaffiro zenzero'.split(' ');
const caso = n => { const m = Math.floor(4294967296 / n) * n; let x; do x = crypto.getRandomValues(new Uint32Array(1))[0]; while (x >= m); return x % n; };
const nuovaPassword = () => [0, 0, 0].map(() => PAROLE[caso(PAROLE.length)]).join('-') + '-' + String(caso(1000)).padStart(3, '0');
const invito = c => 'Ciao ' + c.nome.split(/\s+/)[0] + ', da oggi fai parte di Emme Friends. Quando hai un progetto in mente raccontamelo qui, con parole tue e qualche foto: ' + FRIENDS_URL + '\n\nNome: ' + c.nome + '\nPassword: ' + c.password + '\n\nMaico';
async function apriClienti() {
  avviso('Caricamento…');
  try {
    const s = await F.getDocs(F.collection(db, 'clienti'));
    clienti = s.docs.map(d => ({ id: d.id, rif: d.ref, ...d.data() })).sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
    vediClienti();
  } catch (e) { avviso('Non riesco a caricare gli accessi. Controlla la connessione e ricarica la pagina.'); }
}
function vediClienti(nuovo) {
  aperta = null; em.className = 'rp-em';
  em.innerHTML = '<div class="rp-hd"><button type="button" class="rp-ln" id="bk">Tutte le richieste</button></div>' +
    '<form class="rp-c fine rp-nc" id="nc" novalidate><label for="nn">Aggiungi un cliente</label><div><input type="text" id="nn" maxlength="60" placeholder="Nome" autocomplete="off"><button class="btn" type="submit">Crea accesso</button></div><p class="rp-e" id="ne" role="alert" hidden></p></form>' +
    (clienti.length ? clienti.map((c, i) => '<div class="rp-cl' + (c === nuovo ? ' nu' : '') + '"><div><b>' + esc(c.nome) + '</b><small>Password: ' + esc(c.password) + '<br>' + (c.attivo ? 'Può mandarti progetti' : 'Accesso sospeso') + '</small></div><div class="rp-ac">' + (c.attivo ? '<button type="button" class="btn" data-a="invia" data-i="' + i + '">' + (navigator.share ? 'Manda l’invito' : 'Copia l’invito') + '</button>' : '') +
      '<button type="button" class="rp-ln" data-a="attivo" data-i="' + i + '">' + (c.attivo ? 'Sospendi' : 'Riattiva') + '</button><button type="button" class="rp-ln" data-a="togli" data-i="' + i + '">Elimina</button></div></div>').join('') : '<p>Emme Friends è ancora vuoto.</p>');
  const dillo = t => { $('ne').textContent = t; $('ne').hidden = !t; }, guasto = 'Non sono riuscito a salvare. Controlla la connessione e riprova.';
  $('bk').onclick = elenco;
  $('nc').onsubmit = async e => {
    e.preventDefault(); const nome = $('nn').value.trim().replace(/\s+/g, ' '); if (!nome) { dillo('Scrivi il nome del cliente.'); $('nn').focus(); return; }
    const b = e.target.querySelector('.btn'); b.disabled = true; dillo('');
    try { const password = nuovaPassword(), id = await codice(nome, password), rif = F.doc(db, 'clienti', id); await F.setDoc(rif, { nome, password, attivo: true, data: F.serverTimestamp() }); const c = { id, rif, nome, password, attivo: true }; clienti.unshift(c); vediClienti(c); }
    catch (x) { b.disabled = false; dillo(guasto); }
  };
  em.querySelectorAll('[data-a]').forEach(b => { b.onclick = async () => {
    const c = clienti[+b.dataset.i], a = b.dataset.a; dillo('');
    if (a === 'invia') {
      if (navigator.share) { try { await navigator.share({ text: invito(c) }); return; } catch (x) { if (x.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(invito(c)); b.textContent = 'Copiato, ora incollalo nella chat'; } catch (x) { prompt('Copia l’invito', invito(c)); }
      return;
    }
    if (a === 'togli' && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Tocca ancora per eliminare'; return; }
    b.disabled = true;
    try {
      if (a === 'togli') { await F.deleteDoc(c.rif); clienti = clienti.filter(x => x !== c); }
      else { await F.updateDoc(c.rif, { attivo: !c.attivo }); c.attivo = !c.attivo; }
      vediClienti();
    } catch (x) { b.disabled = false; dillo(guasto); }
  }; });
}

/* ---------- avvio */
(async () => {
  if (!cfg.apiKey) return avviso('Pagina in preparazione: manca il collegamento a Firebase.');
  const [P, a, f] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore-lite.js')]);
  A = a; F = f; const app = P.initializeApp(cfg);
  auth = A.getAuth(app); auth.languageCode = 'it'; db = F.getFirestore(app);
  A.onAuthStateChanged(auth, u => {
    richieste = []; aperta = null;
    if (!u) return accesso();
    if ((u.email || '').toLowerCase() !== ADMIN_EMAIL) return A.signOut(auth);
    avviso('Caricamento…'); apri();
  });
})().catch(() => avviso('Non riesco a collegarmi. Controlla la connessione e ricarica la pagina.'));
