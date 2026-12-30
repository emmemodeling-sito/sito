// Funzioni comuni a /friends e /richieste.
export function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }

/* Recapito scritto dentro la descrizione */
export function recapito(t) {
  var e = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/.exec(t); if (e) return { t: 'email', v: e[0] };
  var x = /(?:\+|00)?\d(?:[\s.\/-]?\d){8,12}(?!\d)/.exec(t); if (!x) return null;
  return { t: 'tel', v: x[0].trim(), n: x[0].replace(/[^\d+]/g, '') };
}
export function dove(r) { return recapito(r.contatto || '') || recapito(r.testo); }

/* Link del modello: solo indirizzi web completi, altrimenti '' */
export function indirizzo(t) {
  t = String(t || '').trim(); if (!t || /\s/.test(t)) return '';
  try { var u = new URL(/^https?:\/\//i.test(t) ? t : 'https://' + t); return /^https?:$/.test(u.protocol) && /\.[a-z]{2,}$/i.test(u.hostname) && !u.username && u.href.length <= 600 ? u.href : ''; } catch (e) { return ''; }
}

export const CDN = 'https://www.gstatic.com/firebasejs/13.5.0/';

/* Emme Friends: dalla password si ricava il codice del documento in Firestore (accessi/{codice}).
   La password non è scritta nel sito: la sceglie Maico in /richieste. */
export async function codice(password) {
  var e = new TextEncoder(), p = String(password || '').toLowerCase().replace(/\s+/g, '');
  var k = await crypto.subtle.importKey('raw', e.encode(p), 'PBKDF2', false, ['deriveBits']);
  var b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('emme-friends'), iterations: 200000 }, k, 128);
  return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, '0'); }).join('');
}
