// Emme Friends (/friends): invia nome, descrizione e foto a Firestore.
// Le richieste si leggono solo in /richieste (vedi firestore.rules).
import cfg, { ADMIN_EMAIL, RECAPTCHA_KEY } from './firebase-config.js';
import { esc, recapito, dove, indirizzo, CDN } from './richieste-comune.js?v=202612301330';

(function () {
  var $ = function (i) { return document.getElementById(i); }, MAXF = 8, MAXB = 700000;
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
    var d = { nome: r.nome, testo: r.testo, contatto: '', nfoto: r.foto.length, stato: 'Nuova', data: F.serverTimestamp() };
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
    }, function () {
      finito = true; invio = false; corrente = null; mostra();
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
  /* Monitor sull'invito: stesso disegno e stesse animazioni della home (js/main.js) */
  (function () {
    var sv = document.querySelector('.mon'); if (!sv) return;
    var G = Math.PI * 2, pezzo = [], righe = [], fori = [], i, vivo = true, t0 = performance.now();
    function cerchio(r, z, x, y, n) { for (var o = [], q = 0; q <= n; q++) o.push([(x || 0) + r * Math.cos(q / n * G), (y || 0) + r * Math.sin(q / n * G), z]); return o; }
    [[1, 0], [1, .22], [.56, .22], [.56, .75], [.3, .75], [.3, 0]].forEach(function (a) { pezzo.push(cerchio(a[0], a[1], 0, 0, 30)); });
    for (i = 0; i < 4; i++) {
      var c = Math.cos(i * G / 4), s = Math.sin(i * G / 4), b = i * G / 4 + .785;
      righe.push([[c, s, 0], [c, s, .22]], [[.56 * c, .56 * s, .22], [.56 * c, .56 * s, .75]]);
      fori.push([Math.cos(b) * .78, Math.sin(b) * .78]); pezzo.push(cerchio(.08, .22, fori[i][0], fori[i][1], 12));
    }
    function linea(o, pr) { return 'M' + o.map(pr).join('L'); }
    function tutto(pr) { return pezzo.concat(righe).map(function (o) { return linea(o, pr); }).join(''); }
    // Monitor verticale: il pezzo ruota
    function ruota(t) {
      var ct = Math.cos(-1.1), st = Math.sin(-1.1);
      $('cadm').setAttribute('d', tutto(function (p) {
        var y = p[1] * ct - (p[2] - .37) * st, z = p[1] * st + (p[2] - .37) * ct;
        return (76 + (p[0] * Math.cos(t) + z * Math.sin(t)) * 40).toFixed(1) + ' ' + (82 + (y + .25 * (z * Math.cos(t) - p[0] * Math.sin(t))) * 40).toFixed(1);
      }));
    }
    // Monitor orizzontale: le viti escono e rientrano
    function viti(e) {
      function pr(p) { var x = p[0] * Math.cos(.55) - p[1] * Math.sin(.55), y = p[0] * Math.sin(.55) + p[1] * Math.cos(.55); return (267 + x * 46).toFixed(1) + ' ' + (112 + (y * Math.cos(1.05) - (p[2] - .35) * Math.sin(1.05)) * 46).toFixed(1); }
      var d = tutto(pr), su = .34 + e * .55;
      fori.forEach(function (h) {
        var x = h[0], y = h[1];
        [[.13, su + .3, su + .38], [.07, su, su + .3]].forEach(function (v) {
          d += linea(cerchio(v[0], v[1], x, y, 12), pr) + linea(cerchio(v[0], v[2], x, y, 12), pr);
          [-v[0], v[0]].forEach(function (l) { d += linea([[x + l, y, v[1]], [x + l, y, v[2]]], pr); });
        });
        if (e > .05) d += linea([[x, y, .22], [x, y, su]], pr);
      });
      $('cadx').setAttribute('d', d);
    }
    ruota(.6); viti(1); if (calmo) return;
    function giro(n) {
      if (!vivo) return;
      var k = Math.max(0, n - t0) / 7000 % 1, e = k < .4 ? k / .4 : k < .6 ? 1 : k < .95 ? 1 - (k - .6) / .35 : 0;
      ruota((n - t0) / 2600); viti(e * e * (3 - 2 * e)); requestAnimationFrame(giro);
    }
    requestAnimationFrame(giro);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) {
      var v = e[e.length - 1].isIntersecting; sv.classList.toggle('off', !v);
      if (v && !vivo) { vivo = true; requestAnimationFrame(giro); } else vivo = v;
    }).observe(sv);
  })();
  if (document.fonts) document.fonts.ready.then(alto);
})();
