// Dati del progetto Firebase di Emme Modeling (area clienti e richieste dei progetti).
// Si trovano in console.firebase.google.com > Impostazioni progetto > Le tue app > Configurazione.
// Finché apiKey è vuoto, l'area clienti mostra "in preparazione".
export default {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: ""
};

// Protezione antispam per /raccontaci (Firebase App Check, facoltativa): chiave reCAPTCHA Enterprise.
// Vuota = disattivata. Dopo averla inserita, attivare "Applica" su Firestore nella console.
export const RECAPTCHA_KEY = "";

// Chi può entrare in /gestione e /richieste (deve essere uguale a firestore.rules).
export const ADMIN_EMAIL = "emmemodeling@gmail.com";

// I clienti entrano con un nome: dietro le quinte diventa nome@clienti.emmemodeling.com
// (indirizzo finto, non riceve email).
export const CLIENT_DOMAIN = "clienti.emmemodeling.com";
