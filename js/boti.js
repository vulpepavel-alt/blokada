// ============================================================
// BOTI.JS — adversarii controlați de calculator
//
// Singur: boții trăiesc la tine în calculator.
// Multiplayer: GAZDA îi controlează (ei văd și atacă pe oricine),
//   apoi trimite tuturor unde sunt. Clienții doar îi desenează.
// ============================================================

const boti = [];
const NUME_BOTI = ['Rex', 'Vortex', 'Ghidra', 'Mango', 'Pixel', 'Turbo', 'Nova', 'Zuzu', 'Fenn', 'Brumble'];
const CULORI_BOTI = [0xe05a47, 0x4a90d9, 0x7bc67e, 0xf2c14e, 0xb07cd8, 0x4ecdc4, 0xff8c42, 0xd96c9b, 0x9ccc65, 0x90a4ae];
const ARME_BOTI = [0, 2, 0, 3, 2, 0]; // ce armă ține fiecare (doar de frumusețe)
const MAX_BOTI = 10;

const DIFICULTATI = [
  { nume: 'EASY', reactie: 0.85, precizie: 0.3, daune: 6, cadenta: 0.7 },
  { nume: 'NORMAL', reactie: 0.55, precizie: 0.45, daune: 7, cadenta: 0.55 },
  { nume: 'HARD', reactie: 0.32, precizie: 0.6, daune: 9, cadenta: 0.45 },
];
const dificultate = () => DIFICULTATI[SETARI.boti.dificultate] || DIFICULTATI[1];

const _ochiBot = new THREE.Vector3();
const _directieBot = new THREE.Vector3();
const razaBot = new THREE.Raycaster();

// Fiecare bot arată mereu la fel (aspectul vine din numărul lui), așa că
// gazda și clienții îl văd identic fără să trimitem nimic în plus.
function aspectBot(i) {
  const r = generator(i * 131 + 7);
  r(); r(); r();
  return OPTIUNI_PERSONAJ.map((o) => Math.floor(r() * o.valori.length));
}

function creeazaBot(i) {
  const culoare = CULORI_BOTI[i % CULORI_BOTI.length];
  const bot = {
    id: 'bot:' + i, index: i,
    nume: NUME_BOTI[i % NUME_BOTI.length],
    culoare,
    poz: new THREE.Vector3(), vel: new THREE.Vector3(),
    raza: 0.4, inaltime: 1.8, peSol: false,
    viata: SETARI.boti.viata, mort: false, timpMort: 0,
    yaw: Math.random() * Math.PI * 2,
    tinta: null, timpTinta: 0,              // unde se plimbă
    vede: false, idTinta: null,             // pe cine vede acum
    timpVedere: 0, verificare: Math.random() * 0.2,
    alertat: 0, ultimaPozitie: null,        // ține minte unde a văzut pe cineva ultima oară
    ultimaTragere: 0,
    directieLaterala: 1, timpLateral: 0,    // se mișcă stânga-dreapta când trage
    blocat: 0, pas: 0, flash: 0,
    ucideri: 0, morti: 0,
    pozRetea: null,                         // (la client) unde zice gazda că e
  };

  bot.model = creeazaPersonaj(aspectBot(i), culoare, bot.nume, { bot });
  setArmaPersonaj(bot.model, ARME_BOTI[i % ARME_BOTI.length]);
  bot.grup = bot.model.grup;
  bot.hitbox = bot.model.hitbox;
  scena.add(bot.grup);
  reapareBot(bot);
  boti.push(bot);
}

// Adaugă sau scoate boți până rămân exact n
function seteazaNumarBoti(n) {
  n = Math.max(0, Math.min(MAX_BOTI, n | 0));
  while (boti.length > n) scena.remove(boti.pop().grup);
  while (boti.length < n) creeazaBot(boti.length);
}

function creeazaBoti() { seteazaNumarBoti(SETARI.boti.numar); }
function stergeBoti() { seteazaNumarBoti(0); }

// Tot ce poate fi lovit de gloanțe acum: boți vii și prieteni vii
function hitboxuriVii() {
  const lista = [];
  for (const b of boti) if (!b.mort) lista.push(...b.hitbox);
  for (const j of retea.jucatori.values()) if (j.vizibil && !j.mort) lista.push(...j.model.hitbox);
  return lista;
}

// Pe cine pot ataca boții acum: pe tine și pe prietenii vii
function tinteBoti() {
  const lista = [];
  if (aInceput && !jucator.mort && (jocActiv || retea.mod !== 'singur')) {
    lista.push({
      id: retea.idMeu, local: true, poz: jucator.poz, ochi: camera.position,
      viteza: Math.hypot(jucator.vel.x, jucator.vel.z), inAer: !jucator.peSol,
    });
  }
  for (const j of retea.jucatori.values()) {
    if (!j.vizibil || j.mort || !j.pozAfisata) continue;
    lista.push({
      id: j.id, local: false, poz: j.pozAfisata,
      ochi: new THREE.Vector3(j.pozAfisata.x, j.pozAfisata.y + (j.ghemuit ? 1.0 : 1.5), j.pozAfisata.z),
      viteza: j.viteza || 0, inAer: false,
    });
  }
  return lista;
}

// Poate botul să vadă punctul ăsta? (nu e prea departe și nu e niciun perete între ei)
function poateVedea(bot, punct) {
  _ochiBot.set(bot.poz.x, bot.poz.y + 1.45, bot.poz.z);
  _directieBot.copy(punct).sub(_ochiBot);
  const distanta = _directieBot.length();
  if (distanta > SETARI.boti.vedere) return false;
  _directieBot.divideScalar(distanta);

  // dacă nu e atent, vede doar ce are în față
  if (bot.timpVedere === 0 && bot.alertat <= 0 && distanta > 10) {
    const fx = Math.sin(bot.yaw), fz = Math.cos(bot.yaw);
    if (fx * _directieBot.x + fz * _directieBot.z < 0.3) return false;
  }

  razaBot.set(_ochiBot, _directieBot);
  razaBot.far = distanta;
  return razaBot.intersectObjects(obiecteHarta, false).length === 0;
}

// Când cineva trage, boții din apropiere aud
function alerteazaBoti(poz) {
  if (retea.mod === 'client') return;
  for (const b of boti) {
    if (b.mort || b.vede) continue;
    if (b.poz.distanceTo(poz) < 35) {
      b.alertat = 3;
      b.ultimaPozitie = poz.clone();
    }
  }
}

function unghiSpre(a, b, pas) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-pas, Math.min(pas, d));
}

// Animația de moarte: cade pe spate, apoi intră în pământ
function animaMoarte(bot, dt) {
  bot.timpMort += dt;
  bot.grup.rotation.x = Math.max(bot.grup.rotation.x - dt * 6, -Math.PI / 2);
  if (bot.timpMort > 1.5) bot.grup.position.y -= dt * 1.5;
}

// Desenul: poziție, rotire, picioare, clipire
function deseneazaBot(bot, dt, viteza, peSol) {
  bot.grup.position.copy(bot.poz);
  bot.grup.rotation.y = bot.yaw;
  bot.pas += dt * viteza * 2.2;
  animaPicioare(bot.model, bot.pas, viteza, peSol);
  if (bot.flash > 0) {
    bot.flash -= dt;
    stralucestePersonaj(bot.model, bot.flash > 0);
  }
}

function actualizeazaBoti(dt) {
  if (retea.mod === 'client') return actualizeazaBotiClient(dt);
  const B = SETARI.boti, D = dificultate();
  const tinte = tinteBoti();

  for (const bot of boti) {
    // ---- mort: cade, apoi reapare ----
    if (bot.mort) {
      animaMoarte(bot, dt);
      if (bot.timpMort > SETARI.reapariere) reapareBot(bot);
      continue;
    }

    // ---- pe cine vede? (verificăm de câteva ori pe secundă, nu în fiecare cadru) ----
    bot.verificare -= dt;
    bot.alertat -= dt;
    if (bot.verificare <= 0) {
      bot.verificare = 0.15;
      let cea = null, dMin = Infinity;
      for (const t of tinte) {
        const d = bot.poz.distanceTo(t.poz);
        if (d < dMin && poateVedea(bot, t.ochi)) { cea = t; dMin = d; }
      }
      bot.idTinta = cea ? cea.id : null;
    }
    const tinta = bot.idTinta !== null ? tinte.find((t) => t.id === bot.idTinta) : null;
    bot.vede = !!tinta;
    if (tinta) bot.ultimaPozitie = tinta.poz.clone();
    bot.timpVedere = bot.vede ? bot.timpVedere + dt : 0;

    // ---- unde vrea să meargă? ----
    let dorX = 0, dorZ = 0, privesteX = 0, privesteZ = 0, distanta = 0;

    if (tinta) {
      // vede pe cineva: se mișcă stânga-dreapta și păstrează distanța
      const dx = tinta.poz.x - bot.poz.x, dz = tinta.poz.z - bot.poz.z;
      distanta = Math.hypot(dx, dz) || 0.001;
      const nx = dx / distanta, nz = dz / distanta;
      bot.timpLateral -= dt;
      if (bot.timpLateral <= 0) {
        bot.directieLaterala = Math.random() < 0.5 ? -1 : 1;
        bot.timpLateral = 0.6 + Math.random() * 1.4;
      }
      dorX = -nz * bot.directieLaterala;
      dorZ = nx * bot.directieLaterala;
      if (distanta > 18) { dorX += nx; dorZ += nz; }
      else if (distanta < 7) { dorX -= nx; dorZ -= nz; }
      privesteX = dx; privesteZ = dz;
      if (bot.peSol && Math.random() < dt * 0.4) bot.vel.y = SETARI.jucator.saritura;
    } else {
      // nu vede pe nimeni: merge unde a văzut ultima oară pe cineva, sau se plimbă
      if (bot.ultimaPozitie) { bot.tinta = bot.ultimaPozitie; bot.ultimaPozitie = null; bot.timpTinta = 6; }
      if (!bot.tinta || bot.timpTinta <= 0) { bot.tinta = punctLiberAleator(); bot.timpTinta = 8; }
      bot.timpTinta -= dt;
      const tx = bot.tinta.x - bot.poz.x, tz = bot.tinta.z - bot.poz.z;
      const d = Math.hypot(tx, tz);
      if (d < 1.5) bot.tinta = null;
      else { dorX = tx / d; dorZ = tz / d; }
      privesteX = dorX; privesteZ = dorZ;
    }

    // ---- mișcarea ----
    const lung = Math.hypot(dorX, dorZ);
    if (lung > 0) { dorX /= lung; dorZ /= lung; }
    const acc = (bot.peSol ? 40 : 10) * dt;
    let ax = dorX * B.viteza - bot.vel.x, az = dorZ * B.viteza - bot.vel.z;
    const la = Math.hypot(ax, az);
    if (la > acc) { ax *= acc / la; az *= acc / la; }
    bot.vel.x += ax;
    bot.vel.z += az;
    bot.vel.y -= SETARI.jucator.gravitatie * dt;

    const xInainte = bot.poz.x, zInainte = bot.poz.z;
    misca(bot, dt);

    // s-a blocat de ceva? sare, apoi încearcă altă direcție
    const mutat = Math.hypot(bot.poz.x - xInainte, bot.poz.z - zInainte) / dt;
    if (lung > 0 && mutat < 1) {
      bot.blocat += dt;
      if (bot.blocat > 0.3 && bot.peSol) bot.vel.y = SETARI.jucator.saritura;
      if (bot.blocat > 1.2) { bot.tinta = null; bot.blocat = 0; bot.directieLaterala *= -1; }
    } else {
      bot.blocat = 0;
    }
    if (bot.poz.y < -30) reapareBot(bot);

    // ---- trage ----
    if (tinta && bot.timpVedere > D.reactie &&
        timpJoc - bot.ultimaTragere > D.cadenta * (0.8 + Math.random() * 0.4)) {
      bot.ultimaTragere = timpJoc;
      botTrage(bot, tinta, distanta);
    }

    if (privesteX || privesteZ) bot.yaw = unghiSpre(bot.yaw, Math.atan2(privesteX, privesteZ), dt * 10);
    deseneazaBot(bot, dt, Math.hypot(bot.vel.x, bot.vel.z), bot.peSol);
  }
}

// La client: boții doar alunecă lin spre locul trimis de gazdă
function actualizeazaBotiClient(dt) {
  for (const bot of boti) {
    if (bot.mort) { animaMoarte(bot, dt); continue; }
    if (!bot.pozRetea || dt <= 0) continue;
    const xInainte = bot.poz.x, zInainte = bot.poz.z;
    if (bot.poz.distanceTo(bot.pozRetea) > 6) bot.poz.copy(bot.pozRetea);
    else bot.poz.lerp(bot.pozRetea, Math.min(1, dt * 15));
    const viteza = Math.hypot(bot.poz.x - xInainte, bot.poz.z - zInainte) / dt;
    deseneazaBot(bot, dt, viteza, true);
  }
}

function botTrage(bot, tinta, distanta) {
  const D = dificultate();
  bot.grup.updateMatrixWorld();
  const gura = bot.grup.localToWorld(new THREE.Vector3(0.24, 1.1, 1.1));

  // șansa de a nimeri scade cu distanța și dacă ținta se mișcă repede
  let sansa = D.precizie * (1 - Math.min(distanta / SETARI.boti.vedere, 1) * 0.6);
  if (tinta.viteza > 10) sansa *= 0.6;
  else if (tinta.viteza > 3) sansa *= 0.8;
  if (tinta.inAer) sansa *= 0.7;

  const punct = tinta.ochi.clone();
  punct.y -= 0.4;
  if (Math.random() < sansa) {
    if (tinta.local) ranesteJucator(D.daune, bot);
    else trimiteLaJucator(tinta.id, { t: 'lovit', de: bot.id, daune: D.daune, cap: false });
  } else {
    punct.x += (Math.random() - 0.5) * 2.5;
    punct.y += (Math.random() - 0.5) * 1.5;
    punct.z += (Math.random() - 0.5) * 2.5;
  }
  trasor(gura, punct, 0xff7b5c);
  sunet('bot', Math.max(0, 1 - gura.distanceTo(camera.position) / 60));
  if (retea.mod === 'gazda') trimiteLaToti({ t: 'foc', id: bot.id, de: listaDin(gura), la: [listaDin(punct)], a: -1 });
}

// deLa = cine a tras (id-ul jucătorului). Întoarce true dacă botul a murit.
function ranesteBot(bot, daune, cap, deLa = retea.idMeu) {
  if (bot.mort) return false;
  bot.viata -= daune;
  bot.flash = 0.08;
  bot.alertat = 4;
  const p = pozitieDupaId(deLa);
  if (p) bot.ultimaPozitie = p.clone();
  if (bot.viata > 0) return false;

  omoaraBot(bot);
  bot.morti++;
  if (retea.mod === 'singur') {
    jucator.ucideri++;
    jucator.scor += cap ? 150 : 100;
    adaugaKill('YOU', bot.nume, cap, bot.culoare);
    arataPuncte(cap ? '+150 HEADSHOT' : '+100');
    sunet('ucis');
  } else {
    // în multiplayer: anunțăm pe toată lumea, iar cine l-a omorât primește punctele
    const m = { t: 'mort', id: bot.id, ucigas: deLa, cap: !!cap };
    trimiteLaToti(m);
    laMoarteRetea(m);
  }
  return true;
}

function omoaraBot(bot) {
  bot.mort = true;
  bot.timpMort = 0;
  bot.vede = false;
  bot.idTinta = null;
  bot.flash = 0;
  stralucestePersonaj(bot.model, false);
}

function reapareBot(bot) {
  // apare departe de toți jucătorii
  const jucatori = [jucator.poz];
  for (const j of retea.jucatori.values()) if (j.vizibil) jucatori.push(j.poz);
  const departe = PUNCTE_START.filter((p) => jucatori.every((q) => p.distanceTo(q) > 25));
  const lista = departe.length ? departe : PUNCTE_START;
  const p = lista[Math.floor(Math.random() * lista.length)];
  bot.poz.set(p.x + (Math.random() - 0.5) * 3, p.y, p.z + (Math.random() - 0.5) * 3);
  bot.vel.set(0, 0, 0);
  bot.viata = SETARI.boti.viata;
  bot.mort = false;
  bot.timpMort = 0;
  bot.tinta = null;
  bot.vede = false;
  bot.idTinta = null;
  bot.timpVedere = 0;
  bot.alertat = 0;
  bot.ultimaPozitie = null;
  bot.grup.rotation.set(0, bot.yaw, 0);
  bot.grup.position.copy(bot.poz);
}

// ---------- Rețea: ce trimite gazda despre boți și ce face clientul cu asta ----------
function stareBoti() {
  return boti.map((b) => [+b.poz.x.toFixed(2), +b.poz.y.toFixed(2), +b.poz.z.toFixed(2), +b.yaw.toFixed(2), b.mort ? 1 : 0, b.ucideri, b.morti]);
}

function sincronizeazaBoti(lista) {
  if (!Array.isArray(lista)) return;
  seteazaNumarBoti(lista.length);
  boti.forEach((bot, i) => {
    const s = lista[i];
    if (!Array.isArray(s)) return;
    if (!bot.pozRetea) bot.pozRetea = new THREE.Vector3();
    bot.pozRetea.set(numar(s[0]), numar(s[1]), numar(s[2]));
    bot.yaw = numar(s[3]);
    const mort = !!s[4];
    if (mort && !bot.mort) omoaraBot(bot);
    else if (!mort && bot.mort) {
      bot.mort = false;
      bot.poz.copy(bot.pozRetea);
      bot.grup.rotation.set(0, bot.yaw, 0);
    }
    bot.ucideri = numar(s[5]);
    bot.morti = numar(s[6]);
  });
}
