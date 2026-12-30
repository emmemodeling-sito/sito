// Pagina privata di Maico (/richieste): legge le richieste inviate da /friends e sceglie la password di Emme Friends.
import cfg, { ADMIN_EMAIL } from './firebase-config.js';
import { esc, dove, codice, indirizzo, CDN } from './richieste-comune.js?v=202612301200';

const $ = i => document.getElementById(i), STATI = ['Nuova', 'In corso', 'Chiusa'];
const em = $('em'), gr = $('gr');
let A, F, auth, db, richieste = [], aperta = null;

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
  em.innerHTML = '<div class="rp-hd"><button type="button" class="rp-ln" id="fr">Emme Friends</button><button type="button" class="rp-ln" id="ag">Aggiorna</button><button type="button" class="rp-ln" id="us">Esci</button></div>' +
    (richieste.length ? '<div class="rp-em li">' + richieste.map((r, i) => '<button type="button" class="rp-it" data-i="' + i + '"><span class="rp-min">' + (r.mu ? '<img src="' + r.mu + '" alt="">' : esc(r.nome.charAt(0).toUpperCase())) + '</span><span><b>' + esc(r.nome) + '</b><span class="tx">' + esc(r.testo) + '</span><small><i>' + esc(r.stato) + '</i> · ' + quando(r) + ' · ' + imm(r.nfoto) + '</small></span></button>').join('') + '</div>' : '<p>Nessuna richiesta, per ora.</p>');
  $('fr').onclick = friends; $('ag').onclick = apri; $('us').onclick = () => A.signOut(auth);
  em.querySelectorAll('.rp-it').forEach(b => { b.onclick = () => { dettaglio(richieste[+b.dataset.i]); scrollTo(0, 0); }; });
}
async function apri() {
  try { await aggiorna(); elenco(); }
  catch (e) { avviso('Non riesco a caricare le richieste. Controlla la connessione e ricarica la pagina.'); }
}

/* ---------- una richiesta */
function dettaglio(r) {
  aperta = r; const c = dove(r), lk = indirizzo(r.link), m = 'Ciao ' + r.nome.split(/\s+/)[0] + ', ho guardato il tuo progetto. ';
  em.className = 'rp-em';
  em.innerHTML = '<div><button type="button" class="rp-ln" id="bk">Tutte le richieste</button></div><div class="rp-dt"><div><h2>' + esc(r.nome) + '</h2><p>' + quando(r) + '</p></div><div><p class="or">' + esc(r.testo) + '</p></div>' +
    (lk ? '<div><p>Link del modello da modificare</p><a class="lk" href="' + esc(lk) + '" target="_blank" rel="noopener noreferrer nofollow">' + esc(lk) + '</a></div>' : '') +
    (r.nfoto ? '<div class="ft" id="ft"><p>Carico le immagini…</p></div>' : '') +
    '<div class="rp-ac">' + (!c ? '<p>Il cliente non ha lasciato un recapito.</p>' : c.t === 'tel' ? '<a class="btn" href="tel:' + esc(c.n) + '">Chiama</a><span>' + esc(c.v) + '</span>' : '<a class="btn" href="mailto:' + encodeURIComponent(c.v).replace('%40', '@') + '?subject=' + encodeURIComponent('Il tuo progetto, Emme Modeling') + '&body=' + encodeURIComponent(m) + '">Rispondi via email</a><span>' + esc(c.v) + '</span>') + '</div>' +
    '<div class="rp-ac"><div class="rp-st" role="group" aria-label="Stato">' + STATI.map(x => '<button type="button" data-s="' + x + '" aria-pressed="' + (r.stato === x) + '">' + x + '</button>').join('') + '</div><button type="button" class="rp-ln" id="el">Elimina</button></div>' +
    '<div class="rp-ac"><button type="button" class="btn" id="pa">Porta nell’app</button><span id="pn" role="status">Per Clienti e commissioni</span></div><p class="rp-e" id="de" role="alert" style="padding:0 20px 18px" hidden>Non sono riuscito a salvare. Controlla la connessione e riprova.</p></div>';
  const errore = v => { $('de').hidden = !v; };
  $('bk').onclick = elenco;
  em.querySelectorAll('[data-s]').forEach(b => { b.onclick = async () => {
    errore(false);
    try { await F.updateDoc(r.rif, { stato: b.dataset.s }); r.stato = b.dataset.s; if (aperta === r) em.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    catch (e) { if (aperta === r) errore(true); }
  }; });
  $('pa').onclick = async e => {
    const b = e.target, dillo = t => { if (aperta === r) $('pn').textContent = t; }; b.disabled = true; dillo('Preparo la richiesta…');
    try { await scarica(r); dillo('Scaricata. Ora apri Clienti e commissioni e tocca “Importa richiesta”.'); }
    catch (x) { dillo('Non sono riuscito a prepararla. Controlla la connessione e riprova.'); }
    b.disabled = false;
  };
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
async function caricaFoto(r) {
  if (!r.foto) r.foto = (await F.getDocs(F.collection(r.rif, 'foto'))).docs.map(d => url(d.data().img));
  return r.foto;
}
/* Un solo file con testo, recapito, link e foto: lo legge "Importa richiesta" nell'app Clienti e commissioni.
   L'app sta su claude.ai e non può collegarsi a Firebase, per questo si passa da un file. */
const base64 = b => new Promise((ok, no) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = no; l.readAsDataURL(b); });
async function scarica(r) {
  const c = dove(r), foto = [], d = r.data && r.data.toDate ? r.data.toDate() : new Date(), z = n => String(n).padStart(2, '0');
  if (r.nfoto) for (const u of await caricaFoto(r)) foto.push(await base64(await (await fetch(u)).blob()));
  if (foto.length < r.nfoto) { r.foto = null; throw new Error('foto'); }
  const o = { tipo: 'emme-richiesta', v: 1, id: r.id, nome: r.nome, testo: r.testo, contatto: r.contatto || '', telefono: c && c.t === 'tel' ? c.v : '', email: c && c.t === 'email' ? c.v : '',
    link: indirizzo(r.link), data: d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()), foto };
  const a = document.createElement('a'), h = URL.createObjectURL(new Blob([JSON.stringify(o)], { type: 'application/json' }));
  a.href = h; a.download = 'richiesta-' + (r.nome.normalize('NFD').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'cliente') + '-' + o.data + '.json';
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(h), 60000);
}
async function foto(r) {
  try {
    await caricaFoto(r);
    if (aperta !== r) return;
    $('ft').innerHTML = r.foto.map((u, i) => '<button type="button" data-f="' + i + '" aria-label="Ingrandisci immagine ' + (i + 1) + '"><img src="' + u + '" alt=""></button>').join('');
    $('ft').querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { gr.querySelector('img').src = r.foto[+b.dataset.f]; gr.showModal(); }; });
  } catch (e) { if (aperta === r) $('ft').innerHTML = '<p>Non riesco a caricare le immagini. Riprova tra poco.</p>'; }
}
gr.onclick = () => gr.close();

/* ---------- Emme Friends: una sola password, uguale per tutti i clienti */
async function friends() {
  avviso('Caricamento…'); let vecchi;
  try { vecchi = (await F.getDocs(F.collection(db, 'accessi'))).docs; }
  catch (e) { return avviso('Non riesco a caricare la password. Controlla la connessione e ricarica la pagina.'); }
  vedi(vecchi, '');
}
function vedi(vecchi, ok) {
  const ora = vecchi.length ? vecchi[0].data().password : ''; aperta = null; em.className = 'rp-em';
  em.innerHTML = '<div class="rp-hd"><button type="button" class="rp-ln" id="bk">Tutte le richieste</button></div>' +
    '<form class="rp-lg rp-c fine" id="fp" novalidate><label for="np">Password di Emme Friends</label><input type="text" id="np" maxlength="40" autocomplete="off" autocapitalize="none" spellcheck="false" value="' + esc(ora) + '">' +
    '<p class="rp-n">' + (ora ? 'È la password che dai ai tuoi clienti. Se la cambi, quella vecchia smette subito di funzionare.' : 'Scegli la password da dare ai tuoi clienti. Finché non la salvi non entra nessuno.') + '</p>' +
    '<p class="rp-e" id="fe" role="alert" hidden></p><button class="btn" type="submit">Salva</button><p class="rp-n" role="status">' + esc(ok) + '</p></form>';
  $('bk').onclick = elenco;
  $('fp').onsubmit = async e => {
    e.preventDefault(); const p = $('np').value.trim(), dillo = t => { $('fe').textContent = t; $('fe').hidden = !t; }, b = e.target.querySelector('.btn');
    if (p.length < 5) { dillo('Usa almeno 5 caratteri.'); $('np').focus(); return; }
    dillo(''); b.disabled = true;
    try {
      const id = await codice(p), w = F.writeBatch(db); vecchi.forEach(d => { if (d.id !== id) w.delete(d.ref); });
      w.set(F.doc(db, 'accessi', id), { password: p }); await w.commit();
      vedi((await F.getDocs(F.collection(db, 'accessi'))).docs, 'Salvata.');
    } catch (x) { b.disabled = false; dillo('Non sono riuscito a salvare. Controlla la connessione e riprova.'); }
  };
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
