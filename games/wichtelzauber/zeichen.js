// Zauberzeichen, Buchstaben und Zahlen für den Wichtelzauber: Striche zum Nachspuren und was der Zauber daraus macht.
// Feld: x 0 bis 100, y 5 (oben) bis 105 (Grundlinie). Jeder Eintrag in `striche` ist ein
// SVG-Pfad in Schreibrichtung, die Reihenfolge der Liste ist die Reihenfolge der Striche.
// Neuer Buchstabe: hier eintragen und in index.html ein <symbol id="ding-X"> zeichnen.

export const BUCHSTABEN = {
  M: { wort: 'Melone', striche: ['M14,5 L14,105', 'M14,5 L50,68 L86,5 L86,105'] },
  L: { wort: 'Laterne', striche: ['M25,5 L25,105 L80,105'] },
  A: { wort: 'Ananas', striche: ['M50,5 L14,105', 'M50,5 L86,105', 'M27,70 L73,70'] },
  O: { wort: 'Orange', striche: ['M50,5 C20,5 10,30 10,55 C10,82 20,105 50,105 C80,105 90,82 90,55 C90,30 80,5 50,5'] },
  I: { wort: 'Igel', striche: ['M50,5 L50,105'] },
  S: { wort: 'Sonne', striche: ['M80,22 C70,0 22,0 22,32 C22,60 82,48 82,78 C82,112 28,112 16,88'] },
  T: { wort: 'Tanne', striche: ['M50,5 L50,105', 'M12,5 L88,5'] },
  E: { wort: 'Ente', striche: ['M24,5 L24,105', 'M24,5 L80,5', 'M24,54 L70,54', 'M24,105 L80,105'] },
  N: { wort: 'Nuss', striche: ['M18,5 L18,105', 'M18,5 L82,105 L82,5'] },
  D: { wort: 'Dose', striche: ['M22,5 L22,105', 'M22,5 C68,5 86,28 86,55 C86,82 68,105 22,105'] },
  U: { wort: 'Uhr', striche: ['M16,5 L16,68 C16,118 84,118 84,68 L84,5'] },
};

export const ZAHLEN = {
  0: { striche: ['M50,5 C24,5 18,30 18,55 C18,82 24,105 50,105 C76,105 82,82 82,55 C82,30 76,5 50,5'] },
  1: { striche: ['M24,40 L58,5 L58,105'] },
  2: { striche: ['M18,30 C22,-2 82,-2 80,34 C78,60 40,78 16,105 L86,105'] },
  3: { striche: ['M20,20 C34,-2 80,2 78,30 C77,50 56,53 44,53 C62,53 84,58 82,80 C80,112 28,112 16,88'] },
  4: { striche: ['M52,5 L16,72 L86,72', 'M64,44 L64,105'] },
  5: { striche: ['M30,5 L24,48 C48,34 84,42 82,74 C80,112 30,112 16,90', 'M30,5 L78,5'] },
  6: { striche: ['M72,6 C40,18 18,50 18,76 C18,96 34,105 50,105 C70,105 82,92 82,76 C82,58 68,50 52,50 C36,50 22,60 18,76'] },
  7: { striche: ['M16,5 L84,5 L40,105'] },
  8: { striche: ['M74,18 C58,-4 20,4 24,30 C28,52 80,52 80,80 C80,112 20,112 20,80 C20,52 72,52 76,30 C77,24 76,21 74,18'] },
  9: { striche: ['M78,32 C76,12 64,5 48,5 C30,5 18,16 18,34 C18,52 32,62 48,62 C66,62 78,50 78,32 C80,60 72,90 44,105'] },
};

// Zauberzeichen: `kraft` ist die Zahl der Schneebälle, die der Wichtel dafür sammelt.
// Was sie bewirken, steht in wirkungen.js.
const kreisbogen = () => {
  // zwei Umdrehungen von innen nach außen
  const punkte = Array.from({ length: 73 }, (_, i) => {
    const w = (i / 72) * Math.PI * 4 - Math.PI / 2;
    const r = 3 + (i / 72) * 51;
    return `${(50 + Math.cos(w) * r).toFixed(1)},${(56 + Math.sin(w) * r).toFixed(1)}`;
  });
  return `M${punkte.join(' L')}`;
};
const sternumriss = () => {
  // nur der Rand, von der oberen Spitze im Uhrzeigersinn einmal herum
  const punkte = Array.from({ length: 11 }, (_, i) => {
    const w = ((i * 36 - 90) * Math.PI) / 180;
    const r = i % 2 ? 29 : 60;
    return `${(50 + Math.cos(w) * r).toFixed(1)},${(61 + Math.sin(w) * r).toFixed(1)}`;
  });
  return `M${punkte.join(' L')}`;
};

export const FORMEN = {
  kreis: { name: 'Kreis', kraft: 1, striche: ['M50,6 C22,6 2,28 2,55 C2,82 22,104 50,104 C78,104 98,82 98,55 C98,28 78,6 50,6'] },
  welle: { name: 'Welle', kraft: 1, striche: ['M-8,62 C4,18 24,18 34,55 C44,92 58,92 67,55 C76,18 96,18 108,58'] },
  blitz: { name: 'Blitz', kraft: 1, striche: ['M66,4 L24,60 L74,52 L34,106'] },
  dreieck: { name: 'Dreieck', kraft: 1, striche: ['M50,8 L0,100 L100,100 L50,8'] },
  spirale: { name: 'Spirale', kraft: 2, striche: [kreisbogen()] },
  stern: { name: 'Stern', kraft: 2, striche: [sternumriss()] },
  herz: { name: 'Herz', kraft: 2, striche: ['M50,32 C40,2 2,4 4,40 C6,68 34,86 50,104', 'M50,32 C60,2 98,4 96,40 C94,68 66,86 50,104'] },
  mond: { name: 'Mond', kraft: 2, striche: ['M80,8 C-10,-8 -10,120 80,104', 'M80,8 C40,26 40,86 80,104'] },
  schleife: { name: 'Schleife', kraft: 2, striche: ['M50,55 C63,28 108,10 108,55 C108,100 63,82 50,55 C37,28 -8,10 -8,55 C-8,100 37,82 50,55'] },
};

export const ALLE_FORMEN = Object.keys(FORMEN);
export const ALLE_BUCHSTABEN = Object.keys(BUCHSTABEN);
export const ALLE_ZAHLEN = Object.keys(ZAHLEN);
export const holeZeichen = (z) => FORMEN[z] ?? BUCHSTABEN[z] ?? ZAHLEN[z];
