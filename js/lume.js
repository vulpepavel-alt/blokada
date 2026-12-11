// ============================================================
// LUME.JS — scena 3D, camera, lumina, cerul și harta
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
scenaArma.add(new THREE.HemisphereLight(0xfff1e0, 0x50405a, 1.0));
const luminaArma = new THREE.DirectionalLight(0xffffff, 0.6);
luminaArma.position.set(1, 2, 1);
scenaArma.add(luminaArma);

// ---------- Culorile hărții ----------
const CULORI = {
  cer: 0x3b5998,
  orizont: 0xf3b37e,
  podea: 0xd9b38c,
  perete: 0xb5654a,
  cutie: 0xe0a45a,
  platforma: 0x5e8c8a,
  trepte: 0x7fa6a3,
  acoperis: 0x6b4a3a,
  stalp: 0xe8d5b0,
  munte: 0x8a6a8f,
};

scena.fog = new THREE.Fog(CULORI.orizont, 70, 260); // ceață în depărtare

// ---------- Lumini ----------
scena.add(new THREE.HemisphereLight(0xfff1e0, 0x6a5470, 0.75));

const soare = new THREE.DirectionalLight(0xffe0c0, 0.85);
soare.position.set(40, 60, 25);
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

// ---------- Cerul: o sferă uriașă colorată de jos (portocaliu) în sus (albastru) ----------
function creeazaCer() {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const jos = new THREE.Color(CULORI.orizont);
  const sus = new THREE.Color(CULORI.cer);
  const culori = [];
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.max(0, p.getY(i) / 400);
    const c = jos.clone().lerp(sus, Math.pow(t, 0.6));
    culori.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(culori, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  scena.add(new THREE.Mesh(geo, mat));
}

// Munți în depărtare, doar de decor
function creeazaMunti() {
  const mat = new THREE.MeshLambertMaterial({ color: CULORI.munte, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const unghi = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
    const distanta = 150 + Math.random() * 90;
    const inaltime = 25 + Math.random() * 45;
    const munte = new THREE.Mesh(new THREE.ConeGeometry(20 + Math.random() * 25, inaltime, 5), mat);
    munte.position.set(Math.cos(unghi) * distanta, inaltime / 2 - 2, Math.sin(unghi) * distanta);
    munte.rotation.y = Math.random() * Math.PI;
    scena.add(munte);
  }
}

// ---------- Textura blocurilor: un pătrat alb cu margine, desenat din cod ----------
function creeazaTextura() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 300; i++) {
    const v = (235 + Math.random() * 20) | 0;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect((Math.random() * 64) | 0, (Math.random() * 64) | 0, 2, 2);
  }
  g.strokeStyle = 'rgba(0,0,0,0.18)';
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, 61, 61);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = randare.capabilities.getMaxAnisotropy();
  return t;
}
const texturaBloc = creeazaTextura();

// Refolosim același material pentru aceeași culoare
const materiale = {};
function material(culoare) {
  if (!materiale[culoare]) materiale[culoare] = new THREE.MeshLambertMaterial({ color: culoare, map: texturaBloc });
  return materiale[culoare];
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
const coliziuni = [];   // cutiile invizibile în care te lovești (Box3)
const obiecteHarta = []; // blocurile vizibile (pentru gloanțe)

// bloc(x, y, z, lățime, înălțime, adâncime, culoare)
// x și z = centrul blocului, y = unde începe JOS blocul
function bloc(x, y, z, w, h, d, culoare) {
  const geo = new THREE.BoxGeometry(w, h, d);
  scaleazaUV(geo, w, h, d, 2);
  const m = new THREE.Mesh(geo, material(culoare));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  scena.add(m);
  obiecteHarta.push(m);
  coliziuni.push(new THREE.Box3().setFromObject(m));
  return m;
}

// O căsuță cu uși spre centrul hărții și cutii pe care urci pe acoperiș
function casa(cx, cz) {
  const s = 10, t = 0.6, H = 5, usa = 2.4;
  const dx = -Math.sign(cx), dz = -Math.sign(cz); // direcția spre centru
  const bucata = (s - usa) / 2;
  const off = usa / 2 + bucata / 2;

  // peretele dinspre centru (pe X), cu ușă
  const xUsa = cx + dx * s / 2;
  bloc(xUsa, 0, cz - off, t, H, bucata, CULORI.perete);
  bloc(xUsa, 0, cz + off, t, H, bucata, CULORI.perete);
  bloc(xUsa, 3, cz, t, H - 3, usa, CULORI.perete);
  // peretele din spate (pe X)
  bloc(cx - dx * s / 2, 0, cz, t, H, s, CULORI.perete);

  // peretele dinspre centru (pe Z), cu ușă
  const zUsa = cz + dz * s / 2;
  bloc(cx - off, 0, zUsa, bucata, H, t, CULORI.perete);
  bloc(cx + off, 0, zUsa, bucata, H, t, CULORI.perete);
  bloc(cx, 3, zUsa, usa, H - 3, t, CULORI.perete);
  // peretele din spate (pe Z)
  bloc(cx, 0, cz - dz * s / 2, s + t, H, t, CULORI.perete);

  // acoperiș
  bloc(cx, H, cz, s + t, 0.5, s + t, CULORI.acoperis);

  // scară din cutii lângă peretele din spate
  const xCutii = cx - dx * (s / 2 + t / 2 + 0.75);
  [1.4, 2.8, 4.2].forEach((h, i) => bloc(xCutii, 0, cz + dz * (i - 1) * 1.5, 1.5, h, 1.5, CULORI.cutie));
}

function construiesteHarta() {
  creeazaCer();
  creeazaMunti();

  // podeaua (partea de sus e la y = 0)
  bloc(0, -1, 0, 90, 1, 90, CULORI.podea);

  // zidurile din jur
  bloc(0, 0, -44, 90, 7, 2, CULORI.perete);
  bloc(0, 0, 44, 90, 7, 2, CULORI.perete);
  bloc(-44, 0, 0, 2, 7, 86, CULORI.perete);
  bloc(44, 0, 0, 2, 7, 86, CULORI.perete);

  // turnul din mijloc
  bloc(0, 0, 0, 12, 3.5, 12, CULORI.platforma);
  for (let i = 1; i <= 6; i++) {
    const h = 3.5 - i * 0.5;
    bloc(0, 0, 6 + i - 0.5, 4, h, 1, CULORI.trepte);   // trepte în față
    bloc(0, 0, -(6 + i - 0.5), 4, h, 1, CULORI.trepte); // trepte în spate
  }
  // parapete pe turn (cu goluri unde vin treptele)
  bloc(-4, 3.5, -5.75, 4, 1, 0.5, CULORI.stalp);
  bloc(4, 3.5, -5.75, 4, 1, 0.5, CULORI.stalp);
  bloc(-4, 3.5, 5.75, 4, 1, 0.5, CULORI.stalp);
  bloc(4, 3.5, 5.75, 4, 1, 0.5, CULORI.stalp);
  bloc(-5.75, 3.5, 0, 0.5, 1, 12, CULORI.stalp);
  bloc(5.75, 3.5, 0, 0.5, 1, 12, CULORI.stalp);

  // cele 4 case din colțuri
  casa(-28, -28);
  casa(28, -28);
  casa(-28, 28);
  casa(28, 28);

  // ziduri joase de acoperire
  bloc(0, 0, -20, 14, 2.2, 1, CULORI.perete);
  bloc(0, 0, 20, 14, 2.2, 1, CULORI.perete);
  bloc(-20, 0, 0, 1, 2.2, 14, CULORI.perete);
  bloc(20, 0, 0, 1, 2.2, 14, CULORI.perete);

  // stâlpi
  bloc(-12, 0, -12, 1.5, 6, 1.5, CULORI.stalp);
  bloc(12, 0, -12, 1.5, 6, 1.5, CULORI.stalp);
  bloc(-12, 0, 12, 1.5, 6, 1.5, CULORI.stalp);
  bloc(12, 0, 12, 1.5, 6, 1.5, CULORI.stalp);

  // cutii împrăștiate [x, z, mărime, înălțime]
  const cutii = [
    [-14, -4, 2, 2], [14, 4, 2, 2], [-6, 15, 2, 1.4], [8, -15, 2, 1.4],
    [-30, 0, 2.5, 2.5], [30, 0, 2.5, 2.5], [0, -32, 2.5, 2.5], [0, 32, 2.5, 2.5],
    [-22, 12, 2, 2], [22, -12, 2, 2], [-10, -26, 2, 1.4], [10, 26, 2, 1.4],
    [-36, -16, 2, 2], [36, 16, 2, 2], [16, 36, 2, 2], [-16, -36, 2, 2],
  ];
  for (const [x, z, s, h] of cutii) bloc(x, 0, z, s, h, s, CULORI.cutie);
  // câteva cutii puse una peste alta
  bloc(-14, 2, -4, 1.4, 1.4, 1.4, CULORI.cutie);
  bloc(14, 2, 4, 1.4, 1.4, 1.4, CULORI.cutie);
}

// Locuri unde apar jucătorul și boții
const PUNCTE_START = [
  new THREE.Vector3(-38, 0, 0), new THREE.Vector3(38, 0, 0),
  new THREE.Vector3(0, 0, -38), new THREE.Vector3(0, 0, 38),
  new THREE.Vector3(-38, 0, -38), new THREE.Vector3(38, 0, -38),
  new THREE.Vector3(-38, 0, 38), new THREE.Vector3(38, 0, 38),
];
