// ============================================================
// FIZICA.JS — coliziuni: ca să nu treci prin pereți și să stai pe podea.
// Fiecare "entitate" (jucător sau bot) e o cutie invizibilă:
//   poz = punctul de la picioare, raza = jumătate din lățime, inaltime
// ============================================================

const EPS = 0.0001;

// Returnează primul obstacol în care ar intra o cutie pusă la (x, y, z), sau null.
function loveste(x, y, z, raza, inaltime) {
  for (const c of coliziuni) {
    if (x + raza > c.min.x + EPS && x - raza < c.max.x - EPS &&
        y + inaltime > c.min.y + EPS && y < c.max.y - EPS &&
        z + raza > c.min.z + EPS && z - raza < c.max.z - EPS) {
      return c;
    }
  }
  return null;
}

// Mută o entitate după viteza ei, câte o axă pe rând (X, apoi Z, apoi Y).
function misca(e, dt) {
  const puteaUrca = e.peSol;
  e.peSol = false;

  e.poz.x += e.vel.x * dt;
  rezolvaOrizontal(e, 'x', puteaUrca);

  e.poz.z += e.vel.z * dt;
  rezolvaOrizontal(e, 'z', puteaUrca);

  e.poz.y += e.vel.y * dt;
  for (let i = 0; i < 4; i++) {
    const c = loveste(e.poz.x, e.poz.y, e.poz.z, e.raza, e.inaltime);
    if (!c) break;
    if (e.vel.y <= 0) {
      e.poz.y = c.max.y; // am aterizat pe ceva
      e.peSol = true;
    } else {
      e.poz.y = c.min.y - e.inaltime - 0.001; // ne-am lovit cu capul
    }
    e.vel.y = 0;
  }
}

function rezolvaOrizontal(e, axa, puteaUrca) {
  for (let i = 0; i < 4; i++) {
    const c = loveste(e.poz.x, e.poz.y, e.poz.z, e.raza, e.inaltime);
    if (!c) return;

    // E doar o treaptă mică? O urcăm automat.
    const diferenta = c.max.y - e.poz.y;
    if (puteaUrca && diferenta > 0 && diferenta <= SETARI.jucator.pas &&
        !loveste(e.poz.x, c.max.y + 0.001, e.poz.z, e.raza, e.inaltime)) {
      e.poz.y = c.max.y + 0.001;
      continue;
    }

    // Altfel e un perete: ne împinge înapoi.
    const v = e.vel[axa];
    let spreMinus;
    if (v > 0) spreMinus = true;
    else if (v < 0) spreMinus = false;
    else spreMinus = e.poz[axa] < (c.min[axa] + c.max[axa]) / 2;

    e.poz[axa] = spreMinus ? c.min[axa] - e.raza - 0.001 : c.max[axa] + e.raza + 0.001;
    e.vel[axa] = 0;
  }
}

// Un punct aleator pe hartă unde nu e niciun obstacol (pentru boți)
function punctLiberAleator() {
  for (let i = 0; i < 40; i++) {
    const x = (Math.random() - 0.5) * 80;
    const z = (Math.random() - 0.5) * 80;
    if (!loveste(x, 0.01, z, 0.7, 1.8)) return new THREE.Vector3(x, 0, z);
  }
  return PUNCTE_START[Math.floor(Math.random() * PUNCTE_START.length)].clone();
}
