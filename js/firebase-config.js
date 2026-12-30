// Dati del progetto Firebase di Emme Modeling (area clienti e richieste dei progetti).
// Si trovano in console.firebase.google.com > Impostazioni progetto > Le tue app > Configurazione.
// Finché apiKey è vuoto, l'area clienti mostra "in preparazione".
export default {
  apiKey: "AIzaSyAZJ9Q6xOyeAzP5qU35XdRSFEYd14JV49g",
  authDomain: "emme-modeling.firebaseapp.com",
  projectId: "emme-modeling",
  appId: "1:556644644692:web:a9cb35bb7b1e8220c9fac1"
};

// Protezione antispam per /raccontaci (Firebase App Check, facoltativa): chiave reCAPTCHA Enterprise.
// Vuota = disattivata. Dopo averla inserita, attivare "Applica" su Firestore nella console.
export const RECAPTCHA_KEY = "";

// Chi può entrare in /gestione e /richieste (deve essere uguale a firestore.rules).
export const ADMIN_EMAIL = "emmemodeling@gmail.com";

// I clienti entrano con un nome: dietro le quinte diventa nome@clienti.emmemodeling.com
// (indirizzo finto, non riceve email).
export const CLIENT_DOMAIN = "clienti.emmemodeling.com";
