// Funzioni comuni a /friends e /richieste.
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

/* Recapito scritto dentro la descrizione */
export function recapito(t) {
  var e = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(t); if (e) return { t: 'email', v: e[0] };
  var x = /(?:\+|00)?\d(?:[\s.\/-]?\d){8,12}(?!\d)/.exec(t); if (!x) return null;
  return { t: 'tel', v: x[0].trim(), n: x[0].replace(/[^\d+]/g, '') };
}
export function dove(r) { return recapito(r.contatto || '') || recapito(r.testo); }

export const CDN = 'https://www.gstatic.com/firebasejs/13.5.0/';

/* Emme Friends: nome e password diventano il codice del documento in Firestore (clienti/{codice}).
   Senza conoscerli entrambi il codice non si può ricavare. */
export const FRIENDS_URL = 'https://www.emmemodeling.com/friends';
function piano(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
export async function codice(nome, password) {
  var e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(piano(nome) + '|' + piano(password)), 'PBKDF2', false, ['deriveBits']);
  var b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('emme-friends'), iterations: 200000 }, k, 128);
  return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
}
