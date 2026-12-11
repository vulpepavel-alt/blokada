// ============================================================
// MAIN.JS — pornește jocul, leagă meniul și rulează "bucla jocului"
// Bucla = o funcție care se repetă de ~60 de ori pe secundă:
//   1. citește ce apeși  2. mută lucrurile  3. desenează
// ============================================================

let jocActiv = false; // true = te joci, false = ești în meniu
let aInceput = false; // ai apăsat măcar o dată pe PLAY?
let timpMeniu = 0;
const ceas = new THREE.Clock();

const meniu = el('meniu');
const butonJoaca = el('butonJoaca');

construiesteHarta();
creeazaBoti();
reapareJucator();

// Click pe PLAY: "prindem" mouse-ul în joc
butonJoaca.addEventListener('click', () => {
  pornesteAudio();
  const p = document.body.requestPointerLock();
  if (p && p.catch) p.catch(() => {}); // uneori browserul cere să aștepți o secundă
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement) {
    jocActiv = true;
    meniu.style.display = 'none';
    hud.radacina.style.display = 'block';
    if (!aInceput) {
      aInceput = true;
      reapareJucator();
    }
    ceas.getDelta();
  } else {
    // ai apăsat ESC: pauză
    jocActiv = false;
    meniu.style.display = 'flex';
    butonJoaca.textContent = 'CONTINUE';
    el('randMulti').style.display = 'none'; // nu mai poți schimba camera în timpul jocului
    mouseApasat = false;
    vreaZoom = false;
    for (const k in taste) taste[k] = false;
    actualizeazaMeniuClase();
  }
});

// ---------- Personajul ----------
construiesteMeniuPersonaj(() => {
  reconstruiestePrevizualizare(CLASE[clasaAleasa].arme[0]);
  actualizeazaMaini(); // mâinile din fața ta au culoarea pielii și a hainelor
});
reconstruiestePrevizualizare(CLASE[clasaAleasa].arme[0]);

// ---------- Clasele ----------
const cartiClase = CLASE.map((c, i) => {
  const d = document.createElement('div');
  d.className = 'carteClasa';
  const nume = document.createElement('div');
  nume.className = 'numeCarte';
  nume.textContent = c.nume;
  const arme = document.createElement('div');
  arme.className = 'armeCarte';
  arme.textContent = c.arme.map((a) => ARME[a].nume).join(' + ');
  const descriere = document.createElement('div');
  descriere.className = 'descriereCarte';
  descriere.textContent = `${c.descriere} ${c.viata} HP.`;
  d.append(nume, arme, descriere);
  d.addEventListener('click', () => alegeClasa(i));
  el('listaClase').appendChild(d);
  return d;
});

function alegeClasa(i) {
  if (!CLASE[i]) return;
  clasaAleasa = i;
  localStorage.setItem('blokada-clasa', i);
  if (!aInceput) aplicaClasa(); // încă n-ai intrat în joc: o primești imediat
  reconstruiestePrevizualizare(CLASE[i].arme[0]);
  actualizeazaMeniuClase();
  if (jucator.mort) actualizeazaAlegereClasa();
}

function actualizeazaMeniuClase() {
  cartiClase.forEach((d, i) => d.classList.toggle('activ', i === clasaAleasa));
  el('notaClasa').textContent = aInceput && clasaAleasa !== clasaCurenta ? 'Your new class is ready on your next respawn.' : '';
}
actualizeazaMeniuClase();

// ---------- Boții: câți și cât de grei ----------
const sliderBoti = el('numarBoti');
sliderBoti.value = SETARI.boti.numar;
el('valoareBoti').textContent = SETARI.boti.numar;
sliderBoti.addEventListener('input', () => {
  SETARI.boti.numar = Number(sliderBoti.value);
  el('valoareBoti').textContent = SETARI.boti.numar;
  localStorage.setItem('blokada-boti', SETARI.boti.numar);
  if (retea.mod !== 'client') seteazaNumarBoti(SETARI.boti.numar);
});

const butoaneDificultate = DIFICULTATI.map((d, i) => {
  const b = document.createElement('button');
  b.className = 'mic';
  b.textContent = d.nume;
  b.addEventListener('click', () => {
    SETARI.boti.dificultate = i;
    localStorage.setItem('blokada-dificultate', i);
    butoaneDificultate.forEach((x, k) => x.classList.toggle('activ', k === i));
  });
  el('dificultate').appendChild(b);
  return b;
});
butoaneDificultate.forEach((x, k) => x.classList.toggle('activ', k === SETARI.boti.dificultate));

// ---------- Multiplayer ----------
const inputNume = el('numeJucator');
inputNume.value = localStorage.getItem('blokada-nume') || '';

function numeAles() {
  const n = curataNume(inputNume.value);
  localStorage.setItem('blokada-nume', n); // îl ținem minte pentru data viitoare
  return n;
}

// Se apelează când camera e gata (ai creat-o sau ai intrat în ea)
function cameraGata() {
  el('randMulti').style.display = 'none';
  inputNume.disabled = true;
  butonJoaca.textContent = 'PLAY';
  if (retea.mod === 'gazda') {
    setStare(`Your room: <b>${retea.cod}</b> &nbsp;send this code to your friends`);
  } else {
    setStare(`You are in room <b>${retea.cod}</b>`);
    el('setariBoti').classList.add('blocat'); // la client, gazda alege boții
    el('setariBoti').title = 'The host controls the bots';
  }
}

el('butonCreeaza').addEventListener('click', () => {
  pornesteAudio();
  creeazaCamera(numeAles(), cameraGata);
});

el('butonIntra').addEventListener('click', () => {
  const cod = el('codCamera').value.toUpperCase().replace(/[^A-Z]/g, '');
  if (cod.length !== 5) return setStare('Type the room code (5 letters).');
  pornesteAudio();
  intraInCamera(numeAles(), cod, cameraGata);
});

el('sensibilitate').addEventListener('input', (e) => {
  SETARI.mouse.sensibilitate = Number(e.target.value) * 0.00044;
});

// ---------- Bucla jocului ----------
function bucla() {
  requestAnimationFrame(bucla);
  const dt = Math.min(ceas.getDelta(), 0.05);

  if (jocActiv) {
    timpJoc += dt;
    actualizeazaJucator(dt);
    actualizeazaArme(dt);
    actualizeazaBoti(dt);
    actualizeazaEfecte(dt);
    actualizeazaHUD(dt);
    actualizeazaClasament(dt);
  } else if (!aInceput || retea.mod !== 'singur') {
    // în meniu (sau în pauză în multiplayer): lumea merge mai departe
    timpJoc += dt;
    actualizeazaBoti(dt);
    actualizeazaEfecte(dt);
    if (!aInceput) {
      // camera se rotește încet în jurul hărții
      timpMeniu += dt;
      camera.position.set(Math.sin(timpMeniu * 0.08) * 38, 16, Math.cos(timpMeniu * 0.08) * 38);
      camera.lookAt(0, 2, 0);
    }
  }
  if (!jocActiv) actualizeazaPrevizualizare(dt);

  actualizeazaNori(dt);
  actualizeazaJucatoriRetea(dt); // prietenii se mișcă și când ești în pauză

  randare.clear();
  randare.render(scena, camera);
  randare.clearDepth();
  if (aInceput) randare.render(scenaArma, cameraArma);
}
bucla();

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  randare.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  cameraArma.aspect = w / h;
  cameraArma.updateProjectionMatrix();
});
