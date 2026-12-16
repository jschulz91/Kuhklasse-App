// Satzzug: Ein Zug bringt einen ganzen Satz, jedes Wort fährt auf einem eigenen Wagen.
// „Vorlesen“: Das Kind liest vor, die Begleitperson tippt „gelesen“ oder „nochmal“.
// „Stimmt das?“: Sätze vom Blatt und Quatschsätze gemischt, das Kind entscheidet selbst.
// Eine kleine Kuh sitzt auf dem Wagen, den das Kind gerade antippt (Mitzeigen beim Lesen).
// Die Sätze kommen aus den gemeinsamen Leseblatt-Sets (Felder "saetze" und "quatschsaetze").

import { ladeSet, ladeSetListe } from '../../shared/content.js';
import { allgemein, einstellungen, grundschriftVorhanden, wendeSchriftAn } from '../../shared/settings.js';
import { erzeugeKuh } from '../../shared/cow.js';
import { el, richteElternbereichEin, richteVollbildEin } from '../../shared/ui.js';
import { zeigeHinweisBeimErstenBesuch } from '../../shared/hinweis.js';
import { SPIEL_ID as SET_SPIEL, pruefeDaten, zerlegeSatz } from '../kuhmaschine/schema.js';

const NEUESTE = 'auto';
const ALLE = 'alle'; // Sätze aller Leseblätter gemischt (Standard)
const EINSTELLUNGS_STAND = 2; // ab 2 ist „Alle Leseblätter“ der Standard
const WIEDERHOLEN_NACH = 3; // „nochmal“ oder falsch: Satz kommt nach so vielen Sätzen wieder
const HERDE = 4; // so viele Kühe kommen nach der Ankunft
const ANKUNFT_DAUER = 2200; // ms, passend zur Animation „einfahren“ in game.css
const PAUSE_RICHTIG = 900; // ms, bis der Zug nach einer richtigen Antwort losfährt
const PAUSE_FALSCH = 2400; // ms, so lange bleibt die richtige Antwort sichtbar
const KEINE_SAETZE = 'Noch kei-ne Sät-ze.';

const einst = einstellungen('satzzug', {
  woche: ALLE,
  zuletztNeuestes: '',
  stand: 0,
  spielart: 'vorlesen',
  saetze: '10',
  silben: 'getrennt',
  lesekuh: 'an',
});
const allg = allgemein();

const zustand = {
  sets: [], // Index-Einträge mit geladenem Set, nur Sets mit Sätzen, neueste zuerst
  set: null,
  reihe: [], // die nächsten Sätze: { satz, stimmt }
  aktuell: null,
  wort: 0, // Wagen, auf dem die Kuh sitzt
  geschafft: 0,
  ziel: 10,
  unterwegs: false,
  angekommen: false,
  zeitgeber: 0,
  runde: 0, // zählt Neustarts, damit alte Abläufe nicht weiterlaufen
};

const $ = (id) => document.getElementById(id);
const dom = {
  strecke: $('strecke'),
  zug: $('zug'),
  vorlesen: $('vorlesen'),
  fortschritt: $('fortschritt'),
  ankunft: $('ankunft'),
  herde: $('herde'),
  gelesen: $('gelesen'),
  nochmal: $('nochmal'),
  stimmt: $('stimmt'),
  quatsch: $('quatsch'),
  neueRunde: $('neue-runde'),
  weiter: $('weiter'),
  woche: $('woche'),
  wocheInfo: $('woche-info'),
  wocheFehler: $('woche-fehler'),
  spielartHinweis: $('spielart-hinweis'),
  schriftHinweis: $('schrift-hinweis'),
  lokVorlage: $('lok-vorlage'),
  herzVorlage: $('herz-vorlage'),
};

const lesekuh = el('div', { class: 'lesekuh' });

const bewegungAus = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const zufallsZahl = (n) => Math.floor(Math.random() * n);
const warte = (ms) => new Promise((fertig) => setTimeout(fertig, ms));

function mische(liste) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = zufallsZahl(i + 1);
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

// ---------- Sätze ----------

function vorrat() {
  const daten = zustand.set?.daten ?? {};
  return { saetze: daten.saetze ?? [], quatsch: daten.quatschsaetze ?? [] };
}

/** „Stimmt das?“ geht nur, wenn das Set Quatschsätze hat. */
function spielart() {
  return einst.get('spielart') === 'stimmt' && vorrat().quatsch.length > 0 ? 'stimmt' : 'vorlesen';
}

function neuerStapel() {
  const { saetze, quatsch } = vorrat();
  const echte = saetze.map((satz) => ({ satz, stimmt: true }));
  if (spielart() !== 'stimmt') return mische(echte);

  const stapel = mische([...echte, ...quatsch.map((satz) => ({ satz, stimmt: false }))]);
  // höchstens zweimal hintereinander dieselbe Sorte, sonst wird es zum Raten
  for (let i = 2; i < stapel.length; i++) {
    const sorte = stapel[i].stimmt;
    if (stapel[i - 1].stimmt === sorte && stapel[i - 2].stimmt === sorte) {
      const j = stapel.findIndex((eintrag, k) => k > i && eintrag.stimmt !== sorte);
      if (j > 0) [stapel[i], stapel[j]] = [stapel[j], stapel[i]];
    }
  }
  return stapel;
}

function ziehe() {
  if (zustand.reihe.length === 0) zustand.reihe = neuerStapel();
  // nicht zweimal derselbe Satz hintereinander
  if (zustand.reihe[0]?.satz === zustand.aktuell?.satz && zustand.reihe.length > 1) {
    const i = 1 + zufallsZahl(zustand.reihe.length - 1);
    [zustand.reihe[0], zustand.reihe[i]] = [zustand.reihe[i], zustand.reihe[0]];
  }
  return zustand.reihe.shift();
}

// ---------- Zug bauen ----------

function baueWagen(wort, index) {
  const kasten = el('span', { class: 'wagen__kasten' });
  if (wort.art === 'herz') {
    kasten.classList.add('wagen__kasten--herz');
    kasten.append(dom.herzVorlage.content.cloneNode(true));
    if (wort.zeichen) kasten.append(el('span', { class: 'silbe', text: wort.zeichen }));
  } else {
    if (wort.merk) kasten.classList.add('wagen__kasten--merk');
    kasten.append(...wort.silben.map((silbe) => el('span', { class: 'silbe', text: silbe })));
  }
  return el(
    'div',
    { class: 'glied wagen', dataset: { i: String(index) } },
    kasten,
    el('span', { class: 'rad rad--hinten' }),
    el('span', { class: 'rad rad--vorn' }),
  );
}

function klartext(woerter) {
  return woerter.map((wort) => (wort.art === 'herz' ? `Herz${wort.zeichen}` : wort.silben.join(''))).join(' ');
}

function baueZug(satz) {
  const woerter = zerlegeSatz(satz) ?? zerlegeSatz(KEINE_SAETZE);
  const lok = dom.lokVorlage.content.firstElementChild.cloneNode(true);
  dom.zug.replaceChildren(...woerter.map(baueWagen), lok, lesekuh);
  dom.vorlesen.textContent = klartext(woerter);
  zustand.wort = 0;
  passeGroesseAn();
}

// ---------- Größe und Lesekuh ----------

/** So groß wie möglich, aber der ganze Zug muss auf die Strecke passen. */
function passeGroesseAn() {
  const hoch = dom.strecke.clientHeight;
  const breit = dom.strecke.clientWidth;
  if (!hoch || !breit || dom.zug.hidden) return;

  let groesse = Math.min(112, breit * 0.12, hoch * 0.22);
  const setze = () => {
    dom.zug.style.fontSize = `${groesse.toFixed(1)}px`;
  };
  const passt = () => dom.zug.offsetHeight <= hoch && dom.zug.scrollWidth <= dom.zug.clientWidth + 1;
  setze();
  while (groesse > 16 && !passt()) {
    groesse *= 0.93;
    setze();
  }
  markiereZeilenanfaenge();
  setzeKuh({ huepfen: false });
}

/** Am Anfang einer Zeile gibt es keine Kupplung zum Wagen davor. */
function markiereZeilenanfaenge() {
  let unten = -Infinity;
  for (const glied of dom.zug.querySelectorAll('.glied')) {
    const boden = glied.offsetTop + glied.offsetHeight;
    glied.toggleAttribute('data-anfang', boden > unten + 2);
    unten = boden;
  }
}

function setzeKuh({ huepfen }) {
  const wagen = [...dom.zug.querySelectorAll('.wagen')];
  wagen.forEach((w, i) => w.toggleAttribute('data-aktiv', i === zustand.wort));
  const ziel = wagen[zustand.wort];
  if (!ziel) return;

  const kasten = ziel.querySelector('.wagen__kasten');
  lesekuh.classList.toggle('sofort', !huepfen);
  lesekuh.style.left = `${ziel.offsetLeft + kasten.offsetLeft + kasten.offsetWidth / 2}px`;
  lesekuh.style.top = `${ziel.offsetTop + kasten.offsetTop}px`;
  if (huepfen) spiele(lesekuh, 'huepft');
  aktualisiereWeiter();
}

/** Kurze Bewegung einmal abspielen (z. B. hüpfen). */
function spiele(element, klasse) {
  if (bewegungAus()) return;
  element.classList.remove(klasse);
  void element.offsetWidth;
  element.classList.add(klasse);
  element.addEventListener('animationend', () => element.classList.remove(klasse), { once: true });
}

dom.weiter.addEventListener('click', () => {
  if (zustand.unterwegs || einst.get('lesekuh') !== 'an') return;
  const anzahl = dom.zug.querySelectorAll('.wagen').length;
  if (zustand.wort >= anzahl - 1) return;
  zustand.wort += 1;
  setzeKuh({ huepfen: true });
});

dom.zug.addEventListener('click', (ereignis) => {
  if (zustand.unterwegs || einst.get('lesekuh') !== 'an') return;
  const wagen = ereignis.target.closest('.wagen');
  if (!wagen) return;
  zustand.wort = Number(wagen.dataset.i);
  setzeKuh({ huepfen: true });
});

let groesseGeplant = 0;
window.addEventListener('resize', () => {
  cancelAnimationFrame(groesseGeplant);
  groesseGeplant = requestAnimationFrame(passeGroesseAn);
});

// ---------- Fortschritt ----------

function zeichneFortschritt() {
  const svgNs = 'http://www.w3.org/2000/svg';
  const wagen = Array.from({ length: zustand.ziel }, () => {
    const svg = document.createElementNS(svgNs, 'svg');
    svg.setAttribute('viewBox', '0 0 40 30');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<path class="kasten" d="M5,5 L35,5 C37,5 38,6 38,8 L38,19 C38,21 37,22 35,22 L5,22 C3,22 2,21 2,19 L2,8 C2,6 3,5 5,5 Z"/>' +
      '<circle class="rad" cx="11" cy="25" r="3.5"/><circle class="rad" cx="29" cy="25" r="3.5"/>';
    return svg;
  });
  dom.fortschritt.replaceChildren(...wagen);
  aktualisiereFortschritt();
}

function aktualisiereFortschritt() {
  [...dom.fortschritt.children].forEach((wagen, i) => {
    wagen.dataset.geschafft = i < zustand.geschafft ? 'ja' : 'nein';
  });
  dom.fortschritt.setAttribute('aria-label', `${zustand.geschafft} von ${zustand.ziel} Sätzen`);
}

// ---------- Ablauf ----------

function animiere(element, klasse) {
  return new Promise((fertig) => {
    if (bewegungAus()) {
      fertig();
      return;
    }
    element.classList.remove('kommt', 'geht');
    void element.offsetWidth;
    element.classList.add(klasse);
    // Kinder (Kuh, Dampf) haben eigene Animationen – deren Ende zählt hier nicht
    const ende = (ereignis) => {
      if (ereignis.target !== element) return;
      element.removeEventListener('animationend', ende);
      element.classList.remove(klasse);
      fertig();
    };
    element.addEventListener('animationend', ende);
  });
}

function setzeKnoepfe() {
  const stimmtModus = spielart() === 'stimmt';
  const fahrbereit = Boolean(zustand.set) && !zustand.angekommen;
  dom.gelesen.hidden = !fahrbereit || stimmtModus;
  dom.nochmal.hidden = !fahrbereit || stimmtModus;
  dom.stimmt.hidden = !fahrbereit || !stimmtModus;
  dom.quatsch.hidden = !fahrbereit || !stimmtModus;
  dom.neueRunde.hidden = !zustand.angekommen || zustand.unterwegs;
  for (const knopf of [dom.gelesen, dom.nochmal, dom.stimmt, dom.quatsch]) knopf.disabled = zustand.unterwegs;
  dom.weiter.hidden = !fahrbereit || einst.get('lesekuh') !== 'an';
  aktualisiereWeiter();
}

/** Pfeil „Kuh weiter“: am letzten Wort blass, bis der nächste Satz kommt. */
function aktualisiereWeiter() {
  const amEnde = zustand.wort >= dom.zug.querySelectorAll('.wagen').length - 1;
  dom.weiter.toggleAttribute('data-ende', amEnde);
  dom.weiter.disabled = zustand.unterwegs || amEnde;
}

async function zugKommt() {
  zustand.aktuell = ziehe();
  baueZug(zustand.aktuell.satz);
  zustand.unterwegs = true;
  setzeKnoepfe();
  await animiere(dom.zug, 'kommt');
  zustand.unterwegs = false;
  setzeKnoepfe();
}

async function zugFaehrt({ zaehlt }) {
  zustand.unterwegs = true;
  setzeKnoepfe();

  if (zaehlt) {
    zustand.geschafft += 1;
    aktualisiereFortschritt();
  } else {
    zustand.reihe.splice(Math.min(WIEDERHOLEN_NACH - 1, zustand.reihe.length), 0, zustand.aktuell);
  }

  const runde = zustand.runde;
  await animiere(dom.zug, 'geht');
  if (runde !== zustand.runde) return; // inzwischen neu gestartet

  if (zustand.geschafft >= zustand.ziel) {
    ankunft();
  } else {
    await zugKommt();
  }
}

function vorgelesen(zaehlt) {
  if (zustand.unterwegs || zustand.angekommen || !zustand.set) return;
  zugFaehrt({ zaehlt });
}

async function antworte(sagtStimmt) {
  if (zustand.unterwegs || zustand.angekommen || !zustand.set) return;
  const richtig = sagtStimmt === zustand.aktuell.stimmt;
  const gewaehlt = sagtStimmt ? dom.stimmt : dom.quatsch;
  const anderer = sagtStimmt ? dom.quatsch : dom.stimmt;
  const runde = zustand.runde;

  zustand.unterwegs = true;
  setzeKnoepfe();
  if (richtig) {
    gewaehlt.dataset.ergebnis = 'richtig';
    spiele(lesekuh, 'freut');
    await warte(PAUSE_RICHTIG);
  } else {
    gewaehlt.dataset.ergebnis = 'falsch';
    anderer.dataset.ergebnis = 'loesung';
    await warte(PAUSE_FALSCH);
  }
  delete gewaehlt.dataset.ergebnis;
  delete anderer.dataset.ergebnis;
  if (runde !== zustand.runde) return;
  zugFaehrt({ zaehlt: richtig });
}

dom.gelesen.addEventListener('click', () => vorgelesen(true));
dom.nochmal.addEventListener('click', () => vorgelesen(false));
dom.stimmt.addEventListener('click', () => antworte(true));
dom.quatsch.addEventListener('click', () => antworte(false));

function baueHerde() {
  const kuehe = Array.from({ length: HERDE }, (_, i) => {
    const kuh = el('div', { class: 'herden-kuh' });
    // jede Kuh bewegt sich in ihrem eigenen Takt
    kuh.style.setProperty('--i', String(i));
    kuh.style.setProperty('--grasen', `${(4 + Math.random() * 3).toFixed(1)}s`);
    kuh.style.setProperty('--wedeln', `${(1.4 + Math.random() * 1.2).toFixed(1)}s`);
    kuh.style.setProperty('--versatz', `${(-Math.random() * 4).toFixed(1)}s`);
    kuh.innerHTML = erzeugeKuh();
    return kuh;
  });
  dom.herde.replaceChildren(...kuehe);
}

function ankunft() {
  zustand.angekommen = true;
  zustand.unterwegs = true; // bis der Zug steht, gibt es keinen Knopf
  dom.zug.hidden = true;
  dom.vorlesen.textContent = 'Angekommen!';
  baueHerde();
  dom.ankunft.hidden = false;
  setzeKnoepfe();

  if (bewegungAus()) {
    zustand.unterwegs = false;
    setzeKnoepfe();
    return;
  }
  // „kommt“ bleibt stehen, damit die Herde danach weiter grast
  dom.ankunft.classList.remove('kommt');
  void dom.ankunft.offsetWidth;
  dom.ankunft.classList.add('kommt');
  zustand.zeitgeber = setTimeout(() => {
    zustand.unterwegs = false;
    setzeKnoepfe();
  }, ANKUNFT_DAUER);
}

function starteRunde() {
  clearTimeout(zustand.zeitgeber);
  zustand.runde += 1;

  dom.ankunft.classList.remove('kommt');
  dom.ankunft.hidden = true;
  dom.herde.replaceChildren();
  dom.zug.classList.remove('kommt', 'geht');
  dom.zug.hidden = false;
  for (const knopf of [dom.stimmt, dom.quatsch]) delete knopf.dataset.ergebnis;

  zustand.ziel = Number(einst.get('saetze')) || 10;
  zustand.geschafft = 0;
  zustand.angekommen = false;
  zustand.unterwegs = false;
  zustand.reihe = [];
  zustand.aktuell = null;
  lesekuh.innerHTML = erzeugeKuh();
  zeichneFortschritt();

  if (!zustand.set) {
    baueZug(KEINE_SAETZE);
    setzeKnoepfe();
    return;
  }
  zugKommt();
}

dom.neueRunde.addEventListener('click', starteRunde);

// ---------- Woche ----------

function wochenText(eintrag) {
  return `KW ${eintrag.kw}/${eintrag.jahr} – ${eintrag.titel}`;
}

function fuelleWochenauswahl() {
  const optionen = zustand.sets.map((eintrag, i) =>
    el('option', { value: i === 0 ? NEUESTE : eintrag.datei, text: i === 0 ? `${wochenText(eintrag)} (neu)` : wochenText(eintrag) }),
  );
  if (optionen.length > 0) optionen.unshift(el('option', { value: ALLE, text: 'Alle Leseblätter' }));
  dom.woche.replaceChildren(...optionen);
  dom.woche.disabled = optionen.length === 0;

  let wert = einst.get('woche');
  if (wert === zustand.sets[0]?.datei) wert = NEUESTE;
  if (wert !== ALLE && wert !== NEUESTE && !zustand.sets.some((s) => s.datei === wert)) wert = ALLE;
  dom.woche.value = wert;
  return wert;
}

/** Sätze und Quatschsätze aller Leseblätter zusammen, ohne doppelte. */
function alleLeseblaetter() {
  const sammle = (feld) => [...new Set(zustand.sets.flatMap((eintrag) => eintrag.set.daten[feld] ?? []))];
  return { daten: { saetze: sammle('saetze'), quatschsaetze: sammle('quatschsaetze') } };
}

function waehleWoche(wert) {
  if (wert === ALLE) {
    zustand.set = zustand.sets.length > 0 ? alleLeseblaetter() : null;
  } else {
    const datei = wert === NEUESTE ? zustand.sets[0]?.datei : wert;
    zustand.set = zustand.sets.find((s) => s.datei === datei)?.set ?? null;
  }
  aktualisiereWochenInfo();
}

function aktualisiereWochenInfo() {
  const { saetze, quatsch } = vorrat();
  if (!zustand.set) {
    dom.wocheInfo.textContent = 'Noch kein Leseblatt hat Sätze. Sie stehen im Set im Feld "saetze".';
  } else {
    const zahl = (n, eins, mehr) => `${n} ${n === 1 ? eins : mehr}`;
    const herkunft = dom.woche.value === ALLE ? `aus ${zahl(zustand.sets.length, 'Leseblatt', 'Leseblättern')} gemischt` : 'vom Blatt';
    dom.wocheInfo.textContent = `${zahl(saetze.length, 'Satz', 'Sätze')} ${herkunft}, ${zahl(quatsch.length, 'Quatschsatz', 'Quatschsätze')}.`;
  }
  dom.spielartHinweis.hidden = !(einst.get('spielart') === 'stimmt' && zustand.set && quatsch.length === 0);
}

dom.woche.addEventListener('change', () => {
  einst.set('woche', dom.woche.value);
  waehleWoche(dom.woche.value);
  starteRunde();
});

/** Alle Leseblatt-Sets laden und die mit Sätzen behalten. */
async function ladeSetsMitSaetzen() {
  const liste = await ladeSetListe(SET_SPIEL);
  const geladen = await Promise.all(
    liste.map(async (eintrag) => ({ eintrag, ...(await ladeSet(SET_SPIEL, eintrag.datei, pruefeDaten)) })),
  );
  const kaputt = geladen.filter(({ fehler }) => fehler.length > 0);
  if (kaputt.length > 0) {
    dom.wocheFehler.textContent = `Nicht verwendet, weil fehlerhaft: ${kaputt.map(({ eintrag }) => eintrag.datei).join(', ')}.`;
    dom.wocheFehler.hidden = false;
  }
  return geladen
    .filter(({ set, fehler }) => set && fehler.length === 0 && (set.daten.saetze?.length ?? 0) > 0)
    .map(({ eintrag, set }) => ({ ...eintrag, set }));
}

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

async function setzeSchrift(schrift) {
  allg.set('schrift', schrift);
  wendeSchriftAn(schrift);
  dom.schriftHinweis.hidden = true;
  if (schrift === 'grund' && !(await grundschriftVorhanden())) dom.schriftHinweis.hidden = false;
  await document.fonts.ready;
  passeGroesseAn();
}

function wendeLesehilfeAn() {
  document.body.dataset.silben = einst.get('silben');
  document.body.dataset.lesekuh = einst.get('lesekuh');
  passeGroesseAn();
  setzeKnoepfe();
}

function richteElternEin() {
  const pruefe = (name, erlaubt) => {
    if (!erlaubt.includes(einst.get(name))) einst.set(name, erlaubt[0]);
  };
  pruefe('spielart', ['vorlesen', 'stimmt']);
  pruefe('saetze', ['10', '5', '15']);
  pruefe('silben', ['getrennt', 'zusammen']);
  pruefe('lesekuh', ['an', 'aus']);

  verbindeAuswahl('spielart', (wert) => {
    einst.set('spielart', wert);
    aktualisiereWochenInfo();
    starteRunde();
  })(einst.get('spielart'));
  verbindeAuswahl('saetze', (wert) => {
    einst.set('saetze', wert);
    starteRunde();
  })(einst.get('saetze'));
  for (const name of ['silben', 'lesekuh']) {
    verbindeAuswahl(name, (wert) => {
      einst.set(name, wert);
      wendeLesehilfeAn();
    })(einst.get(name));
  }
  verbindeAuswahl('schrift', setzeSchrift)(allg.get('schrift'));
  $('runde-neu').addEventListener('click', starteRunde);
}

// ---------- Start ----------

async function start() {
  wendeSchriftAn(allg.get('schrift'));
  zeigeHinweisBeimErstenBesuch();
  richteVollbildEin($('vollbild'));
  richteElternbereichEin({ oeffner: $('eltern-auf'), leiste: $('eltern'), schliesser: $('eltern-zu') });
  richteElternEin();
  wendeLesehilfeAn();

  zustand.sets = await ladeSetsMitSaetzen();
  // Früher war das neueste Leseblatt voreingestellt, jetzt „Alle Leseblätter“ – einmal umstellen.
  if (einst.get('stand') < EINSTELLUNGS_STAND) {
    einst.set('woche', ALLE);
    einst.set('stand', EINSTELLUNGS_STAND);
  }
  // Ist ein neues Leseblatt mit Sätzen dazugekommen und war ein älteres einzeln gewählt,
  // gilt wieder der Standard. „Alle“ und „neuestes“ nehmen das neue Blatt von selbst mit.
  const neueste = zustand.sets[0]?.datei ?? '';
  if (neueste && neueste !== einst.get('zuletztNeuestes')) {
    einst.set('zuletztNeuestes', neueste);
    if (![ALLE, NEUESTE].includes(einst.get('woche'))) einst.set('woche', ALLE);
  }

  waehleWoche(fuelleWochenauswahl());
  await document.fonts.ready;
  starteRunde();
  if (allg.get('schrift') === 'grund') setzeSchrift('grund');
}

start();
