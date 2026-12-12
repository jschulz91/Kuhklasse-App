// Schema für den spielspezifischen Teil ("daten") eines Kuhmaschinen-Sets.
// Wird im Browser (Spiel + Set-Editor) und von scripts/build-index.mjs genutzt.

export const SPIEL_ID = 'kuhmaschine';

export const VOKALE = ['a', 'e', 'i', 'o', 'u', 'au', 'ei', 'eu', 'ie', 'ä', 'ö', 'ü', 'äu'];

/** Anlaute zum Antippen im Elternbereich. "" = Silbe nur aus dem Vokal (z. B. "O-ma"). */
export const ANLAUT_AUSWAHL = ['M', 'L', 'T', 'S', 'R', 'N', 'F', 'H', 'W', 'D', 'B', 'P', 'K', 'G', 'J', 'Z', 'Sch', ''];

const ANLAUT = /^[A-ZÄÖÜ][a-zäöüß]{0,2}$/;
const SILBE = /^[A-Za-zÄÖÜäöüß]{1,6}$/;
const MAX_EINTRAEGE = 200;
const MAX_WOERTER_IM_SATZ = 14;
const MAX_SATZLAENGE = 120;

/** Ein Wort im Satz: Silben mit Bindestrich, * davor = Merkwort, Satzzeichen am Ende erlaubt. */
const SATZWORT = /^(\*?)([A-Za-zÄÖÜäöüß]+(?:-[A-Za-zÄÖÜäöüß]+)*)([.,!?:]?)$/;
/** Herz wie auf dem Leseblatt („Le-o-na ♥ es-sen.“). */
const HERZ = /^♥([.,!?:]?)$/;

/**
 * Zerlegt einen Satz in Wörter.
 * "An-ton isst *der Son-ne." → [{ art: 'wort', silben: ['An', 'ton'], merk: false }, …,
 *   { art: 'wort', silben: ['Son', 'ne.'], merk: false }]
 * Gibt null zurück, wenn ein Teil nicht passt.
 */
export function zerlegeSatz(satz) {
  if (typeof satz !== 'string') return null;
  const teile = satz.trim().split(/\s+/).filter(Boolean);
  if (teile.length === 0) return null;
  const woerter = [];
  for (const teil of teile) {
    const herz = HERZ.exec(teil);
    if (herz) {
      woerter.push({ art: 'herz', zeichen: herz[1] });
      continue;
    }
    const treffer = SATZWORT.exec(teil);
    if (!treffer) return null;
    const silben = treffer[2].split('-');
    silben[silben.length - 1] += treffer[3];
    woerter.push({ art: 'wort', silben, merk: treffer[1] === '*' });
  }
  return woerter;
}

/** Felder für den Set-Editor. Typ "liste": durch Komma oder Leerzeichen getrennt. */
export const felder = [
  {
    name: 'anlaute',
    titel: 'Anlaute',
    hilfe: 'Großbuchstaben, z. B. M, L, T, Sch',
    beispiel: 'M, L, T',
  },
  {
    name: 'vokale',
    titel: 'Vokale',
    hilfe: `Kleinbuchstaben, erlaubt: ${VOKALE.join(', ')}`,
    beispiel: 'a, e, i, o, u',
  },
  {
    name: 'silben',
    titel: 'Silben',
    hilfe: 'Einzelne Silben vom Blatt, z. B. Ma, Lo, Ti. Leer lassen = Anlaute + Vokale kombinieren.',
    beispiel: 'Ma, Lo, Ti',
  },
  {
    name: 'woerter',
    titel: 'Wörter',
    hilfe: 'Silben mit Bindestrich trennen, 2 bis 4 Silben: Ma-ma, To-ma-te',
    beispiel: 'Ma-ma, To-ma-te',
  },
  {
    name: 'flugsilben',
    titel: 'Flugsilben (für den Silbenflug)',
    hilfe: 'Die Silben aus der Flugzeug-Tabelle, genau wie auf dem Blatt geschrieben (auch doppelte). Freiwillig.',
    beispiel: 'Ma, Lo, la, am, Ol',
  },
  {
    name: 'saetze',
    titel: 'Sätze (für den Satzzug)',
    hilfe: 'Sätze vom Blatt. Wörter mit Leerzeichen, Silben mit Bindestrich trennen. * vor einem Wort = Merkwort, ♥ = Herz. Freiwillig.',
    beispiel: 'An-ton isst Me-lo-ne in *der Son-ne.',
  },
  {
    name: 'quatschsaetze',
    titel: 'Quatschsätze (für „Stimmt das?“ im Satzzug)',
    hilfe: 'Sätze, die keinen Sinn ergeben, mit Wörtern vom Blatt. Gleiche Schreibweise wie bei den Sätzen. Freiwillig.',
    beispiel: 'Ma-ma ist an *der Son-ne.',
  },
];

function pruefeListe(daten, name, fehler) {
  const wert = daten[name];
  if (wert === undefined) return [];
  if (!Array.isArray(wert) || wert.some((eintrag) => typeof eintrag !== 'string')) {
    fehler.push(`"${name}" muss eine Liste von Texten sein, z. B. ["Ma", "Lo"].`);
    return [];
  }
  if (wert.length > MAX_EINTRAEGE) {
    fehler.push(`"${name}" hat ${wert.length} Einträge – höchstens ${MAX_EINTRAEGE}.`);
  }
  return wert;
}

/** Prüft "daten". Gibt eine Liste von Fehlermeldungen zurück. */
export function pruefeDaten(daten) {
  const fehler = [];
  const erlaubt = felder.map((feld) => feld.name);

  for (const schluessel of Object.keys(daten)) {
    if (!erlaubt.includes(schluessel)) {
      fehler.push(`Unbekanntes Feld "daten.${schluessel}". Erlaubt sind: ${erlaubt.join(', ')}.`);
    }
  }

  const anlaute = pruefeListe(daten, 'anlaute', fehler);
  const vokale = pruefeListe(daten, 'vokale', fehler);
  const silben = pruefeListe(daten, 'silben', fehler);
  const woerter = pruefeListe(daten, 'woerter', fehler);
  const flugsilben = pruefeListe(daten, 'flugsilben', fehler);
  const saetze = pruefeListe(daten, 'saetze', fehler);
  const quatschsaetze = pruefeListe(daten, 'quatschsaetze', fehler);

  for (const anlaut of anlaute) {
    if (!ANLAUT.test(anlaut)) {
      fehler.push(`Anlaut "${anlaut}": bitte mit Großbuchstaben, 1 bis 3 Buchstaben (z. B. "M" oder "Sch").`);
    }
  }

  for (const vokal of vokale) {
    if (!VOKALE.includes(vokal)) {
      fehler.push(`Vokal "${vokal}" ist nicht erlaubt. Möglich: ${VOKALE.join(', ')}.`);
    }
  }

  for (const silbe of silben) {
    if (!SILBE.test(silbe)) {
      fehler.push(`Silbe "${silbe}": nur Buchstaben, höchstens 6 (z. B. "Ma").`);
    }
  }

  for (const silbe of new Set(flugsilben)) {
    if (!SILBE.test(silbe)) {
      fehler.push(`Flugsilbe "${silbe}": nur Buchstaben, höchstens 6 (z. B. "am" oder "Ma").`);
    }
  }

  for (const wort of woerter) {
    const teile = wort.split('-');
    if (teile.some((teil) => !SILBE.test(teil))) {
      fehler.push(`Wort "${wort}": nur Buchstaben, Silben mit Bindestrich trennen (z. B. "To-ma-te").`);
    } else if (teile.length < 2) {
      fehler.push(`Wort "${wort}": Silben mit Bindestrich trennen (z. B. "Ma-ma"). Die Maschine braucht 2 bis 4 Silben.`);
    } else if (teile.length > 4) {
      fehler.push(`Wort "${wort}" hat ${teile.length} Silben – die Maschine zeigt höchstens 4.`);
    }
  }

  for (const [name, liste] of [['Satz', saetze], ['Quatschsatz', quatschsaetze]]) {
    for (const satz of liste) {
      const woerter = zerlegeSatz(satz);
      if (!woerter) {
        fehler.push(`${name} "${satz}": nur Buchstaben, Wörter mit Leerzeichen und Silben mit Bindestrich trennen (z. B. "An-ton isst Me-lo-ne."). * vor einem Wort = Merkwort, ♥ = Herz.`);
      } else if (woerter.length > MAX_WOERTER_IM_SATZ) {
        fehler.push(`${name} "${satz}" hat ${woerter.length} Wörter – höchstens ${MAX_WOERTER_IM_SATZ}.`);
      } else if (satz.length > MAX_SATZLAENGE) {
        fehler.push(`${name} "${satz}" ist zu lang (höchstens ${MAX_SATZLAENGE} Zeichen).`);
      }
    }
  }

  const kombinierbar = silben.length > 0 || (anlaute.length > 0 && vokale.length > 0);
  if (woerter.length === 0 && !kombinierbar && flugsilben.length === 0 && saetze.length === 0) {
    fehler.push('Das Set braucht Wörter, Silben, Flugsilben, Sätze oder Anlaute zusammen mit Vokalen – sonst gibt es nichts zu lesen.');
  }

  return fehler;
}
