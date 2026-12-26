// Wichtelzauber: Der Muffel wirft Schneebälle, der Wichtel zaubert sie weg.
// Das Kind sucht sich ein Zauberzeichen aus und malt es im Zauberfenster nach.
// Wahlweise kommen stattdessen Buchstaben und Zahlen (Elternbereich).
// Gelungen: Punkt für den Wichtel. Dreimal abgerutscht oder Zeit um: Der Ball trifft,
// der Muffel schnappt sich ein Geschenk. Wer zuerst 8 hat, gewinnt.
// Mit drei gesammelten Schneebällen darf das Kind selbst werfen (schleuder.js).
// Am Ende bringt der Muffel alle Geschenke zurück, egal wer gewonnen hat,
// und das Kind packt Sachen für beide Figuren aus (sachen.js).

import { einstellungen } from '../../shared/settings.js';
import { erzeugeKuh } from '../../shared/cow.js';
import { baueAuswahlChips, el, richteElternbereichEin, richteVollbildEin } from '../../shared/ui.js';
import { zeigeHinweisBeimErstenBesuch } from '../../shared/hinweis.js';
import { ALLE_BUCHSTABEN, ALLE_FORMEN, ALLE_ZAHLEN, FORMEN, holeZeichen } from './zeichen.js';
import { WIRKUNG } from './wirkungen.js';
import { wurfrunde } from './schleuder.js';
import { ARTEN, FIGUREN, SACHEN, STANDARD, holeSache, vorschau } from './sachen.js';
import { klang, setzeKlang, weckeKlang } from './klang.js';

const ZIEL = 8; // Punkte zum Gewinnen, zugleich Zahl der Geschenke
const VERSUCHE = 3; // so oft abrutschen, dann trifft der Schneeball
const LEICHT_AB = 2; // nach so vielen Treffern hintereinander kommt ein leichtes Zeichen
const ABTASTUNG = 2; // Abstand der Messpunkte auf dem Weg
const VORAUS = 8; // so viele Messpunkte darf der Finger vorauseilen (Ecken nicht abkürzen)
const BREITEN = {
  // weg = sichtbare Breite, nah = zählt als „auf dem Weg“, raus = ab hier abgerutscht
  breit: { weg: 25, nah: 13, raus: 21 },
  mittel: { weg: 19, nah: 10, raus: 16 },
  schmal: { weg: 14, nah: 8, raus: 12 },
};
const BALL = 46; // Größe eines Schneeballs in der Szene
const RIESE = 118; // Riesenschneeball: braucht zwei Zauber
const RIESE_KLEIN = 74; // … und schrumpft nach dem ersten
const RIESEN_PAUSE = [2, 4]; // so viele normale Würfe liegen dazwischen (mindestens, höchstens)
const RIESEN_STERNE = 2;
const FUNKEN_MAX = 160;
const KARTEN = 3; // so viele Zauber stehen zur Wahl
const WURF_AB = 3; // mit so vielen gesammelten Schneebällen darf das Kind werfen
const PAKETE = { gewonnen: 2, verloren: 1 }; // so viele Geschenke darf es am Ende auspacken
const EINSTELLUNGS_STAND = 2; // ab 2 sind Zauberzeichen der Standard
const PAPIER = ['--himmel', '--schnauze', '--wiese', '--wiese-hell'];

const einst = einstellungen('wichtelzauber', {
  stand: 0,
  art: 'zauber',
  buchstaben: ALLE_BUCHSTABEN,
  zahlen: ALLE_ZAHLEN,
  tempo: 'ohne',
  breite: 'breit',
  hilfe: 'weg',
  ton: 'an',
  riesen: 'an',
  gefunden: [], // ausgepackte Sachen
  muetze: '',
  schal: '',
  stab: '',
  kopf: '',
  hals: '',
  fuss: '',
});

const $ = (id) => document.getElementById(id);
const brett = $('brett');
const muffel = $('muffel');
const wichtel = $('wichtel');

const spiel = {
  runde: 0, // zählt Neustarts, damit alte Abläufe nicht weiterlaufen
  laeuft: false,
  wichtel: 0,
  muffel: 0,
  zurueck: 0, // Geschenke, die der Muffel am Ende schon zurückgebracht hat
  treffer: 0, // Treffer hintereinander
  bisRiese: 0, // normale Würfe bis zum nächsten Riesenschneeball
  vorrat: 0, // gesammelte Schneebälle für die Schleuder
  beutel: [],
  letztes: '',
};
let zauber = null; // der laufende Zauber im Fenster
let plan = null; // Plätze der Figuren, je nach Format

const bewegungAus = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));
const abstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const nutze = (id, x, y, b, h = b, stil = '') =>
  `<use href="#${id}" x="${x}" y="${y}" width="${b}" height="${h}"${stil ? ` style="${stil}"` : ''}/>`;

function mische(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

/** Bewegung über `dauer` ms; `male(p)` bekommt 0 bis 1. Ohne Bewegung springt sie ans Ende. */
function gleite(dauer, male) {
  if (bewegungAus()) {
    male(1);
    return Promise.resolve();
  }
  return new Promise((fertig) => {
    const beginn = performance.now();
    const bild = (jetzt) => {
      const p = Math.min(1, Math.max(0, (jetzt - beginn) / dauer));
      male(p);
      if (p < 1) requestAnimationFrame(bild);
      else fertig();
    };
    requestAnimationFrame(bild);
  });
}

function bewege(element, klasse) {
  element.classList.remove(klasse);
  void element.getBoundingClientRect();
  element.classList.add(klasse);
}

// ---------- Szene ----------

function richteSzeneEin() {
  const { width, height } = $('szene').getBoundingClientRect();
  if (!width || !height) return;
  // Breite Bildschirme zeigen mehr Landschaft, schmale rücken die Figuren zusammen.
  const breite = Math.round(Math.min(960, Math.max(540, (width / height) * 460)));
  if (plan?.breite === breite) return;
  const rand = Math.round((breite - 540) * 0.16) + 14;
  plan = { breite, wx: rand + 20, mx: breite - rand - 200 };
  $('szene').setAttribute('viewBox', `0 0 ${breite} 460`);
  $('wichtel-platz').setAttribute('transform', `translate(${plan.wx} 150)`);
  $('muffel-platz').setAttribute('transform', `translate(${plan.mx} 132)`);
  $('blase').setAttribute('transform', `translate(${plan.wx + 100} 56)`);
  const mitte = breite / 2;
  $('wald').innerHTML = [[-96, 176, 62], [-46, 160, 76], [24, 182, 56], [-430, 170, 70], [400, 166, 74], [470, 184, 56]]
    .map(([x, y, b]) => nutze('baum', mitte + x, y, b, b * 1.375))
    .join('');
  $('kuhplatz').setAttribute('transform', `translate(${mitte + 60} 200) scale(0.3)`);
  $('kuhplatz').setAttribute('visibility', breite < 700 ? 'hidden' : 'visible'); // sonst steckt sie hinter dem Muffel
  zeigeHaufen();
  zeigeVorrat();
}

const platzImHaufen = (i) => {
  // Pyramide aus 8 Geschenken: 4 unten, 3 darüber, 1 oben
  const [reihe, spalte] = i < 4 ? [0, i] : i < 7 ? [1, i - 4] : [2, 0];
  return [spalte * 38 + [0, 19, 57][reihe], -(reihe + 1) * 34];
};
const ortBeimWichtel = (i) => platzImHaufen(i).map((v, k) => v + [plan.wx - 14, 452][k]);
const ortBeimMuffel = (i) => platzImHaufen(i).map((v, k) => v + [plan.mx + 24, 452][k]);
const maleGeschenk = (nr, [x, y]) => nutze('geschenk', x, y, 38, 38, `--papier: var(${PAPIER[nr % PAPIER.length]})`);

/** Geschenk 7 liegt oben auf dem Haufen und wird zuerst geschnappt. */
function zeigeHaufen(unterwegs = -1) {
  const weg = spiel.muffel - spiel.zurueck;
  let links = '';
  let rechts = '';
  for (let i = 0; i < ZIEL; i++) {
    if (i === unterwegs) continue;
    if (i < ZIEL - weg) links += maleGeschenk(i, ortBeimWichtel(i));
    else rechts += maleGeschenk(i, ortBeimMuffel(ZIEL - 1 - i));
  }
  $('haufen-wichtel').innerHTML = links;
  $('haufen-muffel').innerHTML = rechts;
}

/** Ein Geschenk hüpft im Bogen von einem Haufen zum anderen. */
async function geschenkWandert(nr, von, nach, dauer) {
  const runde = spiel.runde;
  zeigeHaufen(nr);
  klang.geschenk();
  await gleite(dauer, (p) => {
    if (runde !== spiel.runde) return;
    const x = von[0] + (nach[0] - von[0]) * p;
    const y = von[1] + (nach[1] - von[1]) * p - Math.sin(p * Math.PI) * 110;
    $('funken').innerHTML = p < 1 ? maleGeschenk(nr, [x, y]) : '';
  });
  if (runde === spiel.runde) zeigeHaufen();
}

/** Schneeball auf seiner Flugbahn: 0 = Hand des Muffels, 1 = Mütze des Wichtels. */
function setzeBall(p, groesse = BALL) {
  const von = [plan.mx + 14, 190 - (groesse - BALL) * 0.55];
  const nach = [plan.wx + 66, 186];
  const x = von[0] + (nach[0] - von[0]) * p;
  const y = von[1] + (nach[1] - von[1]) * p - Math.sin(p * Math.PI) * (groesse > BALL ? 0 : 40); // flach genug, um unter der Sprechblase zu bleiben
  $('flug').innerHTML = nutze('schneeball', x - groesse / 2, y - groesse / 2, groesse);
  return [x, y];
}

/** Gesammelte Schneebälle neben dem Wichtel, mit dreien darf das Kind werfen. */
function zeigeVorrat(sichtbar = spiel.laeuft) {
  $('vorrat').innerHTML = !sichtbar
    ? ''
    : Array.from(
        { length: WURF_AB },
        (_, i) => `<g opacity="${i < spiel.vorrat ? 1 : 0.28}">${nutze('schneeball', plan.wx + 128 + i * 30, 300, 28)}</g>`,
      ).join('');
}

function sage(text) {
  $('blase').setAttribute('visibility', text ? 'visible' : 'hidden');
  $('blase-text').textContent = text;
  if (text) $('vorlesen').textContent = text;
}

function zeigeStand() {
  const reihe = (id, wer, bild, name, n) => {
    const symbole = Array.from(
      { length: ZIEL },
      (_, i) => `<svg viewBox="0 0 40 40" class="${i < n ? '' : 'leer'}">${nutze(bild, 0, 0, 40)}</svg>`,
    ).join('');
    $(id).innerHTML = `<svg class="stand__wer strich" viewBox="0 0 48 44">${wer}</svg>${symbole}`;
    $(id).setAttribute('aria-label', `${name}: ${n} von ${ZIEL} Punkten`);
  };
  reihe(
    'stand-wichtel',
    '<path class="f-wiese" d="M8,34 C12,20 18,10 32,5 C30,10 33,13 31,16 C36,22 39,28 40,34 C30,30 18,30 8,34Z"/><path class="f-creme" d="M6,33 C16,28 32,28 42,33 L41,40 C31,35 17,35 7,40Z"/>',
    'stern',
    'Wichtel',
    spiel.wichtel,
  );
  reihe(
    'stand-muffel',
    '<path class="zweig" style="stroke-width: 4 !important" d="M15,14 L10,4 M33,14 L38,4"/><path class="f-rinde" d="M8,40 C4,16 44,16 40,40Z"/><path class="f-moos" d="M6,24 C6,8 42,8 42,24 C36,28 32,20 26,25 C20,20 12,28 6,24Z"/><path d="M17,31 v1 M31,31 v1"/>',
    'geschenk',
    'Muffel',
    spiel.muffel,
  );
}

// ---------- Welches Zeichen kommt? ----------

function vorrat() {
  const art = einst.get('art');
  return [
    ...(art === 'zahlen' ? [] : einst.get('buchstaben')),
    ...(art === 'buchstaben' ? [] : einst.get('zahlen')),
  ];
}

function zieheZeichen() {
  const alle = vorrat();
  let wahl;
  if (spiel.treffer >= LEICHT_AB) {
    // zum Durchatmen: eins der Zeichen mit wenigen und einfachen Strichen
    spiel.treffer = 0;
    const schwere = (z) => holeZeichen(z).striche.join('').replace(/[^\d.-]+/g, ' ').trim().split(' ').length;
    const leichte = [...alle].sort((a, b) => schwere(a) - schwere(b)).slice(0, 3);
    wahl = mische(leichte.filter((z) => z !== spiel.letztes))[0] ?? leichte[0];
  } else {
    if (!spiel.beutel.length) {
      spiel.beutel = mische(alle);
      if (spiel.beutel.length > 1 && spiel.beutel.at(-1) === spiel.letztes) spiel.beutel.reverse();
    }
    wahl = spiel.beutel.pop();
  }
  spiel.letztes = wahl;
  return wahl;
}

const formBild = (form) =>
  `<svg class="form" viewBox="-14 -6 128 124" aria-hidden="true" focusable="false">${FORMEN[form].striche.map((d) => `<path d="${d}"/>`).join('')}</svg>`;

/** Karten zur Wahl: immer mindestens ein leichtes und ein schweres Zeichen, nach zwei Treffern nur leichte. */
function zieheKarten(ausser) {
  const frei = mische(ALLE_FORMEN.filter((f) => f !== ausser));
  const leicht = frei.filter((f) => FORMEN[f].kraft === 1);
  const schwer = frei.filter((f) => FORMEN[f].kraft > 1);
  if (spiel.treffer >= LEICHT_AB) {
    spiel.treffer = 0;
    return leicht.slice(0, KARTEN);
  }
  const fest = [leicht[0], schwer[0]];
  return mische([...fest, ...frei.filter((f) => !fest.includes(f)).slice(0, KARTEN - 2)]);
}

/** Das Kind tippt einen Zauber an. */
function waehleZauber(ausser) {
  return new Promise((fertig) => {
    const karten = document.querySelector('.karten');
    karten.replaceChildren(
      ...zieheKarten(ausser).map((form) => {
        const { name, kraft } = FORMEN[form];
        const karte = el('button', { type: 'button', class: 'karte', 'aria-label': `${name}, ${kraft} ${kraft === 1 ? 'Schneeball' : 'Schneebälle'}` });
        const baelle = `<svg viewBox="0 0 40 40">${nutze('schneeball', 0, 0, 40)}</svg>`.repeat(kraft);
        karte.innerHTML = `${formBild(form)}<span class="karte__kraft" aria-hidden="true">${baelle}</span>`;
        karte.dataset.form = form;
        karte.addEventListener('click', () => {
          if ($('auswahl').hidden) return;
          $('auswahl').hidden = true;
          klang.strich();
          fertig(form);
        });
        return karte;
      }),
    );
    $('auswahl').hidden = false;
    $('vorlesen').textContent = 'Such dir einen Zauber aus.';
  });
}

const naechstesZeichen = (ausser) => (einst.get('art') === 'zauber' ? waehleZauber(ausser) : zieheZeichen());

// ---------- Zauberfenster: Nachspuren ----------

function svgTeil(name, attribute) {
  const teil = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [k, v] of Object.entries(attribute)) teil.setAttribute(k, v);
  brett.append(teil);
  return teil;
}

/**
 * Öffnet das Fenster und antwortet mit true (gelungen) oder false (getroffen).
 * `folge` sind beim Riesenschneeball beide Zeichen, `stelle` ist das aktuelle davon.
 */
function oeffneZauber(zeichen, folge = [], stelle = 0) {
  return new Promise((fertig) => {
    zauber = {
      zeichen,
      striche: holeZeichen(zeichen).striche,
      nr: 0, // aktueller Strich
      ort: 0, // aktueller Messpunkt
      punkte: [],
      fehler: 0,
      fehlerImStrich: 0,
      zeit: 0,
      naehe: 0,
      zeiger: null,
      vorbei: false,
      fertig,
    };
    brett.classList.remove('geschafft');
    const name = FORMEN[zeichen]?.name ?? zeichen;
    $('zauber-titel').textContent = `Zauber: ${name}`;
    $('vorlesen').textContent = `Zaubere: ${name}`;
    $('folge').hidden = folge.length === 0;
    $('folge').innerHTML = folge
      .map((f, i) => `<span class="${i < stelle ? 'geschafft' : i > stelle ? 'spaeter' : ''}">${FORMEN[f] ? formBild(f) : f}</span>`)
      .join('');
    const kugel = folge.length === 0 ? 34 : stelle === 0 ? 44 : 38;
    for (const [k, v] of Object.entries({ x: -kugel / 2, y: 24 - kugel / 2, width: kugel, height: kugel })) {
      $('naehe-kugel').setAttribute(k, v);
    }
    $('zauber').hidden = false;
    funken.length = 0;
    maleBrett();
    setzeNaehe(0);
  });
}

function schliesseZauber() {
  $('zauber').hidden = true;
  zauber = null;
}

function maleBrett() {
  const z = zauber;
  const { weg } = BREITEN[einst.get('breite')];
  const nurPunkte = einst.get('hilfe') === 'punkte';
  brett.replaceChildren();
  z.striche.forEach((d, i) => {
    if (nurPunkte && !(i === z.nr && z.fehlerImStrich > 0)) return;
    svgTeil('path', { d, class: i === z.nr ? 'weg weg--jetzt' : 'weg', 'stroke-width': weg });
  });
  z.striche.slice(0, z.nr).forEach((d) => svgTeil('path', { d, class: 'fertig' }));
  if (nurPunkte) {
    for (const d of z.striche) svgTeil('path', { d, class: 'vorbild', transform: 'translate(-34 -8) scale(0.26)' });
  }
  if (z.nr >= z.striche.length) return;

  const d = z.striche[z.nr];
  const zeigeWeg = !nurPunkte || z.fehlerImStrich > 0;
  if (zeigeWeg) svgTeil('path', { d, class: 'mitte' });
  z.spur = svgTeil('path', { d, class: 'fertig' });
  z.laenge = z.spur.getTotalLength();
  const n = Math.round(z.laenge / ABTASTUNG);
  z.punkte = Array.from({ length: n + 1 }, (_, i) => {
    const p = z.spur.getPointAtLength((i / n) * z.laenge);
    return [p.x, p.y];
  });
  z.ort = 0;
  if (!zeigeWeg) {
    const [cx, cy] = z.punkte.at(-1);
    svgTeil('circle', { cx, cy, r: 8, class: 'ziel' });
  }
  const [a, b] = [z.punkte[9], z.punkte[13]];
  const winkel = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  svgTeil('path', { d: 'M-4,-5 L4,0 L-4,5', class: 'pfeil', transform: `translate(${b}) rotate(${winkel})` });
  z.punkt = svgTeil('g', {});
  z.punkt.innerHTML = `<circle class="punkt puls" r="8"/><text class="punkt-zahl" y="3.6">${z.nr + 1}</text>`;
  zeigeSpur();
}

function zeigeSpur() {
  const z = zauber;
  const lang = (z.ort / (z.punkte.length - 1)) * z.laenge;
  z.spur.setAttribute('stroke-dasharray', `${lang} ${z.laenge + 20}`);
  z.spur.setAttribute('visibility', z.ort ? 'visible' : 'hidden');
  z.punkt.setAttribute('transform', `translate(${z.punkte[z.ort]})`);
}

function setzeNaehe(p) {
  $('naehe-ball').setAttribute('transform', `translate(${296 - p * 262} 0)`);
}

function fingerOrt(ereignis) {
  const p = new DOMPoint(ereignis.clientX, ereignis.clientY).matrixTransform(brett.getScreenCTM().inverse());
  return [p.x, p.y];
}

/** Ein kleines Stück Fingerweg. Antwortet mit false, wenn der Strich zu Ende ist. */
function fingerSchritt(p) {
  const z = zauber;
  const { nah, raus } = BREITEN[einst.get('breite')];
  const letzter = z.punkte.length - 1;

  let bester = z.ort;
  for (let i = z.ort + 1; i <= Math.min(z.ort + VORAUS, letzter); i++) {
    const weite = abstand(p, z.punkte[i]);
    if (weite < nah && weite <= abstand(p, z.punkte[bester]) + 0.01) bester = i;
  }
  z.ort = bester;

  if (z.ort >= letzter - 2) {
    const ende = z.punkte[letzter];
    z.zeiger = null;
    z.nr++;
    z.fehlerImStrich = 0;
    maleBrett();
    funkeAm(ende, 14);
    if (z.nr < z.striche.length) klang.strich();
    else beende(true);
    return false;
  }

  let naechster = Infinity;
  for (let i = Math.max(0, z.ort - 12); i <= Math.min(z.ort + 12, letzter); i++) {
    naechster = Math.min(naechster, abstand(p, z.punkte[i]));
  }
  if (naechster > raus) {
    abgerutscht();
    return false;
  }
  return true;
}

function abgerutscht() {
  const z = zauber;
  z.zeiger = null;
  z.fehler++;
  z.fehlerImStrich++;
  klang.daneben();
  bewege(document.querySelector('.zauber__fenster'), 'schuettelt');
  maleBrett();
  if (z.fehler >= VERSUCHE) beende(false);
}

async function beende(gelungen) {
  const z = zauber;
  if (z.vorbei) return;
  z.vorbei = true;
  z.zeiger = null;
  if (gelungen) {
    klang.zauber();
    brett.classList.add('geschafft');
    // Das ganze Zeichen sprüht Funken
    for (const strich of brett.querySelectorAll('.fertig')) {
      const lang = strich.getTotalLength();
      for (let s = 0; s <= lang; s += 9) {
        const p = strich.getPointAtLength(s);
        funkeAm([p.x, p.y], 2);
      }
    }
  }
  await warte(gelungen ? 650 : 550);
  if (zauber !== z) return; // inzwischen neu gestartet
  schliesseZauber();
  z.fertig(gelungen);
}

function richteFingerEin() {
  brett.addEventListener('pointerdown', (ereignis) => {
    const z = zauber;
    if (!z || z.vorbei || z.zeiger) return;
    ereignis.preventDefault();
    const p = fingerOrt(ereignis);
    if (abstand(p, z.punkte[z.ort]) > 20) return; // z. B. Handballen
    try {
      brett.setPointerCapture(ereignis.pointerId);
    } catch {
      /* geht auch ohne */
    }
    z.zeiger = { id: ereignis.pointerId, ort: p };
  });

  brett.addEventListener('pointermove', (ereignis) => {
    const z = zauber;
    if (!z?.zeiger || ereignis.pointerId !== z.zeiger.id) return;
    const teile = ereignis.getCoalescedEvents?.() ?? [];
    for (const teil of teile.length ? teile : [ereignis]) {
      const von = z.zeiger.ort;
      const nach = fingerOrt(teil);
      const n = Math.max(1, Math.ceil(abstand(von, nach) / ABTASTUNG));
      for (let i = 1; i <= n; i++) {
        const p = [von[0] + ((nach[0] - von[0]) * i) / n, von[1] + ((nach[1] - von[1]) * i) / n];
        if (!fingerSchritt(p)) return;
      }
      z.zeiger.ort = nach;
    }
    zeigeSpur();
    funkeAm(z.punkte[z.ort], 2);
  });

  for (const art of ['pointerup', 'pointercancel']) {
    brett.addEventListener(art, (ereignis) => {
      if (zauber?.zeiger?.id === ereignis.pointerId) zauber.zeiger = null;
    });
  }
  // Safari: kein Scrollen und keine Lupe beim Schreiben
  brett.addEventListener('touchstart', (ereignis) => ereignis.preventDefault(), { passive: false });
}

// ---------- Funken an der Fingerspitze ----------

const funken = []; // { x, y, vx, vy, alter, dauer, groesse, farbe } in Bildpunkten
const regen = $('funkenregen');
const stift = regen.getContext('2d');
let funkenfarben = STANDARD.stab.funken; // kommen vom Zauberstab

/** Lässt an einem Ort der Tafel `anzahl` Funken sprühen. */
function funkeAm([x, y], anzahl) {
  if (bewegungAus()) return;
  const p = new DOMPoint(x, y).matrixTransform(brett.getScreenCTM());
  const rand = regen.getBoundingClientRect();
  for (let i = 0; i < anzahl; i++) {
    if (funken.length >= FUNKEN_MAX) funken.shift();
    const winkel = Math.random() * Math.PI * 2;
    const tempo = 50 + Math.random() * 190;
    funken.push({
      x: p.x - rand.left,
      y: p.y - rand.top,
      vx: Math.cos(winkel) * tempo,
      vy: Math.sin(winkel) * tempo - 50,
      alter: 0,
      dauer: 0.5 + Math.random() * 0.5,
      groesse: (0.012 + Math.random() * 0.02) * Math.min(rand.width, rand.height) + 3,
      farbe: funkenfarben[Math.floor(Math.random() * funkenfarben.length)],
    });
  }
}

function maleFunken(sekunden) {
  const dichte = Math.min(2, window.devicePixelRatio || 1);
  const breite = Math.round(regen.clientWidth * dichte);
  const hoehe = Math.round(regen.clientHeight * dichte);
  if (regen.width !== breite || regen.height !== hoehe) {
    regen.width = breite;
    regen.height = hoehe;
  }
  stift.setTransform(dichte, 0, 0, dichte, 0, 0);
  stift.clearRect(0, 0, regen.clientWidth, regen.clientHeight);
  for (let i = funken.length - 1; i >= 0; i--) {
    const f = funken[i];
    f.alter += sekunden;
    if (f.alter >= f.dauer) {
      funken.splice(i, 1);
      continue;
    }
    f.vy += 190 * sekunden;
    f.x += f.vx * sekunden;
    f.y += f.vy * sekunden;
    // kleiner Stern mit vier Zacken, wird beim Verglühen kleiner
    const r = f.groesse * (1 - f.alter / f.dauer) + 1;
    stift.fillStyle = f.farbe;
    stift.beginPath();
    for (let k = 0; k < 8; k++) {
      const weit = k % 2 ? r * 0.36 : r;
      stift.lineTo(f.x + Math.cos((k * Math.PI) / 4) * weit, f.y + Math.sin((k * Math.PI) / 4) * weit);
    }
    stift.fill();
  }
}

// ---------- Uhr: Schneeball im Fenster, Schneeflocken ----------

let letztesBild = 0;
function bild(jetzt) {
  const delta = Math.min(100, jetzt - letztesBild); // Pausen (Tab im Hintergrund) zählen nicht
  letztesBild = jetzt;
  const z = zauber;
  if (z) {
    const sekunden = Number(einst.get('tempo')) || 0;
    if (sekunden && !z.vorbei && $('eltern').hidden) z.zeit += delta / 1000;
    const ziel = Math.min(1, Math.max(z.fehler / VERSUCHE, sekunden ? z.zeit / sekunden : 0));
    z.naehe += (ziel - z.naehe) * (bewegungAus() ? 1 : Math.min(1, delta / 140));
    setzeNaehe(z.naehe);
    if (sekunden && z.zeit >= sekunden && !z.vorbei) beende(false);
    maleFunken(delta / 1000);
  }
  if (!bewegungAus()) {
    [...$('flocken').children].forEach((flocke, i) => {
      flocke.setAttribute('cy', ((i * 67 + jetzt * (0.01 + (i % 3) * 0.005)) % 800) - 400);
    });
  }
  requestAnimationFrame(bild);
}

// ---------- Ablauf ----------

const naechsteRiesenPause = () =>
  RIESEN_PAUSE[0] + Math.floor(Math.random() * (RIESEN_PAUSE[1] - RIESEN_PAUSE[0] + 1));

/** Ist jetzt ein Riesenschneeball dran? Nie, wenn das Kind gerade ein leichtes Zeichen braucht. */
function riesenwurf() {
  if (einst.get('riesen') !== 'an' || spiel.treffer >= LEICHT_AB) return false;
  if (spiel.bisRiese-- > 0) return false;
  spiel.bisRiese = naechsteRiesenPause();
  return true;
}

async function starteSpiel() {
  const runde = ++spiel.runde;
  const aktuell = () => runde === spiel.runde;
  if (zauber) schliesseZauber();
  for (const id of ['auswahl', 'auspacken', 'schrank']) $(id).hidden = true;
  stelleWichtel(0, 0, 0);
  stelleMuffel();
  delete muffel.dataset.nass;
  Object.assign(spiel, { laeuft: true, wichtel: 0, muffel: 0, zurueck: 0, treffer: 0, vorrat: 0, beutel: [], bisRiese: naechsteRiesenPause() });
  $('start-tafel').hidden = true;
  $('tassen').innerHTML = '';
  $('flug').innerHTML = '';
  $('funken').innerHTML = '';
  muffel.classList.remove('huepft');
  wichtel.classList.remove('huepft');
  delete wichtel.dataset.nass;
  delete wichtel.dataset.zauber;
  zeigeStand();
  zeigeHaufen();
  zeigeVorrat();

  while (spiel.wichtel < ZIEL && spiel.muffel < ZIEL) {
    // Der Muffel holt aus und wirft
    const riese = riesenwurf();
    const groesse = riese ? RIESE : BALL;
    sage('');
    muffel.dataset.laune = riese ? 'frech' : 'grimmig';
    muffel.dataset.arm = 'hoch';
    setzeBall(0);
    await warte(riese ? 300 : 650);
    if (!aktuell()) return;
    delete wichtel.dataset.nass;
    delete muffel.dataset.nass;
    if (riese) {
      klang.waechst();
      await gleite(800, (p) => aktuell() && setzeBall(0, BALL + (RIESE - BALL) * p));
      if (!aktuell()) return;
      sage('Oh, ist der groß!');
      await warte(900);
      if (!aktuell()) return;
      sage('');
    }
    muffel.dataset.arm = 'wurf';
    klang.wurf();
    await gleite(riese ? 850 : 650, (p) => aktuell() && setzeBall(p * 0.5, groesse));
    if (!aktuell()) return;
    muffel.dataset.arm = '';

    let zeichen = await naechstesZeichen();
    if (!aktuell()) return;
    let gelungen;
    let groesse2 = groesse;
    if (riese) {
      // Zauberzeichen sucht das Kind einzeln aus, Buchstaben und Zahlen stehen beide schon fest
      const waehlbar = einst.get('art') === 'zauber';
      const folge = [zeichen, waehlbar ? '' : zieheZeichen()];
      gelungen = await oeffneZauber(zeichen, folge, 0);
      if (!aktuell()) return;
      if (gelungen) {
        sammle(zeichen);
        await riesenballSchrumpft(aktuell);
        if (!aktuell()) return;
        groesse2 = RIESE_KLEIN;
        if (waehlbar) folge[1] = await waehleZauber(zeichen);
        if (!aktuell()) return;
        zeichen = folge[1];
        gelungen = await oeffneZauber(zeichen, folge, 1);
      }
    } else {
      gelungen = await oeffneZauber(zeichen);
    }
    if (!aktuell()) return;
    if (gelungen) await zauberGelingt(zeichen, riese ? RIESEN_STERNE : 1, groesse2, aktuell);
    else await schneeballTrifft(aktuell, groesse2);
    if (!aktuell()) return;

    if (spiel.vorrat >= WURF_AB && spiel.wichtel < ZIEL) await kindWirft(aktuell);
    if (!aktuell()) return;
  }
  await beendeSpiel(aktuell);
}

/** Erster Zauber gegen den Riesenschneeball: Er wird kleiner, aber noch ist er da. */
async function riesenballSchrumpft(aktuell) {
  wichtel.dataset.zauber = 'ja';
  sage('Noch ein Zauber!');
  await gleite(700, (p) => aktuell() && setzeBall(0.5, RIESE + (RIESE_KLEIN - RIESE) * p));
  if (!aktuell()) return;
  await warte(700);
  if (!aktuell()) return;
  delete wichtel.dataset.zauber;
  sage('');
}

function sammle(zeichen) {
  spiel.vorrat = Math.min(WURF_AB, spiel.vorrat + (holeZeichen(zeichen).kraft ?? 1));
  zeigeVorrat();
}

function stelleWichtel(dx, dy, drehung) {
  $('wichtel-platz').setAttribute('transform', `translate(${plan.wx + dx} ${150 + dy}) rotate(${drehung} 65 160)`);
}
const stelleMuffel = () => $('muffel-platz').setAttribute('transform', `translate(${plan.mx} 132)`);

function muffelGetroffen() {
  klang.platsch();
  muffel.dataset.nass = 'ja';
  muffel.dataset.laune = 'verdutzt';
  bewege(muffel, 'schuettelt');
}

async function zauberGelingt(zeichen, sterne, groesse, aktuell) {
  spiel.treffer = 0;
  spiel.wichtel = Math.min(ZIEL, spiel.wichtel + sterne);
  wichtel.dataset.zauber = 'ja';
  zeigeStand();
  sammle(zeichen);
  const leere = () => ($('flug').innerHTML = $('funken').innerHTML = '');

  if (WIRKUNG[zeichen]) {
    await WIRKUNG[zeichen]({
      $, plan, groesse, aktuell, gleite, warte, sage, setzeBall, nutze, klang, muffel, leere, stelleWichtel, muffelGetroffen,
      still: bewegungAus(),
      stabspitze: () => [plan.wx + 140, 190],
    });
    if (!aktuell()) return;
    if (bewegungAus()) await warte(700);
  } else {
    const mitte = (plan.wx + plan.mx) / 2 + 60;
    const { wort } = holeZeichen(zeichen);
    if (wort) {
      $('flug').innerHTML = nutze(`ding-${zeichen}`, mitte - 48, 152, 96);
      sage(`${zeichen} wie ${wort}!`);
    } else {
      const n = Number(zeichen);
      const spalten = Math.min(5, n);
      $('flug').innerHTML = Array.from({ length: n }, (_, i) =>
        nutze('stern', mitte - spalten * 20 + (i % 5) * 40, 158 + Math.floor(i / 5) * 42, 38),
      ).join('');
      sage(n === 0 ? 'Null! Weg ist er!' : n === 1 ? '1 Stern!' : `${n} Sterne!`);
    }
    await warte(1900);
  }
  if (!aktuell()) return;
  delete wichtel.dataset.zauber;
  leere();
  sage('');
}

/** Wurfrunde mit der Schleuder: ein Stern ab einem Treffer, pro Treffer ein Geschenk zurück. */
async function kindWirft(aktuell) {
  spiel.vorrat = 0;
  zeigeVorrat(false);
  delete muffel.dataset.nass;
  const treffer = await wurfrunde({
    $, aktuell, sage, nutze, klang, muffel, muffelGetroffen,
    plan: () => plan,
    szene: $('szene'),
    still: bewegungAus(),
    pausiert: () => !$('eltern').hidden,
  });
  if (!aktuell()) return;
  stelleMuffel();
  delete muffel.dataset.nass;
  muffel.dataset.laune = treffer ? 'verdutzt' : 'frech';
  if (treffer) {
    spiel.wichtel = Math.min(ZIEL, spiel.wichtel + 1);
    zeigeStand();
    klang.zauber();
  }
  for (let i = 0; i < treffer && spiel.muffel > 0; i++) {
    const nr = ZIEL - spiel.muffel;
    const platz = spiel.muffel - 1;
    spiel.muffel--;
    await geschenkWandert(nr, ortBeimMuffel(platz), ortBeimWichtel(nr), 550);
    if (!aktuell()) return;
    zeigeStand();
  }
  zeigeVorrat();
  await warte(500);
}

async function schneeballTrifft(aktuell, groesse = BALL) {
  spiel.treffer++;
  await gleite(420, (p) => aktuell() && setzeBall(0.5 + p * 0.5, groesse));
  if (!aktuell()) return;
  $('flug').innerHTML = '';
  klang.platsch();
  wichtel.dataset.nass = groesse === RIESE ? 'riese' : 'ja';
  bewege(wichtel, 'schuettelt');
  sage(groesse === RIESE ? 'Plumps!' : 'Platsch!');
  await warte(700);
  if (!aktuell()) return;
  // Der Muffel schnappt sich das oberste Geschenk
  muffel.dataset.laune = 'frech';
  const nr = ZIEL - 1 - spiel.muffel;
  const platz = spiel.muffel;
  spiel.muffel++;
  await geschenkWandert(nr, ortBeimWichtel(nr), ortBeimMuffel(platz), 750);
  if (!aktuell()) return;
  zeigeStand();
  await warte(700);
}

async function beendeSpiel(aktuell) {
  const wichtelGewinnt = spiel.wichtel >= ZIEL;
  sage('');
  delete wichtel.dataset.nass;
  muffel.dataset.arm = '';
  muffel.dataset.laune = wichtelGewinnt ? 'grimmig' : 'frech';
  bewege(wichtelGewinnt ? wichtel : muffel, 'huepft');
  klang.ende();
  await warte(1700);
  if (!aktuell()) return;

  // Der Muffel bringt alle Geschenke zurück
  muffel.dataset.laune = 'froh';
  while (spiel.zurueck < spiel.muffel) {
    const nr = ZIEL - (spiel.muffel - spiel.zurueck);
    const platz = ZIEL - 1 - nr;
    spiel.zurueck++;
    await geschenkWandert(nr, ortBeimMuffel(platz), ortBeimWichtel(nr), 420);
    if (!aktuell()) return;
  }
  $('tassen').innerHTML = nutze('tasse', plan.wx + 104, 262, 44) + nutze('tasse', plan.mx - 26, 262, 44);
  spiel.laeuft = false;
  zeigeVorrat();
  await warte(900);
  if (!aktuell()) return;
  await packeAus(wichtelGewinnt ? PAKETE.gewonnen : PAKETE.verloren, aktuell);
  if (!aktuell()) return;
  zeigeSchrankKnopf();
  $('ende-text').textContent = wichtelGewinnt ? 'Der Wichtel gewinnt!' : 'Der Muffel gewinnt!';
  $('vorlesen').textContent = `${$('ende-text').textContent} Alle Geschenke sind wieder da.`;
  $('los').setAttribute('aria-label', 'Noch einmal spielen');
  $('start-tafel').hidden = false;
}

// ---------- Geschenke auspacken und Kleiderschrank ----------

const fehlende = () => SACHEN.filter((s) => !einst.get('gefunden').includes(s.id));

function zieheAn() {
  for (const [art, { wer }] of Object.entries(ARTEN)) $(`${wer}-${art}`).innerHTML = holeSache(art, einst.get(art)).svg;
  funkenfarben = holeSache('stab', einst.get('stab')).funken;
}

/** Bei zwei Geschenken ist möglichst eins für den Wichtel und eins für den Muffel. */
function packeEin(anzahl) {
  const alle = mische(fehlende());
  if (anzahl < 2) return alle.slice(0, anzahl);
  const jeEins = Object.keys(FIGUREN).map((wer) => alle.find((s) => ARTEN[s.art].wer === wer)).filter(Boolean);
  return [...jeEins, ...alle.filter((s) => !jeEins.includes(s))].slice(0, anzahl);
}

/** Drei Pakete zur Wahl, `anzahl` davon darf das Kind öffnen. Ist schon alles gefunden, entfällt es. */
async function packeAus(anzahl, aktuell) {
  const inhalt = packeEin(anzahl);
  if (!inhalt.length) return;
  const reihe = $('auspacken-reihe');
  const pakete = [0, 1, 2].map((i) => {
    const paket = el('button', { type: 'button', class: 'paket', 'aria-label': `Geschenk ${i + 1}` });
    paket.innerHTML = `<svg viewBox="0 0 40 40">${nutze('geschenk', 0, 0, 40, 40, `--papier: var(${['--himmel', '--rot', '--wiese'][i]})`)}</svg>`;
    return paket;
  });
  reihe.replaceChildren(...pakete);
  $('auspacken').hidden = false;

  for (const [n, sache] of inhalt.entries()) {
    $('auspacken-text').textContent = n === 0 ? 'Such dir ein Geschenk aus!' : 'Und noch eins!';
    const paket = await new Promise((fertig) => {
      for (const p of pakete) p.onclick = () => !p.classList.contains('offen') && fertig(p);
    });
    if (!aktuell()) return;
    for (const p of pakete) p.onclick = null;
    paket.innerHTML = vorschau(sache.art, sache);
    paket.classList.add('offen');
    paket.setAttribute('aria-label', sache.name);
    const fuer = `Für den ${FIGUREN[ARTEN[sache.art].wer].name}: ${sache.name}!`;
    $('auspacken-text').textContent = fuer;
    $('vorlesen').textContent = fuer;
    klang.zauber();
    einst.set('gefunden', [...einst.get('gefunden'), sache.id]);
    einst.set(sache.art, sache.id); // gleich anziehen
    zieheAn();
    await warte(1700);
    if (!aktuell()) return;
  }
  $('auspacken').hidden = true;
}

function zeigeSchrankKnopf() {
  $('schrank-auf').hidden = einst.get('gefunden').length === 0;
  $('schrank-auf').innerHTML = vorschau('muetze', holeSache('muetze', einst.get('muetze')));
}

let imSchrank = 'wichtel'; // wer gerade angezogen wird

function maleSchrank() {
  const figur = $('schrank-figur');
  figur.setAttribute('viewBox', FIGUREN[imSchrank].sicht);
  figur.innerHTML = `<use href="#${imSchrank}"/>`;
  $('schrank-wer').replaceChildren(
    ...Object.entries(FIGUREN).map(([wer, { name, gesicht }]) => {
      const knopf = el('button', {
        type: 'button',
        class: 'sache sache--wer',
        'aria-label': name,
        'aria-pressed': String(wer === imSchrank),
        onclick: () => {
          imSchrank = wer;
          maleSchrank();
          $('schrank-wer').querySelector('[aria-pressed="true"]').focus();
        },
      });
      knopf.innerHTML = `<svg viewBox="${gesicht}" aria-hidden="true" focusable="false"><use href="#${wer}"/></svg>`;
      return knopf;
    }),
  );
  $('schrank-faecher').replaceChildren(
    ...Object.entries(ARTEN).filter(([, { wer }]) => wer === imSchrank).map(([art, { titel }]) => {
      const knoepfe = [{ id: '', ...STANDARD[art] }, ...SACHEN.filter((s) => s.art === art)].map((sache) => {
        if (sache.id && !einst.get('gefunden').includes(sache.id)) {
          return el('span', { class: 'sache sache--zu', role: 'img', 'aria-label': 'Noch nicht gefunden', text: '?' });
        }
        const knopf = el('button', {
          type: 'button',
          class: 'sache',
          'aria-label': sache.name,
          'aria-pressed': String(einst.get(art) === sache.id),
          onclick: () => {
            einst.set(art, sache.id);
            zieheAn();
            if (imSchrank === 'muffel') muffel.dataset.laune = 'froh'; // neue Sachen mag sogar er
            for (const k of knopf.parentElement.querySelectorAll('button')) k.setAttribute('aria-pressed', String(k === knopf));
            zeigeSchrankKnopf();
          },
        });
        // „Kein Schal“ und „Keine Puschen“ sind leere Felder mit Strich
        knopf.innerHTML = sache.svg
          ? vorschau(art, sache)
          : '<svg class="strich" viewBox="0 0 40 40" aria-hidden="true"><path class="f-keine" d="M8,32 L32,8"/></svg>';
        return knopf;
      });
      return el('div', { class: 'fach-reihe', role: 'group', 'aria-label': titel }, knoepfe);
    }),
  );
}

function richteSchrankEin() {
  zieheAn();
  zeigeSchrankKnopf();
  $('schrank-auf').addEventListener('click', () => {
    maleSchrank();
    $('schrank').hidden = false;
  });
  $('schrank-zu').addEventListener('click', () => ($('schrank').hidden = true));
}

// ---------- Elternbereich ----------

function verbindeAuswahl(name, erlaubt, beiAenderung) {
  if (!erlaubt.includes(einst.get(name))) einst.set(name, erlaubt[0]);
  for (const knopf of document.querySelectorAll(`input[name="${name}"]`)) {
    knopf.checked = knopf.value === einst.get(name);
    knopf.addEventListener('change', () => {
      if (!knopf.checked) return;
      einst.set(name, knopf.value);
      beiAenderung?.();
    });
  }
}

function richteElternEin() {
  // Früher waren Buchstaben und Zahlen voreingestellt, jetzt die Zauberzeichen: einmal umstellen.
  if (einst.get('stand') < EINSTELLUNGS_STAND) {
    einst.set('art', 'zauber');
    einst.set('stand', EINSTELLUNGS_STAND);
  }
  const neuerVorrat = () => (spiel.beutel = []);
  const zeigeFelder = () => {
    $('feld-buchstaben').hidden = !['buchstaben', 'beides'].includes(einst.get('art'));
    $('feld-zahlen').hidden = !['zahlen', 'beides'].includes(einst.get('art'));
  };
  verbindeAuswahl('art', ['zauber', 'buchstaben', 'zahlen', 'beides'], () => {
    neuerVorrat();
    zeigeFelder();
  });
  zeigeFelder();
  verbindeAuswahl('tempo', ['ohne', '20', '10'], () => zauber && (zauber.zeit = 0));
  const neuMalen = () => zauber && !zauber.vorbei && maleBrett();
  verbindeAuswahl('breite', ['breit', 'mittel', 'schmal'], neuMalen);
  verbindeAuswahl('hilfe', ['weg', 'punkte'], neuMalen);
  verbindeAuswahl('riesen', ['an', 'aus']);
  verbindeAuswahl('ton', ['an', 'aus'], () => setzeKlang(einst.get('ton') === 'an'));
  setzeKlang(einst.get('ton') === 'an');

  for (const [name, alle] of [['buchstaben', ALLE_BUCHSTABEN], ['zahlen', ALLE_ZAHLEN]]) {
    const gueltig = alle.filter((z) => einst.get(name).includes(z));
    einst.set(name, gueltig.length ? gueltig : alle);
    baueAuswahlChips($(name), {
      alle,
      holen: () => einst.get(name),
      setzen: (werte) => einst.set(name, werte),
      beiAenderung: neuerVorrat,
    });
  }
  $('neu-starten').addEventListener('click', () => {
    weckeKlang();
    starteSpiel();
  });
}

// ---------- Start ----------

function start() {
  zeigeHinweisBeimErstenBesuch();
  richteVollbildEin($('vollbild'));
  richteElternbereichEin({ oeffner: $('eltern-auf'), leiste: $('eltern'), schliesser: $('eltern-zu') });
  richteElternEin();
  richteFingerEin();
  richteSchrankEin();

  $('kuhplatz').innerHTML = erzeugeKuh().replace('<svg ', '<svg width="270" height="220" ');
  $('flocken').innerHTML = Array.from(
    { length: 34 },
    (_, i) => `<circle cx="${(i * 197) % 1100 - 80}" cy="${((i * 67) % 800) - 400}" r="${2 + (i % 3)}"/>`,
  ).join('');
  richteSzeneEin();
  new ResizeObserver(richteSzeneEin).observe($('szene'));
  zeigeStand();
  $('los').addEventListener('click', () => {
    weckeKlang();
    starteSpiel();
  });
  requestAnimationFrame(bild);
}

start();
