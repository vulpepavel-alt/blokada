// ============================================================
// RETEA.JS — multiplayer cu prietenii, fără server propriu!
//
// Cum funcționează:
//  - Unul dintre voi e GAZDA: creează o cameră și primește un cod (ex: KXMPQ).
//  - Ceilalți sunt CLIENȚI: scriu codul și se conectează direct la gazdă.
//  - Biblioteca PeerJS face legătura directă între browsere (WebRTC).
//  - Toți trimit de 20 de ori pe secundă "unde sunt" și "încotro mă uit".
//    Gazda adună tot și trimite mai departe la toată lumea.
//
//   client A ──┐
//   client B ──┼──> GAZDA ──> trimite tuturor poziția tuturor
//   client C ──┘
// ============================================================

const PREFIX_CAMERA = 'blokada-ro-';
const CULORI_JUCATORI = [0x4a90d9, 0x7bc67e, 0xb07cd8, 0xe05a47, 0x4ecdc4, 0xff8c42, 0xd96c9b, 0xf2c14e];

const retea = {
  mod: 'singur',          // 'singur', 'gazda' sau 'client'
  peer: null,
  conexiuni: new Map(),   // (doar la gazdă) id → conexiunea cu acel client
  gazda: null,            // (doar la client) conexiunea cu gazda
  idMeu: 'gazda',
  nume: 'Player',
  culoare: 0xf2a541,
  cod: '',
  jucatori: new Map(),    // id → ceilalți jucători (cum îi vedem noi)
  urmatoareaCuloare: 0,
};

// ---------- mici ajutoare ----------
// Nu avem încredere oarbă în ce vine pe rețea: curățăm numele și numerele.
function curataNume(n) {
  return String(n || '').replace(/[<>&"'`]/g, '').trim().slice(0, 14) || 'Player';
}
function numar(v) { return Number.isFinite(v) ? v : 0; }
function vectorDin(a) {
  return Array.isArray(a) ? new THREE.Vector3(numar(a[0]), numar(a[1]), numar(a[2])) : new THREE.Vector3();
}
function listaDin(v) { return [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2)]; }

function setStare(html) { el('stareRetea').innerHTML = html; }

function genereazaCod() {
  const litere = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let cod = '';
  for (let i = 0; i < 5; i++) cod += litere[Math.floor(Math.random() * litere.length)];
  return cod;
}

// Boții au id-uri ca "bot:3"
function botDupaId(id) {
  return typeof id === 'string' && id.startsWith('bot:') ? boti[Number(id.slice(4))] || null : null;
}
function numeDupaId(id) {
  if (id === retea.idMeu) return 'YOU';
  const b = botDupaId(id);
  if (b) return b.nume;
  const j = retea.jucatori.get(id);
  return j ? j.nume : '?';
}
function culoareDupaId(id) {
  if (id === retea.idMeu) return retea.culoare;
  const b = botDupaId(id);
  if (b) return b.culoare;
  const j = retea.jucatori.get(id);
  return j ? j.culoare : 0xffffff;
}
function pozitieDupaId(id) {
  if (id === retea.idMeu) return jucator.poz;
  const j = retea.jucatori.get(id);
  return j ? j.poz : null;
}

// (doar la gazdă) trimite un mesaj unui singur jucător
function trimiteLaJucator(id, m) {
  const conn = retea.conexiuni.get(id);
  if (conn && conn.open) conn.send(m);
}

// ============================================================
// GAZDA: creează camera
// ============================================================
function creeazaCamera(nume, cand) {
  if (typeof Peer === 'undefined') return setStare('Could not load multiplayer. Are you online?');
  retea.nume = curataNume(nume);
  retea.cod = genereazaCod();
  setStare('Creating room...');

  const peer = new Peer(PREFIX_CAMERA + retea.cod);
  retea.peer = peer;

  peer.on('open', () => {
    retea.mod = 'gazda';
    retea.idMeu = 'gazda';
    retea.culoare = CULORI_JUCATORI[retea.urmatoareaCuloare++];
    cand(); // boții rămân: gazda îi controlează pentru toată lumea
  });

  // un prieten se conectează
  peer.on('connection', (conn) => {
    retea.conexiuni.set(conn.peer, conn);
    conn.on('data', (m) => laMesajGazda(conn.peer, m));
    conn.on('close', () => jucatorIesit(conn.peer));
    conn.on('error', () => jucatorIesit(conn.peer));
  });

  peer.on('error', (e) => {
    if (e.type === 'unavailable-id') { peer.destroy(); creeazaCamera(nume, cand); } // codul era luat, încercăm altul
    else setStare('Connection error: ' + e.type);
  });
}

function laMesajGazda(id, m) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'salut': {
      const culoare = CULORI_JUCATORI[retea.urmatoareaCuloare++ % CULORI_JUCATORI.length];
      const j = obtineJucator(id, curataNume(m.nume), culoare, m.x);
      const conn = retea.conexiuni.get(id);
      if (conn) conn.send({ t: 'bun', id, culoare });
      mesajSistem(`${j.nume} joined the room`);
      trimiteLaToti({ t: 'sistem', text: `${j.nume} joined the room` }, id);
      break;
    }
    case 's': {
      const j = retea.jucatori.get(id);
      if (j) aplicaStare(j, m);
      break;
    }
    case 'foc':
      arataFoc(m);
      trimiteLaToti({ ...m, id }, id);
      alerteazaBoti(vectorDin(m.de)); // boții aud împușcăturile prietenilor
      break;
    case 'lovit':
      if (m.tinta === 'gazda') primesteLovitura(id, m.daune, m.cap);
      else trimiteLaJucator(m.tinta, { t: 'lovit', de: id, daune: m.daune, cap: m.cap });
      break;
    case 'lovitBot': {
      // un prieten a lovit un bot: gazda îi scade viața
      const bot = Number.isInteger(m.b) ? boti[m.b] : null;
      if (bot) ranesteBot(bot, Math.max(0, Math.min(200, numar(m.daune))), !!m.cap, id);
      break;
    }
    case 'mort': {
      const mesaj = { t: 'mort', id, ucigas: typeof m.ucigas === 'string' ? m.ucigas : null, cap: !!m.cap };
      trimiteLaToti(mesaj);
      laMoarteRetea(mesaj);
      break;
    }
  }
}

function trimiteLaToti(m, exceptId) {
  for (const [id, conn] of retea.conexiuni) if (id !== exceptId && conn.open) conn.send(m);
}

function jucatorIesit(id) {
  retea.conexiuni.delete(id);
  const j = retea.jucatori.get(id);
  if (!j) return;
  mesajSistem(`${j.nume} left`);
  trimiteLaToti({ t: 'sistem', text: `${j.nume} left` });
  stergeJucator(id);
}

// ============================================================
// CLIENT: intră într-o cameră
// ============================================================
function intraInCamera(nume, cod, cand) {
  if (typeof Peer === 'undefined') return setStare('Could not load multiplayer. Are you online?');
  retea.nume = curataNume(nume);
  retea.cod = String(cod).toUpperCase().replace(/[^A-Z]/g, '');
  setStare('Connecting...');

  const peer = new Peer();
  retea.peer = peer;
  peer.on('open', () => {
    const conn = peer.connect(PREFIX_CAMERA + retea.cod, { serialization: 'json', reliable: true });
    retea.gazda = conn;
    conn.on('open', () => conn.send({ t: 'salut', nume: retea.nume, x: aspectMeu }));
    conn.on('data', (m) => laMesajClient(m, cand));
    conn.on('close', gazdaIesita);
  });
  peer.on('error', (e) => {
    setStare(e.type === 'peer-unavailable' ? 'No room exists with that code.' : 'Connection error: ' + e.type);
  });
}

function laMesajClient(m, cand) {
  if (!m || typeof m !== 'object') return;
  switch (m.t) {
    case 'bun':
      retea.mod = 'client';
      retea.idMeu = m.id;
      retea.culoare = m.culoare;
      stergeBoti(); // boții vin de la gazdă
      cand();
      break;
    case 'stari': {
      if (!m.j || typeof m.j !== 'object') break;
      const vazuti = new Set();
      for (const id in m.j) {
        if (id === retea.idMeu) continue;
        const s = m.j[id];
        aplicaStare(obtineJucator(id, curataNume(s.n), numar(s.c), s.x), s);
        vazuti.add(id);
      }
      for (const id of [...retea.jucatori.keys()]) if (!vazuti.has(id)) stergeJucator(id);
      sincronizeazaBoti(m.b);
      break;
    }
    case 'foc': arataFoc(m); break;
    case 'lovit': primesteLovitura(m.de, m.daune, m.cap); break;
    case 'mort': laMoarteRetea(m); break;
    case 'sistem': mesajSistem(String(m.text).slice(0, 60)); break;
  }
}

function trimiteLaGazda(m) {
  if (retea.gazda && retea.gazda.open) retea.gazda.send(m);
}

function gazdaIesita() {
  for (const id of [...retea.jucatori.keys()]) stergeJucator(id);
  retea.mod = 'singur';
  stergeBoti();
  creeazaBoti(); // revin boții tăi
  if (document.pointerLockElement) document.exitPointerLock();
  setStare('The host closed the room. Press F5 to start again.');
}

// ============================================================
// Ceilalți jucători: cum îi desenăm la noi
// ============================================================
function obtineJucator(id, nume, culoare, aspect) {
  let j = retea.jucatori.get(id);
  if (!j) {
    j = {
      id, nume, culoare,
      poz: new THREE.Vector3(), pozAfisata: null,
      yaw: 0, ghemuit: false, arma: 0, mort: false, vizibil: false,
      ucideri: 0, morti: 0, pas: 0, viteza: 0,
      aspect: aspectValid(aspect), model: null,
    };
    construiesteModelJucator(j);
    retea.jucatori.set(id, j);
  }
  return j;
}

// (re)face personajul unui prieten, cu aspectul lui
function construiesteModelJucator(j) {
  if (j.model) scena.remove(j.model.grup);
  j.model = creeazaPersonaj(j.aspect, j.culoare, j.nume, { jucatorRetea: j.id });
  j.model.grup.visible = false;
  scena.add(j.model.grup);
}

function aplicaStare(j, s) {
  if (Array.isArray(s.x)) {
    const aspect = aspectValid(s.x);
    if (aspect.join() !== j.aspect.join()) { // și-a schimbat personajul
      j.aspect = aspect;
      construiesteModelJucator(j);
    }
  }
  j.poz.copy(vectorDin(s.p));
  j.yaw = numar(s.y);
  j.ghemuit = !!s.g;
  j.arma = numar(s.a);
  j.mort = !!s.m;
  j.vizibil = !!s.v;
  j.ucideri = numar(s.k);
  j.morti = numar(s.d);
  if (!j.pozAfisata) j.pozAfisata = j.poz.clone();
}

function stergeJucator(id) {
  const j = retea.jucatori.get(id);
  if (!j) return;
  scena.remove(j.model.grup);
  retea.jucatori.delete(id);
}

// Ce trimitem noi despre noi
function stareMea() {
  return {
    p: listaDin(jucator.poz),
    y: +jucator.yaw.toFixed(3),
    g: jucator.ghemuit,
    a: armaCurenta,
    m: jucator.mort,
    v: aInceput,
    k: jucator.ucideri,
    d: jucator.morti,
    x: aspectMeu,
  };
}

// ============================================================
// Lupta prin rețea
// ============================================================

// Am tras: ceilalți trebuie să vadă urmele gloanțelor și să audă
function trimiteFoc(gura, capete, arma) {
  const m = { t: 'foc', de: listaDin(gura), la: capete.map(listaDin), a: arma };
  if (retea.mod === 'gazda') trimiteLaToti({ ...m, id: 'gazda' });
  else trimiteLaGazda(m);
}

function arataFoc(m) {
  if (!Array.isArray(m.la)) return;
  const de = vectorDin(m.de);
  const eBot = m.a === -1; // a = -1 înseamnă că a tras un bot
  for (const p of m.la.slice(0, 12)) trasor(de, vectorDin(p), eBot ? 0xff7b5c : undefined);
  const tip = eBot ? 'bot' : (ARME[m.a] || ARME[0]).sunet;
  sunet(tip, Math.max(0, 1 - de.distanceTo(camera.position) / 70) * 0.8);
}

// Am lovit pe cineva: îi spunem (prin gazdă)
function trimiteLovitura(id, daune, cap) {
  if (retea.mod === 'gazda') {
    const conn = retea.conexiuni.get(id);
    if (conn && conn.open) conn.send({ t: 'lovit', de: 'gazda', daune, cap });
  } else {
    trimiteLaGazda({ t: 'lovit', tinta: id, daune, cap });
  }
}

// Cineva ne-a lovit pe noi
function primesteLovitura(deLa, daune, cap) {
  daune = Math.max(0, Math.min(200, numar(daune)));
  ranesteJucator(daune, { id: deLa, nume: numeDupaId(deLa), culoare: culoareDupaId(deLa), cap: !!cap });
}

// Am murit: anunțăm pe toată lumea, ca să apară în lista de eliminări
function anuntaMoarte(ucigas) {
  const m = { t: 'mort', ucigas: ucigas ? ucigas.id : null, cap: !!(ucigas && ucigas.cap) };
  if (retea.mod === 'gazda') {
    const complet = { ...m, id: 'gazda' };
    trimiteLaToti(complet);
    laMoarteRetea(complet);
  } else {
    trimiteLaGazda(m);
  }
}

function laMoarteRetea(m) {
  const victima = numeDupaId(m.id);
  if (!m.ucigas) {
    mesajSistem(`${victima === 'YOU' ? 'You' : victima} fell off the map`);
    return;
  }
  adaugaKill(numeDupaId(m.ucigas), victima, m.cap, culoareDupaId(m.ucigas), culoareDupaId(m.id));
  // gazda ține scorul boților (clienții îl primesc odată cu pozițiile)
  const botUcigas = botDupaId(m.ucigas);
  if (botUcigas && retea.mod === 'gazda') botUcigas.ucideri++;
  // dacă noi l-am eliminat, primim punctele
  if (m.ucigas === retea.idMeu && m.id !== retea.idMeu) {
    jucator.ucideri++;
    jucator.scor += m.cap ? 150 : 100;
    arataPuncte(m.cap ? '+150 HEADSHOT' : '+100');
    arataHitmarker(m.cap, true);
    sunet('ucis');
  }
}

// ============================================================
// În fiecare cadru: mișcăm modelele prietenilor lin
// ============================================================
function actualizeazaJucatoriRetea(dt) {
  for (const j of retea.jucatori.values()) {
    const grup = j.model.grup;
    grup.visible = j.vizibil;
    if (!j.pozAfisata || dt <= 0) continue;

    const xInainte = j.pozAfisata.x, zInainte = j.pozAfisata.z;
    if (j.pozAfisata.distanceTo(j.poz) > 6) j.pozAfisata.copy(j.poz); // a reapărut: sare direct
    else j.pozAfisata.lerp(j.poz, Math.min(1, dt * 15));                // altfel: alunecă lin
    const viteza = Math.hypot(j.pozAfisata.x - xInainte, j.pozAfisata.z - zInainte) / dt;
    j.viteza = viteza;

    grup.position.copy(j.pozAfisata);
    grup.rotation.y = j.yaw + Math.PI; // camera privește spre -z, modelul spre +z
    grup.rotation.x = j.mort ? Math.max(grup.rotation.x - dt * 6, -Math.PI / 2) : 0;
    grup.scale.y = j.ghemuit && !j.mort ? 0.7 : 1;
    setArmaPersonaj(j.model, j.arma); // arma din mâna lui

    j.pas += dt * viteza * 2.2;
    animaPicioare(j.model, j.pas, viteza, true);
  }
}

// De 20 de ori pe secundă trimitem starea (merge și când fereastra e în spate)
setInterval(() => {
  if (retea.mod === 'client') {
    trimiteLaGazda({ t: 's', ...stareMea() });
  } else if (retea.mod === 'gazda' && retea.conexiuni.size > 0) {
    const j = { gazda: { ...stareMea(), n: retea.nume, c: retea.culoare } };
    for (const x of retea.jucatori.values()) {
      j[x.id] = {
        p: listaDin(x.poz), y: x.yaw, g: x.ghemuit, a: x.arma, m: x.mort,
        v: x.vizibil, k: x.ucideri, d: x.morti, n: x.nume, c: x.culoare, x: x.aspect,
      };
    }
    trimiteLaToti({ t: 'stari', j, b: stareBoti() });
  }
}, 50);
