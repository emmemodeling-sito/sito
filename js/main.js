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
    }, { threshold: 0.08 });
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
