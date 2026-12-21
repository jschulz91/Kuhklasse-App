// Schornstein-Post: Der Schlitten fliegt über die Dächer, ein Tipp lässt ein Geschenk fallen.
// Im Sack liegt für jedes Haus ein Geschenk. Geschenkestapel auf manchen Dächern füllen ihn wieder auf.
// Ist der Sack leer, landet der Schlitten.
// Jeder Adventstag hat eine Besonderheit (siehe BESONDERHEITEN). Noch ohne Rangliste.
//
// Alle Maße sind „Einheiten“: Die Spielwelt ist 100 Einheiten hoch und mindestens 72 breit.
// So fällt ein Geschenk auf jedem Gerät gleich lange, und die Häuser sind gleich weit weg.
// Die Häuserreihe hängt nur vom Datum ab – am selben Tag fliegen alle dieselbe Strecke.

import { meldeRunde, richteRanglisteEin } from './rangliste.js';
import { ton, wecke, schalte, istAn, halteAn, laufWeiter } from './klang.js';

// ---------- Anpassen ----------

const F_ROT = '#b8433a';
const F_TANNE = '#24483a';
const F_HOLZ = '#7a5a3a';
const F_SENF = '#d9a441';

const SPIEL = {
  tempoStart: 20, // Einheiten pro Sekunde
  tempoProTreffer: 0.4,
  tempoMax: 50,
  schwerkraft: 200, // Einheiten pro Sekunde²
  abwurfX: 26, // hier fällt das Geschenk senkrecht herunter
  abwurfY: 25,
  wurfPause: 0.28, // Sekunden zwischen zwei Würfen
  schornsteinBreite: 6,
  // So weit neben dem Schornstein zählt es noch: am Anfang großzügig, mit jedem Treffer genauer.
  toleranzStart: 2.3,
  toleranzEnde: 0.8,
  toleranzTreffer: 20, // nach so vielen Treffern ist die Toleranz am kleinsten
  volltreffer: 0.2, // Anteil der Schornsteinbreite um die Mitte herum
  serieProStufe: 5, // alle 5 Treffer in Folge steigt der Faktor
  faktorMax: 5,
  ersterAbstand: 70, // Weg bis zum ersten Haus

  // Geschenke im Sack: Jedes Haus kostet eins (getroffen oder vergessen), jeder Fehlwurf auch.
  sackStart: 10,
  sackMax: 20, // mehr passt nicht in den Sack
  // Stapelgröße: ein Mittelwert, der mit der Zeit sinkt, plus Zufall (± stapelStreuung)
  stapelStart: 6, // Mittelwert am Anfang …
  stapelMin: 2, // … und am Ende
  stapelKleinerNach: 3, // nach je 3 Stapeln sinkt der Mittelwert um eins
  stapelStreuung: 2,
  stapelAbstandMin: 3, // frühestens jedes 3. Haus hat einen Stapel …
  stapelAbstandMax: 5, // … spätestens jedes 5.
  stapelChance: 0.35,
  sackKnapp: 3, // ab hier wird die Anzeige rot

  windStaerke: 46, // seitliche Beschleunigung der Geschenke bei vollem Wind (Einheiten pro Sekunde²)
  goldFaktor: 3,
  goldChance: 0.25, // Anteil der Häuser ohne Stapel
  feuerChance: 0.28,
  feuerAbzug: 5,

  // Ortsabschnitte: so viele Häuser hat ein Ort, danach kommt ein Ortsschild und ein neuer Stil
  ortHaeuserMin: 7,
  ortHaeuserMax: 11,
  pauseChance: 0.2, // selten: ein zugefrorener See ohne Häuser zwischen zwei Orten
  pauseBreite: 86,
  // Wunschstern: seltenes Ziel zwischen den Häusern, bringt Geschenke (keine Punkte)
  wunschsternAbstand: 8, // frühestens nach so vielen Häusern …
  wunschsternChance: 0.12, // … dann mit dieser Wahrscheinlichkeit je Haus
  wunschsternGeschenke: 4,

  // Volltreffer-Bonus: jeder dritte Volltreffer in Folge bringt ein Geschenk
  vollFolgeBonus: 3,

  // Sonderziele (selten, freiwillig, für alle am selben Tag an derselben Stelle)
  // Kirchturm: steht statt eines Hauses in der Reihe, hoch und schmal; Treffer startet das Polarlicht.
  turmAbstand: 22, // frühestens nach so vielen Häusern …
  turmChance: 0.12, // … dann mit dieser Wahrscheinlichkeit je Haus …
  turmSpaetestens: 34, // … spätestens hier
  polarlichtDauer: 5, // Sekunden: jeder Treffer zählt als Volltreffer
  // Wichtel-Ballon: schwebt über einer Lücke; Treffer schickt einen Wichtel, der Häuser selbst beliefert.
  ballonAbstand: 24,
  ballonChance: 0.1,
  ballonSpaetestens: 38,
  helferHaeuser: 3,
};

// Stile der Ortsabschnitte. Maße in Einheiten, [von, bis].
const STILE = {
  dorf: { breite: [16, 26], wand: [12, 28], dach: [7, 11], luecke: [6, 26], farben: [F_ROT, F_TANNE, F_HOLZ, F_SENF], baeume: 0.5, lichter: 0.2 },
  stadt: { breite: [14, 19], wand: [20, 32], dach: [6, 9], luecke: [3, 9], farben: [F_ROT, F_TANNE, F_HOLZ, F_SENF], baeume: 0, lichter: 0.3 },
  hof: { breite: [22, 30], wand: [10, 16], dach: [9, 12], luecke: [10, 24], farben: [F_ROT, F_HOLZ, F_SENF], baeume: 0.4, lichter: 0.15 },
  wald: { breite: [14, 19], wand: [10, 15], dach: [7, 10], luecke: [12, 26], farben: [F_HOLZ, F_ROT, F_TANNE, F_SENF], baeume: 1, lichter: 0.1 },
  markt: { breite: [15, 22], wand: [14, 24], dach: [7, 10], luecke: [5, 14], farben: [F_ROT, F_TANNE, F_HOLZ, F_SENF], baeume: 0.3, lichter: 1 },
};
const STIL_FOLGE = ['dorf', 'stadt', 'hof', 'wald', 'markt'];
const ORTE = [
  'Tannenhausen', 'Schneeberg', 'Wichtelwald', 'Lebkuchenstadt', 'Glöckchenhof', 'Sternental', 'Zimtdorf',
  'Kerzenheim', 'Eiszapfing', 'Plätzchental', 'Rentierhausen', 'Nussknackerfeld', 'Frostingen', 'Lichterhain',
  'Punschdorf', 'Mandelbrück',
];

// Besonderheiten der Adventstage. Goldsterne (gold) gibt es am 17. und 24. – die Datenbank prüft
// die Punkte danach (advent_hoechstpunkte in advent/supabase/schema.sql), beim Ändern dort mitziehen.
// „anpassung“ überschreibt Werte aus SPIEL.
const BESONDERHEITEN = {
  16: { name: 'Erster Flug', text: 'Noch ganz ohne Besonderheit. Gute Reise!' },
  17: { name: 'Goldsterne', text: 'Schornsteine mit Goldstern zählen dreifach.', gold: true },
  18: { name: 'Nacht', text: 'Es ist dunkel, nur die Fenster leuchten. Findest du die Schornsteine?', nacht: true },
  19: {
    name: 'Kaminfeuer',
    text: 'Wo Rauch aufsteigt, brennt das Feuer. Diese Häuser auslassen, sie kosten kein Geschenk.',
    feuer: true,
  },
  20: { name: 'Wind', text: 'Die Fahne unten links zeigt, wohin der Wind die Geschenke gerade treibt.', wind: 1 },
  21: {
    name: 'Wichtel-Werkstatt',
    text: 'Viele große Geschenkestapel, aber das Rentier hat es eilig.',
    anpassung: {
      tempoStart: 26, tempoProTreffer: 0.5, tempoMax: 58,
      stapelStart: 8, stapelMin: 3, stapelAbstandMin: 2, stapelAbstandMax: 3, stapelChance: 0.5,
    },
  },
  22: { name: 'Hoch und tief', text: 'Hochhäuser neben Hütten: Die Geschenke fallen mal kurz, mal lang.', hochTief: true },
  23: { name: 'Schneesturm', text: 'Dichtes Schneetreiben und dazu etwas Wind.', sturm: true, wind: 0.5 },
  24: {
    name: 'Heiligabend',
    text: 'Nacht, Wind, Goldsterne und Kaminfeuer – ein bisschen von allem.',
    nacht: true, wind: 0.5, gold: true, feuer: true,
  },
};

const ADVENT = { jahr: 2026, monat: 12, ersterTag: 16, letzterTag: 24 };

const F = {
  schnee: '#ffffff',
  tanne: '#24483a',
  rot: '#b8433a',
  senf: '#d9a441',
  frost: '#dde7ec',
  frostDunkel: '#c7d3da',
  holz: '#7a5a3a',
  holzDunkel: '#5e4630', // Rentiere in der hinteren Reihe
  haut: '#f1d3bf',
};
const HAUSFARBEN = [F.rot, F.tanne, F.holz, F.senf];
const GESCHENKFARBEN = [
  [F.senf, F.rot],
  [F.rot, F.senf],
  [F.tanne, F.senf],
];

const BODEN = 92;
const UEBERSTAND = 1.5; // Dach steht über die Wand hinaus
const G_HALB = 1.6; // halbe Geschenkgröße
const SCHRITT = 1 / 120; // fester Takt, damit es auf jedem Gerät gleich läuft

// ---------- Tag und Zufall ----------

function heuteInDeutschland() {
  const teile = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const wert = (typ) => Number(teile.find((t) => t.type === typ).value);
  return { jahr: wert('year'), monat: wert('month'), tag: wert('day') };
}

/**
 * Welcher Adventstag gespielt wird.
 * - Vor dem 16.12.: Probeflug mit der Strecke vom 16.
 * - 16.–24.12.: der heutige Tag; vergangene Tage lassen sich mit ?tag=17 usw. nachspielen.
 * - Danach: alle Tage zum Nachspielen, Standard ist der 24.
 * Zukünftige Tage gibt es nur mit ?test auf localhost. Gewertet werden der heutige und verpasste Tage,
 * nachgespielte Tage noch bis einschließlich 25.12. (wie advent_wertbar_bis in advent/supabase/schema.sql).
 */
function waehleTag() {
  const imAdvent = (t) => t >= ADVENT.ersterTag && t <= ADVENT.letzterTag;
  const wunsch = Number(new URLSearchParams(location.search).get('tag'));
  const h = heuteInDeutschland();
  const heute = h.jahr === ADVENT.jahr && h.monat === ADVENT.monat && imAdvent(h.tag) ? h.tag : null;
  const vorbei = h.jahr > ADVENT.jahr || (h.jahr === ADVENT.jahr && h.monat === ADVENT.monat && h.tag > ADVENT.letzterTag);
  // bis zu welchem Tag man wählen darf (null = noch keiner)
  const letzter = TESTMODUS || vorbei ? ADVENT.letzterTag : heute;
  // bis zu welchem Tag Ergebnisse zählen: heute, am 25.12. noch der 24.
  const wertbarBis =
    h.jahr === ADVENT.jahr && h.monat === ADVENT.monat && h.tag >= ADVENT.ersterTag && h.tag <= ADVENT.letzterTag + 1
      ? Math.min(h.tag, ADVENT.letzterTag)
      : null;
  const info = (tag, probe = false) => ({
    tag,
    probe,
    heute: tag === heute,
    heuteTag: heute,
    letzter,
    wertbar: !probe && (TESTMODUS || (wertbarBis !== null && tag <= wertbarBis)),
  });
  if (imAdvent(wunsch) && letzter && wunsch <= letzter) return info(wunsch);
  if (heute) return info(heute);
  if (vorbei) return info(ADVENT.letzterTag);
  return info(ADVENT.ersterTag, true);
}

function zahlAusText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Kleiner Zufallsgenerator mit Startwert: gleicher Startwert, gleiche Folge. */
function zufall(startwert) {
  let a = startwert;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ?test nur auf dem eigenen Rechner: auf kuhklasse.de würde es zukünftige Tage freischalten.
const TESTMODUS =
  new URLSearchParams(location.search).has('test') && ['localhost', '127.0.0.1'].includes(location.hostname);
const TAG = waehleTag();
const TAG_SCHLUESSEL = `${ADVENT.jahr}-12-${TAG.tag}`;
// Kinder-Modus: langsamer, großzügige Schornsteine, Zielpfeil, ohne Wind und Kaminfeuer.
// Wird auf dem Gerät gemerkt und zählt nie für die Rangliste.
const KINDER_SPEICHER = 'schornstein-kinder';
const KINDER = (() => {
  try {
    return localStorage.getItem(KINDER_SPEICHER) === '1';
  } catch {
    return false;
  }
})();
const KINDER_SPIEL = {
  tempoStart: 13,
  tempoProTreffer: 0.12,
  tempoMax: 24,
  toleranzStart: 4,
  toleranzEnde: 3,
  volltreffer: 0.35,
  sackStart: 15,
  stapelStart: 7,
  stapelMin: 4,
  stapelChance: 0.5,
  stapelAbstandMax: 4,
};
const B = KINDER ? { ...BESONDERHEITEN[TAG.tag], wind: 0, feuer: false } : BESONDERHEITEN[TAG.tag];
Object.assign(SPIEL, B.anpassung);
if (KINDER) Object.assign(SPIEL, KINDER_SPIEL);
const WIND_SAAT = zahlAusText(`wind-${TAG_SCHLUESSEL}`);

/** Wind an dieser Stelle der Strecke: hängt nur vom Weg ab, nicht vom Tempo – für alle gleich. */
/** Fester Zufallswert −1 … 1 für Stützstelle i (hängt nur vom Tag ab). */
function windStuetze(i) {
  let h = Math.imul(WIND_SAAT ^ Math.imul(i + 1, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967296) * 2 - 1;
}

/** Weiches Rauschen: zwischen Stützstellen im Abstand „laenge“ sanft übergeblendet. */
function rauschen(x, laenge, verschiebung) {
  const p = x / laenge;
  const i = Math.floor(p);
  const t = p - i;
  const weich = t * t * (3 - 2 * t);
  const a = windStuetze(i + verschiebung);
  return a + (windStuetze(i + 1 + verschiebung) - a) * weich;
}

/**
 * Wind an dieser Stelle der Strecke: unregelmäßig mit ruhigen Stücken und Böen.
 * Hängt nur vom Weg ab, nicht vom Tempo – für alle gleich.
 */
function windBei(versatz) {
  if (!B.wind) return 0;
  const roh = 0.8 * rauschen(versatz, 85, 0) + 0.4 * rauschen(versatz, 26, 50000);
  return SPIEL.windStaerke * B.wind * Math.max(-1, Math.min(1, roh));
}

// ---------- Bildschirm ----------

const $ = (id) => document.getElementById(id);
const leinwand = $('leinwand');
const ctx = leinwand.getContext('2d');
const bewegungAus = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const masse = { breite: 0, hoehe: 0, dpr: 1, e: 1, oben: 0, sicht: 72, himmel: 0 };

function messe() {
  const breite = leinwand.clientWidth;
  const hoehe = leinwand.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const e = Math.min(hoehe / 100, breite / 72); // Pixel pro Einheit
  masse.breite = breite;
  masse.hoehe = hoehe;
  masse.dpr = dpr;
  masse.e = e;
  masse.oben = hoehe - 100 * e; // die Welt sitzt unten, darüber ist nur Himmel
  masse.sicht = breite / e;
  masse.himmel = -masse.oben / e; // obere Bildschirmkante in Einheiten
  leinwand.width = Math.round(breite * dpr);
  leinwand.height = Math.round(hoehe * dpr);
}

// ---------- Zustand ----------

const z = {
  phase: 'warten', // warten | flug | auslauf | ende | pause
  vorPause: null,
  zufall: null,
  zeit: 0,
  versatz: 0,
  tempo: SPIEL.tempoStart,
  haeuser: [],
  naechstesX: 0,
  letzteFarbe: null,
  geschenke: [],
  effekte: [],
  punkte: 0,
  treffer: 0,
  voll: 0,
  serie: 0,
  sack: SPIEL.sackStart,
  stapelNr: 0,
  seitStapel: 0,
  dekoZufall: null, // eigener Zufall für Deko, damit sie die Strecke nicht verändert
  boden: [], // Ortsschilder, zugefrorener See
  wunschsterne: [],
  seitWunschstern: 0,
  sonderZufall: null, // eigener Zufall für Sonderziele
  ballons: [],
  seitTurm: 0,
  seitBallon: 0,
  vollFolge: 0, // Volltreffer in Folge (für den Bonus)
  polarlicht: 0, // verbleibende Sekunden
  helfer: 0, // Häuser, die der Wichtel noch beliefert
  orte: [],
  abschnittNr: 0,
  abschnittRest: 0,
  stil: null,
  ort: '',
  letzteLuecke: 0,
  letzterWurf: -1,
  wuerfe: 0,
  auslauf: 0,
};

// ---------- Häuser ----------

function dachHoehe(h, xl) {
  const halb = h.w / 2 + UEBERSTAND;
  const abstand = Math.abs(xl - h.w / 2);
  if (abstand > halb) return null;
  return h.wandOben - h.dach * (1 - abstand / halb);
}

const zwischen = (r, [von, bis]) => von + r() * (bis - von);

function baueHaus(x) {
  const r = z.zufall;
  const stil = z.stil;
  const w = zwischen(r, stil.breite);
  const wand = B.hochTief ? (r() < 0.5 ? 8 + r() * 5 : 28 + r() * 10) : zwischen(r, stil.wand);
  const dach = zwischen(r, stil.dach);
  let farbe;
  do farbe = stil.farben[Math.floor(r() * stil.farben.length)];
  while (farbe === z.letzteFarbe);
  z.letzteFarbe = farbe;

  const h = { x, w, wand, dach, farbe, wandOben: BODEN - wand };
  h.phase = r() * 6; // für Rauch und Funkeln
  const links = r() < 0.5;
  h.chX = w * (links ? 0.28 : 0.72) + (r() - 0.5) * 2;
  const chHoehe = 4 + r() * 2.5;
  const b = SPIEL.schornsteinBreite;
  h.chTop = Math.min(dachHoehe(h, h.chX - b / 2), dachHoehe(h, h.chX + b / 2)) - chHoehe;

  // Etwa jedes vierte Haus hat einen Geschenkestapel auf dem Dach (spätestens jedes fünfte).
  const stapelWurf = r();
  z.seitStapel += 1;
  if (
    z.seitStapel >= SPIEL.stapelAbstandMin &&
    (stapelWurf < SPIEL.stapelChance || z.seitStapel >= SPIEL.stapelAbstandMax)
  ) {
    z.seitStapel = 0;
    const mittel = Math.max(SPIEL.stapelStart - Math.floor(z.stapelNr / SPIEL.stapelKleinerNach), SPIEL.stapelMin);
    const streuung = Math.floor(r() * (2 * SPIEL.stapelStreuung + 1)) - SPIEL.stapelStreuung;
    const groesse = Math.max(mittel + streuung, 1);
    z.stapelNr += 1;
    // neben den Schornstein, Richtung Dachfirst
    const breite = stapelReihen(groesse)[0] * STAPEL_KISTE * 2.1;
    const px = h.chX + (links ? 1 : -1) * (b / 2 + 1 + breite / 2);
    h.stapel = { x: px, y: dachHoehe(h, px) ?? h.wandOben, groesse };
  } else {
    // Häuser ohne Stapel können einen Goldstern oder ein Kaminfeuer haben.
    if (B.gold && r() < SPIEL.goldChance) h.gold = true;
    else if (B.feuer && r() < SPIEL.feuerChance) h.feuer = true;
  }

  // Tür und Fenster
  const tuerLinks = r() < 0.5;
  h.tuer = { x: w * (tuerLinks ? 0.3 : 0.7) - 2 };
  h.fenster = wand >= 10 ? [{ x: w * (tuerLinks ? 0.72 : 0.28) - 1.6, y: BODEN - 7.5 }] : [];
  if (wand > 21) {
    h.fenster.push({ x: w * 0.28 - 1.6, y: h.wandOben + 3 }, { x: w * 0.72 - 1.6, y: h.wandOben + 3 });
  }

  // Lücke bis zum nächsten Haus
  const luecke = zwischen(r, stil.luecke);
  h.ende = x + w + luecke;

  // Wunschstern: selten, schwebt über der Lücke (gehört zur Strecke, für alle gleich)
  z.seitWunschstern += 1;
  if (z.seitWunschstern >= SPIEL.wunschsternAbstand && r() < SPIEL.wunschsternChance) {
    z.seitWunschstern = 0;
    z.wunschsterne.push({ wx: x + w + luecke / 2, y: 33 + r() * 6, phase: r() * 6, gefangen: false });
  }

  dekoriere(h, luecke);
  z.letzteLuecke = luecke;

  h.beliefert = false;
  h.versucht = false;
  h.gezaehlt = false;
  return h;
}

/** Deko an Haus und Lücke – nur Aussehen, mit eigenem Zufall (verändert die Strecke nicht). */
function dekoriere(h, luecke) {
  const d = z.dekoZufall;
  const stil = z.stil;
  // Wichtel guckt hinter der Hauswand hervor (braucht Platz in der Lücke daneben)
  const wichtelWurf = d();
  const seite = d() < 0.5 ? 1 : -1;
  const platz = seite > 0 ? luecke : z.letzteLuecke;
  if (wichtelWurf < 0.16 && platz >= 6) h.wichtel = { seite };
  if (d() < stil.lichter) h.lichter = true;
  if (d() < 0.3) h.kranz = true;
  if (h.fenster.length && d() < 0.25) h.baumFenster = Math.floor(d() * h.fenster.length);
  // Fenster, an dem nach der Zustellung ein Kind winkt (nicht das mit dem Baum)
  const freie = h.fenster.map((_, i) => i).filter((i) => i !== h.baumFenster);
  if (freie.length) h.kindFenster = freie[Math.floor(d() * freie.length)];

  // Was in der Lücke steht: Tannen, Schneemann, Schneeballschlacht oder ein Kind auf dem Schlitten
  const wurf = d();
  const mitte = h.w + luecke / 2;
  if (luecke < 12) return;
  if (wurf < stil.baeume) {
    h.luecke = { art: 'tannen', x: mitte, hoehe: 9 + d() * 5, zweite: luecke > 19 ? 7 + d() * 4 : 0 };
  } else {
    const wahl = d();
    if (wahl < 0.4) h.luecke = { art: 'schneemann', x: mitte };
    else if (wahl < 0.65 && luecke >= 17) h.luecke = { art: 'schneeball', x: mitte, breite: Math.min(luecke - 6, 13), phase: d() * 3 };
    else if (wahl < 0.85 && luecke >= 15) h.luecke = { art: 'rodeln', x: mitte, breite: Math.min(luecke - 3, 15), phase: d() * 3 };
  }
}

/** Neuer Ort: Ortsschild, neuer Stil, manchmal vorher ein zugefrorener See als Verschnaufpause. */
function neuerAbschnitt() {
  const r = z.zufall;
  if (z.abschnittNr >= 2 && r() < SPIEL.pauseChance) {
    z.boden.push({ art: 'see', x: z.naechstesX + 2, w: SPIEL.pauseBreite });
    z.naechstesX += SPIEL.pauseBreite + 6;
  }
  z.abschnittNr += 1;
  let name = 'dorf';
  if (z.abschnittNr > 1) {
    do name = STIL_FOLGE[Math.floor(r() * STIL_FOLGE.length)];
    while (STILE[name] === z.stil);
  }
  z.stil = STILE[name];
  z.abschnittRest = SPIEL.ortHaeuserMin + Math.floor(r() * (SPIEL.ortHaeuserMax - SPIEL.ortHaeuserMin + 1));
  const ort = z.orte[(z.abschnittNr - 1) % z.orte.length];
  z.boden.push({ art: 'schild', x: z.naechstesX + 3.5, name: ort, nr: z.abschnittNr, erreicht: false });
  z.naechstesX += 9;
  z.letzteLuecke = 9;
}

function ergaenzeHaeuser() {
  while (z.naechstesX < z.versatz + masse.sicht + 40) {
    if (z.abschnittRest <= 0) neuerAbschnitt();
    const h = sonderziel() === 'turm' ? baueTurm(z.naechstesX) : baueHaus(z.naechstesX);
    if (!h.turm) setzeBallon(h);
    z.haeuser.push(h);
    z.naechstesX = h.ende;
    z.abschnittRest -= 1;
  }
  while (z.haeuser.length && z.haeuser[0].ende < z.versatz - 10) z.haeuser.shift();
  z.boden = z.boden.filter((b) => b.x + (b.w || 12) > z.versatz - 20);
  z.wunschsterne = z.wunschsterne.filter((st) => st.wx > z.versatz - 20);
  z.ballons = z.ballons.filter((bl) => bl.wx > z.versatz - 20);
}

/** Kommt als Nächstes ein Kirchturm? Eigener Zufall, damit die Häuser sonst gleich bleiben. */
function sonderziel() {
  const r = z.sonderZufall;
  z.seitTurm += 1;
  const wurf = r();
  if (z.seitTurm >= SPIEL.turmSpaetestens || (z.seitTurm >= SPIEL.turmAbstand && wurf < SPIEL.turmChance)) {
    z.seitTurm = 0;
    return 'turm';
  }
  return '';
}

/** Kirchturm: hoch, schmal, oben eine goldene Glocke. Getroffen wird die Glockenstube wie ein Schornstein. */
function baueTurm(x) {
  const r = z.sonderZufall;
  const w = 11;
  const wand = 34 + r() * 6;
  const h = { x, w, wand, dach: 1.5, farbe: '#aab6bc', wandOben: BODEN - wand, turm: true };
  h.phase = r() * 6;
  h.chX = w / 2;
  h.chTop = h.wandOben - h.dach - 5.5; // Oberkante der Glockenstube
  h.tuer = { x: w / 2 - 2 };
  h.fenster = [];
  const luecke = 8 + r() * 10;
  h.ende = x + w + luecke;
  z.letzteLuecke = luecke;
  h.beliefert = false;
  h.versucht = false;
  h.gezaehlt = false;
  return h;
}

/** Wichtel-Ballon über der Lücke hinter einem Haus (nicht, wo schon ein Wunschstern schwebt). */
function setzeBallon(h) {
  const r = z.sonderZufall;
  z.seitBallon += 1;
  const wurf = r();
  const lueckeMitte = h.x + h.w + (h.ende - h.x - h.w) / 2;
  const sternDa = z.wunschsterne.some((st) => Math.abs(st.wx - lueckeMitte) < 4);
  if (sternDa || h.ende - h.x - h.w < 6) return;
  if (z.seitBallon >= SPIEL.ballonSpaetestens || (z.seitBallon >= SPIEL.ballonAbstand && wurf < SPIEL.ballonChance)) {
    z.seitBallon = 0;
    z.ballons.push({ wx: lueckeMitte, y: 44 + r() * 8, phase: r() * 6, getroffen: false, getroffenZeit: 0 });
  }
}

function hausBei(wx) {
  return z.haeuser.find((h) => wx >= h.x - UEBERSTAND && wx <= h.x + h.w + UEBERSTAND);
}

// ---------- Ablauf ----------

function neueStrecke() {
  z.zufall = zufall(zahlAusText(`schornstein-${TAG_SCHLUESSEL}`));
  z.dekoZufall = zufall(zahlAusText(`deko-${TAG_SCHLUESSEL}`));
  z.sonderZufall = zufall(zahlAusText(`sonder-${TAG_SCHLUESSEL}`));
  z.ballons = [];
  z.seitTurm = 0;
  z.seitBallon = 0;
  z.versatz = 0;
  z.haeuser = [];
  z.boden = [];
  z.wunschsterne = [];
  z.naechstesX = SPIEL.ersterAbstand;
  z.letzteFarbe = null;
  z.seitStapel = 0;
  z.stapelNr = 0;
  z.seitWunschstern = 0;
  z.abschnittNr = 0;
  z.abschnittRest = 0;
  z.stil = STILE.dorf;
  z.ort = '';
  z.letzteLuecke = 0;
  // Ortsnamen in einer Reihenfolge, die nur vom Tag abhängt
  z.orte = [...ORTE];
  for (let i = z.orte.length - 1; i > 0; i--) {
    const j = Math.floor(z.dekoZufall() * (i + 1));
    [z.orte[i], z.orte[j]] = [z.orte[j], z.orte[i]];
  }
  ergaenzeHaeuser();
}

function starte() {
  neueStrecke();
  Object.assign(z, {
    phase: 'flug',
    zeit: 0,
    tempo: SPIEL.tempoStart,
    geschenke: [],
    effekte: [],
    punkte: 0,
    treffer: 0,
    voll: 0,
    serie: 0,
    sack: SPIEL.sackStart,
    stapel: 0,
    letzterWurf: -1,
    wuerfe: 0,
    vollFolge: 0,
    polarlicht: 0,
    helfer: 0,
  });
  $('start').hidden = true;
  $('ende').hidden = true;
  $('anzeige').hidden = false;
  if (document.activeElement) document.activeElement.blur();
  zeigeAnzeige();
}

function wirf() {
  if (z.phase !== 'flug') return;
  if (z.zeit - z.letzterWurf < SPIEL.wurfPause) return;
  if (z.sack <= 0) return;
  if (z.helfer > 0) return; // der Wichtel ist unterwegs: kurz verschnaufen
  z.letzterWurf = z.zeit;
  z.wuerfe += 1;
  z.sack -= 1;
  zeigeAnzeige();
  z.geschenke.push({
    zustand: 'fall',
    y: SPIEL.abwurfY + 1,
    vy: 0,
    dx: 0, // seitlicher Versatz durch Wind
    vx: 0,
    farbe: GESCHENKFARBEN[z.wuerfe % GESCHENKFARBEN.length],
    taumel: z.wuerfe * 1.7, // nur fürs Aussehen: jedes Geschenk taumelt etwas anders
    spur: [], // Glitzerspur beim Fallen (Bildschirm-Einheiten)
    t: 0,
  });
  ton.wurf();
  geste('wurf');
  anim.wurf = deko; // der Schlitten federt beim Abwurf kurz nach
}

function toleranz() {
  const anteil = Math.min(z.treffer / SPIEL.toleranzTreffer, 1);
  return SPIEL.toleranzStart + (SPIEL.toleranzEnde - SPIEL.toleranzStart) * anteil;
}

function faktor() {
  return Math.min(1 + Math.floor(z.serie / SPIEL.serieProStufe), SPIEL.faktorMax);
}

function schritt(dt) {
  z.zeit += dt;
  if (z.phase === 'auslauf') z.tempo = Math.max(z.tempo - 25 * dt, 6); // das Rentier wird langsamer
  z.versatz += z.tempo * dt;
  ergaenzeHaeuser();

  const wx = z.versatz + SPIEL.abwurfX;
  const wind = windBei(z.versatz);
  for (const g of z.geschenke) {
    g.t += dt;
    if (g.zustand !== 'fall') continue;
    const vorher = g.y + G_HALB;
    g.vy += SPIEL.schwerkraft * dt;
    g.y += g.vy * dt;
    g.vx += wind * dt;
    g.dx += g.vx * dt;
    const unten = g.y + G_HALB;
    const gx = wx + g.dx; // wo das Geschenk gerade über der Strecke ist

    if (z.phase === 'flug') {
      fangeWunschstern(g);
      fangeBallon(g);
    }

    const h = hausBei(gx);
    if (h && !h.beliefert) {
      const dx = gx - (h.x + h.chX);
      if (vorher < h.chTop && unten >= h.chTop && Math.abs(dx) <= SPIEL.schornsteinBreite / 2 + toleranz()) {
        treffer(g, h, dx);
        continue;
      }
    }
    let flaeche = BODEN;
    if (h) {
      const xl = gx - h.x;
      const imSchornstein = Math.abs(xl - h.chX) <= SPIEL.schornsteinBreite / 2;
      flaeche = imSchornstein ? h.chTop : dachHoehe(h, xl) ?? BODEN;
    }
    if (unten >= flaeche) daneben(g, h, gx, flaeche);
  }
  z.geschenke = z.geschenke.filter((g) => g.zustand === 'fall' || g.t < 0.8);

  // Ortsschild am Schlitten vorbei: „Willkommen in …“
  for (const b of z.boden) {
    if (b.art !== 'schild' || b.erreicht || b.x > wx) continue;
    b.erreicht = true;
    z.ort = b.name;
    if (z.phase === 'flug') {
      zeigeOrt(b);
      ton.ort();
    }
  }

  if (z.phase === 'flug') {
    z.polarlicht = Math.max(z.polarlicht - dt, 0);
    if (z.helfer > 0) wichtelLiefert(wx);
  }

  // Ein Haus, das ganz am Schlitten vorbei ist und nichts bekommen hat, ist vergessen –
  // sein Geschenk ist dann verloren.
  if (z.phase === 'flug') {
    for (const h of z.haeuser) {
      if (h.gezaehlt || h.x + h.w + UEBERSTAND > wx - G_HALB) continue;
      h.gezaehlt = true;
      if (!h.beliefert && !h.versucht && !h.feuer && !h.turm) {
        z.vollFolge = 0;
        zeigeText(h.x + h.chX, h.chTop - 3, 'vergessen', textFarbe(), 3);
        ton.vergessen();
        z.sack = Math.max(z.sack - 1, 0);
        z.serie = 0;
        zeigeAnzeige();
      }
    }
    // Sack leer und nichts mehr unterwegs: landen
    if (z.sack <= 0 && !z.geschenke.some((g) => g.zustand === 'fall')) {
      z.phase = 'auslauf';
      z.auslauf = 1.6;
    }
  }

  for (const e of z.effekte) e.t += dt;
  z.effekte = z.effekte.filter((e) => e.t < e.dauer);

  if (z.phase === 'auslauf') {
    z.auslauf -= dt;
    if (z.auslauf <= 0) beende();
  }
}

/** Fällt ein Geschenk durch einen Wunschstern, gibt es Geschenke für den Sack. */
function fangeWunschstern(g) {
  const gx = SPIEL.abwurfX + g.dx;
  for (const st of z.wunschsterne) {
    if (st.gefangen) continue;
    const sx = st.wx - z.versatz;
    const sy = wunschsternY(st);
    if (Math.abs(sx - gx) > 2.8 || Math.abs(sy - g.y) > 2.8) continue;
    st.gefangen = true;
    z.sack = Math.min(z.sack + SPIEL.wunschsternGeschenke, SPIEL.sackMax);
    z.effekte.push({ art: 'funke', wx: st.wx, y: sy, t: 0, dauer: 0.9 });
    z.effekte.push({ art: 'sacktext', text: `+${SPIEL.wunschsternGeschenke}`, t: 0, dauer: 1.1 });
    zeigeText(st.wx, sy - 4, 'Wunschstern!', akzent(), 3.6);
    ton.wunschstern();
    zeigeAnzeige();
  }
}

/** Fällt ein Geschenk durch den Wichtel-Ballon, springt ein Wichtel ab und beliefert die nächsten Häuser. */
function fangeBallon(g) {
  if (g.zustand !== 'fall') return;
  const gx = SPIEL.abwurfX + g.dx;
  for (const bl of z.ballons) {
    if (bl.getroffen) continue;
    const bx = bl.wx - z.versatz;
    const by = ballonY(bl);
    if (Math.abs(bx - gx) > 3.4 || Math.abs(by - g.y) > 3.8) continue;
    bl.getroffen = true;
    bl.getroffenZeit = z.zeit;
    g.zustand = 'rein'; // das Geschenk landet im Korb
    g.t = 0;
    g.wx = bl.wx;
    z.helfer = SPIEL.helferHaeuser;
    zeigeText(bl.wx, by - 6, 'Wichtel-Helfer!', akzent(), 3.6);
    sternwolke(bl.wx, by, 6, false);
    ton.ballon();
    zeigeAnzeige();
  }
}

function ballonY(bl) {
  return bl.y + Math.sin(bl.wx * 0.05 + bl.phase + z.zeit * 1.3) * 3;
}

/** Der Wichtel springt kurz vor jedem der nächsten Häuser ab und bringt das Geschenk selbst hin. */
function wichtelLiefert(wx) {
  const h = z.haeuser.find((k) => !k.beliefert && !k.feuer && !k.turm && !k.gezaehlt && k.x + k.chX > wx - 1);
  if (!h || h.x + h.chX - wx > 9) return;
  h.beliefert = true;
  h.beliefertZeit = z.zeit + 0.4;
  h.helfer = true;
  z.helfer -= 1;
  z.effekte.push({ art: 'wichtelsprung', vonWx: wx, ziel: h, t: 0, dauer: 0.4 });
  if (h.stapel) {
    z.sack = Math.min(z.sack + h.stapel.groesse, SPIEL.sackMax);
    z.stapel += 1;
    z.effekte.push({ art: 'stapel', sx: h.x + h.stapel.x - z.versatz, sy: h.stapel.y, anzahl: h.stapel.groesse, t: 0, dauer: 0.7 });
    z.effekte.push({ art: 'sacktext', text: `+${h.stapel.groesse}`, t: 0, dauer: 1.1 });
  }
  ton.wichtel();
  zeigeAnzeige();
}

function wunschsternY(st) {
  return st.y + Math.sin(st.wx * 0.07 + st.phase) * 1.2;
}

function treffer(g, h, dx) {
  h.beliefert = true;
  h.beliefertZeit = z.zeit;
  g.zustand = 'rein';
  g.t = 0;
  g.wx = h.x + h.chX;
  g.y = h.chTop;
  if (z.phase !== 'flug') return; // nach der Landung zählt nichts mehr

  // Kaminfeuer: Geschenk verbrannt, Punkte weg
  if (h.feuer) {
    h.verbrannt = true;
    z.serie = 0;
    const abzug = Math.min(SPIEL.feuerAbzug, z.punkte);
    z.punkte -= abzug;
    zeigeText(g.wx, h.chTop - 5, abzug ? `Heiß! −${abzug}` : 'Heiß!', akzent(), 3.6);
    ton.heiss();
    geste('heiss');
    zeigeAnzeige();
    return;
  }

  z.serie += 1;
  z.treffer += 1;
  // Im Polarlicht zählt jeder Treffer als Volltreffer
  const voll = z.polarlicht > 0 || Math.abs(dx) <= SPIEL.schornsteinBreite * SPIEL.volltreffer;
  if (voll) z.voll += 1;
  const punkte = (voll ? 2 : 1) * faktor() * (h.gold ? SPIEL.goldFaktor : 1);
  z.punkte += punkte;
  z.tempo = Math.min(z.tempo + SPIEL.tempoProTreffer, SPIEL.tempoMax);
  if (h.stapel) {
    z.sack = Math.min(z.sack + h.stapel.groesse, SPIEL.sackMax);
    z.stapel += 1;
    z.effekte.push({ art: 'stapel', sx: h.x + h.stapel.x - z.versatz, sy: h.stapel.y, anzahl: h.stapel.groesse, t: 0, dauer: 0.7 });
    z.effekte.push({ art: 'sacktext', text: `+${h.stapel.groesse}`, t: 0, dauer: 1.1 });
    ton.stapel();
  }
  ton.treffer(z.serie, voll);

  // Jeder dritte Volltreffer in Folge bringt ein Geschenk
  z.vollFolge = voll ? z.vollFolge + 1 : 0;
  if (voll && z.vollFolge % SPIEL.vollFolgeBonus === 0 && z.sack < SPIEL.sackMax) {
    z.sack += 1;
    z.effekte.push({ art: 'sacktext', text: '+1', t: 0, dauer: 1.1 });
    ton.bonus();
  }

  // Kirchturm: Polarlicht
  if (h.turm) {
    z.polarlicht = SPIEL.polarlichtDauer;
    zeigeText(g.wx, h.chTop - 10, 'Polarlicht!', akzent(), 4.2);
    ton.polarlicht();
  }
  if (voll || h.gold) geste('jubel');
  if (h.gold) ton.gold();

  z.effekte.push({ art: 'funke', wx: g.wx, y: h.chTop - 2, t: 0, dauer: 0.7 });
  sternwolke(g.wx, h.chTop - 1, voll ? 9 : 5, h.gold || voll);
  const wort = h.turm ? 'Glocke' : h.gold ? 'Goldstern' : voll && z.polarlicht <= 0 ? 'Volltreffer' : voll ? 'Polarlicht' : '';
  zeigeText(g.wx, h.chTop - 5, wort ? `${wort} +${punkte}` : `+${punkte}`, akzent(), wort ? 3.6 : 4.2);
  zeigeAnzeige();
}

function daneben(g, h, wx, flaeche) {
  g.zustand = 'liegt';
  g.t = 0;
  g.wx = wx;
  g.y = flaeche - G_HALB;
  // Auf einem schrägen Dach rutscht es zur tieferen Seite.
  g.seite = h ? (wx - h.x < h.w / 2 ? -1 : 1) : 0;
  if (z.phase !== 'flug') return;
  // Schon unterwegs, als der Wichtel dieses Haus übernommen hat: zählt nicht als Fehlwurf
  if (h && h.helfer) return;

  // Ein Fehlwurf zählt für das Haus, auf das er gezielt war – das Haus gilt dann nicht mehr als vergessen.
  const ziel = h && !h.beliefert && !h.gezaehlt && !h.feuer
    ? h
    : z.haeuser.find((k) => !k.gezaehlt && !k.beliefert && !k.feuer && !k.turm && k.x + k.chX >= wx);
  if (ziel) {
    ziel.versucht = true;
    ziel.verfehltZeit ??= z.zeit; // der Wichtel dort duckt sich weg
  }

  // Hinweis zum Lernen: Lag der nächste Schornstein noch vor oder schon hinter dem Schlitten?
  let naechster = null;
  for (const k of z.haeuser) {
    if (k.beliefert || k.feuer) continue;
    if (!naechster || Math.abs(k.x + k.chX - wx) < Math.abs(naechster.x + naechster.chX - wx)) naechster = k;
  }
  const text = !naechster ? 'daneben' : naechster.x + naechster.chX > wx ? 'zu früh' : 'zu spät';
  zeigeText(wx, flaeche - 4, text, textFarbe(), 3);
  schneewolke(wx, flaeche);
  ton.daneben();
  geste('kratzen');

  z.serie = 0;
  z.vollFolge = 0;
  zeigeAnzeige();
}

/** Kleine Sterne, die aus dem Schornstein steigen. Zufall nur fürs Aussehen (nicht der Strecken-Zufall). */
function sternwolke(wx, y, anzahl, gross) {
  for (let i = 0; i < anzahl; i++) {
    const winkel = -Math.PI / 2 + (i / (anzahl - 1 || 1) - 0.5) * 2.2 + (Math.random() - 0.5) * 0.3;
    const tempo = (gross ? 16 : 12) * (0.7 + Math.random() * 0.5);
    z.effekte.push({
      art: 'sternchen', wx, y, vx: Math.cos(winkel) * tempo, vy: Math.sin(winkel) * tempo,
      r: (gross ? 1.5 : 1.15) * (0.7 + Math.random() * 0.5), farbe: i % 3 === 2 ? F.rot : F.senf, t: 0, dauer: 0.8,
    });
  }
}

/** Ein Geschenk plumpst in den Schnee: weiße Wölkchen. */
function schneewolke(wx, y) {
  for (let i = 0; i < 6; i++) {
    const seite = (i / 5 - 0.5) * 2;
    z.effekte.push({
      art: 'schnee', wx: wx + seite * 1.2, y: y - 0.3, vx: seite * 8, vy: -4 - Math.random() * 5,
      r: 0.8 + Math.random() * 0.6, t: 0, dauer: 0.55,
    });
  }
}

function akzent() {
  return B.nacht ? F.senf : F.rot;
}

function textFarbe() {
  return B.nacht ? F.schnee : F.tanne;
}

function zeigeText(wx, y, text, farbe, groesse) {
  z.effekte.push({ art: 'text', wx, y, text, farbe, groesse, t: 0, dauer: 0.9 });
}

// ---------- Bestwert (nur auf diesem Gerät) ----------

// Bestwert gilt für das echte heutige Datum (und den gespielten Tag): Vor dem 16.12. ist jeder Tag ein
// Probeflug mit der Strecke vom 16. – der Bestwert von gestern soll trotzdem nicht als „heute“ erscheinen.
const HEUTE = heuteInDeutschland();
const BEST_SCHLUESSEL = `schornstein-bestwert-${HEUTE.jahr}-${HEUTE.monat}-${HEUTE.tag}-tag${TAG.tag}${KINDER ? '-kinder' : ''}`;

// Bestwerte früherer Tage aufräumen
try {
  for (const name of Object.keys(localStorage)) {
    if (name.startsWith('schornstein-bestwert-') && name !== BEST_SCHLUESSEL) localStorage.removeItem(name);
  }
} catch {
  // ohne Speicher nichts aufzuräumen
}

function leseBestwert() {
  try {
    return Number(localStorage.getItem(BEST_SCHLUESSEL)) || 0;
  } catch {
    return 0;
  }
}

function merkeBestwert(punkte) {
  try {
    localStorage.setItem(BEST_SCHLUESSEL, String(punkte));
  } catch {
    // ohne Speicher geht es auch
  }
}

function beende() {
  z.phase = 'ende';
  $('anzeige').hidden = true;
  const alt = leseBestwert();
  const neu = z.punkte > alt;
  if (neu) merkeBestwert(z.punkte);
  ton.landung(neu && z.punkte > 0);

  $('ende-punkte').textContent = String(z.punkte);
  const geschenke = z.treffer === 1 ? '1 Geschenk' : `${z.treffer} Geschenke`;
  $('ende-text').textContent =
    z.treffer === 0
      ? 'Der Sack ist leer. Wirf etwas früher, bevor der Schornstein unter dem Schlitten ist.'
      : `Gelandet in ${z.ort || 'der Ferne'}. ${geschenke} zugestellt${z.voll ? `, davon ${z.voll} Volltreffer` : ''}.`;
  const best = $('ende-best');
  best.classList.toggle('bestwert--neu', neu && z.punkte > 0);
  best.textContent = neu && z.punkte > 0 ? 'Neuer Bestwert für heute!' : `Dein Bestwert heute: ${Math.max(alt, z.punkte)}`;
  $('ende-rangliste').hidden = true;
  $('ende').hidden = false;
  $('nochmal').focus();
  meldeRunde({ tag: TAG.tag, punkte: z.punkte, treffer: z.treffer, wuerfe: z.wuerfe, dauer: z.zeit });
}

// ---------- Anzeige ----------

const SACK_SYMBOL = `<svg viewBox="0 0 22 22" aria-hidden="true">
  <rect x="2" y="7" width="18" height="13" rx="1.5" fill="${F.rot}"/>
  <rect x="9.5" y="7" width="3" height="13" fill="${F.senf}"/>
  <rect x="1" y="5" width="20" height="4" rx="1" fill="${F.rot}"/>
  <rect x="9.5" y="5" width="3" height="4" fill="${F.senf}"/>
  <path d="M11 5 C7 0 4 3 11 5 C18 3 15 0 11 5" fill="none" stroke="${F.senf}" stroke-width="1.8"/>
</svg>`;

/** Aktive Fähigkeit oben anzeigen (Polarlicht mit Sekunden, Wichtel mit Häusern). */
let faehigkeitText = '';
function zeigeFaehigkeit() {
  const text = z.phase !== 'flug' ? ''
    : z.polarlicht > 0 ? `Polarlicht ${Math.ceil(z.polarlicht)}`
      : z.helfer > 0 ? `Wichtel liefert ${z.helfer}` : '';
  if (text === faehigkeitText) return;
  faehigkeitText = text;
  $('faehigkeit').hidden = !text;
  $('faehigkeit').textContent = text;
  $('faehigkeit').classList.toggle('faehigkeit--polar', z.polarlicht > 0);
}

/** „Willkommen in …“ kurz oben einblenden, wenn ein Ortsschild am Schlitten vorbei ist. */
function zeigeOrt(schild) {
  const feld = $('ort');
  $('ort-nr').textContent = `${schild.nr}. ORT`;
  $('ort-name').textContent = schild.name;
  feld.classList.remove('ort--zeigen');
  void feld.offsetWidth; // Animation neu starten
  feld.classList.add('ort--zeigen');
}

function zeigeAnzeige() {
  $('punkte').textContent = String(z.punkte);
  const f = faktor();
  $('serie').hidden = f < 2;
  $('serie').textContent = `×${f}`;
  const folge = z.vollFolge % SPIEL.vollFolgeBonus;
  [...$('vollfolge').children].forEach((punkt, i) => punkt.classList.toggle('an', i < folge));
  zeigeFaehigkeit();
  if ($('sack').childElementCount !== z.sack) $('sack').innerHTML = SACK_SYMBOL.repeat(z.sack);
  $('sack').classList.toggle('sack--knapp', z.sack <= SPIEL.sackKnapp);
  $('sack').setAttribute('aria-label', `Noch ${z.sack} ${z.sack === 1 ? 'Geschenk' : 'Geschenke'} im Sack`);
}

// ---------- Zeichnen ----------

const P = {
  sack: new Path2D('M10 30 C6 20 10 8 20 8 C30 8 32 20 28 30 Z'),
  koerper: new Path2D('M30 30 L33 13 C34 10 46 10 47 13 L50 30 Z'),
  arm: new Path2D('M44 15 L58 21 L56.5 25 L42.5 20 Z'),
  bart: new Path2D('M35.5 6 C35.5 15 44 17.5 47.5 8.5 C43 11 39 10.5 35.5 6 Z'),
  muetze: new Path2D('M34.5 1.5 L48 1.5 C46 -5 38 -8 29 -4.5 L31 -2 Z'),
  wanne: new Path2D('M4 42 L64 42 L68 26 L8 30 Z'),
  streifen: new Path2D('M5.4 36 L65.6 36 L65 38.4 L5.9 38.4 Z'),
  kufe: new Path2D('M0 50 L70 50 C78 50 80 42 74 40'),
  streben: new Path2D('M14 42 L14 50 M54 42 L54 50'),
  hals: new Path2D('M111 25 L117 12 L123 14 L118 28 Z'),
  geweih: new Path2D('M119 9 L116.5 3 L113 1.5 M116.5 3 L118 -0.5 M122 9 L123 3 L121.5 0 M123 3 L126 1.5'),
  beine: new Path2D('M113 31 L118 37 L122 36 M108 31 L112 38 L116 37.5 M100 31 L93 36 M104 31 L98 38'),
};
const SCHLITTEN_MASS = 0.18;
const SCHLITTEN_ABWURF = { x: 36, y: 50 }; // Punkt im Schlitten, an dem das Geschenk herausfällt
// Mitte des Sacks auf dem Bildschirm (für die Stapel, die hineinfliegen)
const SACK = {
  x: SPIEL.abwurfX + (20 - SCHLITTEN_ABWURF.x) * SCHLITTEN_MASS,
  y: SPIEL.abwurfY + (18 - SCHLITTEN_ABWURF.y) * SCHLITTEN_MASS,
};

function rundesRechteck(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Text wird in zehnfacher Größe gesetzt und dann verkleinert: Bei Schriftgrößen von 2–4 „Pixeln“
// (unsere Einheiten) rechnen Browser Abstände zwischen Buchstaben sonst ungenau.
const TEXT_LUPE = 10;

function textBreite(text, groesse) {
  ctx.font = `600 ${groesse * TEXT_LUPE}px Jost, sans-serif`;
  return ctx.measureText(text).width / TEXT_LUPE;
}

function schreibe(text, x, y, groesse, farbe, grundlinie = 'alphabetic') {
  ctx.save();
  ctx.scale(1 / TEXT_LUPE, 1 / TEXT_LUPE);
  ctx.font = `600 ${groesse * TEXT_LUPE}px Jost, sans-serif`;
  ctx.fillStyle = farbe;
  ctx.textAlign = 'center';
  ctx.textBaseline = grundlinie;
  ctx.fillText(text, x * TEXT_LUPE, y * TEXT_LUPE);
  ctx.restore();
}

function kreis(x, y, r, farbe) {
  ctx.fillStyle = farbe;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function stern(x, y, r, farbe) {
  const k = r * 0.22;
  ctx.fillStyle = farbe;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + k, y - k);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + k, y + k);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - k, y + k);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - k, y - k);
  ctx.closePath();
  ctx.fill();
}

// Gespann: Je höher der Serien-Faktor, desto mehr Rentiere ziehen (bis zu vier, in zwei Paaren).
// Versatz in Schlitten-Einheiten; das hintere Tier jedes Paars ist etwas dunkler und versetzt.
const GESPANN = [
  { dx: 0, dy: 0, farbe: F.holz }, // immer da
  { dx: -3, dy: -5.5, farbe: F.holzDunkel }, // ab ×2
  { dx: 38, dy: 0, farbe: F.holz }, // ab ×3
  { dx: 35, dy: -5.5, farbe: F.holzDunkel }, // ab ×4
];
const anim = { rentiere: 1, sack: SPIEL.sackStart, lauf: 0, geste: null, wurf: -9, neigung: 0 };

// Gesten des Weihnachtsmanns: Dauer in Sekunden. Ein Wurf unterbricht Jubel oder Kopfkratzen nicht.
const GESTEN = { wurf: 0.3, jubel: 0.9, kratzen: 0.8, heiss: 0.7 };

function geste(art) {
  if (art === 'wurf' && anim.geste && anim.geste.art !== 'wurf' && deko - anim.geste.start < GESTEN[anim.geste.art]) return;
  anim.geste = { art, start: deko };
}

/** Armwinkel (um die Schulter, negativ = nach oben) und Hüpfen für die laufende Geste. */
function gestenHaltung(still) {
  const g = anim.geste;
  if (!g) return { arm: 0, hops: 0, kopf: 0 };
  const t = deko - g.start;
  const dauer = GESTEN[g.art];
  if (t >= dauer) {
    anim.geste = null;
    return { arm: 0, hops: 0, kopf: 0 };
  }
  const a = t / dauer;
  // weich hinein und wieder heraus
  const huelle = Math.min(a / 0.2, 1, (1 - a) / 0.25);
  const wackeln = (frequenz, staerke) => (still ? 0 : Math.sin(t * frequenz) * staerke);
  switch (g.art) {
    case 'wurf': // kurz nach unten schwingen, als würde er das Geschenk herausreichen
      return { arm: Math.sin(a * Math.PI) * 0.35, hops: 0, kopf: Math.sin(a * Math.PI) * 0.06 };
    case 'jubel': // Arm hoch, hüpfen
      return { arm: -1.2 * huelle + wackeln(16, 0.2) * huelle, hops: still ? 0 : -Math.abs(Math.sin(t * 11)) * 2.2 * huelle, kopf: -0.08 * huelle };
    case 'kratzen': // Hand an die Mütze, Kopf schief
      return { arm: -1.79 * huelle + wackeln(24, 0.12) * huelle, hops: 0, kopf: 0.14 * huelle };
    case 'heiss': // Hand ausschütteln
      return { arm: -0.5 * huelle + wackeln(30, 0.35) * huelle, hops: 0, kopf: 0 };
    default:
      return { arm: 0, hops: 0, kopf: 0 };
  }
}

function zielRentiere() {
  return Math.min(faktor(), GESPANN.length);
}

/** Ein Bein aus Ober- und Unterschenkel, Winkel von senkrecht unten aus (positiv = nach vorn). */
function bein(hx, hy, oben, unten) {
  const kx = hx + Math.sin(oben) * 6;
  const ky = hy + Math.cos(oben) * 6;
  ctx.moveTo(hx, hy);
  ctx.lineTo(kx, ky);
  ctx.lineTo(kx + Math.sin(unten) * 4.5, ky + Math.cos(unten) * 4.5);
}

/** Ein Rentier im Galopp. lauf: Phase 0…1 des Galoppsprungs, null = stehende Flugpose. */
function zeichneRentier(farbe, lauf, gold) {
  let hopsen = 0;
  ctx.strokeStyle = farbe;
  ctx.lineWidth = 2.6;
  if (lauf === null) {
    ctx.stroke(P.beine);
  } else {
    const w = lauf * Math.PI * 2;
    hopsen = Math.sin(w) * 0.9;
    ctx.beginPath();
    // [Hüfte x, vorn?, Versatz im Galopp]
    for (const [hx, vorn, versatz] of [[100, false, 0], [104, false, 0.5], [108, true, 2.4], [113, true, 2.9]]) {
      const a = Math.sin(w + versatz);
      const oben = (vorn ? 0.45 : -0.45) + a * 0.6;
      const knick = Math.max(0, Math.sin(w + versatz + 0.9)) * 0.9;
      bein(hx, 31 + hopsen * 0.5, oben, vorn ? oben - knick : oben + knick);
    }
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(0, hopsen);
  ctx.fillStyle = farbe;
  rundesRechteck(94, 22, 25, 10, 5);
  ctx.fill();
  // Kopf nickt im Galopp leicht mit
  ctx.translate(117, 27);
  ctx.rotate(lauf === null ? 0 : Math.sin(lauf * Math.PI * 2 + 1) * 0.06);
  ctx.translate(-117, -27);
  ctx.fill(P.hals);
  ctx.beginPath();
  ctx.ellipse(121, 12, 4.8, 3.6, -0.2, 0, Math.PI * 2);
  ctx.fill();
  kreis(125.6, 13.6, 2.5, farbe);
  if (B.nacht) leuchtnase(127.8, 13, lauf);
  else kreis(127.8, 13, 1.1, F.tanne);
  kreis(121.5, 10.8, 0.85, F.tanne);
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 1.3;
  ctx.stroke(P.geweih);
  ctx.restore();
  kreis(93.5, 23.5 + hopsen, 2.2, F.schnee);
  ctx.fillStyle = gold ? F.senf : F.rot;
  ctx.fillRect(110, 21.5 + hopsen, 3, 11);
}

/** Nachts leuchten die Rentiernasen rot und weisen den Weg; sie pulsieren sanft. */
function leuchtnase(x, y, lauf) {
  const puls = lauf === null ? 1 : 0.85 + 0.15 * Math.sin(deko * 3.2);
  const schein = ctx.createRadialGradient(x, y, 0, x, y, 12 * puls);
  schein.addColorStop(0, 'rgba(255, 96, 72, 0.75)');
  schein.addColorStop(0.35, 'rgba(255, 80, 60, 0.28)');
  schein.addColorStop(1, 'rgba(255, 80, 60, 0)');
  ctx.fillStyle = schein;
  ctx.beginPath();
  ctx.arc(x, y, 12 * puls, 0, Math.PI * 2);
  ctx.fill();
  kreis(x, y, 1.9, '#e8503c');
  kreis(x - 0.6, y - 0.6, 0.6, 'rgba(255, 255, 255, 0.85)');
}

/** Der Sack wächst mit den Geschenken darin und hängt fast leer schlaff herunter. */
function zeichneSack() {
  const f = Math.min(Math.max(anim.sack / SPIEL.sackMax, 0), 1);
  const sx = 0.7 + 0.55 * f;
  const sy = f <= 0.5 ? 0.35 + 1.3 * f : 1 + 0.8 * (f - 0.5);
  const oben = 30 - 22 * sy; // Oberkante des Sacks
  // Ist der Sack gut gefüllt, schauen oben Geschenke heraus.
  if (anim.sack >= 7) geschenkImSack(14, oben + 1.5, -0.25, [F.senf, F.rot]);
  if (anim.sack >= 13) geschenkImSack(22.5, oben + 0.5, 0.2, [F.tanne, F.senf]);
  ctx.save();
  ctx.translate(19, 30);
  ctx.scale(sx, sy);
  ctx.translate(-19, -30);
  ctx.fillStyle = F.holz;
  ctx.fill(P.sack);
  ctx.fillStyle = F.tanne;
  ctx.fillRect(16.5, 6.5, 7, 3);
  ctx.restore();
}

function geschenkImSack(x, y, drehung, [farbe, band]) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(drehung);
  ctx.fillStyle = farbe;
  ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
  ctx.fillStyle = band;
  ctx.fillRect(-0.7, -3.2, 1.4, 6.4);
  ctx.fillRect(-3.2, -0.7, 6.4, 1.4);
  ctx.restore();
}

// ---------- Schweif hinter dem Schlitten ----------
// Glitzer, der hinten am Schlitten entsteht und in der Luft stehen bleibt, während der Schlitten
// weiterfliegt. Je schneller der Schlitten, desto länger der Schweif. Nur Aussehen, kein Spieleinfluss.

const schweif = { teile: [], rest: 0, staerke: 0 };

function bewegeSchweif(dt, zeit) {
  if (bewegungAus() || z.phase === 'pause') return;
  const s = SCHLITTEN_MASS;
  const tempo = z.phase === 'flug' || z.phase === 'auslauf' ? z.tempo : SPIEL.tempoStart;
  // Entstehungspunkt: hinteres Ende der Kufe, mit derselben Neigung und Höhe wie der Schlitten
  const wippen = Math.sin(zeit * 2.2) * 0.7 + Math.sin(zeit * 0.9 + 1) * 0.35;
  const hx = (4 - SCHLITTEN_ABWURF.x) * s;
  const hy = (46 - SCHLITTEN_ABWURF.y) * s;
  const c = Math.cos(anim.neigung);
  const sn = Math.sin(anim.neigung);
  const ex = SPIEL.abwurfX + hx * c - hy * sn;
  const ey = SPIEL.abwurfY + wippen + hx * sn + hy * c;

  // Stärke 0…1: am Anfang (und auf der Startkarte) ein zarter Hauch, mit dem Tempo wird er kräftiger.
  // Neue Teilchen je Wegstrecke statt je Sekunde, sonst ballt sich der Glitzer bei langsamem Flug.
  const fliegt = z.phase === 'flug' || z.phase === 'auslauf';
  schweif.staerke = fliegt ? Math.min(Math.max((tempo - 18) / 28, 0.12), 1) : 0.12;
  const k = schweif.staerke;
  schweif.rest += dt * tempo * (0.25 + 0.6 * k);
  while (schweif.rest >= 1) {
    schweif.rest -= 1;
    const istStern = Math.random() < 0.08 + 0.17 * k;
    schweif.teile.push({
      x: ex + (Math.random() - 0.5) * 1.2,
      y: ey + (Math.random() - 0.5) * (0.6 + 1 * k),
      vy: 0.5 + Math.random() * 2.5, // sinkt langsam
      r: (istStern ? 0.55 + Math.random() * 0.35 : 0.18 + Math.random() * 0.3) * (0.7 + 0.3 * k),
      stern: istStern,
      hell: Math.random() < 0.5,
      t: 0,
      dauer: 0.5 + Math.random() * 0.5,
      phase: Math.random() * 6,
    });
  }
  for (const p of schweif.teile) {
    p.t += dt;
    p.x -= tempo * dt; // bleibt in der Luft stehen, der Schlitten fliegt davon
    p.y += p.vy * dt;
  }
  schweif.teile = schweif.teile.filter((p) => p.t < p.dauer && p.x > -2);
}

function zeichneSchweif(zeit) {
  const deckkraft = 0.35 + 0.6 * (schweif.staerke ?? 0);
  for (const p of schweif.teile) {
    const a = 1 - p.t / p.dauer;
    const funkeln = 0.65 + 0.35 * Math.sin(zeit * 14 + p.phase);
    const einblenden = Math.min(p.t / 0.12, 1); // direkt an der Kufe noch blass, damit es nicht „brennt“
    ctx.globalAlpha = a * funkeln * deckkraft * einblenden;
    const farbe = p.hell ? (B.nacht ? F.schnee : '#f1dca0') : B.nacht ? F.senf : '#e3bb5e';
    if (p.stern) stern(p.x, p.y, p.r * (0.6 + 0.4 * a), farbe);
    else kreis(p.x, p.y, p.r * (0.5 + 0.5 * a), farbe);
  }
  ctx.globalAlpha = 1;
}

function zeichneSchlitten(zeit, dt = 0) {
  const s = SCHLITTEN_MASS;
  const still = bewegungAus();
  // Der Schlitten schwebt: auf und ab, dabei neigt er sich leicht (Nase hoch beim Steigen),
  // lehnt sich in den Wind und federt beim Abwurf kurz nach. Gedreht wird um den Abwurfpunkt,
  // damit die Geschenke weiter genau dort herausfallen.
  const wippen = still ? 0 : Math.sin(zeit * 2.2) * 0.7 + Math.sin(zeit * 0.9 + 1) * 0.35;
  const seitWurf = deko - anim.wurf;
  const federn = still || seitWurf > 0.35 ? 0 : Math.sin((seitWurf / 0.35) * Math.PI) * 0.6;
  const windNeigung = B.wind && (z.phase === 'flug' || z.phase === 'auslauf') ? windBei(z.versatz) * 0.0012 : 0;
  const zielNeigung = still ? 0 : -Math.cos(zeit * 2.2) * 0.035 + Math.sin(zeit * 1.3) * 0.012 + windNeigung + federn * 0.03;
  anim.neigung += (zielNeigung - anim.neigung) * Math.min(dt * 6, 1);
  const neigung = anim.neigung;

  // Rentiere kommen dazu oder fliegen davon, der Sack füllt sich: sanft statt sprunghaft
  const ziel = zielRentiere();
  if (still) anim.rentiere = ziel;
  else if (anim.rentiere < ziel) anim.rentiere = Math.min(anim.rentiere + dt * 2.5, ziel);
  else anim.rentiere = Math.max(anim.rentiere - dt * 2, ziel);
  anim.sack = still ? z.sack : anim.sack + (z.sack - anim.sack) * Math.min(dt * 8, 1);
  // Galopp: schneller, je schneller der Schlitten fliegt
  if (z.phase !== 'pause') anim.lauf = (anim.lauf + dt * (0.9 + z.tempo / 22)) % 1;

  ctx.save();
  ctx.translate(SPIEL.abwurfX, SPIEL.abwurfY + wippen + federn);
  ctx.rotate(neigung);
  ctx.translate(-SCHLITTEN_ABWURF.x * s, -SCHLITTEN_ABWURF.y * s);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Rentiere: erst die hintere Reihe, dann die vordere; Zügel dazwischen
  const gold = faktor() >= SPIEL.faktorMax;
  const sichtbar = GESPANN.map((_, i) => (i === 0 ? 1 : Math.min(Math.max(anim.rentiere - i, 0), 1)));
  const reihenfolge = [1, 3, 0, 2];
  for (const i of reihenfolge) {
    const v = sichtbar[i];
    if (v <= 0) continue;
    const r = GESPANN[i];
    if (i === 2) {
      // Leine vom ersten zum vorderen Paar
      ctx.globalAlpha = v;
      ctx.strokeStyle = F.tanne;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(113, 26);
      ctx.quadraticCurveTo(122, 30, 111 + r.dx - (1 - v) * 14, 26 - (1 - v) * 10);
      ctx.stroke();
    }
    ctx.save();
    ctx.globalAlpha = v;
    // Neue Rentiere fliegen von hinten oben heran, gehende fliegen dorthin davon
    ctx.translate(r.dx - (1 - v) * 14, r.dy - (1 - v) * 10);
    // Jedes Tier springt etwas versetzt
    zeichneRentier(r.farbe, still ? null : (anim.lauf + i * 0.17) % 1, gold);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Haltung des Weihnachtsmanns: Der Arm dreht sich um die Schulter, die Hand hält die Zügel
  const haltung = gestenHaltung(still);
  const SCHULTER = { x: 44, y: 17 };
  const cw = Math.cos(haltung.arm);
  const sw = Math.sin(haltung.arm);
  const handX = SCHULTER.x + (58 - SCHULTER.x) * cw - (23 - SCHULTER.y) * sw;
  const handY = SCHULTER.y + (58 - SCHULTER.x) * sw + (23 - SCHULTER.y) * cw + haltung.hops;

  // Zügel (hängen locker durch, wenn die Hand oben ist)
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.quadraticCurveTo(85, 30 + Math.max(0, 23 - handY) * 0.5, 111, 26);
  ctx.stroke();

  // Sack und Weihnachtsmann
  zeichneSack();
  ctx.save();
  ctx.translate(0, haltung.hops);
  ctx.fillStyle = F.rot;
  ctx.fill(P.koerper);
  const armZeichnen = () => {
    ctx.save();
    ctx.translate(SCHULTER.x, SCHULTER.y);
    ctx.rotate(haltung.arm);
    ctx.translate(-SCHULTER.x, -SCHULTER.y);
    ctx.fillStyle = F.rot;
    ctx.fill(P.arm);
    ctx.restore();
    kreis(handX, handY - haltung.hops, 2.6, F.tanne);
  };
  // Erhobener Arm liegt vor dem Kopf, sonst dahinter
  const armVorn = haltung.arm < -0.8;
  if (!armVorn) armZeichnen();
  ctx.save();
  // Kopf mit Mütze neigt sich je nach Geste
  ctx.translate(41, 11);
  ctx.rotate(haltung.kopf);
  ctx.translate(-41, -11);
  kreis(41, 6, 6, F.haut);
  ctx.fillStyle = F.schnee;
  ctx.strokeStyle = F.frostDunkel;
  ctx.lineWidth = 0.8;
  ctx.fill(P.bart);
  ctx.stroke(P.bart);
  kreis(42.6, 4.8, 0.9, F.tanne);
  kreis(45.6, 4.8, 0.9, F.tanne);
  ctx.fillStyle = F.rot;
  ctx.fill(P.muetze);
  rundesRechteck(33.5, -0.2, 15.5, 3.4, 1.7);
  ctx.fillStyle = F.schnee;
  ctx.fill();
  ctx.stroke();
  kreis(29, -4.5, 2.6, F.schnee);
  ctx.beginPath();
  ctx.arc(29, -4.5, 2.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (armVorn) armZeichnen();
  ctx.restore();

  // Schlitten
  ctx.fillStyle = F.rot;
  ctx.fill(P.wanne);
  ctx.fillStyle = F.senf;
  ctx.fill(P.streifen);
  ctx.strokeStyle = F.holz;
  ctx.lineWidth = 3;
  ctx.stroke(P.streben);
  ctx.lineWidth = 3.2;
  ctx.stroke(P.kufe);
  ctx.restore();
}

function zeichneGeschenk(x, y, farbe, groesse = 1, drehung = 0) {
  const g = G_HALB * groesse;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(drehung);
  ctx.fillStyle = farbe[0];
  ctx.fillRect(-g, -g, g * 2, g * 2);
  ctx.fillStyle = farbe[1];
  ctx.fillRect(-g * 0.2, -g, g * 0.4, g * 2);
  ctx.fillRect(-g, -g * 0.2, g * 2, g * 0.4);
  ctx.strokeStyle = farbe[1];
  ctx.lineWidth = 0.35 * groesse;
  ctx.beginPath();
  ctx.moveTo(0, -g);
  ctx.bezierCurveTo(-g * 0.9, -g * 2, -g * 1.1, -g * 1.1, 0, -g);
  ctx.bezierCurveTo(g * 1.1, -g * 1.1, g * 0.9, -g * 2, 0, -g);
  ctx.stroke();
  ctx.restore();
}

const STAPEL_KISTE = G_HALB * 0.7; // halbe Größe eines Päckchens im Stapel

/** Reihen eines Stapels von unten nach oben, z. B. 5 → [3, 2], 8 → [4, 3, 1]. */
function stapelReihen(anzahl) {
  let unten = 1;
  while ((unten * (unten + 1)) / 2 < anzahl) unten += 1;
  const reihen = [];
  for (let breite = unten, rest = anzahl; rest > 0; breite -= 1) {
    reihen.push(Math.min(breite, rest));
    rest -= breite;
  }
  return reihen;
}

/** Geschenkestapel als kleine Pyramide. y = Unterkante. */
function zeichneStapel(x, y, anzahl, groesse = 1) {
  const k = STAPEL_KISTE * groesse;
  let nr = 0;
  stapelReihen(anzahl).forEach((breite, reihe) => {
    for (let i = 0; i < breite; i++) {
      const gx = x + (i - (breite - 1) / 2) * k * 2.1;
      const gy = y - k - reihe * k * 2.05;
      zeichneGeschenk(gx, gy, GESCHENKFARBEN[nr++ % GESCHENKFARBEN.length], 0.7 * groesse);
    }
  });
}

function zeichneTanne(x, hoehe) {
  ctx.fillStyle = F.holz;
  ctx.fillRect(x - 0.8, BODEN - 2, 1.6, 2);
  ctx.fillStyle = F.tanne;
  const b = hoehe * 0.42;
  ctx.beginPath();
  ctx.moveTo(x - b, BODEN - 2);
  ctx.lineTo(x + b, BODEN - 2);
  ctx.lineTo(x, BODEN - 2 - hoehe * 0.62);
  ctx.closePath();
  ctx.moveTo(x - b * 0.75, BODEN - 2 - hoehe * 0.38);
  ctx.lineTo(x + b * 0.75, BODEN - 2 - hoehe * 0.38);
  ctx.lineTo(x, BODEN - hoehe);
  ctx.closePath();
  ctx.fill();
}

function zeichneHaus(h, zeit) {
  const x = h.x - z.versatz;
  if (x > masse.sicht + 20 || h.ende - z.versatz < -20) return;
  if (h.luecke) zeichneLuecke(h.luecke, x, zeit);
  if (x > masse.sicht + 10 || x + h.w < -10) return;
  if (h.wichtel) zeichneWichtel(h, x);
  if (h.turm) {
    if (x > masse.sicht + 2 || x + h.w < -2) return;
    zeichneTurm(h, x, zeit);
    return;
  }
  if (x > masse.sicht + 2 || x + h.w < -2) return;

  const b = SPIEL.schornsteinBreite;
  const cx = x + h.chX;

  // Wand
  ctx.fillStyle = h.farbe;
  ctx.fillRect(x, h.wandOben, h.w, BODEN - h.wandOben);

  // Dach, oben mit einer schmalen Schneekante (nur innerhalb des Dachs)
  const dach = new Path2D();
  dach.moveTo(x - UEBERSTAND, h.wandOben);
  dach.lineTo(x + h.w / 2, h.wandOben - h.dach);
  dach.lineTo(x + h.w + UEBERSTAND, h.wandOben);
  dach.closePath();
  ctx.fillStyle = h.farbe === F.tanne ? F.rot : F.tanne;
  ctx.fill(dach);
  ctx.save();
  ctx.clip(dach);
  ctx.beginPath();
  ctx.moveTo(x - UEBERSTAND, h.wandOben);
  ctx.lineTo(x + h.w / 2, h.wandOben - h.dach);
  ctx.lineTo(x + h.w + UEBERSTAND, h.wandOben);
  ctx.strokeStyle = F.schnee;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // Schornstein: sitzt auf dem Dach, unten der Dachschräge folgend
  const links = cx - b / 2;
  // Beim Treffer hüpft der Schornstein kurz (nur fürs Auge, die Trefferhöhe bleibt gleich)
  const seitTreffer = h.beliefertZeit != null && !h.feuer ? z.zeit - h.beliefertZeit : 9;
  const hopp = seitTreffer < 0.35 && !bewegungAus() ? -Math.sin((seitTreffer / 0.35) * Math.PI) * 1.3 : 0;
  const oben = h.chTop + hopp;
  const rechts = cx + b / 2;
  ctx.fillStyle = h.farbe === F.holz ? F.rot : F.holz;
  ctx.beginPath();
  ctx.moveTo(links, oben + 1);
  ctx.lineTo(rechts, oben + 1);
  ctx.lineTo(rechts, dachHoehe(h, rechts - x) + 0.6);
  ctx.lineTo(links, dachHoehe(h, links - x) + 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = h.beliefert ? F.senf : F.tanne;
  ctx.fillRect(links - 0.6, oben, b + 1.2, 1.5);

  // Fenster und Tür
  const fensterFarbe = h.farbe === F.senf ? F.schnee : F.senf;
  ctx.fillStyle = fensterFarbe;
  for (const f of h.fenster) ctx.fillRect(x + f.x, f.y, 3.2, 3.2);
  if (!B.nacht) zeichneFensterInhalt(h, x);
  // Nach einem Treffer gehen im Haus kurz alle Lichter an
  if (seitTreffer < 0.9) {
    ctx.fillStyle = `rgba(255, 226, 140, ${0.75 * (1 - seitTreffer / 0.9)})`;
    for (const f of h.fenster) ctx.fillRect(x + f.x - 0.5, f.y - 0.5, 4.2, 4.2);
  }
  ctx.fillStyle = h.farbe === F.holz ? F.tanne : F.holz;
  rundesRechteck(x + h.tuer.x, BODEN - 6.5, 4, 6.5, 0.8);
  ctx.fill();
  if (h.kranz) {
    // Adventskranz an der Tür
    const kx = x + h.tuer.x + 2;
    ctx.strokeStyle = F.tanne === h.farbe || h.farbe === F.holz ? '#3d6b55' : F.tanne;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.arc(kx, BODEN - 4.4, 1, 0, Math.PI * 2);
    ctx.stroke();
    kreis(kx, BODEN - 3.3, 0.35, F.rot);
  }
}

/** Baum im Fenster und – nach der Zustellung – ein winkendes Kind. */
function zeichneFensterInhalt(h, x) {
  if (h.baumFenster != null) {
    const f = h.fenster[h.baumFenster];
    ctx.fillStyle = F.tanne;
    ctx.beginPath();
    ctx.moveTo(x + f.x + 0.7, f.y + 2.9);
    ctx.lineTo(x + f.x + 2.5, f.y + 2.9);
    ctx.lineTo(x + f.x + 1.6, f.y + 0.6);
    ctx.closePath();
    ctx.fill();
    kreis(x + f.x + 1.6, f.y + 0.55, 0.3, F.rot);
  }
  if (h.kindFenster == null || h.beliefertZeit == null || h.feuer) return;
  const t = z.zeit - h.beliefertZeit;
  if (t < 0.25) return;
  const f = h.fenster[h.kindFenster];
  const still = bewegungAus();
  const hoch = still ? 1 : Math.min((t - 0.25) / 0.3, 1); // taucht von unten auf
  const fx = x + f.x;
  ctx.save();
  ctx.beginPath();
  ctx.rect(fx, f.y, 3.2, 3.2);
  ctx.clip();
  const ky = f.y + 1.5 + (1 - hoch) * 2.5;
  ctx.fillStyle = F.rot;
  ctx.fillRect(fx + 0.8, ky + 0.9, 1.6, 1.4);
  kreis(fx + 1.6, ky + 0.3, 0.7, F.haut);
  ctx.fillStyle = F.tanne;
  ctx.beginPath();
  ctx.moveTo(fx + 0.9, ky - 0.1);
  ctx.lineTo(fx + 2.3, ky - 0.1);
  ctx.lineTo(fx + 1.4, ky - 1.2);
  ctx.closePath();
  ctx.fill();
  // winkende Hand
  const winken = !still && t < 3 ? Math.sin(t * 13) * 0.35 : 0;
  kreis(fx + 2.65, ky - 0.1 + winken, 0.32, F.haut);
  ctx.restore();
}

/** Wichtel guckt hinter der Hauswand hervor, winkt nach einem Treffer, duckt sich nach einem Fehlwurf weg. */
function zeichneWichtel(h, x) {
  const still = bewegungAus();
  const seite = h.wichtel.seite;
  const kante = seite > 0 ? x + h.w : x;
  // Je weiter das Haus im Bild ist, desto weiter guckt er heraus
  let raus = still ? 1 : Math.max(0, Math.min((masse.sicht - x - 6) / 14, 1));
  if (h.verfehltZeit != null && !h.beliefert) raus *= Math.max(0, 1 - (z.zeit - h.verfehltZeit) / 0.25);
  if (raus <= 0) return;
  const t = h.beliefertZeit != null ? z.zeit - h.beliefertZeit : null;
  const huepfen = t != null && t < 1.2 && !still ? Math.abs(Math.sin(t * 9)) * 1 : 0;
  const wx = kante - seite * 2.4 + seite * raus * 4.2;
  const boden = BODEN - huepfen;
  ctx.save();
  ctx.translate(wx, boden);
  ctx.rotate(seite * 0.12 * raus);
  // Körper
  ctx.fillStyle = F.tanne;
  ctx.beginPath();
  ctx.moveTo(-1.5, 0);
  ctx.lineTo(1.5, 0);
  ctx.lineTo(1, -3.6);
  ctx.lineTo(-1, -3.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = F.senf;
  ctx.fillRect(-1.25, -1.9, 2.5, 0.5);
  // Kopf mit Ohren
  kreis(0, -4.7, 1.25, F.haut);
  kreis(-1.3, -4.8, 0.4, F.haut);
  kreis(1.3, -4.8, 0.4, F.haut);
  kreis(-0.45 + seite * 0.25, -4.75, 0.18, F.tanne);
  kreis(0.45 + seite * 0.25, -4.75, 0.18, F.tanne);
  // Mütze, Spitze nach außen geknickt
  ctx.fillStyle = F.tanne;
  ctx.beginPath();
  ctx.moveTo(-1.35, -5.4);
  ctx.lineTo(1.35, -5.4);
  ctx.quadraticCurveTo(seite * 0.6, -8, seite * 2.2, -7.6);
  ctx.closePath();
  ctx.fill();
  kreis(seite * 2.3, -7.6, 0.5, F.rot);
  // Arm: winkt nach dem Treffer
  if (t != null && !h.feuer) {
    const winkel = still || t > 3 ? -2.2 : -2.2 + Math.sin(t * 12) * 0.5;
    const ax = seite * 0.9;
    const hx = ax + Math.cos(winkel) * 2.2 * seite * -1;
    const hy = -3 + Math.sin(winkel) * 2.2;
    ctx.strokeStyle = F.tanne;
    ctx.lineWidth = 0.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, -3);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    kreis(hx, hy, 0.38, F.haut);
  }
  ctx.restore();
}

/** Was in der Lücke zwischen zwei Häusern steht. */
function zeichneLuecke(l, x, zeit) {
  const mx = x + l.x;
  const still = bewegungAus();
  if (l.art === 'tannen') {
    if (l.zweite) {
      zeichneTanne(mx - 3.5, l.hoehe);
      zeichneTanne(mx + 3.5, l.zweite);
    } else zeichneTanne(mx, l.hoehe);
  } else if (l.art === 'schneemann') {
    zeichneSchneemann(mx);
  } else if (l.art === 'schneeball') {
    const a = mx - l.breite / 2;
    const b = mx + l.breite / 2;
    zeichneKind(a, F.rot, 1, still ? 0 : Math.sin(zeit * 4 + l.phase) * 0.15);
    zeichneKind(b, F.tanne, -1, still ? 0 : Math.sin(zeit * 4 + l.phase + 2) * 0.15);
    if (!still) {
      // Schneeball fliegt abwechselnd hin und her
      const takt = (zeit * 0.7 + l.phase) % 2;
      const hin = takt < 1;
      const anteil = takt % 1;
      const sx = hin ? a + 1 + (b - a - 2) * anteil : b - 1 - (b - a - 2) * anteil;
      const sy = BODEN - 4.2 - Math.sin(anteil * Math.PI) * 3.5;
      kreis(sx, sy, 0.55, F.schnee);
      ctx.strokeStyle = F.frostDunkel;
      ctx.lineWidth = 0.15;
      ctx.beginPath();
      ctx.arc(sx, sy, 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (l.art === 'rodeln') {
    // kleiner Hügel, ein Kind saust auf dem Schlitten hinunter
    const a = mx - l.breite / 2;
    const hoehe = 3.6;
    ctx.fillStyle = F.schnee;
    ctx.strokeStyle = F.frostDunkel;
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(a, BODEN);
    ctx.quadraticCurveTo(a + l.breite * 0.25, BODEN - hoehe * 2, a + l.breite * 0.45, BODEN - hoehe);
    ctx.quadraticCurveTo(a + l.breite * 0.7, BODEN - 0.2, a + l.breite, BODEN);
    ctx.fill();
    ctx.stroke();
    const anteil = still ? 0.35 : ((zeit * 0.4 + l.phase) % 1);
    const px = a + l.breite * (0.3 + anteil * 0.65);
    const py = BODEN - hoehe * Math.max(0, 1 - anteil * 1.3) - 0.3;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(0.25 * (1 - anteil));
    ctx.strokeStyle = F.holz;
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(-1.6, 0);
    ctx.lineTo(1.4, 0);
    ctx.quadraticCurveTo(2, 0, 1.9, -0.6);
    ctx.stroke();
    ctx.fillStyle = F.rot;
    ctx.fillRect(-1, -2.2, 1.8, 1.8);
    kreis(0, -2.9, 0.75, F.haut);
    ctx.fillStyle = F.tanne;
    ctx.fillRect(-0.8, -3.7, 1.6, 0.6);
    ctx.restore();
  }
}

function zeichneSchneemann(x) {
  ctx.fillStyle = F.schnee;
  ctx.strokeStyle = F.frostDunkel;
  ctx.lineWidth = 0.25;
  for (const [y, r] of [[BODEN - 2, 2], [BODEN - 4.9, 1.5], [BODEN - 7.2, 1.1]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  // Zylinder
  ctx.fillStyle = F.tanne;
  ctx.fillRect(x - 1.5, BODEN - 8.3, 3, 0.45);
  ctx.fillRect(x - 0.95, BODEN - 10.3, 1.9, 2.1);
  ctx.fillStyle = F.rot;
  ctx.fillRect(x - 0.95, BODEN - 8.75, 1.9, 0.4);
  // Gesicht, Nase, Schal, Arme
  kreis(x - 0.4, BODEN - 7.4, 0.16, F.tanne);
  kreis(x + 0.4, BODEN - 7.4, 0.16, F.tanne);
  ctx.fillStyle = F.senf;
  ctx.beginPath();
  ctx.moveTo(x, BODEN - 7.1);
  ctx.lineTo(x + 1.4, BODEN - 6.9);
  ctx.lineTo(x, BODEN - 6.7);
  ctx.fill();
  ctx.fillStyle = F.rot;
  ctx.fillRect(x - 1.1, BODEN - 6.3, 2.2, 0.55);
  ctx.strokeStyle = F.holz;
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  ctx.moveTo(x - 1.4, BODEN - 5);
  ctx.lineTo(x - 3, BODEN - 6.2);
  ctx.moveTo(x + 1.4, BODEN - 5);
  ctx.lineTo(x + 3, BODEN - 6.3);
  ctx.stroke();
}

/** Kind (für die Schneeballschlacht), blickt in Richtung „seite“. */
function zeichneKind(x, farbe, seite, wippen) {
  ctx.save();
  ctx.translate(x, BODEN);
  ctx.rotate(wippen * seite);
  ctx.fillStyle = farbe;
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(1, 0);
  ctx.lineTo(0.7, -2.8);
  ctx.lineTo(-0.7, -2.8);
  ctx.closePath();
  ctx.fill();
  kreis(0, -3.6, 0.85, F.haut);
  ctx.fillStyle = farbe === F.rot ? F.tanne : F.rot;
  ctx.beginPath();
  ctx.arc(0, -3.9, 0.9, Math.PI, 0);
  ctx.fill();
  kreis(0, -4.85, 0.3, F.schnee);
  // Wurfarm
  ctx.strokeStyle = farbe;
  ctx.lineWidth = 0.45;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.4 * seite, -2.4);
  ctx.lineTo(1.5 * seite, -3.2 - wippen * 6);
  ctx.stroke();
  ctx.restore();
}

/** Ortsschild in Gelb, wie an der Straße. */
function zeichneSchild(b) {
  const x = b.x - z.versatz;
  if (x < -20 || x > masse.sicht + 20) return;
  const breite = textBreite(b.name, 2.2) + 2.4;
  const oben = BODEN - 11;
  ctx.fillStyle = B.nacht ? '#9aa5a1' : F.frostDunkel;
  ctx.fillRect(x - breite / 2 + 1, oben + 3, 0.45, BODEN - oben - 3);
  ctx.fillRect(x + breite / 2 - 1.45, oben + 3, 0.45, BODEN - oben - 3);
  ctx.fillStyle = F.senf;
  rundesRechteck(x - breite / 2, oben, breite, 3.6, 0.4);
  ctx.fill();
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 0.25;
  rundesRechteck(x - breite / 2 + 0.35, oben + 0.35, breite - 0.7, 2.9, 0.25);
  ctx.stroke();
  schreibe(b.name, x, oben + 1.9, 2.2, F.tanne, 'middle');
}

/** Zugefrorener See mit zwei Schlittschuhläufern (Verschnaufpause). */
function zeichneSee(b, zeit) {
  const x = b.x - z.versatz;
  if (x > masse.sicht + 5 || x + b.w < -5) return;
  ctx.fillStyle = '#eef4f7';
  ctx.strokeStyle = F.frostDunkel;
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  ctx.ellipse(x + b.w / 2, BODEN - 0.2, b.w / 2, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const still = bewegungAus();
  [[0.32, F.rot, 0], [0.62, F.tanne, 2]].forEach(([anteil, farbe, phase]) => {
    const sx = x + b.w * (anteil + (still ? 0 : Math.sin(zeit * 0.6 + phase) * 0.12));
    const richtung = still ? 1 : Math.sign(Math.cos(zeit * 0.6 + phase)) || 1;
    ctx.save();
    ctx.translate(sx, BODEN - 0.6);
    ctx.rotate(0.15 * richtung);
    ctx.fillStyle = farbe;
    ctx.beginPath();
    ctx.moveTo(-0.9, -0.6);
    ctx.lineTo(0.9, -0.6);
    ctx.lineTo(0.6, -3.4);
    ctx.lineTo(-0.6, -3.4);
    ctx.closePath();
    ctx.fill();
    kreis(0, -4.2, 0.8, F.haut);
    ctx.fillStyle = F.senf;
    ctx.fillRect(-0.9, -3.6, 1.8, 0.45); // Schal
    ctx.strokeStyle = F.tanne;
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(-1.2, 0);
    ctx.lineTo(1.2, 0);
    ctx.stroke();
    ctx.restore();
  });
}

/** Lichterkette knapp unter der Dachkante, leicht funkelnd. */
function zeichneLichter(h, x, zeit) {
  const still = bewegungAus();
  const farben = [F.rot, F.senf, F.schnee];
  const b = SPIEL.schornsteinBreite;
  const punkte = [
    [x - UEBERSTAND + 0.8, h.wandOben + 0.9],
    [x + h.w / 2, h.wandOben - h.dach + 1.9],
    [x + h.w + UEBERSTAND - 0.8, h.wandOben + 0.9],
  ];
  let i = 0;
  for (let teil = 0; teil < 2; teil++) {
    const [ax, ay] = punkte[teil];
    const [bx, by] = punkte[teil + 1];
    const laenge = Math.hypot(bx - ax, by - ay);
    const anzahl = Math.max(2, Math.floor(laenge / 1.7));
    for (let k = teil === 0 ? 0 : 1; k <= anzahl; k++) {
      const px = ax + ((bx - ax) * k) / anzahl;
      const py = ay + ((by - ay) * k) / anzahl;
      i += 1;
      if (Math.abs(px - (x + h.chX)) < b / 2 + 0.5 && py > h.chTop) continue; // nicht über den Schornstein
      const hell = still ? 1 : 0.55 + 0.45 * Math.sin(zeit * 3 + i * 1.7 + h.phase);
      if (B.nacht) {
        ctx.globalAlpha = 0.25 * hell;
        kreis(px, py, 1, farben[i % 3]);
      }
      ctx.globalAlpha = B.nacht ? hell : 0.6 + 0.4 * hell;
      kreis(px, py, 0.42, farben[i % 3]);
    }
  }
  ctx.globalAlpha = 1;
}

// ---------- Sonderziele zeichnen ----------

const F_STEIN = '#aab6bc';
const F_STEIN_DUNKEL = '#8d9aa1';

function zeichneTurm(h, x, zeit) {
  const cx = x + h.chX;
  // Turm
  ctx.fillStyle = F_STEIN;
  ctx.fillRect(x, h.wandOben, h.w, BODEN - h.wandOben);
  ctx.fillStyle = F_STEIN_DUNKEL;
  for (let y = h.wandOben + 4; y < BODEN - 2; y += 5) ctx.fillRect(x, y, h.w, 0.35); // Steinlagen
  // Uhr
  kreis(cx, h.wandOben + 7, 2.6, F.schnee);
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.arc(cx, h.wandOben + 7, 2.6, 0, Math.PI * 2);
  ctx.moveTo(cx, h.wandOben + 7);
  ctx.lineTo(cx, h.wandOben + 5.2);
  ctx.moveTo(cx, h.wandOben + 7);
  ctx.lineTo(cx + 1.3, h.wandOben + 7.6);
  ctx.stroke();
  // Spitzbogenfenster und Tür
  ctx.fillStyle = B.nacht ? F.senf : F.tanne;
  rundesRechteck(cx - 1.2, h.wandOben + 14, 2.4, 5, 1.2);
  ctx.fill();
  ctx.fillStyle = F.holz;
  rundesRechteck(x + h.tuer.x, BODEN - 7, 4, 7, 2);
  ctx.fill();
  // Dachkante mit Schnee
  ctx.fillStyle = F.tanne;
  ctx.fillRect(x - UEBERSTAND, h.wandOben - h.dach, h.w + 2 * UEBERSTAND, h.dach);
  ctx.fillStyle = F.schnee;
  ctx.fillRect(x - UEBERSTAND, h.wandOben - h.dach - 0.6, h.w + 2 * UEBERSTAND, 0.8);
  // Glockenstube (das Ziel): Pfeiler, Glocke, goldener Rand oben
  const b = SPIEL.schornsteinBreite;
  const oben = h.chTop;
  const unten = h.wandOben - h.dach;
  ctx.fillStyle = F_STEIN;
  ctx.fillRect(cx - b / 2, oben, 1.2, unten - oben);
  ctx.fillRect(cx + b / 2 - 1.2, oben, 1.2, unten - oben);
  ctx.fillStyle = 'rgba(36, 72, 58, 0.35)';
  ctx.fillRect(cx - b / 2 + 1.2, oben + 1.5, b - 2.4, unten - oben - 1.5);
  zeichneGlocke(h, x, zeit, false);
  ctx.fillStyle = h.beliefert ? F.senf : F.rot;
  ctx.fillRect(cx - b / 2 - 0.6, oben, b + 1.2, 1.5);
}

/** Goldene Glocke in der Glockenstube; nach dem Treffer schwingt sie. Nachts mit Schein. */
function zeichneGlocke(h, x, zeit, nachtschein) {
  const cx = x + h.chX;
  const y = h.chTop + 2;
  const seit = h.beliefertZeit != null ? z.zeit - h.beliefertZeit : 99;
  const schwingen = bewegungAus() ? 0 : seit < 3 ? Math.sin(seit * 9) * 0.5 * (1 - seit / 3) : Math.sin(zeit * 1.5 + h.phase) * 0.05;
  if (nachtschein) {
    const puls = 0.8 + 0.2 * Math.sin(zeit * 2.5);
    const schein = ctx.createRadialGradient(cx, y + 2, 0, cx, y + 2, 7 * puls);
    schein.addColorStop(0, 'rgba(240, 200, 110, 0.6)');
    schein.addColorStop(1, 'rgba(240, 200, 110, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath();
    ctx.arc(cx, y + 2, 7 * puls, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(cx, y);
  ctx.rotate(schwingen);
  ctx.fillStyle = F.senf;
  ctx.beginPath();
  ctx.moveTo(-0.6, 0.2);
  ctx.quadraticCurveTo(-1.4, 0.4, -1.5, 2.2);
  ctx.lineTo(-2, 3);
  ctx.lineTo(2, 3);
  ctx.lineTo(1.5, 2.2);
  ctx.quadraticCurveTo(1.4, 0.4, 0.6, 0.2);
  ctx.closePath();
  ctx.fill();
  kreis(0, 3.3, 0.5, F.holz);
  ctx.restore();
}

/** Polarlicht: grün-violette Bänder über den Himmel, solange es wirkt. */
function zeichnePolarlicht(zeit) {
  if (z.polarlicht <= 0) return;
  const staerke = Math.min(z.polarlicht / 0.6, 1, (SPIEL.polarlichtDauer - z.polarlicht) / 0.4 + 0.15);
  const still = bewegungAus();
  const t = still ? 0 : zeit;
  const breite = masse.sicht + 4;
  for (const [farbe, hoehe, tempo, alpha] of [['111, 211, 168', 18, 0.6, 0.38], ['155, 127, 209', 24, -0.45, 0.28], ['111, 211, 168', 30, 0.35, 0.2]]) {
    ctx.beginPath();
    for (let x = -2; x <= breite; x += 3) {
      const y = hoehe + Math.sin(x * 0.06 + t * tempo + hoehe) * 3 + Math.sin(x * 0.17 - t * tempo * 1.7) * 1.2;
      if (x === -2) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let x = breite; x >= -2; x -= 3) {
      const y = hoehe + 9 + Math.sin(x * 0.05 + t * tempo * 0.8 + hoehe) * 4;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const verlauf = ctx.createLinearGradient(0, hoehe - 3, 0, hoehe + 13);
    verlauf.addColorStop(0, `rgba(${farbe}, 0)`);
    verlauf.addColorStop(0.4, `rgba(${farbe}, ${alpha * staerke * (B.nacht ? 1.4 : 1)})`);
    verlauf.addColorStop(1, `rgba(${farbe}, 0)`);
    ctx.fillStyle = verlauf;
    ctx.fill();
  }
}

/** Wichtel-Ballon: bunte Hülle, Korb mit Wichtel. Getroffen platzt er in Konfetti. */
function zeichneBallons(zeit) {
  for (const bl of z.ballons) {
    const x = bl.wx - z.versatz;
    if (x < -8 || x > masse.sicht + 8) continue;
    const y = ballonY(bl);
    if (bl.getroffen) continue;
    // Seile und Korb
    ctx.strokeStyle = F.holz;
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.moveTo(x - 2.2, y + 2);
    ctx.lineTo(x - 1.1, y + 5);
    ctx.moveTo(x + 2.2, y + 2);
    ctx.lineTo(x + 1.1, y + 5);
    ctx.stroke();
    zeichneMiniWichtel(x, y + 4.4, 0);
    ctx.fillStyle = F.holz;
    ctx.fillRect(x - 1.4, y + 5, 2.8, 1.8);
    // Hülle mit Streifen
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 1, 3.4, 3.9, 0, 0, Math.PI * 2);
    ctx.clip();
    const streifen = [F.rot, F.senf, F.tanne, F.senf, F.rot];
    streifen.forEach((farbe, i) => {
      ctx.fillStyle = farbe;
      ctx.fillRect(x - 3.4 + i * 1.36, y - 5, 1.37, 8);
    });
    ctx.restore();
    // Glanzpunkt
    ctx.globalAlpha = 0.5;
    kreis(x - 1.4, y - 2.6, 0.7, F.schnee);
    ctx.globalAlpha = 1;
    if (B.nacht) {
      ctx.globalAlpha = 0.25 + 0.1 * Math.sin(zeit * 3);
      kreis(x, y - 1, 4.6, F.senf);
      ctx.globalAlpha = 1;
    }
  }
}

/** Kleiner Wichtel mit grüner Zipfelmütze (für Ballon und Sprung). */
function zeichneMiniWichtel(x, y, drehung) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(drehung);
  ctx.fillStyle = F.rot;
  ctx.fillRect(-0.7, -0.2, 1.4, 1.3);
  kreis(0, -0.8, 0.65, F.haut);
  ctx.fillStyle = F.tanne;
  ctx.beginPath();
  ctx.moveTo(-0.75, -1.1);
  ctx.lineTo(0.75, -1.1);
  ctx.lineTo(0.9, -2.8);
  ctx.closePath();
  ctx.fill();
  kreis(0.9, -2.8, 0.3, F.schnee);
  ctx.restore();
}

function zeichneWunschsterne(zeit) {
  const still = bewegungAus();
  for (const st of z.wunschsterne) {
    if (st.gefangen) continue;
    const x = st.wx - z.versatz;
    if (x < -5 || x > masse.sicht + 5) continue;
    const y = wunschsternY(st);
    const puls = still ? 1 : 1 + 0.15 * Math.sin(zeit * 4 + st.phase);
    const schein = ctx.createRadialGradient(x, y, 0, x, y, 6 * puls);
    schein.addColorStop(0, B.nacht ? 'rgba(244, 222, 150, 0.6)' : 'rgba(217, 164, 65, 0.35)');
    schein.addColorStop(1, 'rgba(217, 164, 65, 0)');
    ctx.fillStyle = schein;
    ctx.beginPath();
    ctx.arc(x, y, 6 * puls, 0, Math.PI * 2);
    ctx.fill();
    stern(x, y, 3 * puls, F.senf);
    // kleine Funken drumherum
    for (let i = 0; i < 3; i++) {
      const w = (still ? 0 : zeit * 1.5) + (i * Math.PI * 2) / 3;
      stern(x + Math.cos(w) * 3.6, y + Math.sin(w) * 3.6, 0.6, F.senf);
    }
  }
}

/** Was auch nachts zu sehen ist: Fenster, Schornsteinrand, Stapel, Goldstern, Rauch. */
function zeichneMarken(h, zeit) {
  const x = h.x - z.versatz;
  if (x > masse.sicht + 2 || x + h.w < -2) return;
  const b = SPIEL.schornsteinBreite;
  const cx = x + h.chX;

  if (h.turm) {
    if (B.nacht) zeichneGlocke(h, x, zeit, true);
    return;
  }
  if (h.lichter) zeichneLichter(h, x, zeit);
  if (B.nacht) {
    ctx.fillStyle = F.senf;
    for (const f of h.fenster) ctx.fillRect(x + f.x, f.y, 3.2, 3.2);
    zeichneFensterInhalt(h, x);
    // nur ein schwacher Schimmer am Schornsteinrand
    ctx.globalAlpha = h.beliefert ? 0.9 : 0.35;
    ctx.fillStyle = h.beliefert ? F.senf : F.frost;
    ctx.fillRect(cx - b / 2 - 0.6, h.chTop, b + 1.2, 0.6);
    ctx.globalAlpha = 1;
  }

  // Kaminfeuer: rote Glut am Rand, Flämmchen und Rauch
  if (h.feuer) {
    ctx.fillStyle = F.rot;
    ctx.fillRect(cx - b / 2 - 0.6, h.chTop, b + 1.2, 1.5);
    const still = bewegungAus();
    for (let i = 0; i < 3; i++) {
      const anteil = still ? i / 3 + 0.15 : (zeit * 0.55 + h.phase + i / 3) % 1;
      ctx.globalAlpha = 0.8 * (1 - anteil);
      kreis(cx - anteil * 3 + Math.sin(anteil * 4 + i) * 0.8, h.chTop - 1.5 - anteil * 10, 1.2 + anteil * 1.8,
        B.nacht ? '#8d9a96' : F.frostDunkel);
    }
    ctx.globalAlpha = 1;
    if (!h.verbrannt) {
      ctx.fillStyle = F.senf;
      ctx.beginPath();
      ctx.moveTo(cx - 1.6, h.chTop);
      ctx.lineTo(cx - 0.6, h.chTop - 2.2);
      ctx.lineTo(cx + 0.2, h.chTop);
      ctx.moveTo(cx + 0.2, h.chTop);
      ctx.lineTo(cx + 1.2, h.chTop - 1.6);
      ctx.lineTo(cx + 1.9, h.chTop);
      ctx.fill();
    }
  }

  // Geschenkestapel auf dem Dach – wird mitgenommen, sobald der Schornstein getroffen ist
  if (h.stapel && !h.beliefert) zeichneStapel(x + h.stapel.x, h.stapel.y + 0.4, h.stapel.groesse);

  if (h.gold && !h.beliefert) {
    const wippen = bewegungAus() ? 0 : Math.sin(zeit * 3 + h.phase) * 0.5;
    stern(cx, h.chTop - 4.5 + wippen, 2.6, F.senf);
  }
  if (h.beliefert && !h.feuer) stern(cx, h.chTop - 3.2, 1.6, F.senf);
}

/**
 * Kinder-Modus: Fallinie unter dem Schlitten und ein Pfeil über dem nächsten Schornstein.
 * Der Pfeil leuchtet und hüpft, solange ein Wurf genau jetzt trifft.
 */
function zeichneZielhilfe(zeit) {
  const still = bewegungAus();
  // gestrichelte Linie: hier fällt das Geschenk herunter
  ctx.save();
  ctx.globalAlpha = B.nacht ? 0.35 : 0.22;
  ctx.strokeStyle = B.nacht ? F.frost : F.tanne;
  ctx.lineWidth = 0.4;
  ctx.setLineDash([1.2, 1.6]);
  ctx.beginPath();
  ctx.moveTo(SPIEL.abwurfX, SPIEL.abwurfY + 4);
  ctx.lineTo(SPIEL.abwurfX, BODEN);
  ctx.stroke();
  ctx.restore();

  const wx = z.versatz + SPIEL.abwurfX;
  const h = z.haeuser.find((k) => !k.beliefert && !k.versucht && !k.feuer && k.x + k.chX > wx);
  if (!h) return;
  // Wo der Schornstein sein muss, damit ein Geschenk, das jetzt fällt, genau hineinfällt
  const hoehe = h.chTop - (SPIEL.abwurfY + 1 + G_HALB);
  const vorlauf = z.tempo * Math.sqrt(Math.max(hoehe, 0) * 2 / SPIEL.schwerkraft);
  const abstand = h.x + h.chX - wx - vorlauf; // > 0: noch warten
  const fenster = SPIEL.schornsteinBreite / 2 + toleranz() * 0.6;
  if (abstand > 40) return;
  const jetzt = Math.abs(abstand) <= fenster;
  const cx = h.x + h.chX - z.versatz;
  const hopsen = still ? 0 : Math.abs(Math.sin(zeit * 9)) * (jetzt ? 1.6 : 0.4);
  const y = h.chTop - (h.gold ? 9 : 6) - hopsen;
  ctx.globalAlpha = jetzt ? 1 : 0.45;
  ctx.fillStyle = jetzt ? F.senf : B.nacht ? F.frost : F.tanne;
  ctx.beginPath();
  ctx.moveTo(cx - 2.2, y - 2.6);
  ctx.lineTo(cx + 2.2, y - 2.6);
  ctx.lineTo(cx, y);
  ctx.fill();
  ctx.fillRect(cx - 0.8, y - 5, 1.6, 2.6);
  if (jetzt) {
    // leuchtender Ring um die Schornsteinöffnung
    ctx.globalAlpha = 0.7 + (still ? 0 : Math.sin(zeit * 12) * 0.3);
    ctx.strokeStyle = F.senf;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(cx, h.chTop, SPIEL.schornsteinBreite * 0.85, 2.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    schreibe('Jetzt!', cx, y - 6.5, 3.4, B.nacht ? F.senf : F.rot, 'alphabetic');
  }
  ctx.globalAlpha = 1;
}

/** Fahnenmast unten links: Die Fahne zeigt Richtung und Stärke des Winds. */
function zeichneWind(zeit) {
  if (!B.wind) return;
  const anteil = windBei(z.versatz) / SPIEL.windStaerke; // −1 … 1 (halber Wind: höchstens ±0,5)
  const x = 11;
  const oben = BODEN - 17;
  // Mast mit Fuß
  ctx.fillStyle = B.nacht ? F.schnee : F.tanne;
  ctx.fillRect(x - 0.35, oben, 0.7, BODEN - oben);
  ctx.fillRect(x - 1.6, BODEN - 0.8, 3.2, 0.8);
  kreis(x, oben - 0.4, 0.7, F.senf);
  // Fahne: je stärker der Wind, desto länger und gerader; bei Flaute hängt sie schlaff herunter
  const staerke = Math.abs(anteil);
  const richtung = Math.sign(anteil) || 1;
  const laenge = (1.5 + staerke * 8) * richtung;
  const flattern = bewegungAus() ? 0 : Math.sin(zeit * (6 + staerke * 10)) * (0.3 + staerke * 0.5);
  const haengen = (1 - Math.min(staerke * 2.5, 1)) * 4; // schlaff bei wenig Wind
  ctx.fillStyle = F.rot;
  ctx.beginPath();
  ctx.moveTo(x, oben + 0.2);
  ctx.quadraticCurveTo(x + laenge * 0.5, oben + 0.6 + flattern + haengen * 0.4, x + laenge, oben + 1.6 + haengen);
  ctx.lineTo(x + laenge * 0.92, oben + 3.4 + haengen);
  ctx.quadraticCurveTo(x + laenge * 0.5, oben + 4.2 - flattern + haengen * 0.4, x, oben + 4.2);
  ctx.closePath();
  ctx.fill();
}

// Schneesturm: dichte Flocken vor den Häusern (nur Dekoration)
const sturmFlocken = Array.from({ length: 150 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.35 + Math.random() * 0.8,
  v: 0.25 + Math.random() * 0.35,
}));

function zeichneSturm(dt) {
  if (!B.sturm) return;
  // leichter Dunst über allem
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(0, masse.himmel, masse.sicht + 2, 102 - masse.himmel);
  const still = bewegungAus();
  sturmFlocken.forEach((f, i) => {
    if (!still) {
      f.x -= f.v * dt * 0.9;
      f.y += f.v * dt * 0.5;
      if (f.x < 0) f.x += 1;
      if (f.y > 1) f.y -= 1;
    }
    // abwechselnd weiß (vor den Häusern) und frostgrau (vor dem hellen Himmel)
    kreis(f.x * masse.sicht, masse.himmel + f.y * (100 - masse.himmel), f.r, i % 2 ? F.schnee : F.frostDunkel);
  });
}

function zeichneMond() {
  const x = masse.sicht * 0.82;
  const y = Math.max(masse.himmel + 9, 6);
  kreis(x, y, 4, '#f4ecd2');
  kreis(x + 1.8, y - 1, 3.6, '#43524d');
}

function zeichneHuegel() {
  const p = z.versatz * 0.3;
  ctx.fillStyle = F.frost;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(0, BODEN);
  for (let x = 0; x <= masse.sicht + 2; x += 2) {
    const wx = x + p;
    ctx.lineTo(x, 80 - 5 * Math.sin(wx * 0.045) - 3 * Math.sin(wx * 0.11 + 1));
  }
  ctx.lineTo(masse.sicht + 2, BODEN);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = F.frost;
  ctx.fillRect(0, BODEN, masse.sicht + 2, 10);
}

// Sterne am Himmel (fest) und Schneeflocken (nur Dekoration, kein Einfluss aufs Spiel)
const STERNE = [
  [0.08, 0.1, 1.1], [0.3, 0.32, 0.8], [0.55, 0.06, 1.0], [0.7, 0.4, 0.7], [0.88, 0.18, 1.2], [0.96, 0.5, 0.8],
];
const flocken = Array.from({ length: 36 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.3 + Math.random() * 0.5,
  v: 0.03 + Math.random() * 0.04,
  p: Math.random() * 6,
}));

function zeichneHimmel(zeit) {
  const oben = masse.himmel;
  const hoehe = 60 - oben;
  for (const [fx, fy, r] of STERNE) stern(fx * masse.sicht, oben + 4 + fy * hoehe, r, F.senf);
  if (bewegungAus()) return;
  ctx.fillStyle = F.frostDunkel;
  for (const f of flocken) {
    const x = ((f.x * masse.sicht + Math.sin(zeit * 0.6 + f.p) * 1.5) % masse.sicht + masse.sicht) % masse.sicht;
    const y = oben + f.y * (100 - oben);
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bewegeFlocken(dt) {
  if (bewegungAus()) return;
  const drift = windBei(z.versatz) / SPIEL.windStaerke;
  for (const f of flocken) {
    f.y += f.v * dt;
    f.x = (f.x + drift * 0.08 * dt + 1) % 1;
    if (f.y > 1) {
      f.y = 0;
      f.x = Math.random();
    }
  }
}

function zeichneEffekte() {
  const still = bewegungAus();
  for (const e of z.effekte) {
    const anteil = e.t / e.dauer;
    const x = e.wx - z.versatz;
    ctx.globalAlpha = 1 - anteil * anteil;
    if (e.art === 'sternchen' || e.art === 'schnee') {
      const t = still ? 0 : e.t;
      const ex = x + e.vx * t;
      const ey = e.y + e.vy * t + (e.art === 'schnee' ? 22 : 10) * t * t;
      if (e.art === 'sternchen') {
        stern(ex, ey, e.r * (1 - anteil * 0.4), e.farbe);
      } else {
        const rr = e.r * (1 + anteil);
        kreis(ex, ey, rr, F.schnee);
        ctx.strokeStyle = F.frostDunkel;
        ctx.lineWidth = 0.2;
        ctx.beginPath();
        ctx.arc(ex, ey, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (e.art === 'wichtelsprung') {
      // Der Wichtel springt im Bogen vom Schlitten in den Schornstein
      ctx.globalAlpha = 1;
      const zielWx = e.ziel.x + e.ziel.chX;
      const wx = e.vonWx + (zielWx - e.vonWx) * anteil;
      const y0 = SPIEL.abwurfY + 2;
      const wy = y0 + (e.ziel.chTop - 1 - y0) * anteil - Math.sin(anteil * Math.PI) * 6;
      zeichneMiniWichtel(wx - z.versatz, wy, still ? 0 : anteil * 6);
    } else if (e.art === 'funke') {
      const r = 1.2 + anteil * 2.4;
      stern(x, e.y - (still ? 0 : anteil * 4), r, F.senf);
    } else if (e.art === 'stapel') {
      // Der Stapel fliegt in den Sack.
      ctx.globalAlpha = 1;
      const kx = e.sx + (SACK.x - e.sx) * anteil;
      const ky = e.sy + (SACK.y - e.sy) * anteil - Math.sin(anteil * Math.PI) * 10;
      zeichneStapel(kx, ky, e.anzahl, 1 - anteil * 0.5);
    } else if (e.art === 'sacktext') {
      schreibe(e.text, SACK.x, SACK.y - 7 - (still ? 0 : anteil * 3), 4.4, akzent());
    } else {
      schreibe(e.text, x, e.y - (still ? 0 : anteil * 4), e.groesse, e.farbe);
    }
  }
  ctx.globalAlpha = 1;
}

const G_ZEICHNEN = 1.25; // Geschenke etwas größer zeichnen, als sie für Treffer zählen

/** Glitzerspur: wo das Geschenk gerade war, bleiben kurz kleine Punkte stehen. */
function zeichneSpur(g) {
  const jetzt = deko;
  g.spur = g.spur.filter((p) => jetzt - p.t < 0.3);
  for (const p of g.spur) {
    const a = 1 - (jetzt - p.t) / 0.3;
    ctx.globalAlpha = a * 0.8;
    kreis(p.x, p.y, 0.25 + 0.45 * a, B.nacht ? F.senf : F.frostDunkel);
  }
  ctx.globalAlpha = 1;
}

function zeichneGeschenke() {
  const still = bewegungAus();
  for (const g of z.geschenke) {
    zeichneSpur(g);
    if (g.zustand === 'fall') {
      const x = SPIEL.abwurfX + g.dx;
      const letzte = g.spur[g.spur.length - 1];
      if (!still && (!letzte || Math.hypot(letzte.x - x, letzte.y - g.y) > 1.1)) g.spur.push({ x, y: g.y - 1, t: deko });
      const drehung = still ? 0 : Math.sin(g.t * 11 + g.taumel) * 0.3;
      zeichneGeschenk(x, g.y, g.farbe, G_ZEICHNEN, drehung);
    } else if (g.zustand === 'rein') {
      const anteil = Math.min(g.t / 0.2, 1);
      if (anteil < 1) zeichneGeschenk(g.wx - z.versatz, g.y + anteil * 2, g.farbe, G_ZEICHNEN * (1 - anteil));
    } else {
      const anteil = Math.min(g.t / 0.8, 1);
      // Im Schnee hopst es einmal kurz auf, auf dem Dach rutscht es zur Seite herunter
      const hops = g.seite === 0 && !still ? Math.max(0, Math.sin((g.t / 0.3) * Math.PI)) * 1.4 * (g.t < 0.3 ? 1 : 0) : 0;
      ctx.globalAlpha = 1 - anteil;
      zeichneGeschenk(
        g.wx - z.versatz + g.seite * anteil * 4,
        g.y + anteil * 1.5 - hops - (G_ZEICHNEN - 1) * G_HALB,
        g.farbe, G_ZEICHNEN, g.seite * anteil * 1.2,
      );
      ctx.globalAlpha = 1;
    }
  }
}

function zeichne(zeit, dt) {
  const { dpr, e } = masse;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = F.schnee;
  ctx.fillRect(0, 0, masse.breite, masse.hoehe);
  ctx.setTransform(dpr * e, 0, 0, dpr * e, 0, dpr * masse.oben);

  if (!B.nacht) {
    zeichneHimmel(zeit);
    zeichneHimmelsereignis(true);
    zeichnePolarlicht(zeit);
  }
  zeichneHuegel();
  for (const b of z.boden) if (b.art === 'see') zeichneSee(b, zeit);
  for (const h of z.haeuser) zeichneHaus(h, zeit);
  if (B.nacht) {
    // Nacht: alles abdunkeln, dann leuchtet nur noch, was leuchten soll
    ctx.fillStyle = 'rgba(14, 33, 27, 0.78)';
    ctx.fillRect(0, masse.himmel, masse.sicht + 2, 102 - masse.himmel);
    zeichneMond();
    zeichneHimmel(zeit);
    zeichnePolarlicht(zeit);
  }
  for (const h of z.haeuser) zeichneMarken(h, zeit);
  if (KINDER && z.phase === 'flug') zeichneZielhilfe(zeit);
  for (const b of z.boden) if (b.art === 'schild') zeichneSchild(b);
  zeichneWunschsterne(zeit);
  zeichneBallons(zeit);
  zeichneHimmelsereignis(false);
  zeichneSturm(dt);

  zeichneGeschenke();
  bewegeSchweif(dt, zeit);
  zeichneSchweif(zeit);
  zeichneSchlitten(zeit, dt);
  zeichneWind(zeit);
  zeichneEffekte();
}

// ---------- Himmelsereignisse (nur Deko, immer nur eins zur selben Zeit) ----------

const himmel = { ereignis: null, warten: 6 + Math.random() * 8 };

function bewegeHimmel(dt) {
  if (bewegungAus()) {
    himmel.ereignis = null;
    return;
  }
  const e = himmel.ereignis;
  if (!e) {
    himmel.warten -= dt;
    if (himmel.warten > 0) return;
    const wurf = Math.random();
    const oben = Math.min(masse.himmel + 4, 4);
    if (wurf < 0.4) {
      himmel.ereignis = { art: 'eule', x: masse.sicht + 6, y: oben + 4 + Math.random() * 6, t: 0 };
    } else if (wurf < 0.75 || B.nacht) {
      himmel.ereignis = { art: 'schnuppe', x: masse.sicht * (0.45 + Math.random() * 0.5), y: oben + Math.random() * 8, t: 0 };
    } else {
      himmel.ereignis = { art: 'kollegen', x: -12, y: 62 + Math.random() * 6, t: 0 };
    }
    return;
  }
  e.t += dt;
  if (e.art === 'eule') e.x -= 8 * dt;
  if (e.art === 'kollegen') e.x += 5 * dt;
  const fertig =
    (e.art === 'eule' && e.x < -8) || (e.art === 'kollegen' && e.x > masse.sicht + 12) || (e.art === 'schnuppe' && e.t > 1.1);
  if (fertig) {
    himmel.ereignis = null;
    himmel.warten = 12 + Math.random() * 16;
  }
}

/** hinten = vor den Hügeln (die Kollegen); sonst Eule und Sternschnuppe. */
function zeichneHimmelsereignis(hinten) {
  const e = himmel.ereignis;
  if (!e) return;
  if (hinten !== (e.art === 'kollegen')) return;
  if (e.art === 'eule') zeichneEule(e);
  else if (e.art === 'schnuppe') zeichneSchnuppe(e);
  else zeichneKollegen(e);
}

function zeichneEule(e) {
  const fluegel = Math.sin(e.t * 7) * 1.6;
  const koerper = B.nacht ? F.schnee : F.frost;
  ctx.fillStyle = koerper;
  ctx.strokeStyle = F.frostDunkel;
  ctx.lineWidth = 0.25;
  // Flügel
  ctx.beginPath();
  ctx.moveTo(e.x - 0.5, e.y);
  ctx.quadraticCurveTo(e.x + 1.5, e.y - 2 - fluegel, e.x + 4, e.y - 1 - fluegel * 1.4);
  ctx.quadraticCurveTo(e.x + 2, e.y + 0.4, e.x + 1, e.y + 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Körper und Kopf
  ctx.beginPath();
  ctx.ellipse(e.x, e.y + 0.4, 2.2, 1.4, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(e.x - 2, e.y - 0.3, 1.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  kreis(e.x - 2.4, e.y - 0.5, 0.32, F.senf);
  kreis(e.x - 2.45, e.y - 0.5, 0.13, F.tanne);
  ctx.fillStyle = F.tanne;
  ctx.beginPath();
  ctx.moveTo(e.x - 3.2, e.y - 0.1);
  ctx.lineTo(e.x - 2.7, e.y + 0.1);
  ctx.lineTo(e.x - 2.8, e.y - 0.4);
  ctx.fill();
  // ein paar Tupfen
  kreis(e.x + 0.4, e.y + 0.2, 0.18, F.frostDunkel);
  kreis(e.x + 1.1, e.y + 0.6, 0.18, F.frostDunkel);
}

function zeichneSchnuppe(e) {
  const anteil = e.t / 1.1;
  const kx = e.x - anteil * 22;
  const ky = e.y + anteil * 9;
  for (let i = 0; i < 8; i++) {
    ctx.globalAlpha = (1 - anteil) * (1 - i / 8) * 0.8;
    kreis(kx + i * 1.1, ky - i * 0.45, 0.45 - i * 0.04, F.senf);
  }
  ctx.globalAlpha = 1 - anteil * 0.6;
  stern(kx, ky, 1.1, F.senf);
  ctx.globalAlpha = 1;
}

/** Ein zweiter Schlitten weit hinten, nur als Schattenriss: „die Kollegen“. */
function zeichneKollegen(e) {
  const y = e.y + Math.sin(e.t * 2) * 0.3;
  ctx.fillStyle = F.frostDunkel;
  ctx.strokeStyle = F.frostDunkel;
  ctx.lineWidth = 0.2;
  ctx.lineCap = 'round';
  // Schlitten mit Fahrer
  ctx.beginPath();
  ctx.moveTo(e.x - 2, y);
  ctx.lineTo(e.x + 1.2, y);
  ctx.lineTo(e.x + 1.6, y - 1);
  ctx.lineTo(e.x - 1.8, y - 0.9);
  ctx.closePath();
  ctx.fill();
  kreis(e.x - 0.4, y - 1.6, 0.55, F.frostDunkel);
  ctx.beginPath();
  ctx.moveTo(e.x - 2.2, y + 0.4);
  ctx.lineTo(e.x + 1.8, y + 0.4);
  ctx.stroke();
  // zwei Rentiere
  for (const dx of [3.2, 5.6]) {
    ctx.beginPath();
    ctx.ellipse(e.x + dx, y - 0.9, 0.9, 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    kreis(e.x + dx + 1, y - 1.5, 0.3, F.frostDunkel);
    ctx.beginPath();
    ctx.moveTo(e.x + dx - 0.5, y - 0.6);
    ctx.lineTo(e.x + dx - 0.9, y);
    ctx.moveTo(e.x + dx + 0.5, y - 0.6);
    ctx.lineTo(e.x + dx + 0.9, y - 0.1);
    ctx.moveTo(e.x + dx + 1, y - 1.8);
    ctx.lineTo(e.x + dx + 1.2, y - 2.4);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(e.x + 1.4, y - 0.9);
  ctx.lineTo(e.x + 5.6, y - 0.9);
  ctx.stroke();
}

// ---------- Takt ----------

let zuletzt = performance.now();
let rest = 0;
let deko = 0; // Zeit für Wippen und Schnee, läuft auch vor dem Start

function takt(jetzt) {
  const dt = Math.min((jetzt - zuletzt) / 1000, 0.1);
  zuletzt = jetzt;
  deko += dt;
  if (z.phase === 'flug' || z.phase === 'auslauf') {
    rest += dt;
    while (rest >= SCHRITT) {
      schritt(SCHRITT);
      rest -= SCHRITT;
    }
  }
  if (z.phase === 'flug' || faehigkeitText) zeigeFaehigkeit();
  bewegeFlocken(dt);
  bewegeHimmel(dt);
  zeichne(deko, dt);
  requestAnimationFrame(takt);
}

// ---------- Pause ----------

function pausiere() {
  if (z.phase !== 'flug' && z.phase !== 'auslauf') return;
  z.vorPause = z.phase;
  z.phase = 'pause';
  halteAn();
  $('pause').hidden = false;
  $('weiter').focus();
}

function setzeFort() {
  if (z.phase !== 'pause') return;
  z.phase = z.vorPause;
  rest = 0;
  laufWeiter();
  $('pause').hidden = true;
  if (document.activeElement) document.activeElement.blur();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pausiere();
    halteAn();
  } else if (z.phase !== 'pause') {
    laufWeiter();
  }
});
window.addEventListener('blur', pausiere);

// ---------- Eingabe ----------

// Ton geht erst nach dem ersten Tipp (so wollen es die Browser).
for (const art of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  document.addEventListener(art, wecke, true);
}

function zeigeTonKnopf() {
  const knopf = $('ton');
  knopf.setAttribute('aria-pressed', String(istAn()));
  knopf.setAttribute('aria-label', istAn() ? 'Ton ausschalten' : 'Ton einschalten');
}
$('ton').addEventListener('click', () => {
  schalte();
  zeigeTonKnopf();
});
zeigeTonKnopf();

$('buehne').addEventListener('pointerdown', (ereignis) => {
  if (ereignis.target.closest('button, .karte')) return;
  if (z.phase !== 'flug') return;
  ereignis.preventDefault();
  wirf();
});

document.addEventListener('keydown', (ereignis) => {
  const taste = ereignis.key;
  if (taste !== ' ' && taste !== 'Enter' && taste !== 'ArrowDown') return;
  if (ereignis.target.closest?.('input, select, textarea, button')) return;
  if (z.phase === 'flug') {
    ereignis.preventDefault();
    if (!ereignis.repeat) wirf();
  } else if (z.phase === 'pause' && taste === ' ') {
    ereignis.preventDefault();
    setzeFort();
  }
});

document.addEventListener('contextmenu', (ereignis) => ereignis.preventDefault());
document.addEventListener('dblclick', (ereignis) => ereignis.preventDefault());

$('los').addEventListener('click', starte);
$('nochmal').addEventListener('click', starte);
$('weiter').addEventListener('click', setzeFort);

// ---------- Start ----------

/** Vergangene Tage auf der Startkarte zum Nachspielen anbieten (zählen bis 25.12. für die Rangliste). */
function baueTagwahl() {
  const letzter = TAG.letzter;
  $('tagwahl').hidden = !letzter || letzter <= ADVENT.ersterTag;
  if ($('tagwahl').hidden) return;
  const leiste = $('tagwahl-tage');
  leiste.innerHTML = '';
  for (let t = ADVENT.ersterTag; t <= letzter; t++) {
    const parameter = new URLSearchParams(location.search);
    if (t === TAG.heuteTag) parameter.delete('tag');
    else parameter.set('tag', String(t));
    const link = document.createElement('a');
    link.className = 'chip chip--klein';
    link.href = `?${parameter}`.replace(/\?$/, location.pathname);
    link.textContent = t === TAG.heuteTag ? 'Heute' : `${t}.12.`;
    link.title = BESONDERHEITEN[t].name;
    if (t === TAG.tag) link.setAttribute('aria-current', 'true');
    leiste.append(link);
  }
  $('tagwahl-hinweis').textContent = TAG.wertbar
    ? 'Nachgespielte Tage zählen noch bis 25.12. für die Rangliste.'
    : 'Nachgespielte Tage zählen nicht mehr für die Rangliste.';
  $('tagwahl-hinweis').hidden = TAG.heute || TAG.probe || KINDER;
}

/** Umschalter „Normal / Für Kinder“ auf der Startkarte; die Wahl bleibt auf dem Gerät. */
function baueSpielart() {
  for (const [id, kinder] of [['art-normal', false], ['art-kinder', true]]) {
    const knopf = $(id);
    knopf.setAttribute('aria-pressed', String(kinder === KINDER));
    knopf.addEventListener('click', () => {
      if (kinder === KINDER) return;
      try {
        if (kinder) localStorage.setItem(KINDER_SPEICHER, '1');
        else localStorage.removeItem(KINDER_SPEICHER);
      } catch {
        // ohne Speicher bleibt es beim normalen Spiel
      }
      location.reload();
    });
  }
}

function zeigeStartkarte() {
  const nummer = TAG.tag - ADVENT.ersterTag + 1;
  $('tag-info').textContent = TAG.probe
    ? 'PROBEFLUG · AB 16. DEZEMBER MIT RANGLISTE'
    : TAG.heute
      ? `TAG ${nummer} · ${TAG.tag}. DEZEMBER`
      : `NACHSPIELEN · ${TAG.tag}. DEZEMBER`;
  baueTagwahl();
  $('besonderheit-name').textContent = KINDER ? 'Für Kinder' : B.name;
  $('besonderheit-text').textContent = KINDER
    ? 'Langsamer, mit großen Schornsteinen und einem Pfeil, der zeigt, wann du werfen sollst. Ohne Wind und Kaminfeuer.'
    : B.text;
  document.body.classList.toggle('nacht', Boolean(B.nacht));
  const best = leseBestwert();
  $('start-best').hidden = best === 0;
  $('start-best').textContent = `Dein Bestwert heute: ${best}`;
}

window.addEventListener('resize', () => {
  messe();
  if (z.phase === 'warten') neueStrecke();
});

if (TESTMODUS) window.schornstein = { z, SPIEL, B, wirf, windBei, himmel, geste };

messe();
neueStrecke();
baueSpielart();
zeigeStartkarte();
// Gewertet wird nur der heutige Tag. Mit ?test zählt jeder Tag (die Datenbank nimmt das nur im Testbetrieb an).
richteRanglisteEin({
  tag: TAG.tag,
  probe: TAG.probe,
  heute: TAG.heute,
  heuteTag: TAG.heuteTag,
  kinder: KINDER,
  wertbar: TAG.wertbar && !KINDER,
});
requestAnimationFrame(takt);
