// Dati del progetto Firebase di Emme Modeling (area clienti).
// Si trovano in console.firebase.google.com > Impostazioni progetto > Le tue app > Configurazione.
// Finché apiKey è vuoto, l'area clienti mostra "in preparazione".
export default {
  apiKey: "",
  authDomain: "",
  projectId: "",
  appId: ""
};

// Chi può entrare in /gestione (deve essere uguale a firestore.rules).
export const ADMIN_EMAIL = "emmemodeling@gmail.com";

// I clienti entrano con un nome: dietro le quinte diventa nome@clienti.emmemodeling.com
// (indirizzo finto, non riceve email).
export const CLIENT_DOMAIN = "clienti.emmemodeling.com";
