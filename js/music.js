/* Emme Modeling – base deep house originale generata dal browser (Web Audio).
   Nessun file audio esterno: niente diritti d'autore.
   Prova a partire all'apertura; se il browser lo blocca, parte al primo tocco, clic o tasto. */
(function () {
  var btn = document.getElementById('music');
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!btn || !AC) { if (btn) btn.hidden = true; return; }

  var BPM = 122, SPB = 60 / BPM, S16 = SPB / 4;
  var ctx = null, master, comp, noiseBuf, delay, verbIn, timer = null, next = 0, step = 0, playing = false;
  // Am9 – Fmaj9 – Dm9 – Em7 (frequenze delle note)
  var N = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
  var CH = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [50, 53, 57, 60, 64], [52, 55, 59, 62, 66]];
  var BASS = [45, 41, 38, 40];
  var BPAT = [1,0,0,1, 0,0,1,0, 0,0,1,0, 0,1,0,0]; // linea di basso sincopata
  var STAB = [0,0,1,0, 0,0,0,1, 0,0,1,0, 0,0,0,0]; // accordi "stab" in levare

  function init() {
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = 0;
    comp.connect(master); master.connect(ctx.destination);
    // eco a tempo per gli accordi
    delay = ctx.createDelay(1); delay.delayTime.value = SPB * 0.75;
    var fb = ctx.createGain(); fb.gain.value = 0.32;
    var dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 1800;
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
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    env(g, t, 0.003, 0.95, 0.38);
    o.connect(g); g.connect(comp); o.start(t); o.stop(t + 0.45);
  }
  function noise(t, type, freq, q, peak, rel) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    env(g, t, 0.002, peak, rel);
    s.connect(f); f.connect(g); g.connect(comp); s.start(t); s.stop(t + rel + 0.05);
  }
  function bass(t, m) {
    var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = N(m);
    f.type = 'lowpass'; f.frequency.setValueAtTime(520, t); f.frequency.exponentialRampToValueAtTime(160, t + 0.22); f.Q.value = 6;
    env(g, t, 0.005, 0.32, 0.26);
    o.connect(f); f.connect(g); g.connect(comp); o.start(t); o.stop(t + 0.32);
  }
  function chord(t, notes, peak, rel, cutoff, wet) {
    var f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 2;
    env(g, t, 0.01, peak, rel);
    f.connect(g); g.connect(comp);
    if (wet) { var w = ctx.createGain(); w.gain.value = wet; g.connect(w); w.connect(verbIn); }
    notes.forEach(function (m) {
      [-6, 6].forEach(function (det) {
        var o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = N(m); o.detune.value = det;
        o.connect(f); o.start(t); o.stop(t + rel + 0.1);
      });
    });
  }
  function schedule(t, s) {
    var bar = Math.floor(s / 16) % 4, i = s % 16, ch = CH[bar], section = Math.floor(s / 64) % 4;
    if (i % 4 === 0) kick(t);
    if (i === 4 || i === 12) noise(t, 'bandpass', 1400, 1.2, 0.35, 0.16);           // clap
    if (i % 4 === 2) noise(t, 'highpass', 7000, 0.7, 0.16, section ? 0.14 : 0.05);  // hat aperto in levare
    if (section > 0 && i % 2 === 1) noise(t, 'highpass', 9500, 0.7, 0.05, 0.025);   // shaker
    if (BPAT[i]) bass(t, BASS[bar] + (i === 10 && bar % 2 ? 12 : 0));
    if (STAB[i]) chord(t, ch.slice(0, 4), 0.07, 0.28, 1500 + 700 * Math.sin(s / 40), 0.5);
    if (i === 0) chord(t, ch, 0.025, SPB * 4, 700, 0);                               // pad di sottofondo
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
