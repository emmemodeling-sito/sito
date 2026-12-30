// Emme Friends (/friends): dopo la password, invia nome, descrizione e foto a Firestore.
// Le richieste si leggono solo in /richieste (vedi firestore.rules).
import cfg, { ADMIN_EMAIL, RECAPTCHA_KEY } from './firebase-config.js';
import { esc, recapito, dove, codice, indirizzo, CDN } from './richieste-comune.js?v=202612301200';

(function () {
  var $ = function (i) { return document.getElementById(i); }, MAXF = 8, MAXB = 700000;
  var accesso = ''; // codice ricavato dalla password
  var foto = [], corrente = null, invio = false;
  var calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Firebase si carica solo quando il cliente inizia a scrivere */
  var pronto = null;
  function carica() {
    if (pronto) return pronto;
    pronto = (async function () {
      if (!cfg.apiKey) throw new Error('firebase-config.js è vuoto');
      var m = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-firestore-lite.js'), RECAPTCHA_KEY && import(CDN + 'firebase-app-check.js')]);
      var app = m[0].initializeApp(cfg);
      if (RECAPTCHA_KEY) m[2].initializeAppCheck(app, { provider: new m[2].ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true });
      return { F: m[1], db: m[1].getFirestore(app) };
    })();
    pronto.catch(function () { pronto = null; });
    return pronto;
  }
  function entro(p, ms) { return Promise.race([p, new Promise(function (_, no) { setTimeout(function () { no(new Error('tempo scaduto')); }, ms); })]); }
  async function byte(F, blob) { return F.Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())); }
  function miniatura(url) {
    return new Promise(function (ok) {
      var i = new Image(); i.onerror = function () { ok(null); };
      i.onload = function () { var n = 136, l = Math.min(i.naturalWidth, i.naturalHeight), c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(i, (i.naturalWidth - l) / 2, (i.naturalHeight - l) / 2, l, l, 0, 0, n, n); c.toBlob(ok, 'image/jpeg', .7); };
      i.src = url;
    });
  }

  /* Testo e foto partono insieme: o arriva tutto o niente.
     Se la connessione cade a metà, si riprova con lo stesso codice per non creare doppioni. */
  var sospeso = null;
  async function spedisci(r) {
    var x = await entro(carica(), 30000), F = x.F;
    var chiave = JSON.stringify([r.nome, r.testo, r.link, r.foto.map(function (f) { return f.url; })]);
    var ripeto = !!sospeso && sospeso.chiave === chiave;
    var rif = ripeto ? sospeso.rif : F.doc(F.collection(x.db, 'richieste')), b = F.writeBatch(x.db);
    var d = { nome: r.nome, testo: r.testo, contatto: '', nfoto: r.foto.length, stato: 'Nuova', data: F.serverTimestamp(), accesso: accesso };
    if (r.link) d.link = r.link;
    var m = r.foto.length ? await miniatura(r.foto[0].url) : null; if (m) d.mini = await byte(F, m);
    b.set(rif, d);
    for (var i = 0; i < r.foto.length; i++) b.set(F.doc(rif, 'foto', String(i)), { img: await byte(F, r.foto[i].blob) });
    try { await entro(b.commit(), 120000); }
    catch (e) {
      // Il codice esiste già: il tentativo precedente era arrivato, mancava solo la risposta.
      if (!(ripeto && e.code === 'permission-denied')) { sospeso = e.code === 'permission-denied' ? null : { chiave: chiave, rif: rif }; throw e; }
    }
    sospeso = null; r.rif = rif; avvisa();
  }
  async function aggiungiContatto(r, v) { var x = await carica(); await entro(x.F.updateDoc(r.rif, { contatto: v }), 30000); }

  /* Email di avviso a Maico: senza i dati del cliente, che restano nella pagina privata */
  function avvisa() {
    fetch('https://formsubmit.co/ajax/' + ADMIN_EMAIL, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: 'Hai una nuova richiesta dal sito', _captcha: 'false', Messaggio: 'Un cliente ti ha raccontato il suo progetto. Leggilo qui: https://www.emmemodeling.com/richieste' }) }).catch(function () {});
  }

  /* Foto: rimpicciolite qui, senza dati nascosti come la posizione */
  function riduci(file) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), i = new Image();
      i.onload = function () {
        var k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), x;
        c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
        x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        // Firestore accetta file piccoli: se serve si abbassa la qualità, poi la misura.
        (function prova(q) {
          c.toBlob(function (b) {
            if (!b) return no();
            if (b.size <= MAXB) return ok({ blob: b, url: URL.createObjectURL(b) });
            if (q > .5) return prova(q - .15);
            var d = document.createElement('canvas'); d.width = Math.round(c.width * .75); d.height = Math.round(c.height * .75);
            d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); c = d; prova(.8);
          }, 'image/jpeg', q);
        })(.8);
      };
      i.onerror = function () { URL.revokeObjectURL(u); no(); };
      i.src = u;
    });
  }
  function err(n, t) { var e = $('e' + n); if (typeof t === 'string') e.textContent = t; e.hidden = !t; $('c' + n).classList.toggle('ko', !!t); }
  async function aggiungi(files) {
    carica(); files = Array.prototype.slice.call(files); if (!files.length || invio) return;
    err(3, ''); var male = 0, troppe = foto.length + files.length > MAXF;
    for (var f of files) { if (foto.length >= MAXF) break; try { if (!/^image\//.test(f.type)) throw 0; var r = await riduci(f); if (foto.length < MAXF) { foto.push(r); griglia(); } } catch (e) { male++; } }
    if (male) err(3, (male === 1 ? 'Un file non si può aprire' : male + ' file non si possono aprire') + '. Usa immagini JPG, PNG o WebP.'); else if (troppe) err(3, 'Puoi allegare al massimo ' + MAXF + ' immagini: ho tenuto le prime.');
  }
  function griglia() {
    var g = $('g'); g.querySelectorAll('figure').forEach(function (x) { if (!foto.some(function (f) { return f.fig === x; })) x.remove(); });
    foto.forEach(function (f) {
      if (f.fig) return;
      var x = f.fig = document.createElement('figure'); x.innerHTML = '<img src="' + f.url + '" alt="Immagine allegata"><button type="button" aria-label="Togli immagine"><span>×</span></button>';
      x.querySelector('button').onclick = function () { foto.splice(foto.indexOf(f), 1); err(3, ''); griglia(); $('fi').focus(); };
      g.insertBefore(x, $('dz'));
    });
    var n = foto.length; g.classList.toggle('con', n > 0); $('dz').hidden = n >= MAXF; $('dt').textContent = n ? 'Aggiungi' : 'Aggiungi foto o disegni'; $('cn').textContent = n ? n + ' di ' + MAXF : 'facoltative'; passi();
  }
  function passi() { $('c1').classList.toggle('pieno', !!$('no').value.trim()); $('c2').classList.toggle('pieno', $('de').value.trim().length > 9); $('c4').classList.toggle('pieno', !!indirizzo($('lk').value)); $('c3').classList.toggle('pieno', foto.length > 0); }
  $('fi').onchange = function () { aggiungi(this.files); this.value = ''; };
  ['dragover', 'dragenter'].forEach(function (e) { $('f').addEventListener(e, function (v) { v.preventDefault(); $('dz').classList.add('drag'); }); });
  ['dragleave', 'drop'].forEach(function (e) { $('f').addEventListener(e, function (v) { v.preventDefault(); if (e === 'drop' || !$('f').contains(v.relatedTarget)) $('dz').classList.remove('drag'); }); });
  $('f').addEventListener('drop', function (e) { aggiungi(e.dataTransfer.files); });
  $('de').addEventListener('paste', function (e) { var f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); aggiungi(f); } });

  /* Bozza: se il cliente chiude per sbaglio, ritrova il testo */
  function bozza() { try { localStorage.setItem('emme-bozza', JSON.stringify([$('no').value, $('de').value, $('lk').value])); } catch (e) {} }
  function alto() { var t = $('de'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
  $('no').oninput = function () { carica(); err(1, false); passi(); bozza(); };
  $('de').oninput = function () { carica(); err(2, false); passi(); alto(); bozza(); };

  $('lk').oninput = function () { carica(); err(4, false); passi(); bozza(); };

  /* Invio: un cubo viene stampato a strati, come il logo in home */
  var STR = 15;
  function cubo() {
    var p = function (x, y, z) { return (100 + (x - y) * 62).toFixed(1) + ',' + (118 + (x + y) * 31 - z * 72).toFixed(1); }, h = '';
    h += '<path class="gh" d="M' + p(0, 1, 0) + 'L' + p(1, 1, 0) + 'L' + p(1, 0, 0) + 'L' + p(1, 0, 1) + 'L' + p(0, 0, 1) + 'L' + p(0, 1, 1) + 'ZM' + p(0, 1, 1) + 'L' + p(1, 1, 1) + 'L' + p(1, 0, 1) + 'M' + p(1, 1, 1) + 'L' + p(1, 1, 0) + '"/>';
    for (var i = 0; i < STR; i++) { var z = i / (STR - 1); h += '<path class="st" visibility="hidden" d="M' + p(0, 1, z) + 'L' + p(1, 1, z) + 'L' + p(1, 0, z) + (i === STR - 1 ? 'L' + p(0, 0, z) + 'Z' : '') + '"/>'; }
    return '<svg viewBox="0 0 200 200" aria-hidden="true">' + h + '</svg>';
  }
  function stampa(q) { $('ok').querySelectorAll('.st').forEach(function (x, i) { x.setAttribute('visibility', i < q * STR ? 'visible' : 'hidden'); }); }
  $('f').onsubmit = function (e) {
    e.preventDefault(); if (invio) return;
    var no = $('no').value.trim(), de = $('de').value.trim(), lk = $('lk').value.trim(), b1 = !no, b2 = de.length < 10, b4 = !!lk && !indirizzo(lk);
    err(1, b1); err(2, b2); err(4, b4); if (b1 || b2 || b4) { $(b1 ? 'no' : b2 ? 'de' : 'lk').focus(); return; }
    invio = true; err0('');
    corrente = { nome: no, testo: de, link: indirizzo(lk), contatto: '', foto: foto.slice() };
    $('ok').innerHTML = cubo() + '<div id="tk" aria-live="polite"><h2>Invio in corso…</h2></div>'; mostra(); su();
    var t0 = performance.now(), finito = false;
    // Il cubo sale mentre i dati partono e si completa solo quando sono arrivati davvero.
    (function giro() { if (finito) return; stampa(.9 * (1 - Math.exp(-(performance.now() - t0) / 1300))); setTimeout(giro, 60); })();
    Promise.all([spedisci(corrente), new Promise(function (ok) { setTimeout(ok, calmo ? 0 : 1500); })]).then(function () {
      finito = true; stampa(1); invio = false; foto.forEach(function (f) { URL.revokeObjectURL(f.url); });
      $('no').value = $('de').value = $('lk').value = ''; foto = []; bozza(); griglia(); alto(); fatto();
    }, function (x) {
      finito = true; invio = false; corrente = null; mostra();
      if (x && x.code === 'permission-denied') return entra('La password è cambiata. Chiedi a Maico quella nuova: quello che hai scritto resta qui.');
      err0('Non sono riuscito a ricevere il messaggio. Controlla la connessione e premi di nuovo Invia: quello che hai scritto è ancora qui.'); $('e0').scrollIntoView({ block: 'center' });
    });
  };
  function fatto() {
    var r = corrente, c = dove(r);
    $('tk').innerHTML = '<h2 tabindex="-1">Grazie ' + esc(r.nome.split(/\s+/)[0]) + ', ho ricevuto tutto</h2>' +
      (c ? '<p>Analizzo il tuo progetto nelle prossime ore e ti rispondo a ' + esc(c.v) + '.</p><p>A presto,<br>Maico</p><button type="button" class="rp-ln" id="nu">Invia un’altra richiesta</button>' :
        '<p>Analizzo il tuo progetto nelle prossime ore.</p><form class="rp-c fine" id="cf" novalidate><label for="ct">Dove ti rispondo?</label><input type="text" id="ct" maxlength="120" placeholder="Numero o email" autocomplete="email"><p class="rp-e" id="ce" role="alert" hidden>Controlla: serve un numero di telefono o un’email.</p><button class="btn" type="submit">Ok</button></form>');
    if ($('nu')) $('nu').onclick = function () { corrente = null; mostra(); su(); };
    if ($('cf')) {
      $('ct').oninput = function () { $('ce').hidden = true; $('cf').classList.remove('ko'); };
      $('cf').onsubmit = function (e) { e.preventDefault(); if (invio) return; var v = $('ct').value.trim(); if (!recapito(v)) { $('ce').textContent = 'Controlla: serve un numero di telefono o un’email.'; $('ce').hidden = false; $('cf').classList.add('ko'); $('ct').focus(); return; }
        invio = true; var bt = $('cf').querySelector('button'); bt.disabled = true;
        aggiungiContatto(r, v).then(function () { invio = false; r.contatto = v; fatto(); }, function () { invio = false; bt.disabled = false; $('ce').textContent = 'Non sono riuscito a salvarlo. Controlla la connessione e riprova.'; $('ce').hidden = false; });
      };
    }
    $('tk').querySelector('h2').focus({ preventScroll: true });
  }

  function su() { scrollTo({ top: Math.min(scrollY, Math.max(0, $('app').getBoundingClientRect().top + scrollY - 60)) }); }
  function err0(t) { $('e0').textContent = t; $('e0').hidden = !t; }
  function mostra() { $('app').classList.toggle('inv', !!corrente); $('f').hidden = !!corrente; $('ok').hidden = !corrente; }

  try { var b = JSON.parse(localStorage.getItem('emme-bozza')); if (Array.isArray(b)) { $('no').value = b[0] || ''; $('de').value = b[1] || ''; $('lk').value = b[2] || ''; } } catch (e) {}
  passi(); alto();

  /* Ingresso con la password, ricordata su questo dispositivo finché Maico non la cambia */
  function ricorda(v) { try { v ? localStorage.setItem('emme-friends', v) : localStorage.removeItem('emme-friends'); } catch (e) {} }
  function entra(t) {
    accesso = ''; ricorda(''); $('f').hidden = $('ld').hidden = true; $('en').hidden = false; $('h1').textContent = 'Emme Friends';
    $('en').innerHTML = '<form class="rp-lg rp-c fine" id="ef" novalidate><label for="pw">Password</label><input type="password" id="pw" maxlength="60" autocomplete="current-password" autocapitalize="none"><p class="rp-e" id="ee" role="alert" hidden></p><button class="btn" type="submit">Entra</button></form>';
    var dillo = function (x) { $('ee').textContent = x || ''; $('ee').hidden = !x; }; dillo(t);
    $('ef').onsubmit = async function (e) {
      e.preventDefault(); var p = $('pw').value.trim(), b = $('ef').querySelector('.btn');
      if (!p) { dillo('Scrivi la password.'); $('pw').focus(); return; }
      dillo(''); b.disabled = true;
      try { await apri(await codice(p)); }
      catch (x) { b.disabled = false; dillo(x && x.code === 'permission-denied' ? 'Password non corretta.' : 'Non riesco a collegarmi. Controlla la connessione e riprova.'); }
    };
  }
  async function apri(c) {
    var x = await entro(carica(), 30000), s = await entro(x.F.getDoc(x.F.doc(x.db, 'accessi', c)), 30000);
    if (!s.exists()) throw { code: 'permission-denied' };
    accesso = c; ricorda(c); $('h1').textContent = 'Raccontaci il tuo progetto';
    $('ld').hidden = $('f').hidden = false; $('en').hidden = true; passi(); alto();
  }
  var salvato = ''; try { salvato = localStorage.getItem('emme-friends') || ''; } catch (e) {}
  if (!/^[0-9a-f]{32}$/.test(salvato)) entra();
  else apri(salvato).catch(function (x) { entra(x && x.code === 'permission-denied' ? 'La password è cambiata. Chiedi a Maico quella nuova.' : 'Non riesco a collegarmi. Controlla la connessione e riprova.'); });
  if (document.fonts) document.fonts.ready.then(alto);
})();
