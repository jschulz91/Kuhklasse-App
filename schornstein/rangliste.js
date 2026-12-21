// Rangliste der Schornstein-Post über Supabase (Datenbank siehe ../supabase/schema.sql).
//
// Die Webseite ruft nur Datenbankfunktionen auf (advent_…), direkt an die Tabellen kommt sie nicht.
// Jedes Gerät hat einen geheimen Zufallsschlüssel im localStorage – damit weiß die Datenbank,
// wer spielt, ohne Passwort. Für ein weiteres Gerät gibt es einen kurzen Code.

// Werte aus dem Supabase-Dashboard (beide sind öffentlich). Leer = Rangliste ausgeschaltet.
const SUPABASE = {
  url: 'https://tokhssslbpaerndrbqoy.supabase.co',
  schluessel: 'sb_publishable_5UyVuFCuDDLbwISGHrZybQ_f4GcTUiZ', // „Publishable key“ (sb_publishable_…) oder der alte „anon“-Schlüssel
};

const GRUPPEN = {
  adventskalender: 'Adventskalender',
  kuhklasse: 'Kuhklasse', // nur noch für ältere Einträge, neu wählbar sind Adventskalender und Gast
  gast: 'Gast',
};

const FEHLERTEXTE = {
  name_ungueltig: 'Der Name braucht 2 bis 20 Zeichen, davon mindestens 2 Buchstaben.',
  name_unpassend: 'Bitte wähle einen anderen Namen.',
  name_vergeben: 'Diesen Namen gibt es in der Gruppe schon.',
  nummer_vergeben: 'Diese Zahl hat schon jemand gewählt.',
  code_ungueltig: 'Der Code stimmt nicht oder ist abgelaufen.',
};
const FEHLER_ALLGEMEIN = 'Das hat nicht geklappt. Bitte später noch einmal versuchen.';

const $ = (id) => document.getElementById(id);
const eingeschaltet = Boolean(SUPABASE.url && SUPABASE.schluessel);

// ---------- Speicher auf dem Gerät ----------

const SPEICHER = {
  schluessel: 'schornstein-schluessel',
  profil: 'schornstein-profil',
  ausstehend: 'schornstein-ausstehend',
  ueberKarte: 'schornstein-ueber-karte', // true, wenn jemand über /advent/ (QR-Code der Karte) kam
};

function lies(name) {
  try {
    return JSON.parse(localStorage.getItem(name));
  } catch {
    return null;
  }
}

function schreib(name, wert) {
  try {
    if (wert === null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(wert));
  } catch {
    // ohne Speicher geht es auch, nur ohne Wiedererkennung
  }
}

function geraeteSchluessel() {
  let schluessel = lies(SPEICHER.schluessel);
  if (typeof schluessel !== 'string' || schluessel.length < 32) {
    const bytes = crypto.getRandomValues(new Uint8Array(24));
    schluessel = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    schreib(SPEICHER.schluessel, schluessel);
  }
  return schluessel;
}

let profil = lies(SPEICHER.profil); // { name, gruppe, nummer } oder null

function merkeProfil(neu) {
  profil = neu;
  schreib(SPEICHER.profil, neu);
}

// ---------- Verbindung zur Datenbank ----------

async function rufe(funktion, werte) {
  const kopf = { apikey: SUPABASE.schluessel, 'Content-Type': 'application/json' };
  // Der alte anon-Schlüssel ist ein JWT und gehört zusätzlich in „Authorization“.
  if (!SUPABASE.schluessel.startsWith('sb_')) kopf.Authorization = `Bearer ${SUPABASE.schluessel}`;
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), 8000);
  try {
    const antwort = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funktion}`, {
      method: 'POST',
      headers: kopf,
      body: JSON.stringify(werte),
      signal: abbruch.signal,
    });
    const daten = await antwort.json().catch(() => null);
    if (!antwort.ok) throw new Error(daten?.message || `http_${antwort.status}`);
    return daten;
  } finally {
    clearTimeout(uhr);
  }
}

function fehlertext(fehler) {
  return FEHLERTEXTE[fehler.message] || FEHLER_ALLGEMEIN;
}

// ---------- Ergebnisse senden ----------

let tagInfo = { tag: 16, wertbar: false, probe: true };

/** Bestes noch nicht gesendetes Ergebnis merken (z. B. vor dem Eintragen oder ohne Netz). */
function merkeAusstehend(runde) {
  const alt = lies(SPEICHER.ausstehend);
  if (!alt || alt.tag !== runde.tag || runde.punkte > alt.punkte) schreib(SPEICHER.ausstehend, runde);
}

async function sende(runde) {
  const antwort = await rufe('advent_ergebnis_eintragen', {
    p_schluessel: geraeteSchluessel(),
    p_tag: runde.tag,
    p_punkte: runde.punkte,
    p_treffer: runde.treffer,
    p_wuerfe: runde.wuerfe,
    p_dauer: Math.round(runde.dauer * 10) / 10,
  });
  const alt = lies(SPEICHER.ausstehend);
  if (alt && alt.tag === runde.tag && alt.punkte <= runde.punkte) schreib(SPEICHER.ausstehend, null);
  return antwort; // { bestwert, platz, von, naechster_punkte, naechster_platz }
}

/** Ausstehendes Ergebnis nachholen. Gibt die Antwort zurück oder null. */
async function holeNach() {
  const runde = lies(SPEICHER.ausstehend);
  if (!runde || !profil) return null;
  if (runde.tag !== tagInfo.tag || !tagInfo.wertbar) {
    schreib(SPEICHER.ausstehend, null); // von einem anderen Tag: zählt nicht mehr
    return null;
  }
  try {
    return await sende(runde);
  } catch (fehler) {
    if (fehler.message === 'tag_ungueltig' || fehler.message === 'unplausibel') schreib(SPEICHER.ausstehend, null);
    if (fehler.message === 'unbekannt') merkeProfil(null);
    return null;
  }
}

function zeigeStatus(text) {
  const feld = $('ende-rangliste');
  feld.textContent = text;
  feld.hidden = !text;
}

/** „Platz 5 von 23 · Noch 12 Punkte bis Platz 4“ (der Abstand nur, wenn die Datenbank ihn liefert). */
function platzText({ platz, von, bestwert, naechster_punkte: naechster, naechster_platz: naechsterPlatz }) {
  const text = tagInfo.heute
    ? `In der Rangliste heute: Platz ${platz} von ${von}`
    : `In der Rangliste vom ${tagInfo.tag}.12.: Platz ${platz} von ${von}`;
  if (platz === 1) return von > 1 ? `${text} – ganz vorn!` : text;
  if (naechster == null || bestwert == null) return text;
  const fehlt = naechster - bestwert;
  return `${text} · Noch ${fehlt} ${fehlt === 1 ? 'Punkt' : 'Punkte'} bis Platz ${naechsterPlatz}`;
}

/** Vom Spiel nach jeder Runde aufgerufen. */
export async function meldeRunde(runde) {
  if (!eingeschaltet) return;
  if (!tagInfo.wertbar) {
    zeigeStatus(
      tagInfo.kinder
        ? 'Kinder-Modus: Diese Runde zählt nicht für die Rangliste.'
        : tagInfo.probe
          ? 'Die Rangliste startet am 16. Dezember.'
          : 'Nachgespielt: Diese Runde zählt nicht mehr für die Rangliste.',
    );
    return;
  }
  if (!profil) {
    merkeAusstehend(runde);
    zeigeStatus('Trag dich in die Rangliste ein, damit deine Punkte zählen.');
    $('ende-rangliste-knopf').textContent = 'Eintragen';
    return;
  }
  zeigeStatus('Wird an die Rangliste gesendet …');
  try {
    const antwort = await sende(runde);
    zeigeStatus(platzText(antwort));
  } catch (fehler) {
    if (fehler.message === 'unbekannt') {
      merkeProfil(null);
      merkeAusstehend(runde);
      zeigeStatus('Bitte trag dich noch einmal in die Rangliste ein.');
    } else if (fehler.message === 'zu_schnell') {
      zeigeStatus('');
    } else if (fehler.message === 'unplausibel' || fehler.message === 'tag_ungueltig') {
      zeigeStatus('Diese Runde konnte nicht gewertet werden.');
    } else {
      merkeAusstehend(runde);
      zeigeStatus('Die Rangliste ist gerade nicht erreichbar. Dein Bestwert wird später nachgeholt.');
    }
  }
}

// ---------- Ranglisten-Fenster ----------

const auswahl = { ansicht: 'gesamt', gruppe: '' }; // ansicht: 'gesamt' oder ein Tag (16–24)
let zuvorFokus = null;
let ladeNummer = 0;

function baueReiter() {
  const tage = $('rl-tage');
  const knoepfe = [['gesamt', 'Gesamt']];
  for (let t = 16; t <= 24; t++) knoepfe.push([String(t), `${t}.12.`]);
  tage.innerHTML = '';
  for (const [wert, text] of knoepfe) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'chip';
    knopf.dataset.wert = wert;
    knopf.textContent = text;
    knopf.addEventListener('click', () => {
      auswahl.ansicht = wert;
      ladeListe();
    });
    tage.append(knopf);
  }
  const gruppen = $('rl-gruppen');
  gruppen.innerHTML = '';
  for (const [wert, text] of [['', 'Alle'], ['adventskalender', 'Adventskalender'], ['gast', 'Gäste']]) {
    const knopf = document.createElement('button');
    knopf.type = 'button';
    knopf.className = 'chip chip--klein';
    knopf.dataset.wert = wert;
    knopf.textContent = text;
    knopf.addEventListener('click', () => {
      auswahl.gruppe = wert;
      ladeListe();
    });
    gruppen.append(knopf);
  }
}

function markiereAuswahl() {
  for (const k of $('rl-tage').children) k.setAttribute('aria-pressed', String(k.dataset.wert === auswahl.ansicht));
  for (const k of $('rl-gruppen').children) k.setAttribute('aria-pressed', String(k.dataset.wert === auswahl.gruppe));
  const aktiv = $('rl-tage').querySelector('[aria-pressed="true"]');
  aktiv?.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function zeile(eintrag, gesamt) {
  const li = document.createElement('li');
  li.className = 'zeile';
  if (profil && eintrag.name === profil.name && eintrag.gruppe === profil.gruppe) li.classList.add('zeile--ich');

  const platz = document.createElement('span');
  platz.className = 'zeile__platz';
  platz.textContent = `${eintrag.platz}.`;

  const name = document.createElement('span');
  name.className = 'zeile__name';
  name.textContent = eintrag.name;
  const info = document.createElement('small');
  info.className = `zeile__gruppe zeile__gruppe--${eintrag.gruppe}`;
  info.textContent = GRUPPEN[eintrag.gruppe] + (eintrag.nummer ? ` · Nr. ${eintrag.nummer}` : '');
  name.append(info);

  const punkte = document.createElement('span');
  punkte.className = 'zeile__punkte';
  punkte.textContent = String(eintrag.punkte);
  if (gesamt) {
    const tage = document.createElement('small');
    tage.textContent = eintrag.tage === 1 ? '1 Tag' : `${eintrag.tage} Tage`;
    punkte.append(tage);
  }
  li.append(platz, name, punkte);
  return li;
}

async function ladeListe() {
  markiereAuswahl();
  const liste = $('rl-liste');
  const hinweis = $('rl-hinweis');
  const gesamt = auswahl.ansicht === 'gesamt';
  hinweis.textContent = gesamt
    ? 'Platzpunkte je Tag: 10, 8, 6, 5, 4, 3, 2, 1. Der schlechteste Tag wird gestrichen.'
    : 'Bestwert jedes Spielers an diesem Tag.';
  $('rl-kopf-punkte').textContent = gesamt ? 'Platzpunkte' : 'Punkte';
  liste.innerHTML = '<li class="liste__leer">Wird geladen …</li>';
  const nummer = ++ladeNummer;
  try {
    const gruppe = auswahl.gruppe || null;
    const daten = gesamt
      ? await rufe('advent_rangliste_gesamt', { p_gruppe: gruppe })
      : await rufe('advent_rangliste_tag', { p_tag: Number(auswahl.ansicht), p_gruppe: gruppe });
    if (nummer !== ladeNummer) return; // inzwischen etwas anderes gewählt
    liste.innerHTML = '';
    if (!daten.length) liste.innerHTML = '<li class="liste__leer">Noch keine Ergebnisse.</li>';
    for (const eintrag of daten) liste.append(zeile(eintrag, gesamt));
    // Zur eigenen Zeile springen, damit man sich in einer langen Liste nicht suchen muss
    // (nur die Liste selbst scrollen, nicht die Karte drumherum)
    const ich = liste.querySelector('.zeile--ich');
    if (ich) {
      const l = liste.getBoundingClientRect();
      const z = ich.getBoundingClientRect();
      liste.scrollTop += z.top - l.top - (l.height - z.height) / 2;
    } else {
      liste.scrollTop = 0;
    }
  } catch {
    if (nummer !== ladeNummer) return;
    liste.innerHTML = '<li class="liste__leer">Die Rangliste ist gerade nicht erreichbar.</li>';
  }
}

// ---------- Eintragen, Ändern, weiteres Gerät ----------

function zeigeIch() {
  const angemeldet = Boolean(profil);
  $('rl-ich').hidden = !angemeldet;
  if (angemeldet) {
    $('rl-ich-name').textContent = profil.name;
    $('rl-ich-gruppe').textContent = GRUPPEN[profil.gruppe] + (profil.nummer ? ` (Nr. ${profil.nummer})` : '');
  }
  $('rl-code-anzeige').hidden = true;
}

/**
 * Gruppe im Formular: Wer über die Karte (QR-Code → Warteseite → ?von=karte) kam, sieht alle drei
 * Gruppen, „Adventskalender“ ist vorgewählt. Alle anderen spielen als Gast; die Gruppenwahl
 * ist dann ausgeblendet, weil es nichts zu wählen gibt.
 */
function richteGruppenwahlEin() {
  const ueberKarte = lies(SPEICHER.ueberKarte) === true;
  const vorwahl = ueberKarte ? 'adventskalender' : 'gast';
  for (const radio of $('eintragen').querySelectorAll('input[name="gruppe"]')) {
    radio.closest('label').hidden = radio.value === 'adventskalender' && !ueberKarte;
    radio.checked = radio.value === vorwahl;
  }
  $('ein-gruppe-hinweis').hidden = !ueberKarte;
  $('ein-gruppen').hidden = !ueberKarte;
}

/** Liste ein- oder ausblenden. Ohne Liste wird das Fenster so klein wie das Formular. */
function zeigeListe(sichtbar) {
  $('rl-bereich').hidden = !sichtbar;
  $('rangliste').querySelector('.karte').classList.toggle('karte--kompakt', !sichtbar);
  if (sichtbar) ladeListe();
}

function zeigeFormular() {
  const form = $('eintragen');
  form.hidden = false;
  $('ein-nur-ansehen').hidden = false;
  richteGruppenwahlEin();
  $('rl-ich').hidden = true;
  $('ein-fehler').textContent = '';
  $('ein-code-bereich').hidden = true;
  aktualisiereNummer();
}

function aktualisiereNummer() {
  const gruppe = $('eintragen').querySelector('input[name="gruppe"]:checked')?.value;
  $('ein-nummer-feld').hidden = gruppe !== 'adventskalender';
}

async function nachAnmeldung(neu) {
  merkeProfil(neu);
  $('eintragen').hidden = true;
  zeigeIch();
  const antwort = await holeNach();
  if (antwort) zeigeStatus(platzText(antwort));
  $('ende-rangliste-knopf').textContent = 'Rangliste';
  zeigeListe(true);
}

async function trageEin(ereignis) {
  ereignis.preventDefault();
  const form = $('eintragen');
  const gruppe = form.querySelector('input[name="gruppe"]:checked')?.value;
  const nummer = gruppe === 'adventskalender' && $('ein-nummer').value ? Number($('ein-nummer').value) : null;
  const knopf = form.querySelector('button[type="submit"]');
  knopf.disabled = true;
  $('ein-fehler').textContent = '';
  try {
    const neu = await rufe('advent_anmelden', {
      p_schluessel: geraeteSchluessel(),
      p_name: $('ein-name').value,
      p_gruppe: gruppe,
      p_nummer: nummer,
    });
    await nachAnmeldung(neu);
  } catch (fehler) {
    $('ein-fehler').textContent = fehlertext(fehler);
  } finally {
    knopf.disabled = false;
  }
}

async function loeseCodeEin() {
  $('ein-fehler').textContent = '';
  try {
    const neu = await rufe('advent_code_einloesen', { p_code: $('ein-code').value, p_schluessel: geraeteSchluessel() });
    await nachAnmeldung(neu);
  } catch (fehler) {
    $('ein-fehler').textContent = fehlertext(fehler);
  }
}

async function zeigeCode() {
  const feld = $('rl-code-anzeige');
  feld.hidden = false;
  feld.textContent = 'Code wird erzeugt …';
  try {
    const code = await rufe('advent_code_erzeugen', { p_schluessel: geraeteSchluessel() });
    feld.innerHTML = '';
    const stark = document.createElement('strong');
    stark.textContent = code;
    feld.append(
      'Dein Code: ', stark,
      '. Damit spielst du auf dem anderen Gerät mit deinem Namen weiter, deine Punkte zählen zusammen. '
        + 'Dort in der Rangliste „Ich bin auf einem anderen Gerät schon eingetragen“ wählen und den Code eingeben. '
        + 'Der Code gilt 15 Minuten.',
    );
  } catch (fehler) {
    feld.textContent = fehler.message === 'unbekannt' ? 'Dieses Gerät ist nicht mehr eingetragen.' : FEHLER_ALLGEMEIN;
  }
}

// ---------- Öffnen und Schließen ----------

export function oeffneRangliste() {
  if (!eingeschaltet) return;
  zuvorFokus = document.activeElement;
  $('rangliste').hidden = false;
  // Wer noch nicht eingetragen ist, sieht erst nur das Formular.
  if (!profil) {
    zeigeFormular();
    zeigeListe(false);
  } else {
    $('eintragen').hidden = true;
    zeigeIch();
    zeigeListe(true);
  }
  $('rl-schliessen').focus();
}

function schliesseRangliste() {
  $('rangliste').hidden = true;
  zuvorFokus?.focus?.();
}

/** Einmal beim Start: welcher Tag, und ob er für die Rangliste zählt. */
export function richteRanglisteEin(info) {
  tagInfo = info;
  if (new URLSearchParams(location.search).get('von') === 'karte') schreib(SPEICHER.ueberKarte, true);
  schreib('advent-gruppe', null); // alte Markierung aus einer früheren Fassung
  for (const knopf of document.querySelectorAll('[data-rangliste]')) knopf.hidden = !eingeschaltet;
  if (!eingeschaltet) return;

  auswahl.ansicht = info.wertbar ? String(info.tag) : info.heuteTag ? String(info.heuteTag) : 'gesamt';
  baueReiter();
  const nummer = $('ein-nummer');
  for (let i = 1; i <= 24; i++) nummer.add(new Option(String(i), String(i)));

  for (const knopf of document.querySelectorAll('[data-rangliste]')) knopf.addEventListener('click', oeffneRangliste);
  $('rl-schliessen').addEventListener('click', schliesseRangliste);
  $('rangliste').addEventListener('keydown', (ereignis) => {
    if (ereignis.key === 'Escape') schliesseRangliste();
  });
  $('eintragen').addEventListener('submit', trageEin);
  $('eintragen').addEventListener('change', aktualisiereNummer);
  $('ein-code-zeigen').addEventListener('click', () => {
    $('ein-code-bereich').hidden = false;
    $('ein-code').focus();
  });
  $('ein-code-los').addEventListener('click', loeseCodeEin);
  $('ein-nur-ansehen').addEventListener('click', () => {
    $('eintragen').hidden = true;
    zeigeListe(true);
  });
  $('rl-geraet').addEventListener('click', zeigeCode);

  // Profil im Hintergrund prüfen und Liegengebliebenes nachholen
  if (profil) {
    rufe('advent_ich', { p_schluessel: geraeteSchluessel() })
      .then((aktuell) => {
        merkeProfil(aktuell);
        return holeNach();
      })
      .catch((fehler) => {
        if (fehler.message === 'unbekannt') merkeProfil(null);
      });
  }
}
