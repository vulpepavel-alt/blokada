// ============================================================
// HUD.JS — informațiile de pe ecran: viață, muniție, scor, țintă
// ============================================================

const el = (id) => document.getElementById(id);

const hud = {
  radacina: el('hud'),
  viataNr: el('viataNr'),
  viataBara: el('viataBara'),
  munitie: el('munitie'),
  numeArma: el('numeArma'),
  scor: el('scor'),
  tinta: el('tinta'),
  hitmarker: el('hitmarker'),
  luneta: el('luneta'),
  daune: el('daune'),
  killfeed: el('killfeed'),
  moarte: el('moarte'),
  ucigas: el('ucigas'),
  reincarcare: el('reincarcare'),
  puncte: el('puncte'),
};

let opacitateDaune = 0;
let timpHitmarker = 0;

// Bara cu armele: o facem o singură dată, din lista ARME
const sloturi = ARME.map((a, i) => {
  const d = document.createElement('div');
  d.className = 'slot';
  d.innerHTML = `<b>${i + 1}</b>${a.nume}`;
  el('sloturi').appendChild(d);
  return d;
});

function actualizeazaHUD(dt) {
  const v = Math.max(0, Math.ceil(jucator.viata));
  hud.viataNr.textContent = v;
  hud.viataBara.style.width = (v / SETARI.jucator.viataMax) * 100 + '%';
  hud.viataBara.style.background = v > 60 ? '#7bd389' : v > 30 ? '#f2c14e' : '#e05a47';

  const a = ARME[armaCurenta], s = stareArme[armaCurenta];
  hud.munitie.innerHTML = `${s.munitie}<span> / ${a.incarcator}</span>`;
  hud.numeArma.textContent = a.nume;
  sloturi.forEach((d, i) => d.classList.toggle('activ', i === armaCurenta));
  hud.scor.innerHTML = `<b>${jucator.ucideri}</b> UCIDERI &nbsp;·&nbsp; <b>${jucator.morti}</b> MORȚI &nbsp;·&nbsp; <b>${jucator.scor}</b> PUNCTE`;
  hud.reincarcare.style.display = seReincarca ? 'block' : 'none';

  // ținta se deschide când gloanțele se împrăștie mai mult
  const sp = calculeazaImprastiere() + (a.imprastiereAlice || 0);
  const gol = 4 + (sp / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * (window.innerHeight / 2);
  hud.tinta.style.setProperty('--gol', gol.toFixed(1) + 'px');

  const inLuneta = a.luneta && zoomProcent > 0.85;
  hud.luneta.style.display = inLuneta ? 'block' : 'none';
  hud.tinta.style.display = a.luneta && zoomProcent > 0.3 ? 'none' : 'block';

  // ecranul roșu: dispare încet, dar rămâne puțin când ai viață mică
  opacitateDaune = Math.max(0, opacitateDaune - dt * 1.5);
  hud.daune.style.opacity = Math.max(opacitateDaune, (1 - v / SETARI.jucator.viataMax) * 0.45);

  if (timpHitmarker > 0) {
    timpHitmarker -= dt;
    if (timpHitmarker <= 0) hud.hitmarker.className = '';
  }
}

function arataHitmarker(cap, ucis) {
  hud.hitmarker.className = 'activ' + (ucis ? ' ucis' : cap ? ' cap' : '');
  timpHitmarker = ucis ? 0.3 : 0.15;
}

function efectDaune() {
  opacitateDaune = Math.min(1, opacitateDaune + 0.5);
}

// Un nume colorat (cu textContent, ca un nume ciudat să nu strice pagina)
function spanColorat(text, culoare) {
  const s = document.createElement('span');
  s.textContent = text;
  s.style.color = text === 'TU' ? '#f2a541' : '#' + new THREE.Color(culoare).getHexString();
  return s;
}

function adaugaInFeed(d) {
  hud.killfeed.prepend(d);
  while (hud.killfeed.children.length > 5) hud.killfeed.lastChild.remove();
  setTimeout(() => d.remove(), 5000);
}

function adaugaKill(ucigas, victima, cap, culoare, culoareVictima = culoare) {
  const d = document.createElement('div');
  d.className = 'kill';
  d.appendChild(spanColorat(ucigas, culoare));
  const mijloc = document.createElement('span');
  if (cap) { mijloc.className = 'hs'; mijloc.textContent = 'HEADSHOT'; }
  else mijloc.textContent = '  ▸  ';
  d.appendChild(mijloc);
  d.appendChild(spanColorat(victima, culoareVictima));
  adaugaInFeed(d);
}

// Mesaje gri, ex: "Andrei a intrat în cameră"
function mesajSistem(text) {
  const d = document.createElement('div');
  d.className = 'kill sistem';
  d.textContent = text;
  adaugaInFeed(d);
}

// Clasamentul din stânga-sus (doar în multiplayer)
let timpClasament = 0;
function actualizeazaClasament(dt) {
  const panou = el('clasament');
  if (retea.mod === 'singur') { panou.style.display = 'none'; return; }
  timpClasament -= dt;
  if (timpClasament > 0) return;
  timpClasament = 0.25;
  panou.style.display = 'block';

  const randuri = [{ nume: retea.nume + ' (tu)', culoare: retea.culoare, k: jucator.ucideri, d: jucator.morti, eu: true }];
  for (const j of retea.jucatori.values()) randuri.push({ nume: j.nume, culoare: j.culoare, k: j.ucideri, d: j.morti });
  randuri.sort((a, b) => b.k - a.k || a.d - b.d);

  panou.textContent = '';
  const titlu = document.createElement('div');
  titlu.className = 'titluClasament';
  titlu.textContent = 'CAMERA ' + retea.cod;
  panou.appendChild(titlu);
  for (const r of randuri) {
    const rand = document.createElement('div');
    rand.className = 'randClasament' + (r.eu ? ' eu' : '');
    const nume = document.createElement('span');
    nume.textContent = r.nume;
    nume.style.color = '#' + new THREE.Color(r.culoare).getHexString();
    const scor = document.createElement('b');
    scor.textContent = `${r.k} / ${r.d}`;
    rand.append(nume, scor);
    panou.appendChild(rand);
  }
}

function arataPuncte(text) {
  hud.puncte.textContent = text;
  hud.puncte.classList.remove('arata');
  void hud.puncte.offsetWidth; // truc ca animația să pornească din nou
  hud.puncte.classList.add('arata');
}

function arataMoarte(numeUcigas) {
  hud.ucigas.textContent = numeUcigas ? `Ai fost eliminat de ${numeUcigas}` : 'Ai căzut din hartă';
  hud.moarte.style.display = 'flex';
}

function ascundeMoarte() {
  hud.moarte.style.display = 'none';
}
