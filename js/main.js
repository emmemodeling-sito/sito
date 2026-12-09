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

  // Lightbox immagini progetti: chiudi, frecce, swipe, contatore
  var lb = document.getElementById('lb'), last = null, set = [], cur = 0;
  if (lb) {
    lb.innerHTML = '';
    var img = document.createElement('img'), cnt = document.createElement('span');
    function mk(cls, label, txt) { var x = document.createElement('button'); x.type = 'button'; x.className = cls; x.setAttribute('aria-label', label); x.textContent = txt; lb.appendChild(x); return x; }
    lb.appendChild(img); cnt.className = 'lbc'; lb.appendChild(cnt);
    var bx = mk('lbx', 'Chiudi', '×'), bp = mk('lbp', 'Foto precedente', '‹'), bn = mk('lbn', 'Foto successiva', '›');
    function show(k) {
      cur = (k + set.length) % set.length; var s = set[cur];
      img.src = s.currentSrc || s.src; img.alt = s.alt; cnt.textContent = (cur + 1) + ' / ' + set.length;
      var multi = set.length > 1; bp.hidden = bn.hidden = cnt.hidden = !multi;
    }
    function close() { lb.classList.remove('on'); document.documentElement.style.overflow = ''; if (last) last.focus(); }
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target === bx) close(); });
    bp.addEventListener('click', function (e) { e.stopPropagation(); show(cur - 1); });
    bn.addEventListener('click', function (e) { e.stopPropagation(); show(cur + 1); });
    img.addEventListener('click', function (e) { e.stopPropagation(); if (set.length > 1) show(cur + 1); else close(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('on')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') show(cur + 1);
      else if (e.key === 'ArrowLeft') show(cur - 1);
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === bx ? (bn.hidden ? bx : bn) : bx).focus(); }
    });
    var sx = 0, sy = 0;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener('touchend', function (e) {
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(cur + (dx < 0 ? 1 : -1));
    });
    document.querySelectorAll('.im').forEach(function (g) {
      var btns = g.querySelectorAll('button');
      btns.forEach(function (b, k) {
        b.addEventListener('click', function () {
          set = Array.prototype.map.call(btns, function (x) { return x.querySelector('img'); });
          last = b; show(k); lb.classList.add('on'); document.documentElement.style.overflow = 'hidden'; bx.focus();
        });
      });
    });
  }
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
