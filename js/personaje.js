// ============================================================
// PERSONAJE.JS — personajele voxel (cap mare, corp mic) și
// tot ce ține de "cum arată": rasă, piele, păr, haine, pălărie.
//
// Un "aspect" e o listă de 6 numere, ex: [1, 0, 3, 2, 4, 1]
//   = rasa 1, pielea 0, părul 3, culoarea părului 2, hainele 4, pălăria 1
// Așa e ușor de salvat și de trimis prin rețea.
// ============================================================

const OPTIUNI_PERSONAJ = [
  { eticheta: 'RACE', valori: ['HUMAN', 'ELF', 'ORC', 'LIZARDFOLK'] },
  { eticheta: 'SKIN', culori: true, valori: ['#f1c9a5', '#e0ac85', '#c68a5e', '#8d5a3b', '#7fbf5a', '#5d9e6e', '#8fc7d8', '#b9a1e0'] },
  { eticheta: 'HAIR', valori: ['NONE', 'SHORT', 'SPIKY', 'LONG', 'MOHAWK'] },
  { eticheta: 'HAIR COLOR', culori: true, valori: ['#2b1d14', '#6b4226', '#c8873a', '#f2d16b', '#e8e8e8', '#d9453b', '#4a7bd9', '#9b59d0'] },
  { eticheta: 'OUTFIT', culori: true, valori: ['#3f6fd1', '#c0392b', '#2e9e5b', '#8e44ad', '#e67e22', '#34495e', '#d4ac0d', '#e8e2d0'] },
  { eticheta: 'HAT', valori: ['NONE', 'WIZARD HAT', 'HORNED HELMET', 'BANDANA'] },
];

// Verificăm un aspect (poate veni de pe rețea, deci nu avem încredere în el)
function aspectValid(lista) {
  return OPTIUNI_PERSONAJ.map((o, i) => {
    const v = Array.isArray(lista) ? Math.floor(Number(lista[i])) : 0;
    return Number.isFinite(v) && v >= 0 && v < o.valori.length ? v : 0;
  });
}

function incarcaAspect() {
  try { return aspectValid(JSON.parse(localStorage.getItem('blokada-aspect'))); } catch (e) { return [0, 1, 1, 1, 0, 0]; }
}
let aspectMeu = localStorage.getItem('blokada-aspect') ? incarcaAspect() : [0, 1, 1, 1, 0, 0];

function salveazaAspect() {
  localStorage.setItem('blokada-aspect', JSON.stringify(aspectMeu));
}

// O bucată de corp. Dacă are "date" (un bot sau un prieten), glonțul o poate lovi.
function piesaPersonaj(parinte, w, h, d, mat, x, y, z, model, date, cap) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  if (date) {
    m.userData = { ...date, cap };
    model.hitbox.push(m);
  }
  parinte.add(m);
  return m;
}

// Numele care plutește deasupra capului
function etichetaNume(text, culoare) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 34px Segoe UI, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.7)';
  g.strokeText(text, 128, 42);
  g.fillStyle = '#' + new THREE.Color(culoare).getHexString();
  g.fillText(text, 128, 42);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
  sprite.scale.set(1.6, 0.4, 1);
  return sprite;
}

// ============================================================
// Construiește un personaj voxel. Îl folosim pentru boți, prieteni și previzualizare.
//   aspect      = cele 6 numere
//   culoareNume = culoarea numelui de deasupra capului
//   date        = ce scrie pe bucățile care pot fi lovite, ex: { bot } sau { jucatorRetea: 'id' }
// Personajul privește spre +z și are picioarele la y = 0.
// ============================================================
function creeazaPersonaj(aspect, culoareNume, nume, date) {
  const [rasa, iPiele, par, iPar, iHaine, palarie] = aspectValid(aspect);
  const O = OPTIUNI_PERSONAJ;
  const model = { grup: new THREE.Group(), hitbox: [], picioare: [], materiale: [], suportArma: null, armeCache: {}, armaIndex: -1 };
  const grup = model.grup;
  grup.rotation.order = 'YXZ';

  const mat = (culoare) => {
    const m = new THREE.MeshLambertMaterial({ color: culoare });
    model.materiale.push(m); // le ținem minte ca să clipească alb când e lovit
    return m;
  };
  const culoarePiele = new THREE.Color(O[1].valori[iPiele]);
  const culoareHaine = new THREE.Color(O[4].valori[iHaine]);
  const piele = mat(culoarePiele);
  const pieleInchisa = mat(culoarePiele.clone().multiplyScalar(0.78));
  const haine = mat(culoareHaine);
  const haineInchise = mat(culoareHaine.clone().multiplyScalar(0.55));
  const parM = mat(O[3].valori[iPar]);
  const cizme = mat(0x5a3a22);
  const negru = mat(0x1d1426);
  const alb = mat(0xf4f1e6);
  const metal = mat(0xa3a9b3);
  const auriu = mat(0xf2c14e);

  // p(...) = o bucată; lovibil = poate fi lovită de gloanțe; cap = e capul (headshot)
  const p = (parinte, w, h, d, m, x, y, z, lovibil = false, cap = false) =>
    piesaPersonaj(parinte, w, h, d, m, x, y, z, model, lovibil ? date : null, cap);

  // ---- picioarele (se rotesc din șold) ----
  model.picioare = [-0.15, 0.15].map((x) => {
    const sold = new THREE.Group();
    sold.position.set(x, 0.55, 0);
    grup.add(sold);
    p(sold, 0.22, 0.4, 0.24, haineInchise, 0, -0.2, 0, true);
    p(sold, 0.25, 0.16, 0.3, cizme, 0, -0.47, 0.03, true);
    return sold;
  });

  // ---- corpul ----
  const lat = rasa === 2 ? 0.7 : 0.6; // orcii sunt mai lați
  p(grup, lat, 0.52, 0.36, haine, 0, 0.81, 0, true);
  p(grup, lat + 0.02, 0.08, 0.38, cizme, 0, 0.6, 0);       // cureaua
  p(grup, 0.1, 0.08, 0.02, auriu, 0, 0.6, 0.195);          // catarama
  p(grup, 0.24, 0.1, 0.02, haineInchise, 0, 1.0, 0.185);   // gulerul

  // ---- capul (mare, ca la personajele voxel) ----
  const cap = new THREE.Group();
  cap.position.set(0, 1.07, 0);
  grup.add(cap);
  p(cap, 0.62, 0.62, 0.62, piele, 0, 0.31, 0, true, true);
  for (const sx of [-1, 1]) {
    p(cap, 0.1, 0.14, 0.02, negru, sx * 0.13, 0.34, 0.315); // ochii
    p(cap, 0.04, 0.05, 0.01, alb, sx * 0.13 + 0.025, 0.37, 0.327);
  }
  p(cap, 0.14, 0.03, 0.01, pieleInchisa, 0, 0.16, 0.312); // gura

  // ---- ce are special fiecare rasă ----
  if (rasa === 0) {
    p(cap, 0.08, 0.1, 0.06, pieleInchisa, 0, 0.25, 0.34); // nasul
  } else if (rasa === 1) {
    for (const sx of [-1, 1]) { // urechi lungi și ascuțite
      const ureche = p(cap, 0.07, 0.34, 0.1, piele, sx * 0.37, 0.43, -0.02);
      ureche.rotation.z = -sx * 0.75;
    }
  } else if (rasa === 2) {
    for (const sx of [-1, 1]) p(cap, 0.06, 0.12, 0.06, alb, sx * 0.14, 0.17, 0.33); // colți
    p(cap, 0.52, 0.06, 0.04, pieleInchisa, 0, 0.44, 0.32); // sprâncene groase
  } else {
    p(cap, 0.4, 0.2, 0.26, piele, 0, 0.17, 0.42);           // botul de șopârlă
    for (const sx of [-1, 1]) p(cap, 0.04, 0.03, 0.01, negru, sx * 0.08, 0.22, 0.555);
    for (let i = 0; i < 3; i++) p(cap, 0.08, 0.12, 0.1, pieleInchisa, 0, 0.66, 0.16 - i * 0.2); // creasta
    const coada = p(grup, 0.16, 0.16, 0.55, piele, 0, 0.5, -0.4);
    coada.rotation.x = 0.5;
  }

  // ---- părul ----
  const subCasca = palarie === 2;
  if (par === 1 || par === 2 || par === 3) {
    if (!subCasca) p(cap, 0.66, 0.12, 0.66, parM, 0, 0.66, 0);
    p(cap, 0.66, 0.34, 0.1, parM, 0, 0.47, -0.31);
    p(cap, 0.66, 0.08, 0.06, parM, 0, 0.58, 0.31);
  }
  if (par === 2 && !subCasca) {
    [[-0.18, 0.1], [0.12, 0.15], [0, -0.12], [-0.16, -0.2], [0.2, -0.12]].forEach(([x, z], i) => {
      const t = p(cap, 0.16, 0.22, 0.16, parM, x, 0.8, z);
      t.rotation.z = (i % 2 ? 1 : -1) * 0.3;
    });
  } else if (par === 3) {
    p(cap, 0.66, 0.8, 0.12, parM, 0, 0.28, -0.33);
    for (const sx of [-1, 1]) p(cap, 0.08, 0.55, 0.42, parM, sx * 0.33, 0.42, -0.08);
  } else if (par === 4 && !subCasca) {
    p(cap, 0.14, 0.26, 0.66, parM, 0, 0.74, -0.02);
  }

  // ---- pălăria ----
  if (palarie === 1) { // pălărie de vrăjitor
    p(cap, 0.92, 0.06, 0.92, haine, 0, 0.65, 0);
    p(cap, 0.58, 0.07, 0.58, auriu, 0, 0.71, 0);
    [[0.56, 0.24, 0.8, 0], [0.42, 0.22, 1.0, -0.04], [0.28, 0.2, 1.18, -0.09], [0.16, 0.16, 1.34, -0.15]]
      .forEach(([w, h, y, z]) => p(cap, w, h, w, haine, 0, y, z));
  } else if (palarie === 2) { // cască cu coarne
    p(cap, 0.68, 0.26, 0.68, metal, 0, 0.56, 0);
    p(cap, 0.7, 0.06, 0.7, auriu, 0, 0.45, 0);
    p(cap, 0.06, 0.16, 0.04, metal, 0, 0.36, 0.33);
    for (const sx of [-1, 1]) {
      p(cap, 0.22, 0.1, 0.1, alb, sx * 0.43, 0.58, 0);
      p(cap, 0.1, 0.24, 0.1, alb, sx * 0.5, 0.74, 0);
    }
  } else if (palarie === 3) { // bandană
    p(cap, 0.66, 0.1, 0.66, mat(0xd9453b), 0, 0.5, 0);
    p(cap, 0.12, 0.12, 0.12, mat(0xd9453b), 0.12, 0.5, -0.37);
    p(cap, 0.08, 0.24, 0.04, mat(0xb8372f), 0.16, 0.34, -0.37);
  }

  // ---- brațele: amândouă țin arma în față ----
  const brate = [-1, 1].map((sx) => {
    const umar = new THREE.Group();
    umar.rotation.order = 'YXZ';
    umar.position.set(sx * (lat / 2 + 0.09), 1.0, 0);
    grup.add(umar);
    p(umar, 0.17, 0.3, 0.17, haine, 0, -0.15, 0, true);
    p(umar, 0.19, 0.19, 0.19, piele, 0, -0.36, 0, true);
    return umar;
  });
  brate[1].rotation.set(-1.45, -0.4, 0);  // brațul cu care trage
  brate[0].rotation.set(-1.3, 0.75, 0);   // brațul care sprijină arma

  model.suportArma = new THREE.Group();
  model.suportArma.position.set(0.24, 1.08, 0.38);
  model.suportArma.rotation.y = Math.PI; // armele noastre privesc spre -z, personajul spre +z
  model.suportArma.scale.setScalar(1.15);
  grup.add(model.suportArma);

  if (nume) {
    const eticheta = etichetaNume(nume, culoareNume);
    eticheta.position.y = palarie === 1 ? 2.65 : 2.2;
    grup.add(eticheta);
  }
  return model;
}

// Pune în mâna personajului arma cu numărul i
function setArmaPersonaj(model, i) {
  if (model.armaIndex === i || !ARME[i]) return;
  model.armaIndex = i;
  model.suportArma.clear();
  if (!model.armeCache[i]) model.armeCache[i] = ARME[i].model();
  model.suportArma.add(model.armeCache[i]);
}

// Mișcă picioarele când merge
function animaPicioare(model, pas, viteza, peSol) {
  const unghi = peSol ? Math.sin(pas) * Math.min(viteza / 5, 1) * 0.7 : 0.4;
  model.picioare[0].rotation.x = unghi;
  model.picioare[1].rotation.x = -unghi;
}

// Clipește alb când e lovit
function stralucestePersonaj(model, aprins) {
  const e = aprins ? 0x777777 : 0x000000;
  model.materiale.forEach((m) => m.emissive.setHex(e));
}

// ============================================================
// Previzualizarea din meniu (un mic "studio foto" separat)
// ============================================================
const previzualizare = {
  canvas: document.getElementById('previzualizare'),
  scena: new THREE.Scene(),
  camera: new THREE.PerspectiveCamera(30, 220 / 280, 0.1, 50),
  model: null,
  unghi: 0.6,
  trage: false,
};
previzualizare.randare = new THREE.WebGLRenderer({ canvas: previzualizare.canvas, antialias: true, alpha: true });
previzualizare.randare.setPixelRatio(Math.min(window.devicePixelRatio, 2));
previzualizare.randare.setSize(220, 280);
previzualizare.scena.add(new THREE.HemisphereLight(0xffffff, 0x667755, 0.9));
const luminaPreviz = new THREE.DirectionalLight(0xffffff, 0.6);
luminaPreviz.position.set(2, 3, 4);
previzualizare.scena.add(luminaPreviz);
previzualizare.camera.position.set(0, 1.35, 5.4);
previzualizare.camera.lookAt(0, 1.0, 0);
{
  // un bloc de iarbă pe care stă personajul
  const soclu = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 1.6), new THREE.MeshLambertMaterial({ color: 0x5fae4b }));
  soclu.position.y = -0.15;
  previzualizare.scena.add(soclu);
  const pamant = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.25, 1.6), new THREE.MeshLambertMaterial({ color: 0x8a5a33 }));
  pamant.position.y = -0.42;
  previzualizare.scena.add(pamant);
}

// rotești personajul trăgând cu mouse-ul pe el
previzualizare.canvas.addEventListener('pointerdown', (e) => { previzualizare.trage = true; previzualizare.canvas.setPointerCapture(e.pointerId); });
previzualizare.canvas.addEventListener('pointerup', () => { previzualizare.trage = false; });
previzualizare.canvas.addEventListener('pointermove', (e) => {
  if (previzualizare.trage) previzualizare.unghi += e.movementX * 0.015;
});

function reconstruiestePrevizualizare(armaIndex) {
  const P = previzualizare;
  if (P.model) P.scena.remove(P.model.grup);
  P.model = creeazaPersonaj(aspectMeu, 0xffffff, null, null);
  setArmaPersonaj(P.model, armaIndex);
  P.scena.add(P.model.grup);
}

function actualizeazaPrevizualizare(dt) {
  const P = previzualizare;
  if (!P.model) return;
  if (!P.trage) P.unghi += dt * 0.5;
  P.model.grup.rotation.y = P.unghi;
  P.randare.render(P.scena, P.camera);
}

// ============================================================
// Rândurile din meniu: ‹ RACE: ELF ›
// ============================================================
function construiesteMeniuPersonaj(laSchimbare) {
  const container = document.getElementById('optiuniPersonaj');
  container.textContent = '';
  const randuri = OPTIUNI_PERSONAJ.map((o, k) => {
    const rand = document.createElement('div');
    rand.className = 'optiune';
    const stanga = document.createElement('button');
    stanga.textContent = '‹';
    const dreapta = document.createElement('button');
    dreapta.textContent = '›';
    const mijloc = document.createElement('div');
    mijloc.className = 'valoare';
    const eticheta = document.createElement('small');
    eticheta.textContent = o.eticheta;
    const valoare = document.createElement('span');
    mijloc.append(eticheta, valoare);
    rand.append(stanga, mijloc, dreapta);
    container.appendChild(rand);

    const schimba = (pas) => {
      aspectMeu[k] = (aspectMeu[k] + pas + o.valori.length) % o.valori.length;
      salveazaAspect();
      afiseaza();
      laSchimbare();
    };
    stanga.addEventListener('click', () => schimba(-1));
    dreapta.addEventListener('click', () => schimba(1));
    return valoare;
  });

  function afiseaza() {
    OPTIUNI_PERSONAJ.forEach((o, k) => {
      const v = o.valori[aspectMeu[k]];
      const span = randuri[k];
      if (o.culori) {
        span.textContent = '';
        const patrat = document.createElement('i');
        patrat.className = 'mostra';
        patrat.style.background = v;
        span.appendChild(patrat);
      } else {
        span.textContent = v;
      }
    });
  }
  afiseaza();

  document.getElementById('butonAleator').addEventListener('click', () => {
    aspectMeu = OPTIUNI_PERSONAJ.map((o) => Math.floor(Math.random() * o.valori.length));
    salveazaAspect();
    afiseaza();
    laSchimbare();
  });
}
