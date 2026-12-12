// Verliebte Zahlen: zwei Zahlen, die zusammen 10 ergeben.
// Reine Logik ohne DOM, damit sie sich leicht prüfen lässt.

export const ZIEL = 10;

/** Alle Paare (kleinere Zahl zuerst). 0 + 10 nur, wenn gewünscht. */
export function allePaare(mitNull = false) {
  const paare = [];
  for (let a = mitNull ? 0 : 1; a <= ZIEL / 2; a++) paare.push([a, ZIEL - a]);
  return paare;
}

export const sindVerliebt = (a, b) => a + b === ZIEL;

function mische(liste, zufall) {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    [kopie[i], kopie[j]] = [kopie[j], kopie[i]];
  }
  return kopie;
}

/**
 * Eine Runde: jedes Paar kommt höchstens einmal vor, so hat jede Zahl genau einen Partner.
 * Jede Kuh trägt eine Herzhälfte; die beiden Hälften eines Paares sind links und rechts,
 * welche Zahl links steht, ist zufällig (wie auf dem Arbeitsblatt: 9 | 1 und 1 | 9).
 * @param {number|'alle'} anzahl – Paare pro Runde
 * @returns {{ id: number, zahl: number, paar: number, seite: 'links'|'rechts' }[]} gemischt
 */
export function neueRunde({ anzahl = 4, mitNull = false, zufall = Math.random } = {}) {
  const vorrat = allePaare(mitNull);
  const n = anzahl === 'alle' ? vorrat.length : Math.max(1, Math.min(Number(anzahl) || 4, vorrat.length));
  const paare = mische(vorrat, zufall).slice(0, n);
  const kuehe = [];
  paare.forEach(([a, b], paar) => {
    const [links, rechts] = zufall() < 0.5 ? [a, b] : [b, a];
    kuehe.push({ zahl: links, paar, seite: 'links' }, { zahl: rechts, paar, seite: 'rechts' });
  });
  return mische(kuehe, zufall).map((kuh, id) => ({ id, ...kuh }));
}

/**
 * Raster für n Plätze in einer Fläche: so viele Spalten, dass die Figuren möglichst groß werden.
 * @param {number} verhaeltnis – Höhe / Breite einer Figur
 */
export function raster(n, breite, hoehe, verhaeltnis) {
  let bestes = { spalten: 1, zeilen: n, groesse: 0 };
  for (let spalten = 1; spalten <= n; spalten++) {
    const zeilen = Math.ceil(n / spalten);
    // lieber gleich volle Reihen: 8 → 4 × 2 statt 3 + 3 + 2
    const luecken = spalten * zeilen - n;
    const groesse = Math.min(breite / spalten, hoehe / zeilen / verhaeltnis) * (luecken > 1 ? 0.94 : 1);
    if (groesse > bestes.groesse) bestes = { spalten, zeilen, groesse };
  }
  return bestes;
}
