// Sachen aus den Geschenken: Mützen, Schals und Zauberstäbe für den Wichtel.
// `svg` ist im Koordinatennetz des Wichtels gezeichnet (siehe #wichtel in index.html).
// `funken` sind die Farben der Funken beim Schreiben (nur Zauberstäbe).

const STOCK = '<path class="strich f-keine" d="M118,82 L124,46"/>';
const SCHAL = 'M29,98 C48,111 84,111 101,98 L103,113 C84,127 46,127 27,113Z';
const ZIPFEL = 'M80,113 L97,108 L105,141 L89,146Z';

export const ARTEN = {
  muetze: { titel: 'Mütze', sicht: '8 -18 116 104' },
  schal: { titel: 'Schal', sicht: '18 86 98 70' },
  stab: { titel: 'Zauberstab', sicht: '94 6 62 82' },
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
];

export const holeSache = (art, id) => SACHEN.find((s) => s.art === art && s.id === id) ?? STANDARD[art];
export const vorschau = (art, sache) =>
  `<svg viewBox="${ARTEN[art].sicht}" aria-hidden="true" focusable="false">${sache.svg}</svg>`;
