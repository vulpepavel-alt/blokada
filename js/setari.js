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
    regenerareDupa: 4,      // după câte secunde fără daune începi să te vindeci
    regenerarePeSecunda: 25,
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
    numar: 6,
    viata: 100,
    viteza: 5.5,
    vedere: 45,     // de la ce distanță te pot vedea
    reactie: 0.55,  // câte secunde le ia să tragă după ce te văd
    cadenta: 0.55,  // secunde între gloanțe
    daune: 7,
    precizie: 0.45, // 0 = nu nimeresc niciodată, 1 = nimeresc mereu
  },

  reapariere: 3, // secunde până reapari după ce mori
};

// Timpul total de joc, în secunde (îl folosesc mai multe fișiere)
let timpJoc = 0;
