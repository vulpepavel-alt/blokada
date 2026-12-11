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

// ---------- Modelele armelor, din cutii ----------
// sold = unde stă arma normal, zoom = unde stă când țintești, gura = capătul țevii
function piesa(grup, w, h, d, culoare, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: culoare }));
  m.position.set(x, y, z);
  grup.add(m);
  return m;
}

function modelPusca() {
  const g = new THREE.Group();
  const negru = 0x2b2b33, gri = 0x4a4a55, accent = 0xf2a541;
  piesa(g, 0.07, 0.09, 0.42, gri, 0, 0, -0.12);           // corpul
  piesa(g, 0.035, 0.035, 0.3, negru, 0, 0.015, -0.47);    // țeava
  piesa(g, 0.05, 0.14, 0.07, accent, 0, -0.1, -0.12);     // încărcătorul
  piesa(g, 0.045, 0.1, 0.05, negru, 0, -0.08, 0.04);      // mânerul
  piesa(g, 0.06, 0.08, 0.18, gri, 0, -0.01, 0.17);        // patul
  piesa(g, 0.03, 0.035, 0.1, accent, 0, 0.06, -0.08);     // cătarea
  g.userData = { sold: new THREE.Vector3(0.2, -0.19, -0.42), zoom: new THREE.Vector3(0, -0.077, -0.3), gura: -0.63 };
  return g;
}

function modelLuneta() {
  const g = new THREE.Group();
  const negru = 0x24262b, corp = 0x2f4f4f, accent = 0x4ecdc4;
  piesa(g, 0.07, 0.1, 0.5, corp, 0, 0, -0.15);            // corpul
  piesa(g, 0.03, 0.03, 0.5, negru, 0, 0.02, -0.62);       // țeava lungă
  piesa(g, 0.065, 0.065, 0.3, negru, 0, 0.09, -0.12);     // luneta
  piesa(g, 0.07, 0.07, 0.02, accent, 0, 0.09, -0.28);     // lentila
  piesa(g, 0.07, 0.12, 0.25, corp, 0, -0.02, 0.2);        // patul
  piesa(g, 0.045, 0.1, 0.05, negru, 0, -0.08, 0.02);      // mânerul
  piesa(g, 0.05, 0.08, 0.06, accent, 0, -0.08, -0.15);    // încărcătorul
  g.userData = { sold: new THREE.Vector3(0.2, -0.2, -0.45), zoom: new THREE.Vector3(0, -0.09, -0.3), gura: -0.87 };
  return g;
}

function modelMitraliera() {
  const g = new THREE.Group();
  const negru = 0x24262b, corp = 0x3a3f4a, accent = 0x7bc67e;
  piesa(g, 0.07, 0.09, 0.3, corp, 0, 0, -0.08);           // corpul scurt
  piesa(g, 0.03, 0.03, 0.14, negru, 0, 0.015, -0.3);      // țeava scurtă
  piesa(g, 0.045, 0.2, 0.06, accent, 0, -0.13, -0.08);    // încărcător lung
  piesa(g, 0.045, 0.1, 0.05, negru, 0, -0.08, 0.04);      // mânerul
  piesa(g, 0.05, 0.06, 0.12, corp, 0, 0, 0.13);           // pat mic
  piesa(g, 0.03, 0.03, 0.06, accent, 0, 0.06, -0.05);     // cătarea
  g.userData = { sold: new THREE.Vector3(0.19, -0.18, -0.38), zoom: new THREE.Vector3(0, -0.075, -0.28), gura: -0.38 };
  return g;
}

function modelAlice() {
  const g = new THREE.Group();
  const negru = 0x2a2a2a, lemn = 0x6b4226, lemnDeschis = 0x8b5a3c;
  piesa(g, 0.08, 0.1, 0.35, negru, 0, 0, -0.05);          // corpul
  piesa(g, 0.05, 0.05, 0.45, negru, 0, 0.02, -0.4);       // țeava groasă
  piesa(g, 0.07, 0.06, 0.18, lemnDeschis, 0, -0.04, -0.35); // pompa
  piesa(g, 0.07, 0.11, 0.25, lemn, 0, -0.02, 0.22);       // patul de lemn
  piesa(g, 0.045, 0.1, 0.05, lemn, 0, -0.08, 0.06);       // mânerul
  piesa(g, 0.02, 0.025, 0.02, 0xe05a47, 0, 0.055, -0.6);  // cătarea roșie
  g.userData = { sold: new THREE.Vector3(0.21, -0.2, -0.42), zoom: new THREE.Vector3(0, -0.067, -0.32), gura: -0.63 };
  return g;
}

function modelPistol() {
  const g = new THREE.Group();
  const negru = 0x2b2b33, accent = 0xd96c9b;
  piesa(g, 0.05, 0.06, 0.22, negru, 0, 0.02, -0.12);      // țeava + corpul
  const maner = piesa(g, 0.045, 0.13, 0.06, accent, 0, -0.07, -0.03); // mânerul colorat
  maner.rotation.x = -0.25;
  piesa(g, 0.015, 0.02, 0.02, accent, 0, 0.06, -0.21);    // cătarea
  g.userData = { sold: new THREE.Vector3(0.17, -0.17, -0.38), zoom: new THREE.Vector3(0, -0.06, -0.3), gura: -0.24 };
  return g;
}

const modeleArme = ARME.map((a) => a.model());
modeleArme.forEach((m, i) => { cameraArma.add(m); m.visible = i === armaCurenta; });

// ---------- Mâinile tale, voxel, cu culoarea pielii și a hainelor ----------
const matMana = new THREE.MeshLambertMaterial({ color: 0xffffff });
const matManeca = new THREE.MeshLambertMaterial({ color: 0xffffff });
// unde stau mâinile pe fiecare armă: [mâna care trage, mâna care sprijină]
const MAINI = [
  [[0, -0.075, 0.05], [0, -0.06, -0.3]],    // RIFLE
  [[0, -0.075, 0.03], [0, -0.06, -0.36]],   // SNIPER
  [[0, -0.075, 0.05], [0, -0.06, -0.2]],    // SMG
  [[0, -0.075, 0.07], [0, -0.075, -0.35]],  // SHOTGUN
  [[0, -0.09, -0.01], [-0.035, -0.11, -0.03]], // PISTOL
];
function mana(model, poz, rotireY) {
  const pivot = new THREE.Group();
  pivot.rotation.order = 'YXZ';
  pivot.position.set(...poz);
  pivot.rotation.set(0.35, rotireY, 0);
  const palma = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.065, 0.08), matMana);
  const maneca = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.4), matManeca);
  maneca.position.z = 0.23;
  pivot.add(palma, maneca);
  model.add(pivot);
}
modeleArme.forEach((m, i) => {
  mana(m, MAINI[i][0], 0.25);
  mana(m, MAINI[i][1], -0.6);
});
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
  if (seReincarca) {
    const p = 1 - timpReincarcare / a.reincarcare;
    rotX -= Math.sin(p * Math.PI) * 0.7;
    model.position.y -= Math.sin(p * Math.PI) * 0.1;
  }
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
