// ============================================================
// BOTI.JS — adversarii controlați de calculator
// ============================================================

const boti = [];
const NUME_BOTI = ['Rex', 'Vortex', 'Ghidra', 'Mango', 'Pixel', 'Turbo', 'Nova', 'Zuzu'];
const CULORI_BOTI = [0xe05a47, 0x4a90d9, 0x7bc67e, 0xf2c14e, 0xb07cd8, 0x4ecdc4, 0xff8c42, 0xd96c9b];

const _ochiBot = new THREE.Vector3();
const _directieBot = new THREE.Vector3();
const razaBot = new THREE.Raycaster();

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
  sprite.position.y = 2.3;
  return sprite;
}

// Construiește un personaj din cutii. Îl folosim și pentru boți, și pentru prieteni.
// date = ce scrie pe bucățile care pot fi lovite, ex: { bot: ... } sau { jucatorRetea: 'id' }
function creeazaPersonaj(culoare, nume, date) {
  const model = { grup: new THREE.Group(), hitbox: [], picioare: [], materiale: [] };
  const grup = model.grup;
  grup.rotation.order = 'YXZ';
  const mat = new THREE.MeshLambertMaterial({ color: culoare });
  const matInchis = new THREE.MeshLambertMaterial({ color: new THREE.Color(culoare).multiplyScalar(0.55) });
  const matNegru = new THREE.MeshLambertMaterial({ color: 0x1d1426 });

  // picioarele se rotesc din șold
  const soldSt = new THREE.Group(); soldSt.position.set(-0.17, 0.8, 0); grup.add(soldSt);
  const soldDr = new THREE.Group(); soldDr.position.set(0.17, 0.8, 0); grup.add(soldDr);
  piesaPersonaj(soldSt, 0.26, 0.8, 0.28, matInchis, 0, -0.4, 0, model, date, false);
  piesaPersonaj(soldDr, 0.26, 0.8, 0.28, matInchis, 0, -0.4, 0, model, date, false);

  piesaPersonaj(grup, 0.72, 0.7, 0.42, mat, 0, 1.15, 0, model, date, false);         // corpul
  piesaPersonaj(grup, 0.46, 0.42, 0.46, mat, 0, 1.71, 0, model, date, true);         // capul
  piesaPersonaj(grup, 0.38, 0.12, 0.05, matNegru, 0, 1.74, 0.24, model, date, true); // vizieră
  piesaPersonaj(grup, 0.18, 0.18, 0.5, matInchis, 0.3, 1.2, 0.22, model, date, false); // brațul
  piesaPersonaj(grup, 0.09, 0.1, 0.55, matNegru, 0.3, 1.27, 0.55, model, null, false); // arma (nu se poate lovi)
  grup.add(etichetaNume(nume, culoare));

  model.picioare = [soldSt, soldDr];
  model.materiale = [mat, matInchis];
  return model;
}

function creeazaBot(i) {
  const culoare = CULORI_BOTI[i % CULORI_BOTI.length];
  const bot = {
    nume: NUME_BOTI[i % NUME_BOTI.length],
    culoare,
    poz: new THREE.Vector3(), vel: new THREE.Vector3(),
    raza: 0.4, inaltime: 1.8, peSol: false,
    viata: SETARI.boti.viata, mort: false, timpMort: 0,
    yaw: Math.random() * Math.PI * 2,
    tinta: null, timpTinta: 0,            // unde se plimbă
    vede: false, timpVedere: 0, verificare: Math.random() * 0.2,
    alertat: 0, ultimaPozitie: null,      // ține minte unde te-a văzut ultima oară
    ultimaTragere: 0,
    directieLaterala: 1, timpLateral: 0,  // se mișcă stânga-dreapta când trage
    blocat: 0, pas: 0, flash: 0,
  };

  const model = creeazaPersonaj(culoare, bot.nume, { bot });
  bot.grup = model.grup;
  bot.hitbox = model.hitbox;
  bot.picioare = model.picioare;
  bot.materiale = model.materiale;
  scena.add(bot.grup);
  reapareBot(bot);
  boti.push(bot);
}

function creeazaBoti() {
  for (let i = 0; i < SETARI.boti.numar; i++) creeazaBot(i);
}

// În multiplayer jucăm doar între prieteni, fără boți
function stergeBoti() {
  for (const b of boti) scena.remove(b.grup);
  boti.length = 0;
}

// Tot ce poate fi lovit de gloanțe acum: boți vii și prieteni vii
function hitboxuriVii() {
  const lista = [];
  for (const b of boti) if (!b.mort) lista.push(...b.hitbox);
  for (const j of retea.jucatori.values()) if (j.vizibil && !j.mort) lista.push(...j.model.hitbox);
  return lista;
}

// Poate botul să te vadă? (nu e prea departe și nu e niciun perete între voi)
function poateVedea(bot) {
  _ochiBot.set(bot.poz.x, bot.poz.y + 1.65, bot.poz.z);
  _directieBot.copy(camera.position).sub(_ochiBot);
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

// Când tragi, boții din apropiere te aud
function alerteazaBoti() {
  for (const b of boti) {
    if (b.mort || b.vede) continue;
    if (b.poz.distanceTo(jucator.poz) < 35) {
      b.alertat = 3;
      b.ultimaPozitie = jucator.poz.clone();
    }
  }
}

function unghiSpre(a, b, pas) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + Math.max(-pas, Math.min(pas, d));
}

function actualizeazaBoti(dt, jocActiv) {
  const B = SETARI.boti;
  for (const bot of boti) {
    // ---- mort: cade pe spate, apoi reapare ----
    if (bot.mort) {
      bot.timpMort += dt;
      bot.grup.rotation.x = Math.max(bot.grup.rotation.x - dt * 6, -Math.PI / 2);
      if (bot.timpMort > 1.5) bot.grup.position.y -= dt * 1.5;
      if (bot.timpMort > SETARI.reapariere) reapareBot(bot);
      continue;
    }

    // ---- te vede? (verificăm de câteva ori pe secundă, nu în fiecare cadru) ----
    bot.verificare -= dt;
    bot.alertat -= dt;
    if (bot.verificare <= 0) {
      bot.verificare = 0.15;
      bot.vede = jocActiv && !jucator.mort && poateVedea(bot);
      if (bot.vede) bot.ultimaPozitie = jucator.poz.clone();
    }
    bot.timpVedere = bot.vede ? bot.timpVedere + dt : 0;

    // ---- unde vrea să meargă? ----
    let dorX = 0, dorZ = 0, privesteX = 0, privesteZ = 0;
    const dx = jucator.poz.x - bot.poz.x, dz = jucator.poz.z - bot.poz.z;
    const distanta = Math.hypot(dx, dz) || 0.001;

    if (bot.vede) {
      // te vede: se mișcă stânga-dreapta și păstrează distanța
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
      // nu te vede: merge unde te-a văzut ultima oară, sau se plimbă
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
    if (bot.vede && bot.timpVedere > B.reactie &&
        timpJoc - bot.ultimaTragere > B.cadenta * (0.8 + Math.random() * 0.4)) {
      bot.ultimaTragere = timpJoc;
      botTrage(bot, distanta);
    }

    // ---- desenul ----
    if (privesteX || privesteZ) bot.yaw = unghiSpre(bot.yaw, Math.atan2(privesteX, privesteZ), dt * 10);
    bot.grup.position.copy(bot.poz);
    bot.grup.rotation.y = bot.yaw;
    const v = Math.hypot(bot.vel.x, bot.vel.z);
    bot.pas += dt * v * 2.2;
    const unghiPicior = bot.peSol ? Math.sin(bot.pas) * Math.min(v / 5, 1) * 0.7 : 0.4;
    bot.picioare[0].rotation.x = unghiPicior;
    bot.picioare[1].rotation.x = -unghiPicior;

    // clipește alb când e lovit
    if (bot.flash > 0) {
      bot.flash -= dt;
      const e = bot.flash > 0 ? 0x777777 : 0x000000;
      bot.materiale.forEach((m) => m.emissive.setHex(e));
    }
  }
}

function botTrage(bot, distanta) {
  const B = SETARI.boti;
  bot.grup.updateMatrixWorld();
  const gura = bot.grup.localToWorld(new THREE.Vector3(0.3, 1.27, 0.85));

  // șansa de a nimeri scade cu distanța și dacă te miști repede
  let sansa = B.precizie * (1 - Math.min(distanta / B.vedere, 1) * 0.6);
  const vitezaJucator = Math.hypot(jucator.vel.x, jucator.vel.z);
  if (vitezaJucator > 10) sansa *= 0.6;
  else if (vitezaJucator > 3) sansa *= 0.8;
  if (!jucator.peSol) sansa *= 0.7;

  const tinta = camera.position.clone();
  tinta.y -= 0.4;
  if (Math.random() < sansa) {
    ranesteJucator(B.daune, bot);
  } else {
    tinta.x += (Math.random() - 0.5) * 2.5;
    tinta.y += (Math.random() - 0.5) * 1.5;
    tinta.z += (Math.random() - 0.5) * 2.5;
  }
  trasor(gura, tinta, 0xff7b5c);
  sunet('bot', Math.max(0, 1 - distanta / 60));
}

function ranesteBot(bot, daune, cap) {
  if (bot.mort) return false;
  bot.viata -= daune;
  bot.flash = 0.08;
  bot.alertat = 4;
  bot.ultimaPozitie = jucator.poz.clone();
  if (bot.viata <= 0) {
    bot.mort = true;
    bot.timpMort = 0;
    bot.vede = false;
    bot.materiale.forEach((m) => m.emissive.setHex(0x000000));
    jucator.ucideri++;
    jucator.scor += cap ? 150 : 100;
    adaugaKill('YOU', bot.nume, cap, bot.culoare);
    arataPuncte(cap ? '+150 HEADSHOT' : '+100');
    sunet('ucis');
    return true;
  }
  return false;
}

function reapareBot(bot) {
  // apare departe de tine
  const departe = PUNCTE_START.filter((p) => p.distanceTo(jucator.poz) > 25);
  const lista = departe.length ? departe : PUNCTE_START;
  const p = lista[Math.floor(Math.random() * lista.length)];
  bot.poz.set(p.x + (Math.random() - 0.5) * 3, p.y, p.z + (Math.random() - 0.5) * 3);
  bot.vel.set(0, 0, 0);
  bot.viata = SETARI.boti.viata;
  bot.mort = false;
  bot.timpMort = 0;
  bot.tinta = null;
  bot.vede = false;
  bot.timpVedere = 0;
  bot.alertat = 0;
  bot.ultimaPozitie = null;
  bot.grup.rotation.set(0, bot.yaw, 0);
  bot.grup.position.copy(bot.poz);
}
