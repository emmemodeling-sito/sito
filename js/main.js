(function () {
  // Anno nel footer
  var y = document.getElementById('y');
  if (y) y.textContent = new Date().getFullYear();

  // Comparsa morbida delle sezioni
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var o = new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (x.isIntersecting) { x.target.classList.add('on'); o.unobserve(x.target); }
      });
    }, { threshold: 0, rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('section .w, .pr').forEach(function (el) { el.classList.add('rv'); o.observe(el); });
  }

  // Lightbox immagini progetti
  var lb = document.getElementById('lb'), last = null;
  function close() { lb.classList.remove('on'); lb.innerHTML = ''; if (last) last.focus(); }
  lb.addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb.classList.contains('on')) close(); });
  document.querySelectorAll('.im button').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.querySelector('img'), n = document.createElement('img');
      last = b; n.src = i.src; n.alt = i.alt;
      lb.innerHTML = ''; lb.appendChild(n); lb.classList.add('on'); lb.tabIndex = -1; lb.focus();
    });
  });
})();

/* ===== Animazioni a tema 3D ===== */
(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Sicurezza: il logo resta comunque visibile dopo l'animazione
  var pr = document.querySelector('.print');
  if (pr) setTimeout(function () { pr.classList.add('done'); }, reduce ? 0 : 2700);

  // Testo "digitato" sotto al logo
  var t = document.querySelector('.type');
  if (t && !reduce) {
    var full = t.getAttribute('data-t'), i = 0;
    t.textContent = ''; t.classList.add('on');
    setTimeout(function step() {
      t.textContent = full.slice(0, ++i);
      if (i < full.length) setTimeout(step, 38);
    }, 2500);
  }

  // Metodo: le fasi si accendono in sequenza quando entrano nello schermo
  var steps = document.querySelectorAll('.steps li');
  if (steps.length && 'IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      so.disconnect();
      steps.forEach(function (li, k) {
        setTimeout(function () {
          steps.forEach(function (x) { x.classList.remove('lit'); });
          li.classList.add('lit');
        }, reduce ? 0 : k * 450);
      });
    }, { threshold: 0.6 });
    so.observe(steps[0].parentNode);
  }

  // Linea dei titoli: si disegna anche senza la comparsa morbida
  if (reduce || !('IntersectionObserver' in window)) return;

  // Hero: griglia CAD in prospettiva + solidi wireframe che ruotano
  var c = document.getElementById('fx');
  if (!c || !c.getContext) return;
  var ctx = c.getContext('2d'), W = 0, H = 0, dpr = 1, run = true, t0 = performance.now();

  // Icosaedro
  var p = (1 + Math.sqrt(5)) / 2;
  var V = [[-1,p,0],[1,p,0],[-1,-p,0],[1,-p,0],[0,-1,p],[0,1,p],[0,-1,-p],[0,1,-p],[p,0,-1],[p,0,1],[-p,0,-1],[-p,0,1]];
  var E = [];
  for (var a = 0; a < 12; a++) for (var b = a + 1; b < 12; b++) {
    var dx = V[a][0]-V[b][0], dy = V[a][1]-V[b][1], dz = V[a][2]-V[b][2];
    if (Math.abs(dx*dx+dy*dy+dz*dz - 4) < 0.01) E.push([a, b]);
  }
  // Cubo
  var CV = [], CE = [];
  for (var n = 0; n < 8; n++) CV.push([n&1?1:-1, n&2?1:-1, n&4?1:-1]);
  for (a = 0; a < 8; a++) for (b = a+1; b < 8; b++) { var d = a ^ b; if (d===1||d===2||d===4) CE.push([a,b]); }

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = c.clientWidth; H = c.clientHeight;
    c.width = W * dpr; c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function rot(v, ax, ay) {
    var x = v[0], y = v[1], z = v[2];
    var cy = Math.cos(ay), sy = Math.sin(ay), cx = Math.cos(ax), sx = Math.sin(ax);
    var x1 = x*cy + z*sy, z1 = -x*sy + z*cy;
    var y1 = y*cx - z1*sx, z2 = y*sx + z1*cx;
    return [x1, y1, z2];
  }
  function solid(verts, edges, cx, cy, s, ax, ay, alpha) {
    var P = verts.map(function (v) {
      var r = rot(v, ax, ay), k = 4 / (4 + r[2]);
      return [cx + r[0]*s*k, cy + r[1]*s*k, r[2]];
    });
    ctx.lineWidth = 1;
    edges.forEach(function (e) {
      var A = P[e[0]], B = P[e[1]], depth = (A[2] + B[2]) / 2;
      ctx.strokeStyle = 'rgba(57,255,20,' + (alpha * (0.55 - depth * 0.18)).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    });
    ctx.fillStyle = 'rgba(57,255,20,' + (alpha * 0.8) + ')';
    P.forEach(function (q) { ctx.fillRect(q[0]-1, q[1]-1, 2, 2); });
  }
  function grid(time) {
    var hz = H * 0.62, rows = 14, off = (time * 0.04) % 1;
    for (var r = 0; r < rows; r++) {
      var z = (r + off) / rows, y = hz + (H - hz) * z * z;
      ctx.strokeStyle = 'rgba(57,255,20,' + (0.04 + z * 0.16).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    for (var k = -12; k <= 12; k++) {
      ctx.strokeStyle = 'rgba(57,255,20,0.08)';
      ctx.beginPath(); ctx.moveTo(W/2 + k * 18, hz); ctx.lineTo(W/2 + k * W * 0.12, H); ctx.stroke();
    }
  }
  function frame(now) {
    if (!run) return;
    var time = (now - t0) / 1000, small = W < 700;
    ctx.clearRect(0, 0, W, H);
    grid(time);
    solid(V, E, small ? W*0.86 : W*0.15, H*0.32, small ? 34 : 70, time*0.35, time*0.5, small ? 0.6 : 1);
    solid(CV, CE, small ? W*0.12 : W*0.86, H*0.55, small ? 22 : 48, time*0.5+1, -time*0.4, small ? 0.5 : 0.85);
    requestAnimationFrame(frame);
  }
  size();
  window.addEventListener('resize', size);
  // Si ferma quando l'hero non è visibile (risparmio batteria)
  new IntersectionObserver(function (es) {
    var vis = es[0].isIntersecting;
    if (vis && !run) { run = true; requestAnimationFrame(frame); } else if (!vis) run = false;
  }).observe(c);
  requestAnimationFrame(frame);
})();

/* Scia "meteorite" verde: segue il dito (telefoni) e la freccia del mouse (PC) */
(function () {
  var touch = matchMedia('(pointer: coarse)').matches;
  var c = document.createElement('canvas'); c.id = 'trail'; c.setAttribute('aria-hidden', 'true');
  document.body.appendChild(c);
  var ctx = c.getContext('2d'), pts = [], sparks = [], prev = 0, running = false, LIFE = touch ? 450 : 380, HEAD = touch ? 10 : 7, dpr = 1, down = false;
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size(); addEventListener('resize', size);
  // ultima posizione reale del dito e scroll in quel momento
  var lx = 0, ly = 0, ls = 0;
  function push(x, y) {
    var last = pts[pts.length - 1], now = performance.now();
    // riempie i salti dei movimenti veloci, così la scia resta continua
    if (last) {
      var d = Math.hypot(x - last.x, y - last.y), steps = Math.min(8, Math.floor(d / 12));
      for (var s = 1; s <= steps; s++) {
        var f = s / (steps + 1);
        pts.push({ x: last.x + (x - last.x) * f, y: last.y + (y - last.y) * f, t: last.t + (now - last.t) * f });
      }
    }
    pts.push({ x: x, y: y, t: now });
    // scintille che si staccano dalla testa
    var mvx = last ? x - last.x : 0, mvy = last ? y - last.y : 0, nsp = last ? Math.min(3, 1 + Math.floor(Math.hypot(mvx, mvy) / 10)) : 4;
    for (var q = 0; q < nsp && sparks.length < 140; q++) {
      var ang = Math.random() * Math.PI * 2, sp = 0.4 + Math.random() * 1.8;
      sparks.push({ x: x, y: y, vx: Math.cos(ang) * sp - mvx * 0.06, vy: Math.sin(ang) * sp - mvy * 0.06 - 0.4,
        t: now, life: 450 + Math.random() * 450, r: 0.8 + Math.random() * 1.8 });
    }
    if (pts.length > 70) pts.splice(0, pts.length - 70);
    if (!running) { running = true; requestAnimationFrame(draw); }
  }
  function onTouch(e) {
    var t = e.touches && e.touches[0]; if (!t) return;
    lx = t.clientX; ly = t.clientY; ls = scrollY;
    push(lx, ly);
  }
  // Quando il browser scorre la pagina può smettere di inviare i movimenti del dito:
  // allora stimiamo la posizione dal movimento della pagina (il dito si muove con il contenuto).
  function follow() {
    if (!down) return;
    var y = ly + (ls - scrollY), last = pts[pts.length - 1];
    if (!last || Math.abs(last.y - y) > 0.5) push(lx, y);
  }
  function draw(now) {
    follow();
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    var dt = prev ? Math.min(3, (now - prev) / 16.7) : 1; prev = now;
    // scintille: cadono con un po' di gravità e si spengono
    ctx.shadowColor = 'rgba(57,255,20,0.9)'; ctx.shadowBlur = 8;
    for (var j = sparks.length - 1; j >= 0; j--) {
      var sk = sparks[j], age = (now - sk.t) / sk.life;
      if (age >= 1) { sparks.splice(j, 1); continue; }
      sk.vy += 0.09 * dt; sk.vx *= 0.985; sk.x += sk.vx * dt; sk.y += sk.vy * dt;
      ctx.fillStyle = 'rgba(' + Math.round(57 + 180 * (1 - age)) + ',255,' + Math.round(20 + 150 * (1 - age)) + ',' + (1 - age).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sk.x, sk.y, sk.r * (1 - age * 0.6), 0, 6.283); ctx.fill();
    }
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    var n = pts.length;
    if (!n) { if (down || sparks.length) { requestAnimationFrame(draw); return; } running = false; prev = 0; return; }
    var head = pts[n - 1], hk = Math.max(0, 1 - (now - head.t) / LIFE);
    // coda: nastro che si assottiglia e sfuma dalla testa alla fine
    ctx.shadowColor = 'rgba(57,255,20,0.9)'; ctx.shadowBlur = 14;
    for (var i = 1; i < n; i++) {
      var p0 = pts[i - 1], p1 = pts[i];
      var f0 = (i - 1) / (n - 1), f1 = i / (n - 1);
      var k0 = Math.max(0, 1 - (now - p0.t) / LIFE), k1 = Math.max(0, 1 - (now - p1.t) / LIFE);
      var w0 = HEAD * Math.pow(f0, 1.4) * k0, w1 = HEAD * Math.pow(f1, 1.4) * k1;
      var dx = p1.x - p0.x, dy = p1.y - p0.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      ctx.fillStyle = 'rgba(' + Math.round(57 + 150 * f1 * f1) + ',255,' + Math.round(20 + 160 * f1 * f1) + ',' + (0.15 + 0.85 * f1 * k1).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(p0.x + nx * w0, p0.y + ny * w0); ctx.lineTo(p1.x + nx * w1, p1.y + ny * w1);
      ctx.lineTo(p1.x - nx * w1, p1.y - ny * w1); ctx.lineTo(p0.x - nx * w0, p0.y - ny * w0);
      ctx.closePath(); ctx.fill();
    }
    // testa luminosa
    if (down || hk > 0) {
      var r = HEAD * 1.6 * (down ? 1 : hk);
      var g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, r * 2.2);
      g.addColorStop(0, 'rgba(235,255,225,' + (0.95 * (down ? 1 : hk)) + ')');
      g.addColorStop(0.3, 'rgba(57,255,20,' + (0.8 * (down ? 1 : hk)) + ')');
      g.addColorStop(1, 'rgba(57,255,20,0)');
      ctx.shadowBlur = 0; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(head.x, head.y, r * 2.2, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  var opt = { passive: true, capture: true };
  document.addEventListener('touchstart', function (e) { pts = []; down = true; onTouch(e); }, opt);
  document.addEventListener('touchmove', onTouch, opt);
  addEventListener('scroll', function () { if (down) { follow(); if (!running) { running = true; requestAnimationFrame(draw); } } }, { passive: true });
  document.addEventListener('touchend', function (e) { if (!e.touches.length) down = false; }, opt);
  document.addEventListener('touchcancel', function () { down = false; }, opt);
  // PC: la scia segue la freccia del mouse
  function onMouse(e) {
    if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
    if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    push(e.clientX, e.clientY);
  }
  if (window.PointerEvent) document.addEventListener('pointermove', onMouse, opt);
  else document.addEventListener('mousemove', onMouse, opt);
  // durante lo scorrimento "a inerzia" il dito è già alzato: la scia sfuma da sola
})();

/* Recensioni: mostra tutte */
(function () {
  var g = document.getElementById('rgrid'), b = document.querySelector('.rmore'); if (!g || !b) return;
  var label = b.textContent;
  b.addEventListener('click', function () {
    var open = g.classList.toggle('open');
    b.setAttribute('aria-expanded', open);
    b.textContent = open ? 'Mostra meno' : label;
    if (!open) document.getElementById('recensioni').scrollIntoView({ behavior: 'smooth' });
  });
})();
