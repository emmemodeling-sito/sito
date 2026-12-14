// Area clienti (/area-clienti) e gestione ordini (/gestione).
// Login e ordini con Firebase (Authentication + Firestore, piano gratuito Spark).
// I file 3D restano su Google Drive: nell'ordine si salva solo il link.
import cfg, { ADMIN_EMAIL, CLIENT_DOMAIN } from "./firebase-config.js";

const V = "13.5.0";
const CDN = "https://www.gstatic.com/firebasejs/" + V + "/";
const MODE = document.body.dataset.area; // "cliente" | "gestione"
const root = document.getElementById("area");

export const STATI = [
  ["ricevuto", "Ricevuto"],
  ["lavorazione", "In lavorazione"],
  ["pronto", "Pronto"],
  ["consegnato", "Consegnato"]
];
const statoIdx = s => Math.max(0, STATI.findIndex(x => x[0] === s));

// ---------- piccoli aiuti per costruire l'HTML senza rischi
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const show = (...els) => root.replaceChildren(...els.filter(e => e != null && e !== false));
const data = d => (d && d.toDate ? d.toDate() : d instanceof Date ? d : null);
const fmt = d => (d = data(d)) ? d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) : "";
const norm = s => s.trim().toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9._-]/g, "");
const toEmail = nome => nome.includes("@") ? nome.trim().toLowerCase() : norm(nome) + "@" + CLIENT_DOMAIN;
const nomeDa = email => email.endsWith("@" + CLIENT_DOMAIN) ? email.split("@")[0] : email;
const msg = (t, cls) => h("p", { class: cls || "a-msg", role: "status" }, t);

function erroreLogin(e) {
  const c = (e && e.code) || "";
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(c)) return "Nome o password non corretti.";
  if (/too-many-requests/.test(c)) return "Troppi tentativi. Riprova tra qualche minuto.";
  if (/network/.test(c)) return "Connessione assente. Controlla internet e riprova.";
  return "Qualcosa non ha funzionato. Riprova.";
}

// ---------- barra di stato dell'ordine (uguale per cliente e gestione)
export function barra(stato) {
  const i = statoIdx(stato);
  return h("ol", { class: "a-steps", "aria-label": "Stato: " + STATI[i][1] },
    STATI.map(([k, t], j) => h("li", { class: j < i ? "fatto" : j === i ? "ora" : null, "aria-current": j === i ? "step" : null }, h("span", {}, t))));
}

// ---------- vista cliente
export function cardCliente(o) {
  const pronto = o.link && statoIdx(o.stato) >= 2;
  return h("article", { class: "a-card" },
    h("div", { class: "a-top" }, h("h3", {}, o.titolo || "Ordine"), h("span", { class: "a-date" }, fmt(o.data))),
    barra(o.stato),
    o.note ? h("p", { class: "a-note" }, o.note) : null,
    pronto ? h("a", { class: "btn", href: o.link, target: "_blank", rel: "noopener" }, "Scarica il modello")
      : h("p", { class: "a-wait" }, statoIdx(o.stato) >= 2 ? "Il file sarà disponibile a breve." : "Il download comparirà qui quando il modello è pronto."));
}

export function viewCliente(nome, ordini, esci) {
  const ord = [...ordini].sort((a, b) => (data(b.data) || 0) - (data(a.data) || 0));
  return [
    h("div", { class: "a-hi" }, h("p", {}, "Ciao ", h("strong", {}, nome)), h("button", { class: "a-link", type: "button", onclick: esci }, "Esci")),
    ord.length ? h("div", { class: "a-list" }, ord.map(cardCliente))
      : h("div", { class: "a-empty" }, h("p", {}, "Non ci sono ancora ordini."), h("p", {}, "Appena ne apriamo uno lo trovi qui."))
  ];
}

export function viewLogin(onSubmit, opts = {}) {
  const err = h("p", { class: "err", hidden: true, role: "alert" });
  const nome = h("input", { name: "nome", autocomplete: "username", autocapitalize: "none", spellcheck: "false", required: true, placeholder: opts.admin ? "La tua email" : "es. mario.rossi" });
  const pw = h("input", { name: "password", type: "password", autocomplete: "current-password", required: true });
  const occhio = h("button", { type: "button", class: "a-eye", "aria-label": "Mostra password", onclick: () => { pw.type = pw.type === "password" ? "text" : "password"; } }, "👁");
  const btn = h("button", { class: "btn", type: "submit" }, "Entra");
  const f = h("form", { class: "a-login cf", onsubmit: async e => {
    e.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = "Attendi…";
    try { await onSubmit(nome.value, pw.value); } catch (x) { err.textContent = erroreLogin(x); err.hidden = false; btn.disabled = false; btn.textContent = "Entra"; }
  } },
    h("h2", {}, opts.admin ? "Gestione ordini" : "Entra nella tua area"),
    h("label", {}, opts.admin ? "Email" : "Nome", nome),
    h("label", {}, "Password", h("span", { class: "a-pw" }, pw, occhio)),
    err, btn,
    opts.admin ? null : h("p", { class: "a-help" }, "Nome e password te li mandiamo noi quando apriamo il tuo ordine. Li hai persi? ", h("a", { href: "/#contatti" }, "Scrivici")));
  return f;
}

// ---------- vista gestione (solo Maico)
const genPw = () => { const c = "abcdefghjkmnpqrstuvwxyz23456789"; let s = ""; const r = crypto.getRandomValues(new Uint32Array(8)); for (const n of r) s += c[n % c.length]; return s; };
const wa = t => "https://wa.me/?text=" + encodeURIComponent(t);
const testoAccesso = (nome, pw) => "Ciao! Puoi seguire il tuo ordine e scaricare il modello qui: https://www.emmemodeling.com/area-clienti\nNome: " + nome + "\nPassword: " + pw;

export function cardGestione(o, api) {
  const link = h("input", { value: o.link || "", placeholder: "Incolla il link di Google Drive", inputmode: "url" });
  const salvaLink = h("button", { type: "button", class: "a-mini", onclick: async () => { salvaLink.textContent = "…"; await api.aggiorna(o.id, { link: link.value.trim() }); salvaLink.textContent = "Salvato ✓"; setTimeout(() => salvaLink.textContent = "Salva", 1500); } }, "Salva");
  return h("article", { class: "a-card a-adm" },
    h("div", { class: "a-top" }, h("h3", {}, o.titolo || "Ordine"), h("span", { class: "a-who" }, nomeDa(o.email || ""))),
    h("div", { class: "chips big a-st", role: "group", "aria-label": "Stato" },
      STATI.map(([k, t]) => h("label", {}, h("input", { type: "radio", name: "st-" + o.id, value: k, checked: statoIdx(o.stato) === statoIdx(k), onchange: () => api.aggiorna(o.id, { stato: k }) }), h("span", {}, t)))),
    h("div", { class: "a-row" }, link, salvaLink),
    h("div", { class: "a-foot" }, h("span", { class: "a-date" }, fmt(o.data)),
      h("button", { type: "button", class: "a-link a-del", onclick: () => { if (confirm("Eliminare l'ordine \"" + (o.titolo || "") + "\"?")) api.elimina(o.id); } }, "Elimina")));
}

export function formNuovo(clienti, api, chiudi) {
  const err = h("p", { class: "err", hidden: true, role: "alert" });
  const nome = h("input", { required: true, list: "a-clienti", autocapitalize: "none", placeholder: "es. mario.rossi" });
  const titolo = h("input", { required: true, placeholder: "es. Supporto GoPro per bici" });
  const note = h("input", { placeholder: "Facoltativa, la vede il cliente" });
  const dl = h("datalist", { id: "a-clienti" }, clienti.map(c => h("option", { value: c })));
  const nuovoInfo = h("p", { class: "a-help" });
  const aggiornaInfo = () => { const n = norm(nome.value); nuovoInfo.textContent = !n ? "Scrivi un nome nuovo o scegline uno già usato." : clienti.includes(n) ? "Cliente già registrato: l'ordine compare nella sua area." : "Cliente nuovo: creo il suo accesso con una password."; };
  nome.addEventListener("input", aggiornaInfo); aggiornaInfo();
  const btn = h("button", { class: "btn", type: "submit" }, "Crea ordine");
  return h("form", { class: "cf a-new", onsubmit: async e => {
    e.preventDefault(); err.hidden = true; const n = norm(nome.value);
    if (!n) { err.textContent = "Il nome può avere solo lettere, numeri e punti."; err.hidden = false; return; }
    btn.disabled = true; btn.textContent = "Attendi…";
    try {
      let pw = null;
      if (!clienti.includes(n)) { pw = genPw(); await api.creaCliente(n, pw); }
      await api.creaOrdine({ email: toEmail(n), titolo: titolo.value.trim(), note: note.value.trim() });
      chiudi(pw ? { nome: n, pw } : null);
    } catch (x) {
      err.textContent = /email-already-in-use/.test(x.code || "") ? "Questo nome esiste già: scegline un altro (es. aggiungi il cognome)." : "Non sono riuscito a salvare. Riprova.";
      err.hidden = false; btn.disabled = false; btn.textContent = "Crea ordine";
    }
  } },
    h("h2", {}, "Nuovo ordine"),
    h("label", {}, "Cliente", nome, dl), nuovoInfo,
    h("label", {}, "Lavoro", titolo),
    h("label", {}, "Nota", note),
    err,
    h("div", { class: "a-row" }, btn, h("button", { type: "button", class: "a-link", onclick: () => chiudi(null) }, "Annulla")));
}

export function boxAccesso(nome, pw, chiudi) {
  const t = testoAccesso(nome, pw);
  const copia = h("button", { type: "button", class: "btn ghost", onclick: async () => { try { await navigator.clipboard.writeText(t); copia.textContent = "Copiato ✓"; } catch (e) {} } }, "Copia");
  return h("div", { class: "ok a-acc" },
    h("p", {}, h("strong", {}, "Ordine creato. "), "Manda al cliente il suo accesso:"),
    h("pre", {}, "Nome: " + nome + "\nPassword: " + pw),
    h("div", { class: "a-row" }, h("a", { class: "btn", href: wa(t), target: "_blank", rel: "noopener" }, "Invia su WhatsApp"), copia),
    h("button", { type: "button", class: "a-link", onclick: chiudi }, "Chiudi"));
}

export function viewGestione(ordini, stato, api) {
  const clienti = [...new Set(ordini.map(o => o.email).filter(e => e && e.endsWith("@" + CLIENT_DOMAIN)).map(nomeDa))].sort();
  const filtro = stato.filtro || "corso";
  const lista = ordini.filter(o => filtro === "tutti" || (filtro === "corso" ? o.stato !== "consegnato" : o.stato === "consegnato"));
  const f = (k, t) => h("label", {}, h("input", { type: "radio", name: "flt", checked: filtro === k, onchange: () => api.ridisegna({ filtro: k }) }), h("span", {}, t));
  return [
    h("div", { class: "a-hi" }, h("p", {}, "Ciao ", h("strong", {}, "Maico")), h("button", { class: "a-link", type: "button", onclick: api.esci }, "Esci")),
    stato.accesso ? boxAccesso(stato.accesso.nome, stato.accesso.pw, () => api.ridisegna({ accesso: null })) : null,
    stato.nuovo ? formNuovo(clienti, api, acc => api.ridisegna({ nuovo: false, accesso: acc }))
      : h("button", { type: "button", class: "btn a-add", onclick: () => api.ridisegna({ nuovo: true, accesso: null }) }, "+ Nuovo ordine"),
    h("div", { class: "chips a-flt", role: "group", "aria-label": "Mostra" }, f("corso", "In corso"), f("consegnato", "Consegnati"), f("tutti", "Tutti")),
    lista.length ? h("div", { class: "a-list" }, lista.map(o => cardGestione(o, api)))
      : h("p", { class: "a-empty" }, "Nessun ordine qui.")
  ];
}

// ---------- avvio con Firebase
async function avvia() {
  if (!cfg.apiKey) { show(msg("L'area clienti è in preparazione. Torna a trovarci presto!")); return; }
  show(msg("Caricamento…"));
  const [{ initializeApp, deleteApp }, A, F] = await Promise.all([
    import(CDN + "firebase-app.js"), import(CDN + "firebase-auth.js"), import(CDN + "firebase-firestore.js")]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app); auth.languageCode = "it";
  const db = F.getFirestore(app);
  const col = F.collection(db, "ordini");
  let stop = null;
  const esci = () => A.signOut(auth);
  const entra = (n, pw) => A.signInWithEmailAndPassword(auth, toEmail(n), pw);

  A.onAuthStateChanged(auth, user => {
    if (stop) { stop(); stop = null; }
    if (!user) { show(viewLogin(entra, { admin: MODE === "gestione" })); return; }
    const email = (user.email || "").toLowerCase();

    if (MODE === "cliente") {
      const q = F.query(col, F.where("email", "==", email));
      stop = F.onSnapshot(q, s => show(...viewCliente(nomeDa(email), s.docs.map(d => ({ id: d.id, ...d.data() })), esci)),
        () => show(msg("Non riesco a caricare i tuoi ordini. Riprova più tardi."), h("button", { class: "a-link", onclick: esci }, "Esci")));
      return;
    }

    if (email !== ADMIN_EMAIL) { show(msg("Questa pagina è riservata."), h("button", { class: "a-link", onclick: esci }, "Esci")); return; }
    let ordini = [], stato = {};
    const api = {
      esci,
      ridisegna(p) { Object.assign(stato, p || {}); show(...viewGestione(ordini, stato, api)); },
      aggiorna: (id, p) => F.updateDoc(F.doc(db, "ordini", id), { ...p, aggiornato: F.serverTimestamp() }),
      elimina: id => F.deleteDoc(F.doc(db, "ordini", id)),
      creaOrdine: o => F.addDoc(col, { ...o, stato: "ricevuto", link: "", data: F.serverTimestamp(), aggiornato: F.serverTimestamp() }),
      // Crea l'accesso del cliente con una seconda istanza, così Maico resta collegato.
      async creaCliente(n, pw) {
        const tmp = initializeApp(cfg, "crea-" + Date.now());
        try { await A.createUserWithEmailAndPassword(A.getAuth(tmp), toEmail(n), pw); } finally { await deleteApp(tmp); }
      }
    };
    stop = F.onSnapshot(F.query(col, F.orderBy("data", "desc")), s => {
      ordini = s.docs.map(d => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));
      if (!document.activeElement || !root.contains(document.activeElement) || document.activeElement.type === "radio") api.ridisegna();
    });
  });
}

if (root && !window.AREA_DEMO) avvia().catch(() => show(msg("Non riesco a collegarmi. Controlla la connessione e ricarica la pagina.")));
