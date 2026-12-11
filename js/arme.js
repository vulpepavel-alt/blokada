// ============================================================
// ARME.JS — toate armele: tragere, țintire, reîncărcare
// Ca să adaugi o armă nouă: pui un obiect nou în lista ARME
// și îi faci un model (o funcție care o construiește din cutii).
// ============================================================

const ARME = [
  {
    nume: 'RIFLE',
    model: modelPusca,
    cadenta: 0.095,           // secunde între gloanțe
    daune: 20,
    multiplicatorCap: 2,      // cap = daune dublă
    incarcator: 30,
    reincarcare: 1.5,
    imprastiere: 0.018,       // cât de imprecis e glonțul
    imprastiereMiscare: 0.035,
    recul: 0.012,
    automat: true,            // ții apăsat = trage încontinuu
    fovZoom: 58,
    viteza: 1,                // cât de repede alergi cu ea în mână
    sunet: 'pusca',
  },
  {
    nume: 'SNIPER',
    model: modelLuneta,
    cadenta: 0.9,
    daune: 90,
    multiplicatorCap: 2,
    incarcator: 5,
    reincarcare: 2.0,
    imprastiere: 0.08,
    imprastiereMiscare: 0.12,
    imprastiereZoom: 0,       // perfect precisă când țintești
    recul: 0.05,
    automat: false,
    fovZoom: 22,
    luneta: true,
    viteza: 0.92,
    sunet: 'luneta',
  },
  {
    nume: 'SMG',
    model: modelMitraliera,
    cadenta: 0.065,           // trage foarte repede...
    daune: 14,                // ...dar fiecare glonț face mai puține daune
    multiplicatorCap: 1.5,
    incarcator: 40,
    reincarcare: 1.3,
    imprastiere: 0.03,
    imprastiereMiscare: 0.015, // precisă și când alergi
    recul: 0.007,
    automat: true,
    fovZoom: 65,
    viteza: 1.08,
    sunet: 'mitraliera',
  },
  {
    nume: 'SHOTGUN',
    model: modelAlice,
    cadenta: 0.75,
    daune: 14,                // daune PE FIECARE alică
    alice: 9,                 // câte alice pleacă la o tragere
    imprastiereAlice: 0.06,   // cât de mult se răsfiră alicele
    distantaMaxima: 25,       // după distanța asta, daunele scad mult
    multiplicatorCap: 1.5,
    incarcator: 6,
    reincarcare: 2.2,
    imprastiere: 0.01,
    imprastiereMiscare: 0.02,
    recul: 0.06,
    automat: false,
    fovZoom: 70,
    viteza: 0.95,
    sunet: 'alice',
  },
  {
    nume: 'PISTOL',
    model: modelPistol,
    cadenta: 0.16,
    daune: 28,
    multiplicatorCap: 2,
    incarcator: 12,
    reincarcare: 1.0,
    imprastiere: 0.012,
    imprastiereMiscare: 0.03,
    recul: 0.02,
    automat: false,
    fovZoom: 60,
    viteza: 1.1,
    sunet: 'pistol',
  },
];

// ---------- Clasele (ca în jocurile cu "loadout") ----------
// Fiecare clasă are o armă principală și una secundară. Armele le schimbi DOAR alegând altă clasă.
// viata = viața maximă, viteza = cât de repede alergi (1 = normal)
const CLASE = [
  { nume: 'RANGER', arme: [0, 4], viata: 100, viteza: 1, descriere: 'Rifle + Pistol. Solid at any range.' },
  { nume: 'HUNTER', arme: [1, 4], viata: 90, viteza: 1, descriere: 'Sniper + Pistol. One headshot is enough.' },
  { nume: 'SKIRMISHER', arme: [2, 4], viata: 90, viteza: 1.08, descriere: 'SMG + Pistol. The fastest class.' },
  { nume: 'BRAWLER', arme: [3, 2], viata: 125, viteza: 0.94, descriere: 'Shotgun + SMG. Tanky but slower.' },
];
let clasaAleasa = Math.min(CLASE.length - 1, Math.max(0, Number(localStorage.getItem('blokada-clasa')) || 0));
let clasaCurenta = clasaAleasa; // clasa cu care joci ACUM (cea aleasă vine la următoarea reapariție)
let slotCurent = 0;             // 0 = principala, 1 = secundara

const stareArme = ARME.map((a) => ({ munitie: a.incarcator, ultimaTragere: -99 }));
let armaCurenta = CLASE[clasaCurenta].arme[0];
let mouseApasat = false;
let vreaZoom = false;
let zoomProcent = 0;        // 0 = normal, 1 = țintește complet
let aTrasLaApasare = false;
let seReincarca = false;
let timpReincarcare = 0;
let schimbare = 0;          // animația de scoatere a armei
let reculVizual = 0;
let timpFlacara = 0;
let timpArma = 0;

// ---------- Modelele armelor, din multe cutii mici ----------
// sold = unde stă arma normal, zoom = unde stă când țintești, gura = capătul țevii
// mobil = piesa care se mișcă la fiecare foc (închizător / pompă / culisă)
// incarcator = piesa care coboară când reîncarci, port = de unde sar tuburile
const _materialeArme = {};
function M(culoare, lucios = 0) {
  const cheie = culoare + '-' + lucios;
  if (!_materialeArme[cheie]) {
    _materialeArme[cheie] = lucios
      ? new THREE.MeshPhongMaterial({ color: culoare, shininess: lucios, specular: 0x555555 })
      : new THREE.MeshLambertMaterial({ color: culoare });
  }
  return _materialeArme[cheie];
}
const CA = { // culorile armelor
  negru: 0x18181c, otelInchis: 0x2b2d33, otel: 0x4a4e57, otelDeschis: 0x8a909a,
  lemn: 0x8b5a2b, lemnInchis: 0x6b4226, alama: 0xd4a537, lentila: 0x5fd3e0,
};

function piesa(grup, w, h, d, culoare, x, y, z, lucios = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof culoare === 'object' ? culoare : M(culoare, lucios));
  m.position.set(x, y, z);
  grup.add(m);
  return m;
}
function grupLa(parinte, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parinte.add(g);
  return g;
}
const lentila = new THREE.MeshBasicMaterial({ color: CA.lentila });
const sticla = new THREE.MeshBasicMaterial({ color: CA.lentila, transparent: true, opacity: 0.18, depthWrite: false });

function modelPusca() {
  const g = new THREE.Group();
  const accent = 0xf2a541;
  piesa(g, 0.07, 0.07, 0.36, CA.otelInchis, 0, 0.01, -0.1, 40);        // corpul de sus
  piesa(g, 0.065, 0.05, 0.22, CA.otel, 0, -0.045, -0.05, 30);          // corpul de jos
  piesa(g, 0.076, 0.076, 0.26, CA.otel, 0, 0.005, -0.4, 30);           // apărătoarea de mână
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) piesa(g, 0.004, 0.022, 0.035, CA.negru, sx * 0.039, 0.005, -0.32 - i * 0.055); // fante
  piesa(g, 0.03, 0.03, 0.18, CA.otelInchis, 0, 0.015, -0.6, 60);       // țeava
  piesa(g, 0.046, 0.046, 0.06, CA.negru, 0, 0.015, -0.71);             // frâna de gură
  for (const sx of [-1, 1]) piesa(g, 0.004, 0.03, 0.012, CA.otel, sx * 0.024, 0.015, -0.71);
  piesa(g, 0.03, 0.02, 0.03, CA.otelInchis, 0, 0.045, -0.48);          // cătarea din față
  piesa(g, 0.012, 0.045, 0.012, CA.otelInchis, 0, 0.075, -0.48);
  piesa(g, 0.03, 0.014, 0.34, CA.negru, 0, 0.052, -0.14);              // șina de sus
  for (let i = 0; i < 9; i++) piesa(g, 0.036, 0.008, 0.012, CA.otelInchis, 0, 0.062, -0.29 + i * 0.038);
  // luneta red-dot: o "fereastră" goală prin care te uiți, cu un punct roșu în mijloc
  piesa(g, 0.05, 0.01, 0.075, CA.negru, 0, 0.068, -0.1);               // jos
  piesa(g, 0.05, 0.01, 0.075, CA.negru, 0, 0.108, -0.1);               // sus
  for (const sx of [-1, 1]) piesa(g, 0.008, 0.05, 0.075, CA.negru, sx * 0.021, 0.088, -0.1); // laterale
  piesa(g, 0.052, 0.008, 0.06, accent, 0, 0.116, -0.1);
  piesa(g, 0.034, 0.03, 0.002, sticla, 0, 0.088, -0.137);              // sticla
  piesa(g, 0.004, 0.004, 0.002, M(0xff3030), 0, 0.088, -0.135);        // punctul roșu
  const incarcator = grupLa(g, 0, -0.1, -0.15);                        // încărcătorul curbat
  piesa(incarcator, 0.05, 0.1, 0.07, accent, 0, 0, 0);
  piesa(incarcator, 0.05, 0.09, 0.068, accent, 0, -0.08, -0.025).rotation.x = -0.35;
  piesa(incarcator, 0.054, 0.015, 0.072, CA.negru, 0, -0.125, -0.045).rotation.x = -0.35;
  piesa(g, 0.045, 0.11, 0.055, CA.negru, 0, -0.1, 0.04).rotation.x = -0.25; // mânerul
  piesa(g, 0.01, 0.01, 0.07, CA.otelInchis, 0, -0.09, -0.03);          // apărătoarea trăgaciului
  piesa(g, 0.008, 0.028, 0.008, CA.otelDeschis, 0, -0.075, -0.035, 60); // trăgaciul
  piesa(g, 0.04, 0.04, 0.12, CA.otelInchis, 0, -0.005, 0.15);          // tubul patului
  piesa(g, 0.06, 0.09, 0.12, CA.otel, 0, -0.02, 0.26, 20);             // patul
  piesa(g, 0.066, 0.1, 0.02, CA.negru, 0, -0.02, 0.33);
  const mobil = piesa(g, 0.004, 0.026, 0.06, CA.otelDeschis, 0.037, 0.015, -0.08, 80); // capacul de evacuare
  piesa(g, 0.02, 0.014, 0.03, CA.otelDeschis, 0.04, 0.03, 0.04, 80);   // maneta de armare
  g.userData = {
    sold: new THREE.Vector3(0.2, -0.19, -0.42), zoom: new THREE.Vector3(0, -0.09, -0.3), gura: -0.74,
    mobil, cursa: 0.03, incarcator, port: new THREE.Vector3(0.045, 0.015, -0.08), tub: 'mic',
  };
  return g;
}

function modelLuneta() {
  const g = new THREE.Group();
  piesa(g, 0.065, 0.07, 0.3, CA.otelInchis, 0, 0, -0.08, 50);          // corpul
  piesa(g, 0.03, 0.03, 0.55, CA.otelInchis, 0, 0.01, -0.5, 70);        // țeava lungă
  piesa(g, 0.046, 0.046, 0.07, CA.negru, 0, 0.01, -0.8);               // gura
  for (let i = 0; i < 3; i++) piesa(g, 0.048, 0.012, 0.012, CA.otel, 0, 0.01, -0.78 + i * 0.02);
  piesa(g, 0.075, 0.07, 0.34, CA.lemn, 0, -0.025, -0.33);              // lemnul din față
  piesa(g, 0.07, 0.1, 0.3, CA.lemn, 0, -0.03, 0.2);                    // patul de lemn
  piesa(g, 0.06, 0.03, 0.14, CA.lemnInchis, 0, 0.035, 0.2);            // sprijinul pentru obraz
  piesa(g, 0.072, 0.12, 0.025, CA.negru, 0, -0.03, 0.36);              // talpa patului
  piesa(g, 0.05, 0.1, 0.05, CA.lemn, 0, -0.085, 0.03).rotation.x = -0.3; // mânerul
  piesa(g, 0.01, 0.01, 0.06, CA.otelInchis, 0, -0.075, -0.06);         // apărătoarea trăgaciului
  piesa(g, 0.008, 0.025, 0.008, CA.alama, 0, -0.06, -0.06, 80);
  // luneta mare
  piesa(g, 0.055, 0.055, 0.32, CA.negru, 0, 0.088, -0.1, 30);
  piesa(g, 0.076, 0.076, 0.07, CA.negru, 0, 0.088, -0.27, 30);
  piesa(g, 0.068, 0.068, 0.05, CA.negru, 0, 0.088, 0.07, 30);
  piesa(g, 0.062, 0.062, 0.004, lentila, 0, 0.088, -0.306);
  piesa(g, 0.05, 0.05, 0.004, lentila, 0, 0.088, 0.096);
  piesa(g, 0.03, 0.03, 0.03, CA.otel, 0, 0.128, -0.1, 50);             // rotițele de reglaj
  piesa(g, 0.03, 0.03, 0.03, CA.otel, 0.042, 0.088, -0.1, 50);
  piesa(g, 0.078, 0.01, 0.01, CA.alama, 0, 0.088, -0.235, 80);         // inel de alamă
  for (const z of [-0.2, 0.0]) piesa(g, 0.04, 0.035, 0.03, CA.otel, 0, 0.048, z, 40); // suporturile
  const mobil = grupLa(g, 0, 0, 0);                                     // închizătorul (se trage înapoi)
  piesa(mobil, 0.06, 0.015, 0.015, CA.otelDeschis, 0.05, 0.015, 0.02, 80);
  piesa(mobil, 0.026, 0.026, 0.026, CA.otelDeschis, 0.085, 0.0, 0.02, 80);
  const incarcator = grupLa(g, 0, -0.075, -0.14);
  piesa(incarcator, 0.05, 0.06, 0.08, CA.negru, 0, 0, 0);
  for (const sx of [-1, 1]) piesa(g, 0.012, 0.012, 0.2, CA.otel, sx * 0.025, -0.07, -0.5); // bipiedul strâns
  g.userData = {
    sold: new THREE.Vector3(0.2, -0.2, -0.45), zoom: new THREE.Vector3(0, -0.09, -0.3), gura: -0.84,
    mobil, cursa: 0.07, incarcator, port: new THREE.Vector3(0.045, 0.02, -0.02), tub: 'mare',
  };
  return g;
}

function modelMitraliera() {
  const g = new THREE.Group();
  const accent = 0x7bc67e;
  piesa(g, 0.07, 0.085, 0.28, CA.otel, 0, 0, -0.07, 30);               // corpul
  piesa(g, 0.06, 0.02, 0.24, CA.otelInchis, 0, 0.05, -0.07, 40);       // capacul de sus
  piesa(g, 0.052, 0.052, 0.12, CA.otelInchis, 0, 0.01, -0.27, 40);     // apărătoarea țevii
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) piesa(g, 0.004, 0.016, 0.016, CA.negru, sx * 0.027, 0.01, -0.235 - i * 0.032);
  piesa(g, 0.042, 0.042, 0.06, CA.negru, 0, 0.01, -0.36);              // gura
  piesa(g, 0.044, 0.008, 0.062, accent, 0, 0.01, -0.36);
  const incarcator = grupLa(g, 0, -0.13, -0.1);                        // încărcătorul lung
  piesa(incarcator, 0.045, 0.2, 0.055, accent, 0, 0, 0);
  piesa(incarcator, 0.05, 0.02, 0.06, CA.negru, 0, -0.105, 0);
  for (let i = 0; i < 4; i++) piesa(incarcator, 0.047, 0.008, 0.04, CA.otelInchis, 0, 0.06 - i * 0.04, 0);
  piesa(g, 0.045, 0.1, 0.05, CA.negru, 0, -0.085, 0.05).rotation.x = -0.2; // mânerul
  piesa(g, 0.01, 0.01, 0.06, CA.otelInchis, 0, -0.06, -0.01);
  piesa(g, 0.008, 0.025, 0.008, CA.otelDeschis, 0, -0.05, -0.01, 60);
  for (const sx of [-1, 1]) piesa(g, 0.012, 0.012, 0.16, CA.otelDeschis, sx * 0.025, 0, 0.15, 60); // patul pliabil
  piesa(g, 0.065, 0.07, 0.015, CA.negru, 0, -0.01, 0.23);
  for (const sx of [-1, 1]) piesa(g, 0.01, 0.03, 0.015, CA.otelInchis, sx * 0.014, 0.075, 0.02); // cătarea din spate
  piesa(g, 0.012, 0.035, 0.012, CA.otelInchis, 0, 0.075, -0.18);       // cătarea din față
  const mobil = piesa(g, 0.022, 0.02, 0.04, CA.otelDeschis, 0, 0.065, -0.03, 80); // maneta
  g.userData = {
    sold: new THREE.Vector3(0.19, -0.18, -0.38), zoom: new THREE.Vector3(0, -0.08, -0.28), gura: -0.39,
    mobil, cursa: 0.025, incarcator, port: new THREE.Vector3(0.04, 0.02, -0.05), tub: 'mic',
  };
  return g;
}

function modelAlice() {
  const g = new THREE.Group();
  piesa(g, 0.075, 0.09, 0.26, CA.otelInchis, 0, 0, -0.02, 50);         // corpul
  for (const sx of [-1, 1]) piesa(g, 0.004, 0.04, 0.14, CA.alama, sx * 0.039, 0.005, -0.02, 80); // gravuri de alamă
  piesa(g, 0.045, 0.045, 0.5, CA.otelInchis, 0, 0.025, -0.38, 70);     // țeava groasă
  piesa(g, 0.04, 0.04, 0.42, CA.otel, 0, -0.025, -0.34, 40);           // tubul cu cartușe
  piesa(g, 0.05, 0.1, 0.03, CA.negru, 0, 0, -0.56);                    // clema
  piesa(g, 0.015, 0.01, 0.48, CA.negru, 0, 0.052, -0.38);              // nervura de sus
  piesa(g, 0.016, 0.016, 0.016, CA.alama, 0, 0.064, -0.61, 80);        // cătarea de alamă
  const mobil = grupLa(g, 0, -0.03, -0.33);                            // pompa
  piesa(mobil, 0.07, 0.06, 0.17, CA.lemn, 0, 0, 0);
  for (let i = 0; i < 4; i++) piesa(mobil, 0.072, 0.008, 0.012, CA.lemnInchis, 0, -0.01, -0.06 + i * 0.04);
  piesa(g, 0.055, 0.09, 0.07, CA.lemn, 0, -0.06, 0.09);                // gâtul patului
  const pat = piesa(g, 0.07, 0.1, 0.26, CA.lemn, 0, -0.04, 0.24);      // patul de lemn
  pat.rotation.x = 0.08;
  piesa(g, 0.072, 0.11, 0.022, CA.negru, 0, -0.055, 0.37);
  piesa(g, 0.01, 0.01, 0.06, CA.otelInchis, 0, -0.065, 0.02);
  piesa(g, 0.008, 0.025, 0.008, CA.alama, 0, -0.05, 0.02, 80);
  for (let i = 0; i < 4; i++) {                                        // cartușe de rezervă pe pat
    piesa(g, 0.016, 0.036, 0.022, 0xc0392b, 0.043, -0.02, 0.17 + i * 0.03);
    piesa(g, 0.017, 0.012, 0.023, CA.alama, 0.043, -0.044, 0.17 + i * 0.03, 80);
  }
  g.userData = {
    sold: new THREE.Vector3(0.21, -0.2, -0.42), zoom: new THREE.Vector3(0, -0.072, -0.32), gura: -0.63,
    mobil, cursa: 0.08, incarcator: null, port: new THREE.Vector3(0.045, 0.01, -0.03), tub: 'alice',
  };
  return g;
}

function modelPistol() {
  const g = new THREE.Group();
  const accent = 0xd96c9b;
  piesa(g, 0.045, 0.04, 0.17, CA.otelInchis, 0, -0.005, -0.1, 30);     // rama
  const mobil = grupLa(g, 0, 0, 0);                                    // culisa (sare înapoi la foc)
  piesa(mobil, 0.05, 0.045, 0.2, CA.otelDeschis, 0, 0.035, -0.1, 90);
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) piesa(mobil, 0.004, 0.035, 0.006, CA.otelInchis, sx * 0.026, 0.035, -0.02 + i * 0.012);
  piesa(mobil, 0.052, 0.014, 0.03, CA.negru, 0, 0.048, -0.08);         // fereastra de evacuare
  piesa(mobil, 0.01, 0.015, 0.01, CA.otelInchis, 0, 0.065, -0.19);     // cătarea din față
  for (const sx of [-1, 1]) piesa(mobil, 0.01, 0.015, 0.01, CA.otelInchis, sx * 0.013, 0.065, -0.01);
  piesa(g, 0.024, 0.024, 0.01, CA.negru, 0, 0.035, -0.202);            // gura țevii
  const maner = piesa(g, 0.045, 0.12, 0.065, accent, 0, -0.08, -0.02); // mânerul colorat
  maner.rotation.x = -0.25;
  const placa = piesa(g, 0.05, 0.016, 0.07, CA.negru, 0, -0.14, 0.0);
  placa.rotation.x = -0.25;
  piesa(g, 0.012, 0.01, 0.06, CA.otelInchis, 0, -0.045, -0.08);        // apărătoarea trăgaciului
  piesa(g, 0.012, 0.03, 0.01, CA.otelInchis, 0, -0.033, -0.11);
  piesa(g, 0.008, 0.025, 0.008, CA.alama, 0, -0.035, -0.07, 80);       // trăgaciul
  piesa(g, 0.015, 0.025, 0.015, CA.otelInchis, 0, 0.05, 0.005);        // cocoșul
  g.userData = {
    sold: new THREE.Vector3(0.17, -0.17, -0.38), zoom: new THREE.Vector3(0, -0.072, -0.3), gura: -0.21,
    mobil, cursa: 0.045, incarcator: null, port: new THREE.Vector3(0.03, 0.05, -0.08), tub: 'mic',
  };
  return g;
}

const modeleArme = ARME.map((a) => a.model());
modeleArme.forEach((m, i) => { cameraArma.add(m); m.visible = i === armaCurenta; });

// ---------- Mâinile tale, voxel, cu culoarea pielii și a hainelor ----------
const matMana = new THREE.MeshLambertMaterial({ color: 0xffffff });
const matManeca = new THREE.MeshLambertMaterial({ color: 0xffffff });
// unde stau mâinile pe fiecare armă: [mâna care trage, mâna care sprijină]
const MAINI = [
  [[0, -0.09, 0.04], [0, -0.06, -0.38]],    // RIFLE
  [[0, -0.09, 0.03], [0, -0.075, -0.36]],   // SNIPER
  [[0, -0.09, 0.05], [0, -0.04, -0.27]],    // SMG
  [[0, -0.09, 0.08], [0, -0.065, -0.33]],   // SHOTGUN (a doua mână stă pe pompă)
  [[0, -0.09, -0.01], [-0.035, -0.11, -0.03]], // PISTOL
];
function mana(parinte, poz, rotireY) {
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  pivot.position.set(...poz);
  pivot.rotation.set(0.35, rotireY, 0);
  const palma = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.08), matMana);
  const maneca = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.4), matManeca);
  maneca.position.z = 0.23;
  pivot.add(palma, maneca);
  parinte.add(pivot);
}
modeleArme.forEach((m, i) => {
  const D = m.userData;
  D.mobilBaza = D.mobil.position.z; // de aici pleacă piesa care se mișcă
  if (D.incarcator) D.incarcatorBaza = D.incarcator.position.clone();
  mana(m, MAINI[i][0], 0.25);
  if (i === 3) {
    // la shotgun, mâna stă pe pompă și se mișcă odată cu ea
    const p = MAINI[i][1];
    mana(D.mobil, [p[0], p[1] - D.mobil.position.y, p[2] - D.mobil.position.z], -0.6);
  } else {
    mana(m, MAINI[i][1], -0.6);
  }
});

// ---------- Tuburile de cartuș care sar din armă ----------
const tuburi = [];
const geoTub = { mic: new THREE.BoxGeometry(0.012, 0.012, 0.03), mare: new THREE.BoxGeometry(0.016, 0.016, 0.045), alice: new THREE.BoxGeometry(0.022, 0.022, 0.05) };
function scoateTub(model) {
  const D = model.userData;
  model.updateMatrixWorld(true);
  const tub = new THREE.Mesh(geoTub[D.tub], M(D.tub === 'alice' ? 0xc0392b : CA.alama, 80));
  tub.position.copy(model.localToWorld(D.port.clone())); // cameraArma stă în origine, deci "lume" = ecran
  scenaArma.add(tub);
  tuburi.push({ mesh: tub, vel: new THREE.Vector3(0.9 + Math.random() * 0.5, 1.1 + Math.random() * 0.5, 0.2), viata: 0.6 });
}
function actualizeazaTuburi(dt) {
  for (let i = tuburi.length - 1; i >= 0; i--) {
    const t = tuburi[i];
    t.viata -= dt;
    t.vel.y -= 7 * dt;
    t.mesh.position.addScaledVector(t.vel, dt);
    t.mesh.rotation.x += dt * 18;
    t.mesh.rotation.y += dt * 11;
    if (t.viata <= 0) { scenaArma.remove(t.mesh); tuburi.splice(i, 1); }
  }
}
function actualizeazaMaini() {
  matMana.color.set(OPTIUNI_PERSONAJ[1].valori[aspectMeu[1]]);
  matManeca.color.set(OPTIUNI_PERSONAJ[4].valori[aspectMeu[4]]);
}
actualizeazaMaini();

// flacăra de la țeavă
const flacara = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
flacara.visible = false;
function lipesteFlacara() {
  const m = modeleArme[armaCurenta];
  m.add(flacara);
  flacara.position.set(0, 0.02, m.userData.gura);
}
lipesteFlacara();

// ---------- Controale ----------
document.addEventListener('mousedown', (e) => {
  if (!document.pointerLockElement) return;
  if (e.button === 0) mouseApasat = true;
  if (e.button === 2) vreaZoom = true;
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) { mouseApasat = false; aTrasLaApasare = false; }
  if (e.button === 2) vreaZoom = false;
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (!document.pointerLockElement) return;
  const cifra = e.code.startsWith('Digit') ? Number(e.code.slice(5)) : 0;
  // când ești mort, tastele 1-4 aleg clasa pentru următoarea viață
  if (jucator.mort) {
    if (cifra >= 1 && cifra <= CLASE.length) alegeClasa(cifra - 1);
    return;
  }
  if (e.code === 'KeyR') reincarca();
  if (e.code === 'KeyQ') schimbaSlot(1 - slotCurent);
  if (cifra === 1 || cifra === 2) schimbaSlot(cifra - 1);
});
document.addEventListener('wheel', () => {
  if (!document.pointerLockElement) return;
  schimbaSlot(1 - slotCurent);
});

// Arăți arma cu numărul i (din lista ARME)
function arataArma(i) {
  armaCurenta = i;
  seReincarca = false;
  modeleArme.forEach((m, k) => { m.visible = k === i; });
  lipesteFlacara();
}

// 0 = arma principală, 1 = cea secundară
function schimbaSlot(s) {
  if (s === slotCurent || jucator.mort || schimbare > 0) return;
  slotCurent = s;
  schimbare = 0.35;
  arataArma(CLASE[clasaCurenta].arme[s]);
}

// Clasa aleasă devine clasa ta (se apelează când reapari)
function aplicaClasa() {
  clasaCurenta = clasaAleasa;
  const c = CLASE[clasaCurenta];
  slotCurent = 0;
  schimbare = 0;
  arataArma(c.arme[0]);
  jucator.viataMax = c.viata;
  construiesteSloturi();
}

function reincarca() {
  const a = ARME[armaCurenta], s = stareArme[armaCurenta];
  if (seReincarca || s.munitie === a.incarcator || jucator.mort) return;
  seReincarca = true;
  timpReincarcare = a.reincarcare;
  sunet('reincarcare');
}

function reseteazaArme() {
  stareArme.forEach((s, i) => { s.munitie = ARME[i].incarcator; });
  seReincarca = false;
  zoomProcent = 0;
  mouseApasat = false;
  vreaZoom = false;
}

// Cât de mult se împrăștie gloanțele acum (depinde de mișcare, aer, ghemuire, țintire)
function calculeazaImprastiere() {
  const a = ARME[armaCurenta];
  const viteza = Math.hypot(jucator.vel.x, jucator.vel.z);
  let sp = a.imprastiere + a.imprastiereMiscare * Math.min(viteza / SETARI.jucator.viteza, 1.5);
  if (!jucator.peSol) sp += 0.04;
  if (jucator.ghemuit && jucator.alunecare <= 0) sp *= 0.7;
  const spZoom = a.imprastiereZoom !== undefined ? a.imprastiereZoom : sp * 0.35;
  return sp + (spZoom - sp) * zoomProcent;
}

// ---------- Tragerea ----------
const razaGlont = new THREE.Raycaster();

// O direcție aleatoare într-un con în jurul centrului ecranului
function directieCuImprastiere(sp) {
  return new THREE.Vector3((Math.random() - 0.5) * 2 * sp, (Math.random() - 0.5) * 2 * sp, -1)
    .normalize().applyQuaternion(camera.quaternion);
}

function trage() {
  const a = ARME[armaCurenta], s = stareArme[armaCurenta];
  s.munitie--;

  camera.updateMatrixWorld();
  const gura = camera.localToWorld(new THREE.Vector3(0.18 * (1 - zoomProcent), -0.12 * (1 - zoomProcent) - 0.05, -0.8));
  const tinte = obiecteHarta.concat(hitboxuriVii());
  const sp = calculeazaImprastiere();
  const numarGloante = a.alice || 1; // pușca cu alice trage mai multe odată

  // adunăm daunele pe fiecare bot, ca să nu-l "omorâm" de 9 ori
  const daunePeBot = new Map();
  const daunePeJucator = new Map(); // la fel, pentru prieteni (multiplayer)
  const capete = [];                // unde s-a oprit fiecare glonț (le trimitem prietenilor)

  for (let g = 0; g < numarGloante; g++) {
    const dir = directieCuImprastiere(sp + (a.imprastiereAlice || 0));
    razaGlont.set(camera.position, dir);
    razaGlont.far = 300;
    const lovituri = razaGlont.intersectObjects(tinte, false);

    let capat;
    if (lovituri.length > 0) {
      const L = lovituri[0];
      capat = L.point;
      const date = L.object.userData;
      if (date.bot) {
        let daune = a.daune * (date.cap ? a.multiplicatorCap : 1);
        if (a.distantaMaxima && L.distance > a.distantaMaxima) daune *= 0.3; // alicele slăbesc departe
        const total = daunePeBot.get(date.bot) || { daune: 0, cap: false };
        total.daune += daune;
        total.cap = total.cap || !!date.cap;
        total.punct = L.point;
        daunePeBot.set(date.bot, total);
        impact(L.point, dir.clone().negate(), date.bot.culoare, numarGloante > 1 ? 3 : 8);
      } else if (date.jucatorRetea) {
        let daune = a.daune * (date.cap ? a.multiplicatorCap : 1);
        if (a.distantaMaxima && L.distance > a.distantaMaxima) daune *= 0.3;
        const total = daunePeJucator.get(date.jucatorRetea) || { daune: 0, cap: false };
        total.daune += daune;
        total.cap = total.cap || !!date.cap;
        total.punct = L.point;
        daunePeJucator.set(date.jucatorRetea, total);
        impact(L.point, dir.clone().negate(), culoareDupaId(date.jucatorRetea), numarGloante > 1 ? 3 : 8);
      } else {
        const normala = L.face ? L.face.normal.clone() : dir.clone().negate();
        impact(L.point, normala, 0xffd9a0, numarGloante > 1 ? 2 : 5);
      }
    } else {
      capat = camera.position.clone().addScaledVector(dir, 300);
    }
    trasor(gura, capat);
    capete.push(capat);
  }

  // aplicăm daunele
  let aLovit = false, aLovitCap = false, aUcis = false;
  for (const [bot, total] of daunePeBot) {
    aLovit = true;
    aLovitCap = aLovitCap || total.cap;
    numarDaune(total.punct, total.daune, total.cap);
    if (retea.mod === 'client') {
      // la client, gazda decide dacă botul moare
      bot.flash = 0.08;
      trimiteLaGazda({ t: 'lovitBot', b: bot.index, daune: Math.round(total.daune), cap: total.cap });
    } else if (ranesteBot(bot, total.daune, total.cap)) {
      aUcis = true;
    }
  }
  for (const [id, total] of daunePeJucator) {
    aLovit = true;
    aLovitCap = aLovitCap || total.cap;
    numarDaune(total.punct, total.daune, total.cap);
    trimiteLovitura(id, Math.round(total.daune), total.cap);
  }
  if (retea.mod !== 'singur') trimiteFoc(gura, capete, armaCurenta);
  if (aLovit) {
    jucator.timpDeLaLupta = 0; // și când lovești tu ești "în luptă" (nu te vindeci)
    arataHitmarker(aLovitCap, aUcis);
    sunet(aLovitCap ? 'cap' : 'lovit');
  }

  flacara.visible = true;
  flacara.rotation.z = Math.random() * Math.PI;
  flacara.scale.setScalar((0.8 + Math.random() * 0.6) * (a.alice ? 1.6 : 1));
  timpFlacara = 0.04;
  luminaFlacara.position.copy(gura);
  luminaFlacara.intensity = 3;

  reculVizual = Math.min(0.15, a.recul * 3 + 0.02);
  jucator.pitch += a.recul * (0.7 + Math.random() * 0.6);
  jucator.yaw += (Math.random() - 0.5) * a.recul * 0.5;

  sunet(a.sunet);
  alerteazaBoti(jucator.poz);
  if (!(a.luneta && zoomProcent > 0.85)) scoateTub(modeleArme[armaCurenta]);

  if (s.munitie === 0) reincarca();
}

// ---------- Actualizare în fiecare cadru ----------
function actualizeazaArme(dt) {
  timpArma += dt;
  const a = ARME[armaCurenta], s = stareArme[armaCurenta];
  const model = modeleArme[armaCurenta];

  if (schimbare > 0) schimbare -= dt;
  if (seReincarca) {
    timpReincarcare -= dt;
    if (timpReincarcare <= 0) { seReincarca = false; s.munitie = a.incarcator; }
  }

  // țintire (zoom)
  const tintaZoom = (vreaZoom && !seReincarca && schimbare <= 0 && !jucator.mort) ? 1 : 0;
  zoomProcent += (tintaZoom - zoomProcent) * Math.min(1, dt * 12);
  if (Math.abs(tintaZoom - zoomProcent) < 0.002) zoomProcent = tintaZoom;
  camera.fov = SETARI.camera.fov + (a.fovZoom - SETARI.camera.fov) * zoomProcent;
  camera.updateProjectionMatrix();

  // tragere
  if (mouseApasat && !jucator.mort && schimbare <= 0 && !seReincarca) {
    if (s.munitie <= 0) {
      if (!aTrasLaApasare) { sunet('gol'); reincarca(); aTrasLaApasare = true; }
    } else if ((a.automat || !aTrasLaApasare) && timpJoc - s.ultimaTragere >= a.cadenta) {
      trage();
      s.ultimaTragere = timpJoc;
      aTrasLaApasare = true;
    }
  }

  // poziția armei pe ecran: legănare când mergi, recul, reîncărcare
  reculVizual *= Math.max(0, 1 - dt * 12);
  const viteza = Math.hypot(jucator.vel.x, jucator.vel.z);
  const balans = (jucator.peSol ? Math.min(viteza / 8, 1.2) : 0) * (1 - zoomProcent);
  model.position.lerpVectors(model.userData.sold, model.userData.zoom, zoomProcent);
  model.position.x += Math.sin(timpArma * 10) * 0.012 * balans;
  model.position.y += Math.abs(Math.cos(timpArma * 10)) * 0.012 * balans;
  model.position.z += reculVizual;

  let rotX = reculVizual * 2;
  const D = model.userData;
  if (seReincarca) {
    const p = 1 - timpReincarcare / a.reincarcare;
    rotX -= Math.sin(p * Math.PI) * 0.7;
    model.position.y -= Math.sin(p * Math.PI) * 0.1;
    // încărcătorul iese pe jos, apoi intră unul nou
    if (D.incarcator) D.incarcator.position.y = D.incarcatorBaza.y - Math.pow(Math.sin(p * Math.PI), 0.6) * 0.35;
  } else if (D.incarcator) {
    D.incarcator.position.copy(D.incarcatorBaza);
  }

  // piesa care se mișcă la fiecare foc: închizătorul, pompa sau culisa
  const durataCiclu = Math.min(a.cadenta * 0.85, 0.55);
  const t = (timpJoc - s.ultimaTragere) / durataCiclu;
  D.mobil.position.z = D.mobilBaza + (t >= 0 && t < 1 ? Math.sin(t * Math.PI) * D.cursa : 0);
  actualizeazaTuburi(dt);
  if (schimbare > 0) model.position.y -= schimbare * 0.8;
  if (jucator.mort) model.position.y -= 0.5;
  model.rotation.x = rotX;

  // când țintești cu luneta, arma dispare și vezi prin lunetă
  model.visible = !(a.luneta && zoomProcent > 0.85);

  if (timpFlacara > 0) {
    timpFlacara -= dt;
    if (timpFlacara <= 0) flacara.visible = false;
  }
}
