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
    ctx.lineWidth = 0.75;
    edges.forEach(function (e) {
      var A = P[e[0]], B = P[e[1]], depth = (A[2] + B[2]) / 2;
      ctx.strokeStyle = 'rgba(57,255,20,' + (alpha * (0.55 - depth * 0.18)).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    });
  }
  // Sfondo tecnico: griglia fine statica che sfuma ai bordi (stile tavola CAD)
  function grid() {
    var step = W < 700 ? 28 : 36, cx = W / 2, cy = H * 0.45, R = Math.max(W, H) * 0.6;
    for (var x = (cx % step); x < W; x += step) for (var y = (cy % step); y < H; y += step) {
      var d = Math.hypot(x - cx, y - cy) / R, a = Math.max(0, 0.22 * (1 - d * d));
      if (a < 0.01) continue;
      ctx.fillStyle = 'rgba(200,255,190,' + a.toFixed(3) + ')';
      ctx.fillRect(x - 0.5, y - 0.5, 1, 1);
    }
  }
  function frame(now) {
    if (!run) return;
    var time = (now - t0) / 1000, small = W < 700;
    ctx.clearRect(0, 0, W, H);
    grid();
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

/* pezzo CAD che ruota sul monitor del disegno */
(function(){var el=document.getElementById('cadm');if(!el)return;
var P=[],N=28,i,a;function ring(r,z){var o=[];for(i=0;i<=N;i++){a=i/N*Math.PI*2;o.push([r*Math.cos(a),r*Math.sin(a),z]);}P.push(o);}
ring(1,0);ring(1,.22);ring(.56,.22);ring(.56,.75);ring(.3,.75);ring(.3,0);
var L=[];[0,Math.PI/2,Math.PI,3*Math.PI/2].forEach(function(t){var c=Math.cos(t),s=Math.sin(t);L.push([[c,s,0],[c,s,.22]],[[.56*c,.56*s,.22],[.56*c,.56*s,.75]]);});
for(i=0;i<4;i++){a=i/4*Math.PI*2+.785;var c=Math.cos(a)*.78,s=Math.sin(a)*.78,h=[];for(var k=0;k<=12;k++){var b=k/12*Math.PI*2;h.push([c+.08*Math.cos(b),s+.08*Math.sin(b),.22]);}P.push(h);}
var cx=76,cy=82,S=40,tilt=-1.1;
function pr(p,t){var x0=p[0],y0=p[1]*Math.cos(tilt)-(p[2]-.37)*Math.sin(tilt),z0=p[1]*Math.sin(tilt)+(p[2]-.37)*Math.cos(tilt);
var x=x0*Math.cos(t)+z0*Math.sin(t),y2=y0+.25*(z0*Math.cos(t)-x0*Math.sin(t));return (cx+x*S).toFixed(1)+' '+(cy+y2*S).toFixed(1);}
function draw(t){var d='';P.forEach(function(o){d+='M'+o.map(function(p){return pr(p,t);}).join('L');});
L.forEach(function(l){d+='M'+pr(l[0],t)+'L'+pr(l[1],t);});el.setAttribute('d',d);}
if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw(.6);return;}
var t0=performance.now();(function f(n){if(window.labOn!==false)draw((n-t0)/2600);requestAnimationFrame(f);})(t0);})();

/* stampante: strato per strato, poi l'asse Z sale; stampa il pezzo del CAD */
(function(){var r=document.querySelector('.lab .pcr');if(!r)return;
var arm=document.getElementById('arm'),hd=document.getElementById('ph2'),fl=document.getElementById('fil'),ly=document.getElementById('lay');
var L=30,TL=1300,HOLD=4000,T=L*TL+HOLD;
function set(h,o,p){var z=50-h;r.setAttribute('y',164-h);r.setAttribute('height',h);
arm.setAttribute('transform','translate(0 '+z.toFixed(1)+')');hd.setAttribute('transform','translate('+o.toFixed(1)+' 0)');
fl.setAttribute('d','M700 96C700 '+(40+z*.6).toFixed(1)+' '+(620+o).toFixed(1)+' '+(40+z*.6).toFixed(1)+' '+(590+o).toFixed(1)+' '+(98+z).toFixed(1));
if(p===null)ly.setAttribute('d','');else{var w=h<10?22:12;ly.setAttribute('d','M'+(590-w)+' '+(164-h)+'H'+(590+o).toFixed(1));}}
if(matchMedia('(prefers-reduced-motion: reduce)').matches){set(30,0,null);return;}
var t0=performance.now()+3200;(function f(n){if(window.labOn===false){requestAnimationFrame(f);return;}var t=Math.max(0,n-t0)%T;
if(t<L*TL){var k=Math.floor(t/TL),ph=(t%TL)/TL,w=(k<9?22:12);set(k+1,-w+2*w*ph,ph);}else set(L,0,null);
requestAnimationFrame(f);})(t0);})();

/* schermo orizzontale: vista esplosa 3D dello stesso pezzo con le viti */
(function(){var el=document.getElementById('cadx');if(!el)return;
var N=32,i,a;function ring(r,z,cx,cy,n){var o=[];n=n||N;for(i=0;i<=n;i++){a=i/n*Math.PI*2;o.push([(cx||0)+r*Math.cos(a),(cy||0)+r*Math.sin(a),z]);}return o;}
var part=[ring(1,0),ring(1,.22),ring(.56,.22),ring(.56,.75),ring(.3,.75),ring(.3,0)],ls=[];
[0,Math.PI/2,Math.PI,3*Math.PI/2].forEach(function(t){var c=Math.cos(t),s=Math.sin(t);ls.push([[c,s,0],[c,s,.22]],[[.56*c,.56*s,.22],[.56*c,.56*s,.75]]);});
var holes=[];for(i=0;i<4;i++){a=i/4*Math.PI*2+.785;holes.push([Math.cos(a)*.78,Math.sin(a)*.78]);}
holes.forEach(function(h){part.push(ring(.08,.22,h[0],h[1],12));});
var cx=267,cy=112,S=46,tilt=1.05,rot=.55;
function pr(p){var x=p[0]*Math.cos(rot)-p[1]*Math.sin(rot),y=p[0]*Math.sin(rot)+p[1]*Math.cos(rot),z=p[2]-.35;
return (cx+x*S).toFixed(1)+' '+(cy+(y*Math.cos(tilt)-z*Math.sin(tilt))*S).toFixed(1);}
function poly(o){return 'M'+o.map(pr).join('L');}
function draw(e){var d='';part.forEach(function(o){d+=poly(o);});ls.forEach(function(l){d+='M'+pr(l[0])+'L'+pr(l[1]);});
var up=.22+.12+e*.55;holes.forEach(function(h){var x=h[0],y=h[1];
d+=poly(ring(.13,up+.3,x,y,12))+poly(ring(.13,up+.38,x,y,12))+poly(ring(.07,up,x,y,10))+poly(ring(.07,up+.3,x,y,10));
d+='M'+pr([x-.13,y,up+.3])+'L'+pr([x-.13,y,up+.38])+'M'+pr([x+.13,y,up+.3])+'L'+pr([x+.13,y,up+.38]);
d+='M'+pr([x-.07,y,up])+'L'+pr([x-.07,y,up+.3])+'M'+pr([x+.07,y,up])+'L'+pr([x+.07,y,up+.3]);
if(e>.05)d+='M'+pr([x,y,.22])+'L'+pr([x,y,up]);});el.setAttribute('d',d);}
if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw(1);return;}
var t0=performance.now();(function f(n){if(window.labOn===false){requestAnimationFrame(f);return;}var k=((n-t0)/7000)%1,e=k<.4?k/.4:k<.6?1:k<.95?1-(k-.6)/.35:0;e=e*e*(3-2*e);draw(e);requestAnimationFrame(f);})(t0);})();

/* disegno: pausa fuori schermo; da telefono solo i due monitor */
(function(){var s=document.querySelector('svg.lab');if(!s)return;window.labOn=true;
if('IntersectionObserver' in window)new IntersectionObserver(function(e){window.labOn=e[0].isIntersecting;s.classList.toggle('off',!window.labOn);}).observe(s);
var mq=matchMedia('(max-width:600px)');function vb(){s.setAttribute('viewBox','0 -26 760 216');}
vb();mq.addEventListener&&mq.addEventListener('change',vb);})();

/* banner cookie: consenso per Google Tag Manager (Consent Mode v2) */
(function(){var k;try{k=localStorage.getItem('ck');}catch(e){}if(k)return;
var b=document.createElement('div');b.className='ckb';b.setAttribute('role','dialog');b.setAttribute('aria-label','Cookie');
b.innerHTML='<p>Usiamo cookie di analisi per capire come viene usato il sito. Puoi accettarli o rifiutarli.</p><div><button type="button" data-v="n">Rifiuta</button><button type="button" data-v="y">Accetta</button></div>';
b.addEventListener('click',function(e){var v=e.target.getAttribute&&e.target.getAttribute('data-v');if(!v)return;
try{localStorage.setItem('ck',v);}catch(x){}
if(v==='y'&&window.gtag)gtag('consent','update',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});
b.remove();});document.body.appendChild(b);})();
