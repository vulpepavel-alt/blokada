// ============================================================
// EFECTE.JS — scântei, urme de gloanțe și lumina de la țeavă
// ============================================================

const efecte = [];
const geoParticula = new THREE.BoxGeometry(0.1, 0.1, 0.1);
const geoTrasor = new THREE.BoxGeometry(0.025, 0.025, 1);
geoTrasor.translate(0, 0, 0.5); // începe din origine și merge înainte

// Lumina care apare o clipă când tragi
const luminaFlacara = new THREE.PointLight(0xffc070, 0, 12);
scena.add(luminaFlacara);

// Bucățele care sar când glonțul lovește ceva
function impact(punct, normala, culoare, numar = 6) {
  for (let i = 0; i < numar; i++) {
    const m = new THREE.Mesh(geoParticula, new THREE.MeshBasicMaterial({ color: culoare }));
    m.position.copy(punct).addScaledVector(normala, 0.05);
    m.scale.setScalar(0.5 + Math.random());
    scena.add(m);
    const vel = normala.clone().multiplyScalar(2 + Math.random() * 3)
      .add(new THREE.Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(3));
    efecte.push({ tip: 'particula', mesh: m, vel, viata: 0.4 + Math.random() * 0.4 });
  }
}

// O dungă subțire care arată drumul glonțului
function trasor(de, la, culoare = 0xffe9a8) {
  const m = new THREE.Mesh(geoTrasor, new THREE.MeshBasicMaterial({ color: culoare, transparent: true, opacity: 0.9 }));
  m.position.copy(de);
  m.lookAt(la);
  m.scale.z = de.distanceTo(la);
  scena.add(m);
  efecte.push({ tip: 'trasor', mesh: m, viata: 0.08, viataMax: 0.08 });
}

function actualizeazaEfecte(dt) {
  for (let i = efecte.length - 1; i >= 0; i--) {
    const e = efecte[i];
    e.viata -= dt;
    if (e.tip === 'particula') {
      e.vel.y -= 15 * dt;
      e.mesh.position.addScaledVector(e.vel, dt);
      e.mesh.rotation.x += dt * 8;
      e.mesh.scale.multiplyScalar(0.97);
    } else {
      e.mesh.material.opacity = Math.max(0, e.viata / e.viataMax);
    }
    if (e.viata <= 0) {
      scena.remove(e.mesh);
      e.mesh.material.dispose();
      efecte.splice(i, 1);
    }
  }
  luminaFlacara.intensity = Math.max(0, luminaFlacara.intensity - dt * 40);
}
