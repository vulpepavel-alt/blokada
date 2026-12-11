// ============================================================
// SUNETE.JS — sunete generate din cod (fără fișiere audio!)
// Folosim Web Audio API: facem "zgomot" și îl modelăm.
// ============================================================

let audio = null;        // "studioul" nostru de sunet
let bufferZgomot = null; // o jumătate de secundă de zgomot alb

// Browserele permit sunetul doar după ce utilizatorul a dat click.
function pornesteAudio() {
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    const lungime = audio.sampleRate * 0.5;
    bufferZgomot = audio.createBuffer(1, lungime, audio.sampleRate);
    const date = bufferZgomot.getChannelData(0);
    for (let i = 0; i < lungime; i++) date[i] = Math.random() * 2 - 1;
  }
  if (audio.state === 'suspended') audio.resume();
}

// O împușcătură = zgomot care se stinge repede + o "bubuitură" joasă
function bubuitura(volum, frecventa, durata) {
  const t = audio.currentTime;

  const sursa = audio.createBufferSource();
  sursa.buffer = bufferZgomot;
  const filtru = audio.createBiquadFilter();
  filtru.type = 'lowpass';
  filtru.frequency.setValueAtTime(frecventa, t);
  filtru.frequency.exponentialRampToValueAtTime(200, t + durata);
  const castig = audio.createGain();
  castig.gain.setValueAtTime(volum, t);
  castig.gain.exponentialRampToValueAtTime(0.001, t + durata);
  sursa.connect(filtru).connect(castig).connect(audio.destination);
  sursa.start(t);
  sursa.stop(t + durata);

  const osc = audio.createOscillator();
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
  const castig2 = audio.createGain();
  castig2.gain.setValueAtTime(volum * 0.8, t);
  castig2.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  osc.connect(castig2).connect(audio.destination);
  osc.start(t);
  osc.stop(t + 0.15);
}

// Un "bip" simplu
function bip(frecventa, durata, volum, tip = 'sine', intarziere = 0) {
  const t = audio.currentTime + intarziere;
  const osc = audio.createOscillator();
  osc.type = tip;
  osc.frequency.setValueAtTime(frecventa, t);
  const castig = audio.createGain();
  castig.gain.setValueAtTime(volum, t);
  castig.gain.exponentialRampToValueAtTime(0.001, t + durata);
  osc.connect(castig).connect(audio.destination);
  osc.start(t);
  osc.stop(t + durata);
}

function sunet(tip, volum = 1) {
  if (!audio || volum <= 0.01) return;
  switch (tip) {
    case 'pusca':       bubuitura(0.35 * volum, 4000, 0.12); break;
    case 'luneta':      bubuitura(0.6 * volum, 2500, 0.45); break;
    case 'mitraliera':  bubuitura(0.25 * volum, 5000, 0.08); break;
    case 'alice':       bubuitura(0.7 * volum, 1800, 0.35); break;
    case 'pistol':      bubuitura(0.3 * volum, 3500, 0.1); break;
    case 'bot':       bubuitura(0.25 * volum, 2200, 0.12); break;
    case 'lovit':       bip(1400, 0.05, 0.15); break;
    case 'cap':         bip(2200, 0.08, 0.18); break;
    case 'ucis':        bip(880, 0.08, 0.2); bip(1320, 0.14, 0.2, 'sine', 0.08); break;
    case 'durere':      bip(140, 0.15, 0.25, 'square'); break;
    case 'reincarcare': bip(600, 0.04, 0.1, 'square'); bip(900, 0.04, 0.1, 'square', 0.3); break;
    case 'saritura':    bip(220, 0.06, 0.05, 'triangle'); break;
    case 'gol':         bip(300, 0.03, 0.1, 'square'); break;
  }
}
