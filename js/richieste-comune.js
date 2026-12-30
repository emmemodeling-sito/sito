// Funzioni comuni a /raccontaci e /richieste.
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

/* Recapito scritto dentro la descrizione */
export function recapito(t) {
  var e = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(t); if (e) return { t: 'email', v: e[0] };
  var x = /(?:\+|00)?\d(?:[\s.\/-]?\d){8,12}(?!\d)/.exec(t); if (!x) return null;
  return { t: 'tel', v: x[0].trim(), n: x[0].replace(/[^\d+]/g, '') };
}
export function dove(r) { return recapito(r.contatto || '') || recapito(r.testo); }

export const CDN = 'https://www.gstatic.com/firebasejs/13.5.0/';
