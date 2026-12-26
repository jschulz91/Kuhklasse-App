// Sachen aus den Geschenken für den Wichtel und den Muffel.
// `svg` ist im Koordinatennetz der Figur gezeichnet (siehe #wichtel und #muffel in index.html).
// `funken` sind die Farben der Funken beim Schreiben (nur Zauberstäbe).

const STOCK = '<path class="strich f-keine" d="M118,82 L124,46"/>';
const SCHAL = 'M29,98 C48,111 84,111 101,98 L103,113 C84,127 46,127 27,113Z';
const ZIPFEL = 'M80,113 L97,108 L105,141 L89,146Z';

const MUFFEL_SCHAL = 'M46,130 C74,146 126,146 154,129 L157,144 C128,160 72,160 44,146Z M124,150 L141,146 L147,174 L130,177Z';
const paar = (fuss) => `${fuss}<g transform="translate(200 0) scale(-1 1)">${fuss}</g>`;

/** Wen das Kind anziehen kann. `sicht` zeigt die ganze Figur, `gesicht` den Ausschnitt für den Knopf. */
export const FIGUREN = {
  wichtel: { name: 'Wichtel', sicht: '-4 -20 156 198', gesicht: '8 -4 114 114' },
  muffel: { name: 'Muffel', sicht: '-10 -22 208 216', gesicht: '26 6 148 148' },
};

// Die Sache landet in der Gruppe #<wer>-<art>
export const ARTEN = {
  muetze: { wer: 'wichtel', titel: 'Mütze', sicht: '8 -18 116 104' },
  schal: { wer: 'wichtel', titel: 'Schal', sicht: '18 86 98 70' },
  stab: { wer: 'wichtel', titel: 'Zauberstab', sicht: '94 6 62 82' },
  kopf: { wer: 'muffel', titel: 'Kopfschmuck', sicht: '22 -12 170 122' },
  hals: { wer: 'muffel', titel: 'Halsschmuck', sicht: '42 122 116 64' },
  fuss: { wer: 'muffel', titel: 'Puschen', sicht: '38 138 124 54' },
};

export const STANDARD = {
  muetze: {
    name: 'Zipfelmütze',
    svg: `<g class="strich"><path class="f-wiese" d="M30,70 C36,38 48,14 80,4 C78,14 84,20 80,26 C92,38 98,54 100,69 C78,60 50,61 30,70Z"/>
      <path class="f-creme" d="M26,67 C48,57 82,56 104,66 L103,78 C80,69 50,70 28,79Z"/>
      <path class="f-creme" d="M72,4 c2,-7 14,-5 13,3 c-1,8 -14,6 -13,-3z"/></g>`,
  },
  schal: { name: 'Kein Schal', svg: '' },
  stab: {
    name: 'Sternstab',
    svg: `${STOCK}<use href="#stern" x="110" y="18" width="30" height="30"/>`,
    funken: ['#ffffff', '#d3e8ef', '#d9a441', '#d9a441'],
  },
  kopf: {
    name: 'Pilz',
    sicht: '104 4 56 52', // eigener Ausschnitt, weil er so klein ist
    svg: '<g class="strich"><path class="f-creme" d="M128,48 L127,26 L137,25 L138,48Z"/><path class="f-schnauze" d="M116,28 C116,10 148,8 149,27 C140,31 126,32 116,28Z"/></g>',
  },
  hals: { name: 'Blauer Schal', svg: `<path class="strich f-himmel" d="${MUFFEL_SCHAL}"/>` },
  fuss: { name: 'Keine Puschen', svg: '' },
};

export const SACHEN = [
  {
    id: 'bommel', art: 'muetze', name: 'Bommelmütze',
    svg: `<g class="strich"><path class="f-himmel" d="M30,72 C28,26 102,24 100,70Z"/><path class="f-keine" d="M36,50 l8,-7 8,7 8,-7 8,7 8,-7 8,7 9,-6"/>
      <path class="f-rot" d="M26,67 C48,57 82,56 104,66 L103,79 C80,70 50,71 28,80Z"/><path class="f-schnee" d="M65,12 C76,10 82,18 79,27 C76,37 56,37 52,28 C49,19 55,12 65,12Z"/></g>`,
  },
  {
    id: 'krone', art: 'muetze', name: 'Krone',
    svg: `<g class="strich"><path class="f-senf" d="M30,74 L25,34 L46,53 L65,22 L84,53 L105,34 L100,73 C80,66 50,67 30,74Z"/>
      <path class="f-rot" d="M59,58 C59,49 71,49 71,58 C71,66 59,66 59,58Z"/><path class="f-himmel" d="M38,62 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0 M84,62 a4,4 0 1 0 8,0 a4,4 0 1 0 -8,0"/></g>`,
  },
  {
    id: 'topf', art: 'muetze', name: 'Kochtopf',
    svg: `<g class="strich"><path class="f-keine" d="M30,42 C14,40 14,58 31,56 M100,42 C116,40 116,58 99,56"/><path class="f-fleck-hell" d="M30,72 L32,28 C50,20 80,20 98,28 L100,71 C80,64 50,65 30,72Z"/>
      <path class="f-keine" d="M32,36 C50,28 80,28 98,36"/><path class="f-fleck" d="M58,22 L59,14 L71,14 L72,22Z"/></g>`,
  },
  {
    id: 'kuh', art: 'muetze', name: 'Kuhmütze',
    svg: `<g class="strich"><path class="f-creme" d="M38,40 C28,34 24,22 28,10 C36,16 46,24 52,34Z M92,40 C102,34 106,22 102,10 C94,16 84,24 78,34Z"/>
      <path class="f-schnauze" d="M32,56 C16,48 8,54 6,62 C14,72 26,70 34,66Z M98,56 C114,48 122,54 124,62 C116,72 104,70 96,66Z"/>
      <path class="f-schnee" d="M29,74 C26,24 104,24 101,73 C80,65 50,66 29,74Z"/></g>
      <path class="f-fleck" d="M38,40 C46,30 58,34 55,46 C52,58 36,58 36,50Z M78,34 C90,34 97,46 94,56 C86,58 76,48 78,34Z"/>`,
  },
  {
    id: 'zauberhut', art: 'muetze', name: 'Zauberhut',
    svg: `<g class="strich"><path class="f-rot" d="M34,68 C48,42 58,12 84,-12 C80,16 92,44 97,68Z"/><path class="f-rot" d="M12,71 C38,55 94,55 118,70 C94,84 38,85 12,71Z"/></g>
      <path class="f-senf" d="M62,34 l3,6 7,1 -5,5 1,7 -6,-3 -6,3 1,-7 -5,-5 7,-1z M80,12 l2,4 5,1 -4,3 1,5 -4,-2 -4,2 1,-5 -4,-3 5,-1z"/>`,
  },
  {
    id: 'ringelschal', art: 'schal', name: 'Ringelschal',
    svg: `<g class="strich"><path class="f-rot" d="${ZIPFEL}"/><path class="f-rot" d="${SCHAL}"/></g>
      <path class="f-creme" d="M42,106 L52,109 L51,122 L40,119Z M66,110 L77,109 L78,122 L66,123Z M85,122 L101,118 L103,126 L87,131Z"/>`,
  },
  {
    id: 'himmelschal', art: 'schal', name: 'Himmelsschal',
    svg: `<g class="strich"><path class="f-himmel" d="${ZIPFEL}"/><path class="f-himmel" d="${SCHAL}"/></g>
      <path class="f-schnee" d="M44,112 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M61,116 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M79,112 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M91,128 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0"/>`,
  },
  {
    id: 'lichterkette', art: 'schal', name: 'Lichterkette',
    svg: `<g class="strich"><path class="f-keine" d="M29,100 C46,122 84,122 101,100"/></g><g class="strich" style="stroke-width: 2">
      <path class="f-senf" d="M33,108 q7,3 3,12 q-9,-1 -3,-12z"/><path class="f-rot" d="M47,115 q7,3 3,12 q-9,-1 -3,-12z"/><path class="f-himmel" d="M64,117 q7,3 3,12 q-9,-1 -3,-12z"/>
      <path class="f-senf" d="M81,115 q7,3 3,12 q-9,-1 -3,-12z"/><path class="f-wiese" d="M95,107 q7,3 3,12 q-9,-1 -3,-12z"/></g>`,
  },
  {
    id: 'flockenstab', art: 'stab', name: 'Flockenstab', funken: ['#ffffff', '#ffffff', '#d3e8ef'],
    svg: `${STOCK}<path class="strich f-himmel" d="M125,14 C138,13 144,22 143,31 C143,41 135,47 125,46 C114,46 107,40 107,30 C108,20 114,14 125,14Z"/>
      <path class="strich f-keine" d="M125,20 V40 M116,25 L134,35 M134,25 L116,35"/>`,
  },
  {
    id: 'herzstab', art: 'stab', name: 'Herzstab', funken: ['#f0d9cf', '#b8433a', '#ffffff'],
    svg: `${STOCK}<path class="strich f-rot" d="M125,48 C112,40 104,32 106,22 C108,12 121,12 125,21 C129,12 142,12 144,22 C146,32 138,40 125,48Z"/>`,
  },
  {
    id: 'moehrenstab', art: 'stab', name: 'Möhrenstab', funken: ['#d9a441', '#86a95a', '#ffffff'],
    svg: `<g class="strich"><path class="f-wiese" d="M118,34 C108,26 108,14 114,10 C118,14 120,18 122,24 C122,14 128,8 134,10 C136,20 132,28 126,34Z"/>
      <path class="f-senf" d="M110,36 C116,28 130,28 136,36 C134,54 126,72 117,86 C112,70 109,52 110,36Z"/><path class="f-keine" d="M112,48 h9 M127,56 h-8"/></g>`,
  },
  {
    id: 'zuckerstab', art: 'stab', name: 'Zuckerstab', funken: ['#ffffff', '#b8433a'],
    svg: `<path class="rohr" d="M116,82 L122,34 C124,16 144,18 141,34"/><path class="rohr rohr--weiss" d="M116,82 L122,34 C124,16 144,18 141,34"/>
      <path class="rohr rohr--rot" d="M116,82 L122,34 C124,16 144,18 141,34"/>`,
  },
  // ---------- für den Muffel ----------
  {
    id: 'pudel', art: 'kopf', name: 'Pudelmütze',
    svg: `<g class="strich"><path class="f-senf" d="M54,64 C50,8 150,8 146,64Z"/><path class="f-keine" d="M76,26 C70,38 69,48 70,58 M100,22 V56 M124,26 C130,38 131,48 130,58"/>
      <path class="f-creme" d="M48,57 C80,46 120,46 152,57 L151,73 C120,62 80,62 49,73Z"/><path class="f-creme" d="M100,-8 C112,-8 118,2 115,12 C112,24 88,24 85,12 C82,2 88,-8 100,-8Z"/></g>`,
  },
  {
    id: 'schlafmuetze', art: 'kopf', name: 'Schlafmütze',
    svg: `<g class="strich"><path class="f-himmel" d="M54,64 C54,18 96,-8 134,2 C166,10 182,36 178,64 C168,46 156,38 142,38 C146,46 147,56 146,64Z"/>
      <path class="f-creme" d="M48,57 C80,46 120,46 152,57 L151,73 C120,62 80,62 49,73Z"/><path class="f-creme" d="M178,62 c10,0 13,8 11,15 c-3,9 -19,9 -21,-1 c-1,-8 3,-14 10,-14z"/></g>
      <path class="f-senf" d="M88,20 l3,6 7,1 -5,5 1,7 -6,-3 -6,3 1,-7 -5,-5 7,-1z M126,16 l3,6 7,1 -5,5 1,7 -6,-3 -6,3 1,-7 -5,-5 7,-1z"/>`,
  },
  {
    id: 'ohren', art: 'kopf', name: 'Ohrenschützer',
    svg: `<g class="strich"><path class="f-senf" d="M32,86 C26,4 174,4 168,86 L158,86 C162,20 38,20 42,86Z"/>
      <path class="f-rot" d="M36,72 C50,70 56,82 54,92 C52,106 28,108 24,94 C21,82 27,73 36,72Z M164,72 C150,70 144,82 146,92 C148,106 172,108 176,94 C179,82 173,73 164,72Z"/></g>`,
  },
  {
    id: 'blumen', art: 'kopf', name: 'Blumenkranz',
    svg: `<path class="strich f-keine" d="M46,66 C70,46 130,46 154,66"/>${[[48, 66, 'schnauze'], [73, 54, 'schnee'], [100, 49, 'rot'], [127, 54, 'schnee'], [152, 66, 'schnauze']]
      .map(([x, y, farbe]) => `<g transform="translate(${x} ${y})"><path class="strich f-${farbe}" d="M0,-6 C-2,-18 12,-18 6,-4 C18,-8 18,6 6,4 C12,16 -2,18 -1,7 C-10,16 -18,4 -6,1 C-18,-2 -12,-14 0,-6Z"/><circle class="f-senf" r="4.5"/></g>`)
      .join('')}`,
  },
  {
    id: 'kuhschal', art: 'hals', name: 'Kuhschal',
    svg: `<path class="strich f-schnee" d="${MUFFEL_SCHAL}"/>
      <path class="f-fleck" d="M58,138 C66,136 74,142 70,149 C64,153 56,148 58,138Z M92,144 C100,141 108,144 106,151 C100,156 90,153 92,144Z M132,141 C140,136 146,140 143,146 C138,150 131,148 132,141Z M133,158 C139,155 143,160 140,166 C136,169 131,164 133,158Z"/>`,
  },
  {
    id: 'fliege', art: 'hals', name: 'Fliege',
    svg: `<g class="strich"><path class="f-rot" d="M100,146 L68,130 C62,140 62,156 68,166Z M100,146 L132,130 C138,140 138,156 132,166Z"/><path class="f-rot" d="M91,140 C96,136 104,136 109,140 C112,146 111,152 108,156 C103,159 97,159 92,156 C89,152 88,146 91,140Z"/></g>
      <path class="f-creme" d="M73,142 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M73,154 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M121,142 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0 M121,154 a3,3 0 1 0 6,0 a3,3 0 1 0 -6,0"/>`,
  },
  {
    id: 'glocke', art: 'hals', name: 'Kuhglocke',
    svg: `<g class="strich"><path class="f-rot" d="M46,130 C74,146 126,146 154,129 L156,138 C128,154 72,154 45,140Z"/><path class="f-fleck" d="M94,178 a6,6 0 1 0 12,0 a6,6 0 1 0 -12,0"/>
      <path class="f-senf" d="M90,146 H110 C113,158 116,166 121,175 C108,180 92,180 79,175 C84,166 87,158 90,146Z"/></g>`,
  },
  {
    id: 'hasen', art: 'fuss', name: 'Hasenpuschen',
    svg: paar(`<g class="strich"><path class="f-schnauze" d="M50,170 C38,156 40,144 48,146 C55,149 58,158 59,166Z M66,166 C62,152 66,140 73,143 C79,148 76,160 74,168Z"/>
      <path class="f-schnauze" d="M42,186 C36,166 52,161 64,162 C80,162 92,170 88,186Z"/></g><path class="f-fleck" d="M52,173 a2.6,2.6 0 1 0 5,0 a2.6,2.6 0 1 0 -5,0 M67,173 a2.6,2.6 0 1 0 5,0 a2.6,2.6 0 1 0 -5,0 M58,178 h8 l-4,4z"/>`),
  },
  {
    id: 'stiefel', art: 'fuss', name: 'Gummistiefel',
    svg: paar(`<g class="strich"><path class="f-senf" d="M56,154 H86 V186 H46 C36,186 38,174 50,172 C55,170 57,164 56,154Z"/><path class="f-creme" d="M53,150 H89 V159 H53Z"/><path class="f-keine" d="M42,181 H86"/></g>`),
  },
  {
    id: 'socken', art: 'fuss', name: 'Ringelsocken',
    svg: paar(`<path class="f-creme" d="M56,152 H86 V178 C86,188 44,189 42,180 C42,172 56,172 56,152Z"/><path class="f-rot" d="M56,157 H86 V163 H55Z M53,168 H86 V174 H48Z M42,180 C44,189 86,188 86,179Z"/>
      <path class="strich f-keine" d="M56,152 H86 V178 C86,188 44,189 42,180 C42,172 56,172 56,152Z"/>`),
  },
];

export const holeSache = (art, id) => SACHEN.find((s) => s.art === art && s.id === id) ?? STANDARD[art];
export const vorschau = (art, sache) =>
  `<svg viewBox="${sache.sicht ?? ARTEN[art].sicht}" aria-hidden="true" focusable="false">${sache.svg}</svg>`;
