// ============================================================
// JUCATOR.JS — tu: mișcare, săritură, alunecare, viață, moarte
// ============================================================

const jucator = {
  poz: new THREE.Vector3(),   // poziția picioarelor
  vel: new THREE.Vector3(),   // viteza (câte unități pe secundă)
  raza: SETARI.jucator.raza,
  inaltime: SETARI.jucator.inaltime,
  peSol: false,
  ghemuit: false,
  alunecare: 0,               // câte secunde mai alunecăm
  yaw: 0,                     // rotirea stânga-dreapta
  pitch: 0,                   // rotirea sus-jos
  inclinare: 0,
  ochi: SETARI.jucator.ochi,
  viata: SETARI.jucator.viataMax,
  viataMax: SETARI.jucator.viataMax, // depinde de clasă
  mort: false,
  timpDeLaLupta: 99,          // secunde de când ai lovit sau ai fost lovit ultima oară
  ucideri: 0,
  morti: 0,
  scor: 0,
};

// ---------- Tastatura: ținem minte ce taste sunt apăsate ----------
const taste = {};
window.addEventListener('keydown', (e) => { taste[e.code] = true; });
window.addEventListener('keyup', (e) => { taste[e.code] = false; });
window.addEventListener('blur', () => { for (const k in taste) taste[k] = false; });

// ---------- Mouse-ul: rotim privirea ----------
document.addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement || jucator.mort) return;
  // când țintești cu luneta, mouse-ul devine mai lent
  const sens = SETARI.mouse.sensibilitate * (camera.fov / SETARI.camera.fov);
  jucator.yaw -= e.movementX * sens;
  jucator.pitch -= e.movementY * sens;
  jucator.pitch = Math.max(-1.5, Math.min(1.5, jucator.pitch));
});

const _dir = new THREE.Vector3();
const _sus = new THREE.Vector3(0, 1, 0);

function actualizeazaJucator(dt) {
  const S = SETARI.jucator;

  if (jucator.mort) {
    // camera "cade" pe jos
    jucator.ochi += (0.35 - jucator.ochi) * Math.min(1, dt * 4);
    jucator.inclinare += (0.5 - jucator.inclinare) * Math.min(1, dt * 4);
    actualizeazaCamera();
    return;
  }

  // 1. În ce direcție vrei să mergi?
  const inainte = (taste.KeyW ? 1 : 0) - (taste.KeyS ? 1 : 0);
  const lateral = (taste.KeyD ? 1 : 0) - (taste.KeyA ? 1 : 0);
  _dir.set(lateral, 0, -inainte);
  if (_dir.lengthSq() > 0) _dir.normalize().applyAxisAngle(_sus, jucator.yaw);

  // 2. Ghemuire și alunecare
  const vreaGhemuit = taste.ShiftLeft || taste.ShiftRight || taste.KeyC;
  const vitezaOrizontala = Math.hypot(jucator.vel.x, jucator.vel.z);
  if (vreaGhemuit && !jucator.ghemuit) {
    jucator.ghemuit = true;
    jucator.inaltime = S.inaltimeGhemuit;
    const A = SETARI.alunecare;
    if (jucator.peSol && vitezaOrizontala > A.vitezaMinima) {
      const noua = Math.min(vitezaOrizontala * A.impuls, A.vitezaMaxima);
      jucator.vel.x *= noua / vitezaOrizontala;
      jucator.vel.z *= noua / vitezaOrizontala;
      jucator.alunecare = A.durata;
    }
  } else if (!vreaGhemuit && jucator.ghemuit) {
    // te ridici doar dacă ai loc deasupra capului
    if (!loveste(jucator.poz.x, jucator.poz.y, jucator.poz.z, jucator.raza, S.inaltime)) {
      jucator.ghemuit = false;
      jucator.inaltime = S.inaltime;
      jucator.alunecare = 0;
    }
  }

  // 3. Viteza
  let viteza = jucator.ghemuit ? S.vitezaGhemuit : S.viteza;
  viteza *= 1 - 0.4 * zoomProcent; // mergi mai încet când țintești
  viteza *= ARME[armaCurenta].viteza; // armele grele te încetinesc
  viteza *= CLASE[clasaCurenta].viteza; // unele clase sunt mai rapide

  if (jucator.peSol) {
    if (jucator.alunecare > 0) {
      jucator.alunecare -= dt;
      const frecare = Math.max(0, 1 - SETARI.alunecare.frecare * dt);
      jucator.vel.x *= frecare;
      jucator.vel.z *= frecare;
    } else {
      accelereaza(_dir, viteza, S.acceleratieSol * dt, true);
    }
    if (taste.Space) {
      jucator.vel.y = S.saritura;
      jucator.peSol = false;
      sunet('saritura');
    }
  } else {
    accelereaza(_dir, viteza, S.acceleratieAer * dt, false);
  }

  // 4. Gravitația și mișcarea propriu-zisă
  jucator.vel.y -= S.gravitatie * dt;
  misca(jucator, dt);
  if (jucator.poz.y < -30) moareJucator(null);

  // 5. Camera
  const ochiTinta = jucator.ghemuit ? S.ochiGhemuit : S.ochi;
  jucator.ochi += (ochiTinta - jucator.ochi) * Math.min(1, dt * 14);
  const inclinareTinta = jucator.alunecare > 0 ? 0.06 : 0;
  jucator.inclinare += (inclinareTinta - jucator.inclinare) * Math.min(1, dt * 10);
  actualizeazaCamera();

  // 6. Te vindeci singur dacă n-ai fost în luptă (nici lovit, nici n-ai lovit) de 10 secunde
  jucator.timpDeLaLupta += dt;
  if (seRegenereaza()) {
    jucator.viata = Math.min(jucator.viataMax, jucator.viata + S.regenerarePeSecunda * dt);
  }
}

function seRegenereaza() {
  return !jucator.mort && jucator.timpDeLaLupta > SETARI.jucator.regenerareDupa && jucator.viata < jucator.viataMax;
}

function accelereaza(dir, viteza, pas, peSol) {
  if (peSol) {
    // pe sol: ne apropiem de viteza dorită (merge și ca frână)
    let dx = dir.x * viteza - jucator.vel.x;
    let dz = dir.z * viteza - jucator.vel.z;
    const d = Math.hypot(dx, dz);
    if (d > pas) { dx *= pas / d; dz *= pas / d; }
    jucator.vel.x += dx;
    jucator.vel.z += dz;
  } else {
    // în aer: poți vira, dar nu pierzi viteza câștigată (de-asta alunecarea + săritura e rapidă!)
    if (dir.lengthSq() === 0) return;
    const proiectie = jucator.vel.x * dir.x + jucator.vel.z * dir.z;
    const adaug = Math.min(viteza - proiectie, pas);
    if (adaug > 0) {
      jucator.vel.x += dir.x * adaug;
      jucator.vel.z += dir.z * adaug;
    }
  }
}

function actualizeazaCamera() {
  camera.position.set(jucator.poz.x, jucator.poz.y + jucator.ochi, jucator.poz.z);
  camera.rotation.set(jucator.pitch, jucator.yaw, jucator.inclinare);
}

function ranesteJucator(daune, bot) {
  if (jucator.mort) return;
  jucator.viata -= daune;
  jucator.timpDeLaLupta = 0;
  efectDaune();
  sunet('durere');
  if (jucator.viata <= 0) moareJucator(bot);
}

function moareJucator(ucigas) {
  if (jucator.mort) return;
  jucator.mort = true;
  jucator.viata = 0;
  jucator.morti++;
  arataMoarte(ucigas ? ucigas.nume : null);
  if (retea.mod === 'singur') {
    if (ucigas) {
      adaugaKill(ucigas.nume, 'YOU', false, ucigas.culoare);
      ucigas.ucideri++; // botul primește un punct în clasament
    }
  } else {
    anuntaMoarte(ucigas); // în multiplayer, le spunem și celorlalți
  }
  setTimeout(reapareJucator, SETARI.reapariere * 1000);
}

function reapareJucator() {
  // alegem locul cel mai departe de boți
  let celMaiBun = PUNCTE_START[0];
  let distantaMax = -1;
  for (const p of PUNCTE_START) {
    let distantaMin = Infinity;
    for (const b of boti) if (!b.mort) distantaMin = Math.min(distantaMin, b.poz.distanceTo(p));
    for (const j of retea.jucatori.values()) {
      if (j.vizibil && !j.mort) distantaMin = Math.min(distantaMin, j.poz.distanceTo(p));
    }
    if (distantaMin === Infinity) distantaMin = Math.random() * 100;
    if (distantaMin > distantaMax) { distantaMax = distantaMin; celMaiBun = p; }
  }

  const S = SETARI.jucator;
  aplicaClasa(); // dacă ai ales altă clasă, acum o primești
  jucator.poz.copy(celMaiBun);
  jucator.vel.set(0, 0, 0);
  jucator.viata = jucator.viataMax;
  jucator.mort = false;
  jucator.ghemuit = false;
  jucator.inaltime = S.inaltime;
  jucator.alunecare = 0;
  jucator.ochi = S.ochi;
  jucator.inclinare = 0;
  jucator.yaw = Math.atan2(celMaiBun.x, celMaiBun.z); // privim spre centrul hărții
  jucator.pitch = 0;
  jucator.timpDeLaLupta = 99;
  reseteazaArme();
  ascundeMoarte();
  actualizeazaCamera();
}
