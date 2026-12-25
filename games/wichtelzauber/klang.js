// Leise Klänge für den Wichtelzauber, direkt im Browser erzeugt (keine Dateien).

let ctx = null;
let an = true;

export function setzeKlang(wert) {
  an = wert;
}

/** Erst nach einem Tipp erlauben Browser Ton. */
export function weckeKlang() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch {
    /* kein Ton möglich – das Spiel geht auch still */
  }
}

function ton(frequenz, start, dauer, laut = 0.05, art = 'sine') {
  if (!an || !ctx) return;
  const t = ctx.currentTime + start;
  const quelle = ctx.createOscillator();
  const huelle = ctx.createGain();
  quelle.type = art;
  quelle.frequency.value = frequenz;
  huelle.gain.setValueAtTime(0, t);
  huelle.gain.linearRampToValueAtTime(laut, t + 0.015);
  huelle.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  quelle.connect(huelle).connect(ctx.destination);
  quelle.start(t);
  quelle.stop(t + dauer + 0.05);
}

function rauschen(dauer, grenze, laut) {
  if (!an || !ctx) return;
  const n = Math.floor(ctx.sampleRate * dauer);
  const puffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const daten = puffer.getChannelData(0);
  for (let i = 0; i < n; i++) daten[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const quelle = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const huelle = ctx.createGain();
  quelle.buffer = puffer;
  filter.type = 'lowpass';
  filter.frequency.value = grenze;
  huelle.gain.value = laut;
  quelle.connect(filter).connect(huelle).connect(ctx.destination);
  quelle.start();
}

export const klang = {
  wurf: () => rauschen(0.3, 900, 0.1),
  wind: () => rauschen(0.9, 1400, 0.1),
  knall: () => {
    rauschen(0.3, 1800, 0.2);
    ton(110, 0, 0.35, 0.08, 'triangle');
  },
  blubb: () => [330, 440, 587].forEach((f, i) => ton(f, i * 0.09, 0.2, 0.05)),
  glitzer: () => [1319, 1568, 1760, 2093, 1760].forEach((f, i) => ton(f, i * 0.12, 0.5, 0.025)),
  huii: () => [392, 523, 659, 523, 392, 523, 659, 880].forEach((f, i) => ton(f, i * 0.16, 0.24, 0.04, 'triangle')),
  nacht: () => [659, 587, 494, 440, 392].forEach((f, i) => ton(f, i * 0.32, 0.9, 0.04)),
  plopp: () => ton(170, 0, 0.18, 0.08),
  waechst: () => [131, 147, 165, 196].forEach((f, i) => ton(f, i * 0.18, 0.3, 0.05, 'triangle')),
  strich: () => ton(988, 0, 0.18, 0.03),
  daneben: () => ton(196, 0, 0.22, 0.05, 'triangle'),
  zauber: () => [784, 988, 1175, 1568].forEach((f, i) => ton(f, i * 0.08, 0.55, 0.045)),
  platsch: () => rauschen(0.35, 500, 0.28),
  geschenk: () => ton(523, 0, 0.25, 0.04, 'triangle'),
  ende: () => [523, 659, 784, 1047].forEach((f, i) => ton(f, i * 0.16, 0.8, 0.045)),
};
