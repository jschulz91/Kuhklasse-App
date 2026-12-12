// Verliebte Zahlen: Kühe tragen Herzhälften mit Zahlen. Zwei Kühe, deren Zahlen zusammen 10 ergeben,
// verlieben sich: Die Herzhälften werden ein ganzes Herz, das Herz fliegt nach oben,
// das Pärchen läuft davon. Am Ende der Runde kommen alle Pärchen zurück.
// Spielarten: „Weide“ (alle Kühe sichtbar) und „Verstecken“ (wie Memory hinter Büschen).

import { allgemein, einstellungen, wendeSchriftAn } from '../../shared/settings.js';
import { erzeugeKuh, klecks } from '../../shared/cow.js';
import { el, richteElternbereichEin, richteVollbildEin } from '../../shared/ui.js';
import { zeigeHinweisBeimErstenBesuch } from '../../shared/hinweis.js';
import { verlauf } from '../../shared/verlauf.js';
import { richteVerlaufsAnsichtEin } from '../../shared/verlauf-ansicht.js';
import { ZIEL, allePaare, neueRunde, raster, sindVerliebt } from './paare.js';

// ---------- Anpassen ----------

const FIGUR_HOEHE = 1.12; // Höhe einer Figur (Ballon + Kuh) im Verhältnis zur Breite
const RUECKMELDUNG_FALSCH = 1500; // ms, so lange bleibt ein falscher Versuch sichtbar
const VERSTECKEN_WIEDER = 1700; // ms, bis sich zwei falsche Kühe wieder verstecken
const VERSTECKEN_SEHEN = 700; // ms, so lange stehen zwei passende Kühe da, bevor sie sich verlieben
const KUSCHELN = 1000; // ms, so lange steht das Pärchen mit dem ganzen Herz da
const LAUFTEMPO = 0.75; // px pro ms beim Weglaufen

// Wo die Ballonschnur an der Kuh hängt (Anteil der Breite), je nach Blickrichtung
const ANKER = { rechts: 0.41, links: 0.59 };

// Herz in viewBox 0 0 120 114; unten hängt die Schnur. Der Riss ist bei beiden Hälften gleich,
// darum passen sie genau aufeinander.
const HERZ_LINKS = 'M60,100 C30,80 6,60 6,36 C6,16 20,6 34,6 C46,6 55,13 60,22 L52,38 L65,52 L54,66 L64,80 Z';
const HERZ_RECHTS = 'M60,22 C65,13 74,6 86,6 C100,6 114,16 114,36 C114,60 90,80 60,100 L64,80 L54,66 L65,52 L52,38 Z';
const HERZ_GANZ = 'M60,100 C30,80 6,60 6,36 C6,16 20,6 34,6 C46,6 55,13 60,22 C65,13 74,6 86,6 C100,6 114,16 114,36 C114,60 90,80 60,100 Z';
const RISS = 'M60,22 L52,38 L65,52 L54,66 L64,80 L60,100';
const ZAHL_X = { links: 33, rechts: 87 };

// ---------- Einstellungen und Verlauf ----------

const einst = einstellungen('verliebte-zahlen', {
  modus: 'weide',
  paare: '4',
  null: 'nein',
  kette: 'ja',
});
const allg = allgemein();

// Jeder Versuch auf der Weide: t Zeit, a erste Kuh, b zweite Kuh
const VERLAUF_MAX = 500;
const log = verlauf('verliebte-zahlen', {
  max: VERLAUF_MAX,
  gueltig: (e) => Number.isInteger(e.a) && Number.isInteger(e.b),
});

// ---------- Zustand ----------

const zustand = {
  runde: 0, // zählt hoch; laufende Bewegungen einer alten Runde brechen ab
  modus: 'weide',
  kuehe: [],
  gewaehlt: null, // Weide: erste Kuh
  zweite: null, // Weide: zweite Kuh, solange ein falscher Versuch zu sehen ist
  offen: [], // Verstecken: aufgedeckte Kühe
  gefunden: [], // [{ links, rechts }]
  gesperrt: false,
  zeitgeber: 0,
  versuche: 0,
  daneben: 0,
};

const $ = (id) => document.getElementById(id);
const dom = {
  buehne: $('buehne'),
  weide: $('weide'),
  plaetze: $('plaetze'),
  effekte: $('effekte'),
  finale: $('finale'),
  finalePaare: $('finale-paare'),
  nochmal: $('nochmal'),
  herzen: $('herzen'),
  herzenReihe: $('herzen-reihe'),
  herzenText: $('herzen-text'),
  kette: $('kette'),
  ketteRahmen: $('kette-rahmen'),
  ketteUeber: $('kette-ueber'),
  zahlA: $('zahl-a'),
  zahlB: $('zahl-b'),
  summe: $('summe'),
  ansage: $('ansage'),
  rundeInfo: $('runde-info'),
  paareInfo: $('paare-info'),
};

const bewegungAus = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
const zwischen = (x, min, max) => Math.max(min, Math.min(max, x));
const mitte = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// ---------- Bausteine (SVG) ----------

function zahlText(zahl, x) {
  const groesse = String(zahl).length > 1 ? 32 : 44;
  return `<text x="${x}" y="54" font-size="${groesse}" text-anchor="middle" dominant-baseline="central">${zahl}</text>`;
}

/** Herzhälfte als Ballon mit Schnur. */
function ballonSvg(zahl, seite) {
  const glanz = seite === 'links' ? 'M17,30 C17,21 23,15 31,14' : 'M77,16 C82,13 88,13 93,16';
  return `<svg class="ballon" viewBox="0 0 120 114" focusable="false" aria-hidden="true">
    <path class="ballon__schnur" d="M60,100 C57,104 63,109 60,114"/>
    <path class="ballon__haelfte" d="${seite === 'links' ? HERZ_LINKS : HERZ_RECHTS}"/>
    <path class="ballon__glanz" d="${glanz}"/>
    ${zahlText(zahl, ZAHL_X[seite])}
  </svg>`;
}

/** Ganzes Herz mit beiden Zahlen (nach dem Verlieben, im Finale, klein im Verlauf). */
function herzGanzSvg(links, rechts, klasse = 'herz-ganz') {
  return `<svg class="${klasse}" viewBox="0 0 120 106" focusable="false" aria-hidden="true">
    <path class="herz-ganz__flaeche" d="${HERZ_GANZ}"/>
    <path class="herz-ganz__naht" d="${RISS}"/>
    ${zahlText(links, ZAHL_X.links)}${zahlText(rechts, ZAHL_X.rechts)}
  </svg>`;
}

/** Kleines Herz für den Fortschritt oben. */
function herzKleinSvg() {
  return `<svg class="herz-klein" viewBox="0 0 120 106" focusable="false" aria-hidden="true">
    <path class="herz-klein__flaeche" d="${HERZ_GANZ}"/>
    <path class="herz-klein__riss" d="${RISS}"/>
  </svg>`;
}

/**
 * Busch aus mehreren Klecksen. Erst alle mit dickem Rand, dann alle noch einmal ohne Rand darüber:
 * So bleibt nur der äußere Umriss stehen. Bei manchen Büschen guckt ein Kuhschwanz heraus.
 */
function buschSvg(zufall = Math.random) {
  const teile = [
    [58, 66, 46, 40],
    [104, 48, 52, 44],
    [150, 66, 46, 40],
    [42, 94, 38, 28],
    [100, 92, 60, 32],
    [158, 94, 38, 28],
  ].map(([x, y, rx, ry]) => klecks(zufall, x, y, rx, ry, 0.08, 9));
  const boegen = [
    [64, 60],
    [108, 38],
    [146, 62],
    [84, 90],
    [130, 88],
  ]
    .map(([x, y]) => `<path class="busch__bogen" d="M${x - 10},${y + 3} Q${x},${y - 6} ${x + 10},${y + 3}"/>`)
    .join('');
  const beeren = [
    [70, 78],
    [124, 66],
    [152, 84],
    [96, 54],
  ]
    .map(([x, y]) => `<path class="busch__beere" d="${klecks(zufall, x + (zufall() - 0.5) * 8, y + (zufall() - 0.5) * 8, 5, 5, 0.12, 6)}"/>`)
    .join('');
  let schwanz = '';
  if (zufall() < 0.5) {
    const rechts = zufall() < 0.5;
    const s = rechts ? 1 : -1;
    const x0 = rechts ? 190 : 10;
    schwanz = `<g class="busch__schwanz">
      <path class="busch__linie" d="M${x0},100 C${x0 + 14 * s},98 ${x0 + 18 * s},86 ${x0 + 14 * s},76"/>
      <path class="busch__quaste" d="${klecks(zufall, x0 + 14 * s, 71, 6, 8, 0.2, 6)}"/>
    </g>`;
  }
  return `<svg class="busch" viewBox="0 0 200 124" focusable="false" aria-hidden="true">
    ${schwanz}
    ${teile.map((d) => `<path class="busch__umriss" d="${d}"/>`).join('')}
    ${teile.map((d) => `<path class="busch__flaeche" d="${d}"/>`).join('')}
    ${boegen}${beeren}
  </svg>`;
}

function blumeSvg(zufall = Math.random) {
  const bluete = (x, y, r, klasse) => {
    let blaetter = '';
    for (let i = 0; i < 5; i++) {
      const w = (i / 5) * Math.PI * 2 + zufall();
      blaetter += `<path class="${klasse}" d="${klecks(zufall, x + Math.cos(w) * r, y + Math.sin(w) * r, r * 0.75, r * 0.7, 0.15, 6)}"/>`;
    }
    return `${blaetter}<path class="f-creme" d="${klecks(zufall, x, y, r * 0.6, r * 0.6, 0.1, 6)}"/>`;
  };
  return `<svg class="blume strich" viewBox="0 0 120 80" focusable="false" aria-hidden="true">
    <path class="f-keine" d="M40,78 C40,64 36,52 38,40 M80,78 C80,66 84,58 82,48 M60,78 C58,72 62,68 60,64"/>
    <path class="f-wiese" d="M40,64 C30,60 26,52 28,46 C36,50 40,56 40,64 Z"/>
    <path class="f-wiese" d="M80,70 C90,66 94,60 92,54 C84,57 80,62 80,70 Z"/>
    ${bluete(38, 36, 9, 'blume__blatt')}${bluete(82, 44, 8, 'f-himmel')}
  </svg>`;
}

// ---------- Weide aufbauen ----------

function baueKuh(daten) {
  const blick = Math.random() < 0.5 ? 'rechts' : 'links';
  const svg = erzeugeKuh();
  const figur = el('span', { class: 'figur', dataset: { blick } });
  figur.innerHTML = `<span class="ballon-gruppe">${ballonSvg(daten.zahl, daten.seite)}</span><span class="kuh-bild">${svg}</span>`;
  figur.querySelector('.kuh')?.setAttribute('aria-hidden', 'true');

  const stand = el('span', { class: 'platz__stand' }, figur);
  // jede Kuh steht ein bisschen anders, damit es nach Weide aussieht und nicht nach Tabelle
  stand.style.setProperty('--x', `${((Math.random() - 0.5) * 10).toFixed(1)}%`);
  stand.style.setProperty('--y', `${((Math.random() - 0.5) * 8).toFixed(1)}%`);
  stand.style.setProperty('--schaukeln', `${(Math.random() * -3).toFixed(2)}s`);

  const knopf = el('button', { type: 'button', class: 'platz', dataset: { id: String(daten.id) } }, stand);
  knopf.insertAdjacentHTML('beforeend', blumeSvg());
  if (zustand.modus === 'verstecken') {
    stand.insertAdjacentHTML('beforeend', buschSvg());
  }

  return { ...daten, svg, blick, knopf, figur, versteckt: zustand.modus === 'verstecken', weg: false };
}

function beschrifte(kuh) {
  let text;
  if (kuh.weg) text = 'Blume';
  else if (kuh.versteckt) text = 'Busch, dahinter versteckt sich eine Kuh';
  else text = `Kuh mit der Zahl ${kuh.zahl}`;
  kuh.knopf.setAttribute('aria-label', text);
  kuh.knopf.setAttribute('aria-pressed', String(zustand.gewaehlt === kuh));
}

function ordneAn() {
  const n = zustand.kuehe.length;
  if (!n) return;
  const stil = getComputedStyle(dom.plaetze);
  const breite = dom.plaetze.clientWidth - parseFloat(stil.paddingLeft) - parseFloat(stil.paddingRight);
  const hoehe = dom.plaetze.clientHeight - parseFloat(stil.paddingTop) - parseFloat(stil.paddingBottom);
  if (breite <= 0 || hoehe <= 0) return;
  const { spalten, zeilen } = raster(n, breite, hoehe, FIGUR_HOEHE);
  const zelleB = breite / spalten;
  const zelleH = hoehe / zeilen;
  const figur = Math.min(zelleB * 0.86, (zelleH * 0.92) / FIGUR_HOEHE, 340);
  dom.plaetze.style.setProperty('--zelle-b', `${Math.floor(zelleB)}px`);
  dom.plaetze.style.setProperty('--zelle-h', `${Math.floor(zelleH)}px`);
  dom.plaetze.style.setProperty('--b', `${Math.floor(figur)}px`);
}

function starteRunde() {
  zustand.runde += 1;
  clearTimeout(zustand.zeitgeber);
  dom.effekte.replaceChildren();
  zustand.modus = einst.get('modus');
  zustand.gewaehlt = null;
  zustand.zweite = null;
  zustand.offen = [];
  zustand.gefunden = [];
  zustand.gesperrt = false;
  zustand.versuche = 0;
  zustand.daneben = 0;

  const daten = neueRunde({ anzahl: einst.get('paare'), mitNull: einst.get('null') === 'ja' });
  zustand.kuehe = daten.map(baueKuh);
  zustand.kuehe.forEach((kuh, i) => {
    kuh.knopf.style.setProperty('--i', String(i));
    kuh.knopf.dataset.versteckt = kuh.versteckt ? 'ja' : 'nein';
    beschrifte(kuh);
  });

  dom.weide.dataset.modus = zustand.modus;
  delete dom.weide.dataset.liebe;
  delete dom.buehne.dataset.finale;
  dom.finale.hidden = true;
  dom.plaetze.hidden = false;
  dom.plaetze.dataset.kommt = bewegungAus() ? 'nein' : 'ja';
  dom.plaetze.replaceChildren(...zustand.kuehe.map((kuh) => kuh.knopf));
  ordneAn();
  zeichneHerzen();
  zeigeAufgabe(null, null);
  zeigeRundeInfo();
  sage(
    zustand.modus === 'verstecken'
      ? `${zustand.kuehe.length} Kühe haben sich versteckt. Finde zwei, die zusammen ${ZIEL} sind.`
      : `${zustand.kuehe.length} Kühe stehen auf der Weide. Finde zwei, die zusammen ${ZIEL} sind.`,
  );
}

// ---------- Anzeige ----------

function sage(text) {
  dom.ansage.textContent = text;
}

function zeichneHerzen() {
  const n = zustand.kuehe.length / 2;
  const herzen = [];
  for (let i = 0; i < n; i++) {
    const herz = el('span', { class: 'herzen__platz', dataset: { voll: i < zustand.gefunden.length ? 'ja' : 'nein' } });
    herz.innerHTML = herzKleinSvg();
    herzen.push(herz);
  }
  dom.herzenReihe.replaceChildren(...herzen);
  dom.herzenText.textContent = `${zustand.gefunden.length} von ${n} Pärchen gefunden – Verlauf anzeigen`;
}

function fuelleHerz(index) {
  const herz = dom.herzenReihe.children[index];
  if (!herz) return;
  herz.dataset.voll = 'ja';
  dom.herzenText.textContent = `${zustand.gefunden.length} von ${zustand.kuehe.length / 2} Pärchen gefunden – Verlauf anzeigen`;
}

function setzeZahl(feld, zahl) {
  feld.textContent = zahl === null ? '' : String(zahl);
  feld.dataset.leer = zahl === null ? 'ja' : 'nein';
}

/** Plusaufgabe und Rechenkette unten. a: erste Kuh (rot), b: zweite Kuh (blau). */
function zeigeAufgabe(a, b) {
  setzeZahl(dom.zahlA, a);
  setzeZahl(dom.zahlB, b);
  const beide = a !== null && b !== null;
  const summe = beide ? a + b : ZIEL;
  dom.summe.textContent = String(summe);
  dom.summe.dataset.zustand = beide ? (summe === ZIEL ? 'richtig' : 'daneben') : 'ziel';

  const rot = a ?? 0;
  const blau = b ?? 0;
  const perlen = [];
  for (let i = 0; i < ZIEL; i++) {
    const art = i < rot ? 'rot' : i < rot + blau ? 'blau' : 'leer';
    perlen.push(el('span', { class: 'perle', dataset: { art } }));
    if (i === ZIEL / 2 - 1) perlen.push(el('span', { class: 'kette__trenner' }));
  }
  dom.ketteRahmen.replaceChildren(...perlen);
  const zuViel = Math.max(0, rot + blau - ZIEL);
  dom.ketteUeber.replaceChildren(
    ...Array.from({ length: zuViel }, (_, i) => el('span', { class: 'perle', dataset: { art: 'blau' }, style: `--i:${i}` })),
  );
  dom.kette.dataset.zustand = beide ? (summe === ZIEL ? 'voll' : summe < ZIEL ? 'luecke' : 'zuviel') : 'offen';
}

function zeigeRundeInfo() {
  const n = zustand.kuehe.length / 2;
  const teile = [`${n} Pärchen, davon ${zustand.gefunden.length} gefunden.`];
  if (zustand.modus === 'weide') {
    teile.push(
      zustand.versuche
        ? `Bisher ${zustand.versuche} Versuche, ${zustand.daneben} davon haben noch nicht gepasst.`
        : 'Noch kein Versuch.',
    );
  }
  dom.rundeInfo.textContent = teile.join(' ');
}

// ---------- Spielen ----------

function kuhVon(knopf) {
  return zustand.kuehe.find((k) => String(k.id) === knopf.dataset.id);
}

dom.plaetze.addEventListener('click', (ereignis) => {
  const knopf = ereignis.target.closest('.platz');
  if (!knopf) return;
  const kuh = kuhVon(knopf);
  if (!kuh || kuh.weg || zustand.gesperrt) return;
  if (zustand.modus === 'verstecken') tippeVerstecken(kuh);
  else tippeWeide(kuh);
});

function huepf(kuh) {
  if (bewegungAus()) return;
  kuh.figur.classList.remove('huepft');
  void kuh.figur.offsetWidth;
  kuh.figur.classList.add('huepft');
}

function kopfschuetteln(kuh) {
  if (bewegungAus()) return;
  kuh.figur.classList.remove('nein');
  void kuh.figur.offsetWidth;
  kuh.figur.classList.add('nein');
}

function waehle(kuh) {
  zustand.gewaehlt = kuh;
  kuh.knopf.dataset.gewaehlt = 'ja';
  beschrifte(kuh);
  huepf(kuh);
  zeigeAufgabe(kuh.zahl, null);
  sage(`${kuh.zahl}. Wer ist in die ${kuh.zahl} verliebt?`);
}

function waehleAb() {
  const kuh = zustand.gewaehlt;
  zustand.gewaehlt = null;
  if (kuh) {
    delete kuh.knopf.dataset.gewaehlt;
    beschrifte(kuh);
  }
  zeigeAufgabe(null, null);
}

function beendeRueckmeldung() {
  clearTimeout(zustand.zeitgeber);
  if (zustand.zweite) {
    zustand.zweite.figur.classList.remove('nein');
    delete zustand.zweite.knopf.dataset.daneben;
    zustand.zweite = null;
  }
}

function tippeWeide(kuh) {
  beendeRueckmeldung();
  const erste = zustand.gewaehlt;
  if (!erste) {
    waehle(kuh);
    return;
  }
  if (erste === kuh) {
    waehleAb();
    return;
  }

  zustand.versuche += 1;
  log.hinzu({ a: erste.zahl, b: kuh.zahl });
  verlaufsAnsicht?.aktualisiere();
  zeigeAufgabe(erste.zahl, kuh.zahl);

  if (sindVerliebt(erste.zahl, kuh.zahl)) {
    verlieben(erste, kuh);
  } else {
    zustand.daneben += 1;
    zustand.zweite = kuh;
    kuh.knopf.dataset.daneben = 'ja';
    kopfschuetteln(kuh);
    sage(`${erste.zahl} und ${kuh.zahl} sind zusammen ${erste.zahl + kuh.zahl}. Das sind ${erste.zahl + kuh.zahl < ZIEL ? 'zu wenig' : 'zu viele'}.`);
    zustand.zeitgeber = setTimeout(() => {
      beendeRueckmeldung();
      if (zustand.gewaehlt) zeigeAufgabe(zustand.gewaehlt.zahl, null);
    }, RUECKMELDUNG_FALSCH);
  }
  zeigeRundeInfo();
}

function decke(kuh, auf) {
  kuh.versteckt = !auf;
  kuh.knopf.dataset.versteckt = auf ? 'nein' : 'ja';
  beschrifte(kuh);
}

function versteckeOffene() {
  clearTimeout(zustand.zeitgeber);
  for (const kuh of zustand.offen) decke(kuh, false);
  zustand.offen = [];
  zeigeAufgabe(null, null);
}

function tippeVerstecken(kuh) {
  if (!kuh.versteckt) return;
  // zwei falsche sind noch offen: sofort zudecken und mit dieser Kuh neu anfangen
  if (zustand.offen.length === 2) versteckeOffene();

  decke(kuh, true);
  zustand.offen.push(kuh);
  if (zustand.offen.length === 1) {
    zeigeAufgabe(kuh.zahl, null);
    sage(`${kuh.zahl}. Wo versteckt sich die verliebte Zahl?`);
    return;
  }

  const [a, b] = zustand.offen;
  zeigeAufgabe(a.zahl, b.zahl);
  if (sindVerliebt(a.zahl, b.zahl)) {
    // kurz stehen lassen, damit man beide Zahlen sieht, dann verlieben
    zustand.offen = [];
    zustand.gesperrt = true;
    const runde = zustand.runde;
    zustand.zeitgeber = setTimeout(() => {
      if (runde === zustand.runde) verlieben(a, b);
    }, VERSTECKEN_SEHEN);
  } else {
    sage(`${a.zahl} und ${b.zahl} sind zusammen ${a.zahl + b.zahl}. Die beiden verstecken sich wieder.`);
    zustand.zeitgeber = setTimeout(versteckeOffene, VERSTECKEN_WIEDER);
  }
}

// ---------- Verlieben ----------

/**
 * Lässt ein fest positioniertes Element zu einer neuen Lage (left, top, width, height in px) gleiten
 * und schreibt die Lage danach fest in den Stil.
 */
async function gleite(elem, ziel, dauer, easing = 'cubic-bezier(0.45, 0, 0.3, 1)') {
  const ende = Object.fromEntries(Object.entries(ziel).map(([k, v]) => [k, `${v}px`]));
  if (dauer > 0) {
    const anfang = Object.fromEntries(Object.keys(ende).map((k) => [k, elem.style[k]]));
    const anim = elem.animate([anfang, ende], { duration: dauer, easing, fill: 'forwards' });
    try {
      await anim.finished;
    } catch {
      return; // abgebrochen
    }
    Object.assign(elem.style, ende);
    anim.cancel();
  } else {
    Object.assign(elem.style, ende);
  }
}

/** Nimmt die Figur aus ihrem Platz und legt sie an derselben Stelle in die Effekt-Ebene. */
function hebeHeraus(kuh) {
  const r = kuh.figur.getBoundingClientRect();
  Object.assign(kuh.figur.style, {
    position: 'fixed',
    left: `${r.left}px`,
    top: `${r.top}px`,
    width: `${r.width}px`,
    height: `${r.height}px`,
  });
  dom.effekte.append(kuh.figur);
  kuh.weg = true;
  kuh.knopf.dataset.leer = 'ja';
  kuh.knopf.disabled = true;
  delete kuh.knopf.dataset.gewaehlt;
  beschrifte(kuh);
  return r;
}

function kleineHerzen(x, y, breite) {
  if (bewegungAus()) return;
  for (let i = 0; i < 4; i++) {
    const herz = el('span', { class: 'herzchen' });
    herz.innerHTML = herzKleinSvg();
    const groesse = breite * (0.2 + Math.random() * 0.1);
    Object.assign(herz.style, {
      left: `${x + (i - 1.5) * breite * 0.42 - groesse / 2}px`,
      top: `${y - groesse / 2}px`,
      width: `${groesse}px`,
    });
    dom.effekte.append(herz);
    const hoch = breite * (0.45 + Math.random() * 0.35);
    herz
      .animate(
        [
          { transform: 'translate(0, 0) scale(0.4)', opacity: 0 },
          { transform: `translate(${(Math.random() - 0.5) * 20}px, ${-hoch * 0.4}px) scale(1)`, opacity: 1, offset: 0.3 },
          { transform: `translate(${(Math.random() - 0.5) * 40}px, ${-hoch}px) scale(0.9)`, opacity: 0 },
        ],
        { duration: 1300 + i * 120, delay: i * 90, easing: 'ease-out', fill: 'forwards' },
      )
      .finished.then(() => herz.remove(), () => herz.remove());
  }
}

async function verlieben(a, b) {
  const runde = zustand.runde;
  const ruhig = bewegungAus();
  const nochDa = () => runde === zustand.runde;

  zustand.gesperrt = true;
  zustand.gewaehlt = null;
  const [links, rechts] = a.seite === 'links' ? [a, b] : [b, a];
  zustand.gefunden.push({ links, rechts });
  const index = zustand.gefunden.length - 1;
  const letztes = zustand.gefunden.length === zustand.kuehe.length / 2;
  sage(`${links.zahl} und ${rechts.zahl} sind verliebt! Zusammen sind sie ${ZIEL}.`);
  zeigeRundeInfo();

  // 1. Die beiden laufen in die Mitte der Weide, schauen sich an und werden etwas größer.
  //    Die anderen Kühe treten so lange zurück.
  dom.weide.dataset.liebe = 'ja';
  const rL = hebeHeraus(links);
  const rR = hebeHeraus(rechts);
  const wr = dom.weide.getBoundingClientRect();
  const nahAnteil = 0.12; // so weit stehen die Köpfe übereinander
  const skala = Math.max(1, Math.min(1.35, (wr.width * 0.86) / (rL.width * (2 - nahAnteil)), (wr.height * 0.78) / rL.height));
  const w = rL.width * skala;
  const h = rL.height * skala;
  const paarBreite = w * (2 - nahAnteil);
  const zielLinks = wr.left + (wr.width - paarBreite) / 2;
  const zielOben = wr.top + (wr.height - h) / 2 + wr.height * 0.05;
  links.figur.dataset.blick = 'rechts';
  rechts.figur.dataset.blick = 'links';
  links.figur.classList.add('laeuft');
  rechts.figur.classList.add('laeuft');
  const weg = Math.max(
    Math.hypot(mitte(rL).x - (zielLinks + w / 2), mitte(rL).y - (zielOben + h / 2)),
    Math.hypot(mitte(rR).x - (zielLinks + paarBreite - w / 2), mitte(rR).y - (zielOben + h / 2)),
  );
  const dauer1 = ruhig ? 0 : zwischen(weg * 1.2, 500, 1100);
  await Promise.all([
    gleite(links.figur, { left: zielLinks, top: zielOben, width: w, height: h }, dauer1),
    gleite(rechts.figur, { left: zielLinks + paarBreite - w, top: zielOben, width: w, height: h }, dauer1),
  ]);
  if (!nochDa()) return;
  links.figur.classList.remove('laeuft');
  rechts.figur.classList.remove('laeuft');

  // 2. Die Herzhälften fliegen zusammen.
  const gruppen = [links, rechts].map((k) => k.figur.querySelector('.ballon-gruppe'));
  const gL = gruppen[0].getBoundingClientRect();
  const gR = gruppen[1].getBoundingClientRect();
  const herzX = zielLinks + paarBreite / 2 - gL.width / 2;
  const herzY = Math.max(zielOben - h * 0.1, wr.top + 4);
  const dauer2 = ruhig ? 0 : 420;
  // in die Effekt-Ebene, damit sie unabhängig von den Kühen fliegen
  for (const [g, r] of [
    [gruppen[0], gL],
    [gruppen[1], gR],
  ]) {
    g.classList.add('fliegt');
    Object.assign(g.style, {
      position: 'fixed',
      bottom: 'auto',
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    });
    dom.effekte.append(g);
  }
  await Promise.all(gruppen.map((g) => gleite(g, { left: herzX, top: herzY }, dauer2)));
  if (!nochDa()) return;

  // 3. Ein ganzes Herz. Die beiden kuscheln.
  const herz = el('span', { class: 'herz-flug' });
  herz.innerHTML = herzGanzSvg(links.zahl, rechts.zahl);
  Object.assign(herz.style, { left: `${herzX}px`, top: `${herzY}px`, width: `${gL.width}px` });
  dom.effekte.append(herz);
  gruppen.forEach((g) => g.remove());
  links.figur.classList.add('kuschelt');
  rechts.figur.classList.add('kuschelt');
  if (!ruhig) {
    herz.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(0.96)' }, { transform: 'scale(1)' }], {
      duration: 620,
      easing: 'ease-out',
    });
  }
  kleineHerzen(herzX + gL.width / 2, herzY + gL.height * 0.2, gL.width);
  await warte(KUSCHELN);
  if (!nochDa()) return;

  // 4. Das Herz fliegt nach oben zu den Herzen, das Pärchen läuft davon. Weiterspielen geht schon.
  zustand.gesperrt = false;
  delete dom.weide.dataset.liebe;
  zeigeAufgabe(null, null);

  const platz = dom.herzenReihe.children[index];
  const herzFlug = (async () => {
    const ziel = platz?.getBoundingClientRect();
    const start = herz.getBoundingClientRect();
    if (ziel && !ruhig) {
      const anim = herz.animate(
        [
          { transform: 'translate(0, 0) scale(1)' },
          {
            transform: `translate(${mitte(ziel).x - mitte(start).x}px, ${mitte(ziel).y - mitte(start).y}px) scale(${ziel.width / start.width})`,
          },
        ],
        { duration: 750, easing: 'cubic-bezier(0.5, 0, 0.3, 1)', fill: 'forwards' },
      );
      try {
        await anim.finished;
      } catch {
        return;
      }
    }
    herz.remove();
    if (nochDa()) fuelleHerz(index);
  })();

  const nachRechts = Math.random() < 0.5;
  for (const k of [links, rechts]) {
    k.figur.classList.remove('kuschelt');
    k.figur.dataset.blick = nachRechts ? 'rechts' : 'links';
  }
  const weglaufen = (async () => {
    if (ruhig) {
      await warte(300);
    } else {
      links.figur.classList.add('laeuft');
      rechts.figur.classList.add('laeuft');
      // wer in Laufrichtung vorne steht, läuft ein kleines Stück voraus
      const strecke = nachRechts ? window.innerWidth + 40 - zielLinks : -(zielLinks + paarBreite + 40);
      const dauer = zwischen(Math.abs(strecke) / LAUFTEMPO, 900, 2400);
      const [vorn, hinten] = nachRechts ? [rechts, links] : [links, rechts];
      const losLaufen = 'cubic-bezier(0.4, 0, 0.9, 0.6)';
      await Promise.all([
        gleite(vorn.figur, { left: parseFloat(vorn.figur.style.left) + strecke }, dauer, losLaufen),
        gleite(hinten.figur, { left: parseFloat(hinten.figur.style.left) + strecke }, dauer + 140, losLaufen),
      ]);
    }
    links.figur.remove();
    rechts.figur.remove();
  })();

  await Promise.all([herzFlug, weglaufen]);
  if (!nochDa()) return;
  if (letztes) zeigeFinale();
}

// ---------- Finale ----------

function zeigeFinale() {
  const ruhig = bewegungAus();
  const paare = zustand.gefunden.map(({ links, rechts }, i) => {
    const kuehe = el('span', { class: 'paar__kuehe' });
    kuehe.innerHTML =
      `<span class="paar__kuh" data-blick="rechts">${links.svg}</span>` +
      `<span class="paar__kuh" data-blick="links">${rechts.svg}</span>`;
    const herz = el('span', { class: 'paar__herz' });
    herz.innerHTML = herzGanzSvg(links.zahl, rechts.zahl);
    return el(
      'div',
      { class: 'paar', style: `--i:${i}`, role: 'img', 'aria-label': `${links.zahl} plus ${rechts.zahl} gleich ${ZIEL}` },
      herz,
      kuehe,
      el('span', { class: 'paar__aufgabe', 'aria-hidden': 'true', text: `${links.zahl} + ${rechts.zahl} = ${ZIEL}` }),
    );
  });
  dom.finalePaare.replaceChildren(...paare);
  dom.finale.dataset.ruhig = ruhig ? 'ja' : 'nein';
  dom.finale.style.setProperty('--paare', String(paare.length));
  dom.finale.hidden = false;
  dom.plaetze.hidden = true;
  dom.buehne.dataset.finale = 'ja';
  ordneFinaleAn();
  sage(`Alle ${paare.length} Pärchen haben sich gefunden: ${zustand.gefunden.map((p) => `${p.links.zahl} und ${p.rechts.zahl}`).join(', ')}.`);
  zeigeRundeInfo();
}

/** Pärchen im Finale so groß wie möglich, ohne dass etwas herausragt. */
function ordneFinaleAn() {
  if (dom.finale.hidden) return;
  const n = dom.finalePaare.children.length;
  const breite = dom.finalePaare.clientWidth;
  const hoehe = dom.finalePaare.clientHeight;
  if (!n || breite <= 0 || hoehe <= 0) return;
  // ein Pärchen: Herz, zwei Kühe, Plusaufgabe – etwa 1,0 mal so hoch wie breit, dazu Abstände
  const { groesse } = raster(n, breite, hoehe, 1.04);
  dom.finale.style.setProperty('--paar-b', `${Math.floor(Math.min(groesse * 0.88, 300))}px`);
}

dom.nochmal.addEventListener('click', starteRunde);

// ---------- Elternbereich ----------

function verbindeAuswahl(name, beiAenderung) {
  const knoepfe = document.querySelectorAll(`input[name="${name}"]`);
  for (const knopf of knoepfe) {
    knopf.addEventListener('change', () => {
      if (knopf.checked) beiAenderung(knopf.value);
    });
  }
  return (wert) => {
    for (const knopf of knoepfe) knopf.checked = knopf.value === wert;
  };
}

function zeigePaareInfo() {
  const paare = allePaare(einst.get('null') === 'ja');
  dom.paareInfo.textContent = `„Alle“ sind ${paare.length} Pärchen: ${paare.map(([a, b]) => `${a} + ${b}`).join(', ')}.`;
}

function zeigeModusHinweis() {
  for (const p of document.querySelectorAll('[data-modus-hinweis]')) {
    p.hidden = p.dataset.modusHinweis !== einst.get('modus');
  }
}

function zeigeKette() {
  dom.kette.hidden = einst.get('kette') === 'nein';
}

function richteElternEin() {
  const pruefe = (schluessel, erlaubt, standard) => {
    if (!erlaubt.includes(einst.get(schluessel))) einst.set(schluessel, standard);
  };
  pruefe('modus', ['weide', 'verstecken'], 'weide');
  pruefe('paare', ['3', '4', 'alle'], '4');
  pruefe('null', ['nein', 'ja'], 'nein');
  pruefe('kette', ['ja', 'nein'], 'ja');

  verbindeAuswahl('modus', (wert) => {
    einst.set('modus', wert);
    zeigeModusHinweis();
    starteRunde();
  })(einst.get('modus'));

  verbindeAuswahl('paare', (wert) => {
    einst.set('paare', wert);
    starteRunde();
  })(einst.get('paare'));

  verbindeAuswahl('null', (wert) => {
    einst.set('null', wert);
    zeigePaareInfo();
    starteRunde();
  })(einst.get('null'));

  verbindeAuswahl('kette', (wert) => {
    einst.set('kette', wert);
    zeigeKette();
  })(einst.get('kette'));

  $('neue-runde').addEventListener('click', starteRunde);
  zeigeModusHinweis();
  zeigePaareInfo();
  zeigeKette();
}

// ---------- Verlauf ----------

const istRichtig = (e) => sindVerliebt(e.a, e.b);

function miniHerz(e) {
  const span = el('span', { class: 'mini-herz', role: 'img', 'aria-label': `Aufgabe: ${e.a} und wer?` });
  span.innerHTML = herzGanzSvg(e.a, '?', 'mini-herz__svg');
  return span;
}

let verlaufsAnsicht = null;

function richteVerlaufEin() {
  verlaufsAnsicht = richteVerlaufsAnsichtEin({
    oeffner: dom.herzen,
    log,
    max: VERLAUF_MAX,
    istRichtig,
    spalten: (e) => ({ aufgabe: miniHerz(e), eingabe: String(e.b), loesung: `richtig: ${ZIEL - e.a}` }),
    andere: [{ leiste: $('eltern'), oeffner: $('eltern-auf') }],
  });
}

// ---------- Start ----------

wendeSchriftAn(allg.get('schrift'));
zeigeHinweisBeimErstenBesuch();
richteVollbildEin($('vollbild'));
richteElternbereichEin({ oeffner: $('eltern-auf'), leiste: $('eltern'), schliesser: $('eltern-zu') });
richteElternEin();
richteVerlaufEin();
new ResizeObserver(() => {
  ordneAn();
  ordneFinaleAn();
}).observe(dom.weide);
starteRunde();
