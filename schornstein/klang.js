// Klang für die Schornstein-Post: leise Flöten-Musik und kurze Geräusche.
// Die Musik liegt tief und klingt weich, die Geräusche sind hohe Glöckchen – so mischen sie sich nicht.
// Alles wird im Browser erzeugt (Web Audio), es gibt keine Audiodateien.
// Die Lieder sind alte, gemeinfreie Weihnachtslieder.
//
// Browser spielen erst Ton, nachdem jemand getippt hat. Deshalb startet die Musik beim ersten Tipp.
// Ein Knopf unten rechts schaltet allen Ton aus und an; die Wahl wird auf dem Gerät gemerkt.

// ---------- Anpassen ----------

const LAUT = {
  musik: 0.3, // Flöten-Musik, bewusst leise
  geraeusche: 0.5,
  ducken: 0.4, // bei einem Geräusch wird die Musik kurz auf diesen Anteil leiser
};
const SPEICHER = 'schornstein-ton';

// ---------- Lieder ----------
// Jede Note ist „Ton Länge“, die Länge in Schlägen. „-“ ist eine Pause.
// bass: tiefe Töne darunter, ebenfalls „Ton Länge“.

const LIEDER = [
  {
    name: 'Jingle Bells',
    schlag: 0.36, // Sekunden pro Schlag
    melodie: `
      E5 1 E5 1 E5 2 | E5 1 E5 1 E5 2 | E5 1 G5 1 C5 1.5 D5 .5 | E5 4 |
      F5 1 F5 1 F5 1.5 F5 .5 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | E5 1 D5 1 D5 1 E5 1 | D5 2 G5 2 |
      E5 1 E5 1 E5 2 | E5 1 E5 1 E5 2 | E5 1 G5 1 C5 1.5 D5 .5 | E5 4 |
      F5 1 F5 1 F5 1 F5 1 | F5 1 E5 1 E5 1 E5 .5 E5 .5 | G5 1 G5 1 F5 1 D5 1 | C5 4 | - 4`,
    bass: `
      C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 E3 2 | F2 2 C3 2 | C3 2 G2 2 | D3 2 A2 2 | G2 2 B2 2 |
      C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 E3 2 | F2 2 C3 2 | C3 2 G2 2 | G2 2 B2 2 | C3 4 | - 4`,
  },
  {
    name: 'Morgen kommt der Weihnachtsmann',
    schlag: 0.48,
    melodie: `
      C5 1 C5 1 G5 1 G5 1 | A5 1 A5 1 G5 2 | F5 1 F5 1 E5 1 E5 1 | D5 1 D5 1 C5 2 |
      G5 1 G5 1 F5 1 F5 1 | E5 1 E5 1 D5 2 | G5 1 G5 1 F5 1 F5 1 | E5 1 E5 1 D5 2 |
      C5 1 C5 1 G5 1 G5 1 | A5 1 A5 1 G5 2 | F5 1 F5 1 E5 1 E5 1 | D5 1 D5 1 C5 2 | - 4`,
    bass: `
      C3 4 | F2 2 C3 2 | F2 2 C3 2 | G2 2 C3 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 | C3 2 G2 2 |
      C3 4 | F2 2 C3 2 | F2 2 C3 2 | G2 2 C3 2 | - 4`,
  },
  {
    name: 'Stille Nacht',
    schlag: 0.27, // ein Schlag ist hier eine Achtel (6/8-Takt)
    melodie: `
      G5 1.5 A5 .5 G5 1 E5 3 | G5 1.5 A5 .5 G5 1 E5 3 | D6 2 D6 1 B5 3 | C6 2 C6 1 G5 3 |
      A5 2 A5 1 C6 1.5 B5 .5 A5 1 | G5 1.5 A5 .5 G5 1 E5 3 | A5 2 A5 1 C6 1.5 B5 .5 A5 1 | G5 1.5 A5 .5 G5 1 E5 3 |
      D6 2 D6 1 F6 1.5 D6 .5 B5 1 | C6 3 E6 3 | C6 1.5 G5 .5 E5 1 G5 1.5 F5 .5 D5 1 | C5 6 | - 6`,
    bass: `
      C3 6 | C3 6 | G2 6 | C3 6 | F2 6 | C3 6 | F2 6 | C3 6 | G2 6 | C3 6 | C3 3 G2 3 | C3 6 | - 6`,
  },
];

const NAMEN = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** „A4“ → 440 Hz */
function frequenz(ton) {
  const m = /^([A-G])(#?)(\d)$/.exec(ton);
  const halbton = NAMEN[m[1]] + (m[2] ? 1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((halbton - 69) / 12);
}

function lies(text) {
  const teile = text.replace(/\|/g, ' ').trim().split(/\s+/);
  const noten = [];
  for (let i = 0; i < teile.length; i += 2) {
    noten.push({ f: teile[i] === '-' ? 0 : frequenz(teile[i]), dauer: Number(teile[i + 1]) });
  }
  return noten;
}

for (const lied of LIEDER) {
  lied.stimmen = [
    // Die Melodie klingt eine Oktave tiefer als notiert, unterhalb der Glöckchen-Geräusche.
    { noten: lies(lied.melodie).map((n) => ({ ...n, f: n.f / 2 })), art: 'floete' },
    { noten: lies(lied.bass), art: 'bass' },
  ];
}

// ---------- Grundgerüst ----------

let ctx = null;
let haupt; // alles läuft hier durch (an/aus)
let musikBus;
let ducker; // macht die Musik leiser, während ein Geräusch klingt
let geraeuschBus;
let rauschen; // ein Stück weißes Rauschen für Wind, Plopp und Zischen
let an = true;
let angehalten = false; // Pause im Spiel oder Seite versteckt

try {
  an = localStorage.getItem(SPEICHER) !== 'aus';
} catch {
  // ohne Speicher ist der Ton an
}

function baue() {
  const Kontext = window.AudioContext || window.webkitAudioContext;
  if (!Kontext) return false;
  ctx = new Kontext();
  haupt = ctx.createGain();
  haupt.gain.value = an ? 1 : 0;
  haupt.connect(ctx.destination);

  // Musik mit einem leisen, dumpfen Echo, damit sie nach Raum klingt
  ducker = ctx.createGain();
  ducker.connect(haupt);
  musikBus = ctx.createGain();
  musikBus.gain.value = LAUT.musik;
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.27;
  const rueck = ctx.createGain();
  rueck.gain.value = 0.28;
  const echoFilter = ctx.createBiquadFilter();
  echoFilter.type = 'lowpass';
  echoFilter.frequency.value = 1400;
  rueck.gain.value = 0.22;
  musikBus.connect(ducker);
  musikBus.connect(echo);
  echo.connect(echoFilter);
  echoFilter.connect(rueck);
  rueck.connect(echo);
  rueck.connect(ducker);

  geraeuschBus = ctx.createGain();
  geraeuschBus.gain.value = LAUT.geraeusche;
  geraeuschBus.connect(haupt);

  const laenge = ctx.sampleRate;
  rauschen = ctx.createBuffer(1, laenge, ctx.sampleRate);
  const daten = rauschen.getChannelData(0);
  for (let i = 0; i < laenge; i++) daten[i] = Math.random() * 2 - 1;
  return true;
}

/** Bei jedem Tipp aufrufen, bis der Ton läuft: Browser erlauben Ton erst danach.
 *  Safari auf dem iPhone gibt den Ton erst beim Loslassen frei (touchend/click), nicht beim Berühren. */
export function wecke() {
  if (!ctx && !baue()) return;
  wiedergabeModus();
  if (!angehalten && ctx.state !== 'running') {
    // Ein winziger stiller Ton im selben Tipp schaltet Safari den Ton frei.
    const stumm = ctx.createBufferSource();
    stumm.buffer = ctx.createBuffer(1, 1, 22050);
    stumm.connect(ctx.destination);
    stumm.start(0);
    ctx.resume().catch(() => {});
  }
  if (!musik.laeuft) starteMusik();
}

// iPhone: Ton aus Webseiten gilt sonst als „Umgebung“ und ist stumm, solange das Telefon auf lautlos
// steht. Als „Wiedergabe“ (wie ein Video) ist er hörbar. Neuere iOS-Versionen können das direkt;
// sonst hilft ein stilles <audio>, das in Schleife läuft und die Wiedergabe-Einstellung mitbringt.
let stillesAudio = null;

function stilleWav() {
  const proben = 4410; // 0,1 s bei 44,1 kHz, 8 Bit Mono
  const daten = new Uint8Array(44 + proben);
  const v = new DataView(daten.buffer);
  const text = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + proben, true); text(8, 'WAVE');
  text(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 44100, true); v.setUint32(28, 44100, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  text(36, 'data'); v.setUint32(40, proben, true);
  daten.fill(128, 44); // 8-Bit-Stille liegt bei 128
  return URL.createObjectURL(new Blob([daten], { type: 'audio/wav' }));
}

function wiedergabeModus() {
  try {
    if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback';
  } catch {
    // ältere Browser kennen das nicht
  }
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent))) return;
  if (!an || angehalten) return;
  if (!stillesAudio) {
    stillesAudio = document.createElement('audio');
    stillesAudio.src = stilleWav();
    stillesAudio.loop = true;
    stillesAudio.setAttribute('playsinline', '');
    stillesAudio.setAttribute('x-webkit-airplay', 'deny');
  }
  if (stillesAudio.paused) stillesAudio.play().catch(() => {});
}

export function istAn() {
  return an;
}

export function schalte(neu = !an) {
  an = neu;
  try {
    localStorage.setItem(SPEICHER, an ? 'an' : 'aus');
  } catch {
    // dann eben nur für diesen Besuch
  }
  if (!an && stillesAudio) stillesAudio.pause();
  if (!ctx) return an;
  if (an) wiedergabeModus();
  haupt.gain.cancelScheduledValues(ctx.currentTime);
  haupt.gain.setTargetAtTime(an ? 1 : 0, ctx.currentTime, 0.05);
  return an;
}

/** Pause im Spiel oder Seite versteckt: alles anhalten, auch die Musik. */
export function halteAn() {
  angehalten = true;
  if (stillesAudio) stillesAudio.pause();
  if (ctx && ctx.state === 'running') ctx.suspend();
}

export function laufWeiter() {
  angehalten = false;
  if (ctx) wiedergabeModus();
  if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
}

// ---------- Instrumente ----------

/** Glockiger Spieluhr-Ton: Grundton plus leise Obertöne, schnell an, langsam aus. */
function spieluhr(ziel, f, t, laut = 1, nachklang = 1.4) {
  const huelle = ctx.createGain();
  huelle.gain.setValueAtTime(0, t);
  huelle.gain.linearRampToValueAtTime(0.5 * laut, t + 0.004);
  huelle.gain.exponentialRampToValueAtTime(0.0008, t + nachklang);
  huelle.connect(ziel);
  for (const [faktor, anteil] of [[1, 1], [2, 0.18], [4.07, 0.06]]) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f * faktor;
    const g = ctx.createGain();
    g.gain.value = anteil;
    o.connect(g);
    g.connect(huelle);
    o.start(t);
    o.stop(t + nachklang + 0.05);
  }
}

/** Weicher Flötenton für die Melodie: sanft an, hält die Note, leichtes Vibrato, ohne helle Obertöne. */
function floete(ziel, f, t, dauer) {
  const halten = Math.max(dauer * 0.9, 0.12);
  const ende = t + halten + 0.25;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 1500;
  const huelle = ctx.createGain();
  huelle.gain.setValueAtTime(0, t);
  huelle.gain.linearRampToValueAtTime(0.42, t + 0.05);
  huelle.gain.setTargetAtTime(0.32, t + 0.05, 0.15);
  huelle.gain.setValueAtTime(0.32, t + halten);
  huelle.gain.exponentialRampToValueAtTime(0.001, ende);
  filter.connect(huelle);
  huelle.connect(ziel);

  const vibrato = ctx.createOscillator();
  vibrato.frequency.value = 5;
  const tiefe = ctx.createGain();
  tiefe.gain.setValueAtTime(0, t);
  tiefe.gain.linearRampToValueAtTime(f * 0.005, t + Math.min(halten, 0.4));
  vibrato.connect(tiefe);
  vibrato.start(t);
  vibrato.stop(ende);

  for (const [faktor, anteil, form] of [[1, 1, 'sine'], [2, 0.12, 'sine'], [1, 0.18, 'triangle']]) {
    const o = ctx.createOscillator();
    o.type = form;
    o.frequency.value = f * faktor;
    tiefe.connect(o.frequency);
    const g = ctx.createGain();
    g.gain.value = anteil;
    o.connect(g);
    g.connect(filter);
    o.start(t);
    o.stop(ende + 0.05);
  }
}

/** Weicher, tiefer Ton unter der Melodie. */
function bass(ziel, f, t, dauer) {
  const o = ctx.createOscillator();
  o.type = 'triangle';
  o.frequency.value = f;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  const g = ctx.createGain();
  const ende = t + Math.max(dauer, 0.3) * 0.95;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.32, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.002, ende);
  o.connect(filter);
  filter.connect(g);
  g.connect(ziel);
  o.start(t);
  o.stop(ende + 0.05);
}

/** Gefiltertes Rauschen: Wind, Plopp, Zischen, Schlittenglöckchen. */
function rausch(t, dauer, { typ = 'bandpass', von = 1000, bis = von, q = 1, laut = 0.3, an: anstieg = 0.01 } = {}) {
  const quelle = ctx.createBufferSource();
  quelle.buffer = rauschen;
  const filter = ctx.createBiquadFilter();
  filter.type = typ;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(von, t);
  filter.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(laut, t + anstieg);
  g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
  quelle.connect(filter);
  filter.connect(g);
  g.connect(geraeuschBus);
  quelle.start(t, Math.random() * 0.5);
  quelle.stop(t + dauer + 0.05);
}

/** Kurzer Ton, der in der Höhe gleitet (z. B. Plopp). */
function gleit(t, von, bis, dauer, laut = 0.4, typ = 'sine') {
  const o = ctx.createOscillator();
  o.type = typ;
  o.frequency.setValueAtTime(von, t);
  o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(laut, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.001, t + dauer);
  o.connect(g);
  g.connect(geraeuschBus);
  o.start(t);
  o.stop(t + dauer + 0.05);
}

function glocke(ton, t, laut = 1, nachklang = 0.9) {
  spieluhr(geraeuschBus, typeof ton === 'number' ? ton : frequenz(ton), t, laut, nachklang);
}

// ---------- Musik ----------
// Ein kleiner Taktgeber plant immer ein Stück im Voraus. Hält der Browser den Ton an (Pause),
// steht auch die Zeit still, und die Musik geht danach genau dort weiter.

const musik = { laeuft: false, lied: 0, stimmen: [], timer: 0 };
const VORAUS = 0.4;

function starteMusik() {
  musik.laeuft = true;
  musik.lied = Math.floor(Math.random() * LIEDER.length);
  beginneLied(ctx.currentTime + 0.3);
  musik.timer = setInterval(plane, 100);
}

function beginneLied(t) {
  const lied = LIEDER[musik.lied];
  musik.stimmen = lied.stimmen.map((s) => ({ ...s, i: 0, t }));
}

function plane() {
  if (!ctx || ctx.state !== 'running') return;
  const bis = ctx.currentTime + VORAUS;
  const lied = LIEDER[musik.lied];
  for (const s of musik.stimmen) {
    while (s.i < s.noten.length && s.t < bis) {
      const n = s.noten[s.i];
      const dauer = n.dauer * lied.schlag;
      if (n.f && s.t > ctx.currentTime - 0.05) {
        if (s.art === 'floete') floete(musikBus, n.f, s.t, dauer);
        else bass(musikBus, n.f, s.t, dauer);
      }
      s.t += dauer;
      s.i += 1;
    }
  }
  // Alle Stimmen fertig: nächstes Lied
  if (musik.stimmen.every((s) => s.i >= s.noten.length)) {
    const ende = Math.max(...musik.stimmen.map((s) => s.t));
    musik.lied = (musik.lied + 1) % LIEDER.length;
    beginneLied(ende);
  }
}

// ---------- Geräusche ----------

// Tonleiter für Treffer: Mit jeder Serie klingt es ein bisschen höher.
const TREFFER_TOENE = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'];

function bereit() {
  if (!ctx || ctx.state !== 'running' || !an) return false;
  // Musik kurz leiser, damit das Geräusch frei klingt
  const jetzt = ctx.currentTime;
  ducker.gain.cancelScheduledValues(jetzt);
  ducker.gain.setTargetAtTime(LAUT.ducken, jetzt, 0.02);
  ducker.gain.setTargetAtTime(1, jetzt + 0.35, 0.3);
  return true;
}

export const ton = {
  /** Geschenk fällt aus dem Schlitten: leises „Wusch“. */
  wurf() {
    if (!bereit()) return;
    rausch(ctx.currentTime, 0.22, { von: 1800, bis: 500, q: 1.2, laut: 0.18, an: 0.03 });
  },

  /** Treffer im Schornstein. serie: Treffer in Folge, voll: Volltreffer. */
  treffer(serie = 1, voll = false) {
    if (!bereit()) return;
    const t = ctx.currentTime;
    const stufe = Math.min(Math.floor((serie - 1) / 2), TREFFER_TOENE.length - 1);
    glocke(TREFFER_TOENE[stufe], t, 0.8);
    if (voll) glocke(TREFFER_TOENE[Math.min(stufe + 2, TREFFER_TOENE.length - 1)], t + 0.08, 0.6);
  },

  /** Goldstern-Schornstein: kleines Glitzern nach oben. */
  gold() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    ['G6', 'C7', 'E7', 'G7'].forEach((n, i) => glocke(n, t + 0.1 + i * 0.06, 0.35, 0.6));
  },

  /** Geschenk landet im Schnee oder auf dem Dach: dumpfes „Plopp“. */
  daneben() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    gleit(t, 260, 90, 0.16, 0.45);
    rausch(t, 0.14, { typ: 'lowpass', von: 900, bis: 300, laut: 0.12 });
  },

  /** Ein Haus wurde vergessen: zwei leise Töne nach unten. */
  vergessen() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    glocke('E5', t, 0.35, 0.5);
    glocke('C5', t + 0.13, 0.35, 0.7);
  },

  /** Kaminfeuer getroffen: Zischen. */
  heiss() {
    if (!bereit()) return;
    rausch(ctx.currentTime, 0.45, { typ: 'highpass', von: 3000, bis: 6000, q: 0.7, laut: 0.16, an: 0.02 });
  },

  /** Geschenkestapel eingesammelt: Töne nach oben. */
  stapel() {
    if (!bereit()) return;
    const t = ctx.currentTime + 0.12;
    ['C6', 'E6', 'G6', 'C7'].forEach((n, i) => glocke(n, t + i * 0.07, 0.45, 0.5));
  },

  /** Wunschstern gefangen: funkelnder Lauf. */
  wunschstern() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    ['C6', 'D6', 'E6', 'G6', 'A6', 'C7', 'D7', 'E7'].forEach((n, i) => glocke(n, t + i * 0.045, 0.3, 0.7));
  },

  /** Neuer Ort: Schlittenglöckchen. */
  ort() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 6; i++) {
      const s = t + i * 0.09 + (i % 2) * 0.02;
      rausch(s, 0.12, { von: 7000, bis: 6000, q: 8, laut: 0.12, an: 0.002 });
      glocke(i % 2 ? 2637 : 3136, s, 0.12, 0.25);
    }
  },

  /** Drei Volltreffer in Folge: ein Geschenk mehr. */
  bonus() {
    if (!bereit()) return;
    const t = ctx.currentTime + 0.1;
    glocke('E7', t, 0.4, 0.4);
    glocke('A7', t + 0.07, 0.35, 0.6);
  },

  /** Kirchturm getroffen: tiefer Glockenschlag, dann schimmerndes Polarlicht. */
  polarlicht() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    spieluhr(geraeuschBus, frequenz('C4'), t, 0.9, 2.4);
    spieluhr(geraeuschBus, frequenz('G4'), t + 0.02, 0.4, 2);
    ['C6', 'E6', 'G6', 'B6', 'D7', 'G7'].forEach((n, i) => glocke(n, t + 0.25 + i * 0.09, 0.22, 1.2));
  },

  /** Wichtel-Ballon getroffen: Plopp und fröhliche Töne. */
  ballon() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    gleit(t, 500, 1100, 0.12, 0.35);
    rausch(t, 0.1, { von: 2500, bis: 1200, laut: 0.15 });
    ['G5', 'C6', 'E6'].forEach((n, i) => glocke(n, t + 0.1 + i * 0.08, 0.4, 0.5));
  },

  /** Der Wichtel springt in einen Schornstein: kleines „Hopp“. */
  wichtel() {
    if (!bereit()) return;
    const t = ctx.currentTime;
    gleit(t, 600, 1300, 0.15, 0.25, 'triangle');
    glocke('A6', t + 0.35, 0.35, 0.5);
  },

  /** Der Schlitten ist gelandet. Mit neuem Bestwert eine kleine Fanfare. */
  landung(bestwert = false) {
    if (!bereit()) return;
    const t = ctx.currentTime;
    const folge = bestwert ? ['C6', 'E6', 'G6', 'C7', 'G6', 'C7'] : ['G5', 'E5', 'C5'];
    const abstand = bestwert ? 0.11 : 0.16;
    folge.forEach((n, i) => glocke(n, t + i * abstand, 0.6, i === folge.length - 1 ? 1.4 : 0.6));
  },
};
