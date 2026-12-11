// ============================================================
// SETARI.JS — toate numerele importante ale jocului, într-un loc.
// Joacă-te cu ele! Schimbă un număr, salvează, apasă F5.
// ============================================================

const SETARI = {
  jucator: {
    raza: 0.4,              // cât de "gras" e jucătorul (pentru coliziuni)
    inaltime: 1.8,          // înălțimea în picioare
    inaltimeGhemuit: 1.15,  // înălțimea când stai ghemuit
    ochi: 1.6,              // la ce înălțime sunt ochii (camera)
    ochiGhemuit: 0.95,
    viteza: 8.5,            // viteza de mers
    vitezaGhemuit: 4,
    acceleratieSol: 70,     // cât de repede ajungi la viteză pe sol
    acceleratieAer: 18,     // cât de mult te poți controla în aer
    saritura: 9.5,          // cât de tare sari
    gravitatie: 28,         // cât de tare te trage în jos
    pas: 0.55,              // cât de înaltă poate fi o treaptă ca s-o urci fără săritură
    viataMax: 100,
    regenerareDupa: 10,     // după câte secunde fără luptă începi să te vindeci
    regenerarePeSecunda: 20,
  },

  alunecare: {
    vitezaMinima: 6,   // trebuie să alergi cel puțin atât ca să aluneci
    impuls: 1.35,      // cât de mult te împinge alunecarea
    vitezaMaxima: 15,
    durata: 0.7,       // secunde
    frecare: 1.2,      // cât de repede încetinești când aluneci
  },

  mouse: { sensibilitate: 0.0022 },
  camera: { fov: 80 },   // câmpul vizual (cât de larg vezi)

  boti: {
    // câți boți și cât de grei sunt (le alegi din meniu; le ținem minte)
    numar: Math.min(10, Math.max(0, Number(localStorage.getItem('blokada-boti') ?? 6))),
    dificultate: Math.min(2, Math.max(0, Number(localStorage.getItem('blokada-dificultate') ?? 1))),
    viata: 100,
    viteza: 5.5,
    vedere: 45,     // de la ce distanță te pot vedea
    // reacția, precizia și daunele sunt în DIFICULTATI (boti.js)
  },

  reapariere: 3, // secunde până reapari după ce mori

  retea: {
    // Adresa de unde luăm datele pentru un releu TURN (ajută când rețelele blochează conexiunea directă).
    // Ex: 'https://NUMELE-TAU.metered.live/api/v1/turn/credentials?apiKey=CHEIA'  (gol = fără releu)
    adresaTurn: '',
  },
};

// Timpul total de joc, în secunde (îl folosesc mai multe fișiere)
let timpJoc = 0;
