/* Emme Modeling – base minimal house originale generata dal browser (Web Audio).
   Nessun file audio esterno: niente diritti d'autore.
   Prova a partire all'apertura; se il browser lo blocca, parte al primo tocco, clic o tasto. */
(function () {
  var btn = document.getElementById('music');
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) { if (btn) btn.hidden = true; return; }

  var BPM = 124, SPB = 60 / BPM, S16 = SPB / 4;
  var ctx = null, master, comp, noiseBuf, delay, verbIn, timer = null, next = 0, step = 0, playing = false;
  var N = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  // Minimal: sub basso su una sola nota, piccoli "blip" con eco, percussioni secche
  var ROOT = [33, 33, 33, 31];                       // La – La – La – Sol (sub)
  var BPAT = [0,0,1,0, 0,0,1,0, 0,0,1,1, 0,0,1,0];   // basso in levare
  var BLIP = [[0, 69], [3, 76], [6, 72], [10, 74]];  // motivo minimale (passo, nota)
  var BLIP2 = [[0, 69], [3, 72], [7, 79], [11, 76]];

  function init() {
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.12;
    master = ctx.createGain(); master.gain.value = 0;
    comp.connect(master); master.connect(ctx.destination);
    // eco a tempo (croma puntata) per i blip
    delay = ctx.createDelay(1); delay.delayTime.value = SPB * 0.75;
    var fb = ctx.createGain(); fb.gain.value = 0.42;
    var dl = ctx.createBiquadFilter(); dl.type = 'bandpass'; dl.frequency.value = 1400; dl.Q.value = 0.7;
    delay.connect(dl); dl.connect(fb); fb.connect(delay); dl.connect(comp);
    verbIn = delay;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(g, t, a, peak, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + rel);
  }
  function kick(t) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.07);
    env(g, t, 0.002, 1, 0.26);
    o.connect(g); g.connect(comp); o.start(t); o.stop(t + 0.32);
    noise(t, 'highpass', 4000, 0.7, 0.12, 0.006);    // click d'attacco
  }
  function noise(t, type, freq, q, peak, rel) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.001, peak, rel);
    s.connect(f); f.connect(g); g.connect(comp); s.start(t, Math.random() * 0.5); s.stop(t + rel + 0.05);
  }
  function rim(t, peak) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 1700;
    f.type = 'bandpass'; f.frequency.value = 2200; f.Q.value = 6;
    env(g, t, 0.001, peak, 0.035);
    o.connect(f); f.connect(g); g.connect(comp); o.start(t); o.stop(t + 0.06);
  }
  function bass(t, m) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.value = N(m);
    o2.type = 'triangle'; o2.frequency.value = N(m + 12);
    var g2 = ctx.createGain(); g2.gain.value = 0.25;
    f.type = 'lowpass'; f.frequency.value = 380;
    env(g, t, 0.004, 0.55, 0.16);
    o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(comp);
    o.start(t); o2.start(t); o.stop(t + 0.22); o2.stop(t + 0.22);
  }
  function blip(t, m, cutoff) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = N(m);
    f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 4;
    env(g, t, 0.003, 0.09, 0.12);
    w.gain.value = 0.7;
    o.connect(f); f.connect(g); g.connect(comp); g.connect(w); w.connect(verbIn);
    o.start(t); o.stop(t + 0.18);
  }
  function drone(t, len) {
    var f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.018, t + len * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    f.connect(g); g.connect(comp);
    [57, 64].forEach(function (m) {
      var o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = N(m);
      o.connect(f); o.start(t); o.stop(t + len + 0.05);
    });
  }
  function schedule(t, s) {
    var bar = Math.floor(s / 16) % 4, i = s % 16, section = Math.floor(s / 64) % 4;
    if (i % 4 === 0) kick(t);
    if (i % 4 === 2) noise(t, 'highpass', 8500, 0.8, 0.11, 0.03);                 // hat chiuso in levare
    if (section > 1 && i % 2 === 1) noise(t, 'highpass', 11000, 0.8, 0.025, 0.015); // ghost hat
    if (section > 0 && (i === 7 || i === 13)) rim(t, 0.07);                        // rim secco
    if (BPAT[i]) bass(t, ROOT[bar]);
    if (section > 0 || bar > 1) {
      var pat = (bar % 2) ? BLIP2 : BLIP;
      pat.forEach(function (p) { if (p[0] === i) blip(t, p[1], 1200 + 900 * Math.sin(s / 64)); });
    }
    if (s % 64 === 0) drone(t, SPB * 16);                                         // tappeto quasi impercettibile
  }
  function tick() {
    while (next < ctx.currentTime + 0.12) { schedule(next, step); next += S16; step++; }
  }
  function start() {
    if (!ctx) init();
    clearInterval(timer);
    ctx.resume();
    next = ctx.currentTime + 0.08; step = 0;
    timer = setInterval(tick, 25);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.55, ctx.currentTime + 1.5);
    playing = true; ui();
  }
  function stop() {
    playing = false; ui();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    setTimeout(function () { if (!playing) { clearInterval(timer); ctx.suspend(); } }, 700);
  }
  function ui() {
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.classList.toggle('on', playing);
    btn.querySelector('.ml').textContent = playing ? 'Musica on' : 'Musica';
  }
  // La musica riparte a ogni apertura della pagina (la scelta "spento" vale solo finché resti sulla pagina)
  var userOff = false;
  try { sessionStorage.removeItem('emme-music'); } catch (e) {}
  function muted() { return userOff; }
  function remember(v) { userOff = (v === 'off'); }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    unlockTag();
    if (playing) { stop(); remember('off'); } else { start(); remember('on'); }
  });

  // iPhone: suona anche con l'interruttore silenzioso (Safari 17+)
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
  // iPhone più vecchi: un <audio> muto avviato durante il tocco sblocca l'audio
  var SILENT = 'data:audio/mp4;base64,AAAAHGZ0eXBNNEEgAAACAE00QSBpc29taXNvMgAAAAhmcmVlAAAAGm1kYXQhEAUgpBv/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==';
  function unlockTag() {
    try { var a = new Audio(SILENT); a.setAttribute('playsinline', ''); var pr = a.play(); if (pr && pr.catch) pr.catch(function () {}); } catch (e) {}
  }

  // Avvio all'accesso: i browser bloccano l'audio finché l'utente non tocca la pagina.
  // Su iPhone vale solo un tocco "completo" (touchend/click), quindi riproviamo a ogni
  // tocco finché l'audio non è davvero partito.
  var GESTURES = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
  function onGesture(e) {
    if (e && btn.contains(e.target)) { unbind(); return; }
    if (muted()) { unbind(); return; }
    if (!ctx) init();
    unlockTag();
    var r = ctx.resume();
    if (!playing) start();
    var check = function () { if (ctx.state === 'running') unbind(); };
    if (r && r.then) r.then(check, function () {}); else check();
  }
  function bind() { GESTURES.forEach(function (g) { document.addEventListener(g, onGesture, true); }); }
  function unbind() { GESTURES.forEach(function (g) { document.removeEventListener(g, onGesture, true); }); }

  if (!muted()) {
    try { init(); } catch (e) {}
    if (ctx && ctx.state === 'running') start();
    else {
      bind();
      // Alcuni browser desktop permettono l'avvio: proviamo comunque
      if (ctx) ctx.resume().then(function () { if (ctx.state === 'running' && !playing) { start(); unbind(); } }, function () {});
    }
  }
  if (ctx) ctx.onstatechange = function () { if (ctx.state !== 'running' && playing && !document.hidden) { playing = false; ui(); } };
})();
