// ============================================================
// LUME.JS — scena 3D, camera, lumina, cerul și harta (stil voxel)
// ============================================================

// Scena = "lumea" în care punem toate obiectele.
const scena = new THREE.Scene();

// Randarea = cea care "desenează" scena pe ecran, de 60 de ori pe secundă.
const randare = new THREE.WebGLRenderer({ antialias: true });
randare.setPixelRatio(Math.min(window.devicePixelRatio, 2));
randare.setSize(window.innerWidth, window.innerHeight);
randare.shadowMap.enabled = true;
randare.shadowMap.type = THREE.PCFSoftShadowMap;
randare.autoClear = false; // desenăm de două ori: lumea, apoi arma
document.body.prepend(randare.domElement);

// Camera = ochii jucătorului.
const camera = new THREE.PerspectiveCamera(SETARI.camera.fov, window.innerWidth / window.innerHeight, 0.05, 600);
camera.rotation.order = 'YXZ'; // întâi stânga-dreapta, apoi sus-jos
scena.add(camera);

// Arma din mână e desenată într-o scenă separată, ca să nu intre în pereți.
const scenaArma = new THREE.Scene();
const cameraArma = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.01, 10);
scenaArma.add(cameraArma);
scenaArma.add(new THREE.HemisphereLight(0xffffff, 0x667755, 1.0));
const luminaArma = new THREE.DirectionalLight(0xffffff, 0.6);
luminaArma.position.set(1, 2, 1);
scenaArma.add(luminaArma);

// ---------- Cer, ceață, lumini ----------
const CER = { sus: 0x3d8de0, orizont: 0xcfe9ff };
scena.fog = new THREE.Fog(CER.orizont, 60, 230);

scena.add(new THREE.HemisphereLight(0xe8f4ff, 0x6b7f55, 0.7));
const soare = new THREE.DirectionalLight(0xfff3dd, 0.75);
soare.position.set(40, 70, 25);
soare.castShadow = true;
soare.shadow.mapSize.set(2048, 2048);
soare.shadow.camera.left = -55;
soare.shadow.camera.right = 55;
soare.shadow.camera.top = 55;
soare.shadow.camera.bottom = -55;
soare.shadow.camera.near = 1;
soare.shadow.camera.far = 200;
soare.shadow.bias = -0.0005;
soare.shadow.normalBias = 0.02;
scena.add(soare);

// ---------- Texturi "pixel art" de 16x16, desenate din cod ----------
// Un generator de numere "aleatoare" care dă mereu aceleași numere (ca textura să fie la fel la fiecare pornire)
function generator(samanta) {
  let s = samanta;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function alege(r, lista) { return lista[Math.floor(r() * lista.length)]; }

function texturaPixel(samanta, deseneaza) {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d');
  const r = generator(samanta);
  const px = (x, y, culoare) => { g.fillStyle = culoare; g.fillRect(x, y, 1, 1); };
  deseneaza(px, r);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;              // pixeli "tăioși", ca în jocurile voxel
  t.minFilter = THREE.NearestMipmapLinearFilter;
  t.anisotropy = randare.capabilities.getMaxAnisotropy();
  return t;
}

const TEXTURI = {
  iarba: texturaPixel(11, (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      px(x, y, alege(r, ['#5fae4b', '#5fae4b', '#64b64f', '#579f45', '#6fc25a', '#4f9a3f']));
  }),
  piatra: texturaPixel(23, (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      px(x, y, alege(r, ['#9a9ca3', '#8f9198', '#a5a7ad', '#94969c']));
    for (let rand = 0; rand < 4; rand++) { // cărămizi
      const y0 = rand * 4;
      for (let x = 0; x < 16; x++) px(x, y0, '#6c6e75');
      const decalaj = rand % 2 ? 4 : 0;
      for (const x of [decalaj, decalaj + 8]) for (let y = y0 + 1; y < y0 + 4; y++) px(x % 16, y, '#6c6e75');
    }
  }),
  lemn: texturaPixel(37, (px, r) => {
    for (let p = 0; p < 4; p++) { // 4 scânduri
      const baza = ['#b07a42', '#a8733d', '#b8834b', '#9f6c38'][p];
      for (let y = p * 4; y < p * 4 + 4; y++) for (let x = 0; x < 16; x++)
        px(x, y, y % 4 === 3 ? '#7a5028' : (r() < 0.2 ? '#c08b52' : baza));
      const capat = (p * 5 + 3) % 16;
      for (let y = p * 4; y < p * 4 + 3; y++) px(capat, y, '#7a5028');
    }
  }),
  trunchi: texturaPixel(41, (px, r) => {
    for (let x = 0; x < 16; x++) {
      const baza = alege(r, ['#6b4a2b', '#5e4126', '#77532f']);
      for (let y = 0; y < 16; y++) px(x, y, r() < 0.15 ? '#4f361f' : baza);
    }
  }),
  frunze: texturaPixel(47, (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
      px(x, y, alege(r, ['#3f9a3a', '#368a32', '#4aa844', '#2f7f2c', '#56b34d', '#3f9a3a']));
  }),
  tigla: texturaPixel(53, (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const decalaj = Math.floor(y / 4) % 2 ? 2 : 0;
      let c = alege(r, ['#c0463a', '#b23f34', '#cc5144']);
      if (y % 4 === 3) c = '#8e2f27';
      else if ((x + decalaj) % 4 === 0) c = '#a33a30';
      px(x, y, c);
    }
  }),
  cutie: texturaPixel(67, (px, r) => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, alege(r, ['#b9824a', '#b07a42', '#c08b52']));
    for (let i = 0; i < 16; i++) { px(i, 0, '#7a5228'); px(i, 15, '#7a5228'); px(0, i, '#7a5228'); px(15, i, '#7a5228'); }
    for (let i = 1; i < 15; i++) { px(i, i, '#8a5f30'); px(i, 15 - i, '#8a5f30'); }
  }),
  fan: texturaPixel(71, (px, r) => {
    for (let y = 0; y < 16; y++) {
      const baza = alege(r, ['#e2c25a', '#d9b84f', '#ecd06b']);
      for (let x = 0; x < 16; x++) px(x, y, r() < 0.25 ? '#c9a640' : baza);
    }
  }),
};

const materiale = {};
function material(tip) {
  if (!materiale[tip]) materiale[tip] = new THREE.MeshLambertMaterial({ map: TEXTURI[tip] });
  return materiale[tip];
}

// Ca textura să nu fie "întinsă" pe blocuri mari, o repetăm după mărimea fiecărei fețe.
function scaleazaUV(geo, w, h, d, marime) {
  const dimensiuni = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // dreapta, stânga, sus, jos, față, spate
  const uv = geo.attributes.uv;
  for (let fata = 0; fata < 6; fata++) {
    for (let i = 0; i < 4; i++) {
      const k = fata * 4 + i;
      uv.setXY(k, uv.getX(k) * dimensiuni[fata][0] / marime, uv.getY(k) * dimensiuni[fata][1] / marime);
    }
  }
}

// ---------- Harta ----------
const coliziuni = [];    // cutiile invizibile în care te lovești (Box3)
const obiecteHarta = []; // blocurile care opresc gloanțele

// bloc(x, y, z, lățime, înălțime, adâncime, tip)
// x și z = centrul blocului, y = unde începe JOS blocul
// optiuni.decor = doar de frumusețe (treci prin el, gloanțele trec prin el)
// optiuni.marime = câte unități ocupă o textură (implicit 1)
function bloc(x, y, z, w, h, d, tip, optiuni = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleazaUV(geo, w, h, d, optiuni.marime || 1);
  const m = new THREE.Mesh(geo, material(tip));
  m.position.set(x, y + h / 2, z);
  m.castShadow = !optiuni.faraUmbra;
  m.receiveShadow = true;
  scena.add(m);
  if (!optiuni.decor) {
    obiecteHarta.push(m);
    coliziuni.push(new THREE.Box3().setFromObject(m));
  }
  return m;
}

// Un copac: trunchiul te oprește, frunzele sunt doar decor
function copac(x, z, h = 4.5, doarDecor = false) {
  bloc(x, 0, z, 1, h, 1, 'trunchi', { decor: doarDecor });
  bloc(x, h - 1, z, 3.6, 2, 3.6, 'frunze', { decor: true });
  bloc(x, h + 1, z, 2.4, 1.2, 2.4, 'frunze', { decor: true });
  bloc(x + 1.3, h - 1.6, z + 0.4, 1.2, 1, 1.2, 'frunze', { decor: true });
}

// O căsuță de lemn cu uși spre centrul hărții și cutii pe care urci pe acoperiș
function casa(cx, cz) {
  const s = 10, t = 0.6, H = 5, usa = 2.4;
  const dx = -Math.sign(cx), dz = -Math.sign(cz); // direcția spre centru
  const bucata = (s - usa) / 2;
  const off = usa / 2 + bucata / 2;

  // peretele dinspre centru (pe X), cu ușă
  const xUsa = cx + dx * s / 2;
  bloc(xUsa, 0, cz - off, t, H, bucata, 'lemn');
  bloc(xUsa, 0, cz + off, t, H, bucata, 'lemn');
  bloc(xUsa, 3, cz, t, H - 3, usa, 'lemn');
  bloc(cx - dx * s / 2, 0, cz, t, H, s, 'lemn'); // peretele din spate

  // peretele dinspre centru (pe Z), cu ușă
  const zUsa = cz + dz * s / 2;
  bloc(cx - off, 0, zUsa, bucata, H, t, 'lemn');
  bloc(cx + off, 0, zUsa, bucata, H, t, 'lemn');
  bloc(cx, 3, zUsa, usa, H - 3, t, 'lemn');
  bloc(cx, 0, cz - dz * s / 2, s + t, H, t, 'lemn'); // peretele din spate

  // acoperiș în trepte (poți urca pe el!)
  bloc(cx, H, cz, s + t, 0.5, s + t, 'tigla');
  bloc(cx, H + 0.5, cz, s - 2, 0.5, s - 2, 'tigla');
  bloc(cx, H + 1, cz, s - 5, 0.5, s - 5, 'tigla');
  bloc(cx - dx * 2.5, H + 0.5, cz - dz * 2.5, 0.8, 2.2, 0.8, 'piatra'); // horn

  // scară din cutii lângă peretele din spate
  const xCutii = cx - dx * (s / 2 + t / 2 + 0.75);
  [1.4, 2.8, 4.2].forEach((h, i) => bloc(xCutii, 0, cz + dz * (i - 1) * 1.5, 1.5, h, 1.5, 'cutie', { marime: 1.5 }));
}

function creeazaCer() {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const jos = new THREE.Color(CER.orizont), sus = new THREE.Color(CER.sus);
  const culori = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / 400);
    const c = jos.clone().lerp(sus, Math.pow(t, 0.5));
    culori.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(culori, 3));
  scena.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));

  // soarele: un pătrat strălucitor, ca totul să fie "cubic"
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
  disc.position.copy(soare.position).normalize().multiplyScalar(380);
  disc.lookAt(0, 0, 0);
  scena.add(disc);
}

// Nori din cuburi, care plutesc încet
const nori = [];
function creeazaNori() {
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777, fog: false });
  for (let i = 0; i < 16; i++) {
    const nor = new THREE.Group();
    const bucati = 3 + Math.floor(Math.random() * 4);
    for (let k = 0; k < bucati; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(6 + Math.random() * 10, 2 + Math.random() * 1.5, 5 + Math.random() * 8), mat);
      m.position.set((Math.random() - 0.5) * 14, Math.random() * 1.5, (Math.random() - 0.5) * 8);
      nor.add(m);
    }
    nor.position.set((Math.random() - 0.5) * 440, 70 + Math.random() * 30, (Math.random() - 0.5) * 400);
    scena.add(nor);
    nori.push(nor);
  }
}
function actualizeazaNori(dt) {
  for (const nor of nori) {
    nor.position.x += dt * 3;
    if (nor.position.x > 220) nor.position.x = -220;
  }
}

// Dealuri în trepte în depărtare (un singur obiect "instanțiat" = foarte rapid)
function creeazaDealuri() {
  const n = 40, trepte = 3;
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), n * trepte);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  let k = 0;
  for (let i = 0; i < n; i++) {
    const unghi = (i / n) * Math.PI * 2 + Math.random() * 0.15;
    const dist = 110 + Math.random() * 110;
    const x = Math.cos(unghi) * dist, z = Math.sin(unghi) * dist;
    let lat = 30 + Math.random() * 30, y = -1;
    for (let t = 0; t < trepte; t++) {
      const h = 5 + Math.random() * 8;
      m4.makeScale(lat, h, lat * (0.7 + Math.random() * 0.6));
      m4.setPosition(x + (Math.random() - 0.5) * 6, y + h / 2, z + (Math.random() - 0.5) * 6);
      inst.setMatrixAt(k, m4);
      inst.setColorAt(k, c.set(alege(Math.random, ['#6fae5a', '#5f9e4c', '#7cba63', '#4f8f43'])));
      k++;
      y += h;
      lat *= 0.6;
    }
  }
  scena.add(inst);
}

// Fire de iarbă și flori pe jos (sute de cubulețe, desenate dintr-o dată)
function creeazaIarbaSiFlori() {
  const pune = (geo, numar, culori) => {
    const inst = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: 0xffffff }), numar);
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    let k = 0;
    for (let i = 0; i < numar * 3 && k < numar; i++) {
      const x = (Math.random() - 0.5) * 86, z = (Math.random() - 0.5) * 86;
      if (loveste(x, 0.01, z, 0.15, 0.4)) continue; // nu crește în pereți
      const s = 0.7 + Math.random() * 0.8;
      m4.makeScale(s, s, s);
      m4.setPosition(x, 0, z);
      inst.setMatrixAt(k, m4);
      inst.setColorAt(k, c.set(alege(Math.random, culori)));
      k++;
    }
    inst.count = k;
    scena.add(inst);
  };
  const geoIarba = new THREE.BoxGeometry(0.1, 0.32, 0.1); geoIarba.translate(0, 0.16, 0);
  pune(geoIarba, 900, ['#4f9a3f', '#6fc25a', '#5fae4b', '#7dcf63']);
  const geoFloare = new THREE.BoxGeometry(0.16, 0.16, 0.16); geoFloare.translate(0, 0.3, 0);
  pune(geoFloare, 220, ['#ff5a5a', '#ffd84d', '#ffffff', '#7aa7ff', '#ff8ad8']);
}

// Crenelurile de pe ziduri (ca la un castel)
function creeazaCreneluri() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  scaleazaUV(geo, 1, 1, 1, 1);
  const pozitii = [];
  for (let k = -44; k <= 44; k += 2) {
    pozitii.push([k, -44], [k, 44]);
    if (Math.abs(k) < 44) pozitii.push([-44, k], [44, k]);
  }
  const inst = new THREE.InstancedMesh(geo, material('piatra'), pozitii.length);
  const m4 = new THREE.Matrix4();
  pozitii.forEach(([x, z], i) => { m4.makeTranslation(x, 7.5, z); inst.setMatrixAt(i, m4); });
  inst.castShadow = true;
  inst.receiveShadow = true;
  scena.add(inst);
}

function construiesteHarta() {
  creeazaCer();
  creeazaNori();
  creeazaDealuri();

  // pământul de afară (decor) și podeaua arenei (partea de sus e la y = 0)
  bloc(0, -1.02, 0, 500, 1, 500, 'iarba', { decor: true, faraUmbra: true });
  bloc(0, -1, 0, 90, 1, 90, 'iarba', { faraUmbra: true });

  // zidurile de piatră din jur
  bloc(0, 0, -44, 90, 7, 2, 'piatra');
  bloc(0, 0, 44, 90, 7, 2, 'piatra');
  bloc(-44, 0, 0, 2, 7, 86, 'piatra');
  bloc(44, 0, 0, 2, 7, 86, 'piatra');
  creeazaCreneluri();

  // turnul de pază din mijloc
  bloc(0, 0, 0, 12, 3.5, 12, 'piatra');
  for (let i = 1; i <= 6; i++) {
    const h = 3.5 - i * 0.5;
    bloc(0, 0, 6 + i - 0.5, 4, h, 1, 'lemn');    // trepte în față
    bloc(0, 0, -(6 + i - 0.5), 4, h, 1, 'lemn'); // trepte în spate
  }
  bloc(-4, 3.5, -5.75, 4, 1, 0.5, 'lemn');
  bloc(4, 3.5, -5.75, 4, 1, 0.5, 'lemn');
  bloc(-4, 3.5, 5.75, 4, 1, 0.5, 'lemn');
  bloc(4, 3.5, 5.75, 4, 1, 0.5, 'lemn');
  bloc(-5.75, 3.5, 0, 0.5, 1, 12, 'lemn');
  bloc(5.75, 3.5, 0, 0.5, 1, 12, 'lemn');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bloc(5.5 * sx, 4.5, 5.5 * sz, 0.5, 3, 0.5, 'trunchi'); // stâlpi
  bloc(0, 7.5, 0, 13, 0.5, 13, 'tigla');  // acoperișul turnului
  bloc(0, 8, 0, 9, 0.5, 9, 'tigla', { decor: true });
  bloc(0, 8.5, 0, 5, 0.5, 5, 'tigla', { decor: true });

  // cele 4 căsuțe din colțuri
  casa(-28, -28);
  casa(28, -28);
  casa(-28, 28);
  casa(28, 28);

  // ziduri joase de piatră
  bloc(0, 0, -20, 14, 2.2, 1, 'piatra');
  bloc(0, 0, 20, 14, 2.2, 1, 'piatra');
  bloc(-20, 0, 0, 1, 2.2, 14, 'piatra');
  bloc(20, 0, 0, 1, 2.2, 14, 'piatra');

  // copaci în arenă
  copac(-12, -12);
  copac(12, -12, 5);
  copac(-12, 12, 5);
  copac(12, 12);

  // cutii (pătrate) și baloți de fân [x, z, mărime, înălțime]
  const cutii = [
    [-14, -4, 2, 2], [14, 4, 2, 2], [-6, 15, 2, 1.4], [8, -15, 2, 1.4],
    [-30, 0, 2.5, 2.5], [30, 0, 2.5, 2.5], [0, -32, 2.5, 2.5], [0, 32, 2.5, 2.5],
    [-22, 12, 2, 2], [22, -12, 2, 2], [-10, -26, 2, 1.4], [10, 26, 2, 1.4],
    [-36, -16, 2, 2], [36, 16, 2, 2], [16, 36, 2, 2], [-16, -36, 2, 2],
  ];
  for (const [x, z, s, h] of cutii) {
    if (s === h) bloc(x, 0, z, s, h, s, 'cutie', { marime: s });
    else bloc(x, 0, z, s, h, s, 'fan');
  }
  bloc(-14, 2, -4, 1.4, 1.4, 1.4, 'cutie', { marime: 1.4 });
  bloc(14, 2, 4, 1.4, 1.4, 1.4, 'cutie', { marime: 1.4 });

  // pietre
  bloc(-26, 0, 8, 2.4, 1.2, 1.8, 'piatra');
  bloc(26, 0, -8, 2.4, 1.2, 1.8, 'piatra');
  bloc(8, 0, -27, 1.8, 1.2, 2.4, 'piatra');
  bloc(-8, 0, 27, 1.8, 1.2, 2.4, 'piatra');

  // pădurea de afară (doar decor)
  for (let i = 0; i < 34; i++) {
    const unghi = (i / 34) * Math.PI * 2 + Math.random() * 0.1;
    const dist = 50 + Math.random() * 28;
    copac(Math.cos(unghi) * dist, Math.sin(unghi) * dist, 5 + Math.random() * 4, true);
  }

  creeazaIarbaSiFlori();
}

// Locuri unde apar jucătorii și boții
const PUNCTE_START = [
  new THREE.Vector3(-38, 0, 0), new THREE.Vector3(38, 0, 0),
  new THREE.Vector3(0, 0, -38), new THREE.Vector3(0, 0, 38),
  new THREE.Vector3(-38, 0, -38), new THREE.Vector3(38, 0, -38),
  new THREE.Vector3(-38, 0, 38), new THREE.Vector3(38, 0, 38),
];
