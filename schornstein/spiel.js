// Schornstein-Post: Der Schlitten fliegt über die Dächer, ein Tipp lässt ein Geschenk fallen.
// Im Sack liegt für jedes Haus ein Geschenk. Geschenkestapel auf manchen Dächern füllen ihn wieder auf.
// Ist der Sack leer, landet der Schlitten.
// Jeder Adventstag hat eine Besonderheit (siehe BESONDERHEITEN). Noch ohne Rangliste.
//
// Alle Maße sind „Einheiten“: Die Spielwelt ist 100 Einheiten hoch und mindestens 72 breit.
// So fällt ein Geschenk auf jedem Gerät gleich lange, und die Häuser sind gleich weit weg.
// Die Häuserreihe hängt nur vom Datum ab – am selben Tag fliegen alle dieselbe Strecke.

import { meldeRunde, richteRanglisteEin } from './rangliste.js';

// ---------- Anpassen ----------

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

  windStaerke: 34, // seitliche Beschleunigung der Geschenke bei vollem Wind (Einheiten pro Sekunde²)
  goldFaktor: 3,
  goldChance: 0.25, // Anteil der Häuser ohne Stapel
  feuerChance: 0.28,
  feuerAbzug: 5,
};

// Besonderheiten der Adventstage. „anpassung“ überschreibt Werte aus SPIEL.
const BESONDERHEITEN = {
  16: { name: 'Erster Flug', text: 'Noch ganz ohne Besonderheit. Gute Reise!' },
  17: { name: 'Wind', text: 'Das Fähnchen am Schlitten zeigt, wohin der Wind die Geschenke treibt.', wind: 1 },
  18: { name: 'Goldsterne', text: 'Schornsteine mit Goldstern zählen dreifach.', gold: true },
  19: { name: 'Nacht', text: 'Es ist dunkel, nur die Fenster leuchten. Findest du die Schornsteine?', nacht: true },
  20: {
    name: 'Kaminfeuer',
    text: 'Wo Rauch aufsteigt, brennt das Feuer. Diese Häuser auslassen, sie kosten kein Geschenk.',
    feuer: true,
  },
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

/** Welcher Adventstag gespielt wird. Zum Testen: ?tag=17 */
function waehleTag() {
  const imAdvent = (t) => t >= ADVENT.ersterTag && t <= ADVENT.letzterTag;
  const wunsch = Number(new URLSearchParams(location.search).get('tag'));
  const h = heuteInDeutschland();
  const heute = h.jahr === ADVENT.jahr && h.monat === ADVENT.monat && imAdvent(h.tag) ? h.tag : null;
  if (imAdvent(wunsch)) return { tag: wunsch, probe: false, heute: wunsch === heute };
  if (heute) return { tag: heute, probe: false, heute: true };
  return { tag: ADVENT.ersterTag, probe: true, heute: false };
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

const TAG = waehleTag();
const TESTMODUS = new URLSearchParams(location.search).has('test');
const TAG_SCHLUESSEL = `${ADVENT.jahr}-12-${TAG.tag}`;
const B = BESONDERHEITEN[TAG.tag];
Object.assign(SPIEL, B.anpassung);
const WIND_PHASE = (zahlAusText(TAG_SCHLUESSEL) % 628) / 100;

/** Wind an dieser Stelle der Strecke: hängt nur vom Weg ab, nicht vom Tempo – für alle gleich. */
function windBei(versatz) {
  if (!B.wind) return 0;
  return SPIEL.windStaerke * B.wind * Math.sin(versatz * 0.011 + WIND_PHASE);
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

function baueHaus(x) {
  const r = z.zufall;
  const w = 16 + r() * 10;
  const wand = B.hochTief ? (r() < 0.5 ? 8 + r() * 5 : 28 + r() * 10) : 12 + r() * 16;
  const dach = 7 + r() * 4;
  let farbe;
  do farbe = HAUSFARBEN[Math.floor(r() * HAUSFARBEN.length)];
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

  // Lücke bis zum nächsten Haus, manchmal mit Tanne
  const luecke = 6 + r() * 20;
  const mitTanne = r() < 0.6;
  const tannenHoehe = 9 + r() * 5;
  if (luecke > 13 && mitTanne) h.tanne = { x: w + luecke / 2, hoehe: tannenHoehe };
  h.ende = x + w + luecke;

  h.beliefert = false;
  h.versucht = false;
  h.gezaehlt = false;
  return h;
}

function ergaenzeHaeuser() {
  while (z.naechstesX < z.versatz + masse.sicht + 40) {
    const h = baueHaus(z.naechstesX);
    z.haeuser.push(h);
    z.naechstesX = h.ende;
  }
  while (z.haeuser.length && z.haeuser[0].ende < z.versatz - 10) z.haeuser.shift();
}

function hausBei(wx) {
  return z.haeuser.find((h) => wx >= h.x - UEBERSTAND && wx <= h.x + h.w + UEBERSTAND);
}

// ---------- Ablauf ----------

function neueStrecke() {
  z.zufall = zufall(zahlAusText(`schornstein-${TAG_SCHLUESSEL}`));
  z.versatz = 0;
  z.haeuser = [];
  z.naechstesX = SPIEL.ersterAbstand;
  z.letzteFarbe = null;
  z.seitStapel = 0;
  z.stapelNr = 0;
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
    t: 0,
  });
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

  // Ein Haus, das ganz am Schlitten vorbei ist und nichts bekommen hat, ist vergessen –
  // sein Geschenk ist dann verloren.
  if (z.phase === 'flug') {
    for (const h of z.haeuser) {
      if (h.gezaehlt || h.x + h.w + UEBERSTAND > wx - G_HALB) continue;
      h.gezaehlt = true;
      if (!h.beliefert && !h.versucht && !h.feuer) {
        zeigeText(h.x + h.chX, h.chTop - 3, 'vergessen', textFarbe(), 3);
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

function treffer(g, h, dx) {
  h.beliefert = true;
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
    zeigeAnzeige();
    return;
  }

  z.serie += 1;
  z.treffer += 1;
  const voll = Math.abs(dx) <= SPIEL.schornsteinBreite * SPIEL.volltreffer;
  if (voll) z.voll += 1;
  const punkte = (voll ? 2 : 1) * faktor() * (h.gold ? SPIEL.goldFaktor : 1);
  z.punkte += punkte;
  z.tempo = Math.min(z.tempo + SPIEL.tempoProTreffer, SPIEL.tempoMax);
  if (h.stapel) {
    z.sack = Math.min(z.sack + h.stapel.groesse, SPIEL.sackMax);
    z.stapel += 1;
    z.effekte.push({ art: 'stapel', sx: h.x + h.stapel.x - z.versatz, sy: h.stapel.y, anzahl: h.stapel.groesse, t: 0, dauer: 0.7 });
    z.effekte.push({ art: 'sacktext', text: `+${h.stapel.groesse}`, t: 0, dauer: 1.1 });
  }

  z.effekte.push({ art: 'funke', wx: g.wx, y: h.chTop - 2, t: 0, dauer: 0.7 });
  const wort = h.gold ? 'Goldstern' : voll ? 'Volltreffer' : '';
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

  // Ein Fehlwurf zählt für das Haus, auf das er gezielt war – das Haus gilt dann nicht mehr als vergessen.
  const ziel = h && !h.beliefert && !h.gezaehlt && !h.feuer
    ? h
    : z.haeuser.find((k) => !k.gezaehlt && !k.beliefert && !k.feuer && k.x + k.chX >= wx);
  if (ziel) ziel.versucht = true;

  // Hinweis zum Lernen: Lag der nächste Schornstein noch vor oder schon hinter dem Schlitten?
  let naechster = null;
  for (const k of z.haeuser) {
    if (k.beliefert || k.feuer) continue;
    if (!naechster || Math.abs(k.x + k.chX - wx) < Math.abs(naechster.x + naechster.chX - wx)) naechster = k;
  }
  const text = !naechster ? 'daneben' : naechster.x + naechster.chX > wx ? 'zu früh' : 'zu spät';
  zeigeText(wx, flaeche - 4, text, textFarbe(), 3);

  z.serie = 0;
  zeigeAnzeige();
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
const BEST_SCHLUESSEL = `schornstein-bestwert-${HEUTE.jahr}-${HEUTE.monat}-${HEUTE.tag}-tag${TAG.tag}`;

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

  $('ende-punkte').textContent = String(z.punkte);
  const geschenke = z.treffer === 1 ? '1 Geschenk' : `${z.treffer} Geschenke`;
  $('ende-text').textContent =
    z.treffer === 0
      ? 'Der Sack ist leer. Wirf etwas früher, bevor der Schornstein unter dem Schlitten ist.'
      : `Der Sack ist leer. ${geschenke} zugestellt${z.voll ? `, davon ${z.voll} genau in die Mitte` : ''}.`;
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

function zeigeAnzeige() {
  $('punkte').textContent = String(z.punkte);
  const f = faktor();
  $('serie').hidden = f < 2;
  $('serie').textContent = `×${f}`;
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

function zeichneSchlitten(zeit) {
  const s = SCHLITTEN_MASS;
  const wippen = bewegungAus() ? 0 : Math.sin(zeit * 2.2) * 0.5;
  ctx.save();
  ctx.translate(SPIEL.abwurfX - SCHLITTEN_ABWURF.x * s, SPIEL.abwurfY - SCHLITTEN_ABWURF.y * s + wippen);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Rentier
  ctx.strokeStyle = F.holz;
  ctx.lineWidth = 2.6;
  ctx.stroke(P.beine);
  ctx.fillStyle = F.holz;
  rundesRechteck(94, 22, 25, 10, 5);
  ctx.fill();
  ctx.fill(P.hals);
  ctx.beginPath();
  ctx.ellipse(121, 12, 4.8, 3.6, -0.2, 0, Math.PI * 2);
  ctx.fill();
  kreis(125.6, 13.6, 2.5, F.holz);
  kreis(127.8, 13, 1.1, F.tanne);
  kreis(121.5, 10.8, 0.85, F.tanne);
  kreis(93.5, 23.5, 2.2, F.schnee);
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 1.3;
  ctx.stroke(P.geweih);
  ctx.fillStyle = F.rot;
  ctx.fillRect(110, 21.5, 3, 11);

  // Zügel
  ctx.strokeStyle = F.tanne;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(58, 23);
  ctx.quadraticCurveTo(85, 30, 111, 26);
  ctx.stroke();

  // Sack und Weihnachtsmann
  ctx.fillStyle = F.holz;
  ctx.fill(P.sack);
  ctx.fillStyle = F.tanne;
  ctx.fillRect(16.5, 6.5, 7, 3);
  ctx.fillStyle = F.rot;
  ctx.fill(P.koerper);
  ctx.fill(P.arm);
  kreis(58, 23, 2.6, F.tanne);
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

function zeichneHaus(h) {
  const x = h.x - z.versatz;
  if (x > masse.sicht + 20 || h.ende - z.versatz < -20) return;
  if (h.tanne) zeichneTanne(x + h.tanne.x, h.tanne.hoehe);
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
  const rechts = cx + b / 2;
  ctx.fillStyle = h.farbe === F.holz ? F.rot : F.holz;
  ctx.beginPath();
  ctx.moveTo(links, h.chTop + 1);
  ctx.lineTo(rechts, h.chTop + 1);
  ctx.lineTo(rechts, dachHoehe(h, rechts - x) + 0.6);
  ctx.lineTo(links, dachHoehe(h, links - x) + 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = h.beliefert ? F.senf : F.tanne;
  ctx.fillRect(links - 0.6, h.chTop, b + 1.2, 1.5);

  // Fenster und Tür
  const fensterFarbe = h.farbe === F.senf ? F.schnee : F.senf;
  ctx.fillStyle = fensterFarbe;
  for (const f of h.fenster) ctx.fillRect(x + f.x, f.y, 3.2, 3.2);
  ctx.fillStyle = h.farbe === F.holz ? F.tanne : F.holz;
  rundesRechteck(x + h.tuer.x, BODEN - 6.5, 4, 6.5, 0.8);
  ctx.fill();

}

/** Was auch nachts zu sehen ist: Fenster, Schornsteinrand, Stapel, Goldstern, Rauch. */
function zeichneMarken(h, zeit) {
  const x = h.x - z.versatz;
  if (x > masse.sicht + 2 || x + h.w < -2) return;
  const b = SPIEL.schornsteinBreite;
  const cx = x + h.chX;

  if (B.nacht) {
    ctx.fillStyle = F.senf;
    for (const f of h.fenster) ctx.fillRect(x + f.x, f.y, 3.2, 3.2);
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

/** Fähnchen neben dem Schlitten: zeigt Richtung und Stärke des Winds. */
function zeichneWind() {
  if (!B.wind) return;
  const anteil = windBei(z.versatz) / (SPIEL.windStaerke * B.wind); // −1 … 1
  const x = SPIEL.abwurfX + 24;
  const y = SPIEL.abwurfY - 1;
  ctx.strokeStyle = B.nacht ? F.schnee : F.tanne;
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 7);
  ctx.stroke();
  const laenge = (1.2 + Math.abs(anteil) * 5) * Math.sign(anteil || 1) * B.wind;
  ctx.fillStyle = F.rot;
  ctx.beginPath();
  ctx.moveTo(x, y - 7);
  ctx.lineTo(x + laenge, y - 6 + Math.abs(anteil) * 0.4);
  ctx.lineTo(x, y - 4.6);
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
    if (e.art === 'funke') {
      const r = 1.2 + anteil * 2.4;
      stern(x, e.y - (still ? 0 : anteil * 4), r, F.senf);
    } else if (e.art === 'stapel') {
      // Der Stapel fliegt in den Sack.
      ctx.globalAlpha = 1;
      const kx = e.sx + (SACK.x - e.sx) * anteil;
      const ky = e.sy + (SACK.y - e.sy) * anteil - Math.sin(anteil * Math.PI) * 10;
      zeichneStapel(kx, ky, e.anzahl, 1 - anteil * 0.5);
    } else if (e.art === 'sacktext') {
      ctx.fillStyle = akzent();
      ctx.font = '600 4.4px Jost, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.text, SACK.x, SACK.y - 7 - (still ? 0 : anteil * 3));
    } else {
      ctx.fillStyle = e.farbe;
      ctx.font = `600 ${e.groesse}px Jost, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(e.text, x, e.y - (still ? 0 : anteil * 4));
    }
  }
  ctx.globalAlpha = 1;
}

function zeichneGeschenke() {
  for (const g of z.geschenke) {
    if (g.zustand === 'fall') {
      zeichneGeschenk(SPIEL.abwurfX + g.dx, g.y, g.farbe);
    } else if (g.zustand === 'rein') {
      const anteil = Math.min(g.t / 0.2, 1);
      if (anteil < 1) zeichneGeschenk(g.wx - z.versatz, g.y + anteil * 2, g.farbe, 1 - anteil);
    } else {
      const anteil = Math.min(g.t / 0.8, 1);
      ctx.globalAlpha = 1 - anteil;
      zeichneGeschenk(g.wx - z.versatz + g.seite * anteil * 4, g.y + anteil * 1.5, g.farbe, 1, g.seite * anteil * 1.2);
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

  if (!B.nacht) zeichneHimmel(zeit);
  zeichneHuegel();
  for (const h of z.haeuser) zeichneHaus(h);
  if (B.nacht) {
    // Nacht: alles abdunkeln, dann leuchtet nur noch, was leuchten soll
    ctx.fillStyle = 'rgba(14, 33, 27, 0.78)';
    ctx.fillRect(0, masse.himmel, masse.sicht + 2, 102 - masse.himmel);
    zeichneMond();
    zeichneHimmel(zeit);
  }
  for (const h of z.haeuser) zeichneMarken(h, zeit);
  zeichneSturm(dt);

  zeichneGeschenke();
  zeichneSchlitten(zeit);
  zeichneWind();
  zeichneEffekte();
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
  bewegeFlocken(dt);
  zeichne(deko, dt);
  requestAnimationFrame(takt);
}

// ---------- Pause ----------

function pausiere() {
  if (z.phase !== 'flug' && z.phase !== 'auslauf') return;
  z.vorPause = z.phase;
  z.phase = 'pause';
  $('pause').hidden = false;
  $('weiter').focus();
}

function setzeFort() {
  if (z.phase !== 'pause') return;
  z.phase = z.vorPause;
  rest = 0;
  $('pause').hidden = true;
  if (document.activeElement) document.activeElement.blur();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pausiere();
});
window.addEventListener('blur', pausiere);

// ---------- Eingabe ----------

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

function zeigeStartkarte() {
  const nummer = TAG.tag - ADVENT.ersterTag + 1;
  $('tag-info').textContent = TAG.probe
    ? 'PROBEFLUG · AB 16. DEZEMBER MIT RANGLISTE'
    : `TAG ${nummer} · ${TAG.tag}. DEZEMBER`;
  $('besonderheit-name').textContent = B.name;
  $('besonderheit-text').textContent = B.text;
  document.body.classList.toggle('nacht', Boolean(B.nacht));
  const best = leseBestwert();
  $('start-best').hidden = best === 0;
  $('start-best').textContent = `Dein Bestwert heute: ${best}`;
}

window.addEventListener('resize', () => {
  messe();
  if (z.phase === 'warten') neueStrecke();
});

if (TESTMODUS) window.schornstein = { z, SPIEL, B, wirf, windBei };

messe();
neueStrecke();
zeigeStartkarte();
// Gewertet wird nur der heutige Tag. Mit ?test zählt jeder Tag (die Datenbank nimmt das nur im Testbetrieb an).
richteRanglisteEin({ tag: TAG.tag, probe: TAG.probe, wertbar: TAG.heute || TESTMODUS });
requestAnimationFrame(takt);
