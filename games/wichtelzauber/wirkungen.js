// Was die Zauberzeichen mit dem Schneeball machen. Jede Wirkung bekommt ein Helferobjekt `h`:
// plan, groesse, aktuell(), gleite(), warte(), sage(), setzeBall(), nutze(), klang, muffel, wichtel und $.
// Der Schneeball schwebt am Anfang in der Mitte der Flugbahn (setzeBall(0.5)).

const FARBEN = ['#86a95a', '#b8433a', '#d9a441', '#ffffff', '#f0d9cf'];

export const WIRKUNG = {
  /** Wirbelwind: Der Ball fliegt zurück, der Muffel bekommt ihn ab. */
  async spirale(h) {
    h.sage('Wusch!');
    h.klang.wind();
    await h.gleite(1000, (p) => {
      if (!h.aktuell()) return;
      const [x, y] = h.setzeBall(0.5 - p * 0.5, h.groesse);
      const dreh = p * 1080;
      h.$('funken').innerHTML = `<g class="wind" transform="translate(${x} ${y}) rotate(${dreh})">
        <path d="M-52,0 A52,52 0 0 1 20,-48 M52,0 A52,52 0 0 1 -20,48 M-30,-16 A34,34 0 0 1 30,-16 M30,16 A34,34 0 0 1 -30,16"/></g>`;
    });
    if (!h.aktuell()) return;
    h.leere();
    h.muffelGetroffen();
    await h.warte(1100);
  },

  /** Blitz: Der Ball zerplatzt zu Konfetti. */
  async blitz(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    const [sx, sy] = h.stabspitze();
    const teil = (t, seit) => `${sx + (x - sx) * t},${sy + (y - sy) * t + seit}`;
    h.$('funken').innerHTML = `<path class="blitz" d="M${sx},${sy} L${teil(0.35, -26)} L${teil(0.45, 16)} L${teil(0.75, -18)} L${x},${y}"/>`;
    h.sage('Krawumm!');
    h.klang.knall();
    await h.warte(260);
    if (!h.aktuell()) return;
    h.leere();
    const stuecke = Array.from({ length: 34 }, (_, i) => ({
      vx: Math.cos(i * 2.4) * (70 + (i * 37) % 150),
      vy: Math.sin(i * 2.4) * (70 + (i * 53) % 150) - 120,
      farbe: FARBEN[i % FARBEN.length],
    }));
    await h.gleite(1500, (p) => {
      if (!h.aktuell()) return;
      const t = p * 1.5;
      h.$('funken').innerHTML = stuecke
        .map((s, i) => `<rect class="konfetti" x="-6" y="-4" width="12" height="8" fill="${s.farbe}" opacity="${Math.min(1, (1 - p) * 3)}"
          transform="translate(${x + s.vx * t} ${y + s.vy * t + 170 * t * t}) rotate(${i * 40 + p * 500})"/>`)
        .join('');
    });
    await h.warte(250);
  },

  /** Kreis: Eine Seifenblase nimmt den Ball mit nach oben. */
  async kreis(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    const r = h.groesse * 0.5 + 18;
    h.sage('Blubb!');
    h.klang.blubb();
    await h.gleite(450, (p) => {
      if (h.aktuell()) h.$('funken').innerHTML = `<circle class="blase-rand" cx="${x}" cy="${y}" r="${r * p}"/>`;
    });
    await h.gleite(1700, (p) => {
      if (!h.aktuell()) return;
      const bx = x + Math.sin(p * 9) * 20;
      const by = y - p * p * 620;
      h.$('flug').innerHTML = h.nutze('schneeball', bx - h.groesse / 2, by - h.groesse / 2, h.groesse);
      h.$('funken').innerHTML = `<circle class="blase-rand" cx="${bx}" cy="${by}" r="${r}"/>
        <path class="blase-glanz" d="M${bx - r * 0.6},${by - r * 0.3} Q${bx - r * 0.45},${by - r * 0.65} ${bx - r * 0.1},${by - r * 0.72}"/>`;
    });
    await h.warte(250);
  },

  /** Stern: Der Ball wird zu einem Schwarm Glühwürmchen. */
  async stern(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    h.leere();
    h.sage('Glüh, glüh!');
    h.klang.glitzer();
    await h.gleite(2300, (p) => {
      if (!h.aktuell()) return;
      const weit = Math.sin(Math.min(1, p * 2) * Math.PI * 0.5);
      h.$('funken').innerHTML = Array.from({ length: 18 }, (_, i) => {
        const w = i * 2.4 + p * 3;
        const a = (40 + ((i * 29) % 120)) * weit;
        const wx = x + Math.cos(w) * a * 1.5;
        const wy = y + Math.sin(w * 1.3) * a * 0.7 - p * p * 140;
        return `<g opacity="${Math.min(1, (1 - p) * 4)}" transform="translate(${wx} ${wy})"><circle class="gluehen" r="${11 + Math.sin(p * 30 + i) * 3}"/>
          <path class="f-fleck" d="M-5,-3 q5,-4 10,0 q-5,4 -10,0z"/><circle class="f-senf" cx="-5" r="4.5"/></g>`;
      }).join('');
    });
    if (h.still) await h.warte(900);
  },

  /** Welle: Der Wichtel surft auf einer Schneewelle unter dem Ball durch. */
  async welle(h) {
    h.sage('Juhu!');
    h.klang.wind();
    const [x0, y0] = h.setzeBall(0.5, h.groesse);
    await h.gleite(1500, (p) => {
      if (!h.aktuell()) return;
      const hin = Math.sin(p * Math.PI);
      const dx = hin * Math.min(120, (h.plan.mx - h.plan.wx) * 0.35);
      h.stelleWichtel(dx, hin * 16, hin * 9);
      const x = x0 + (-80 - x0) * p;
      const y = y0 + p ** 5 * 230;
      h.$('flug').innerHTML = h.nutze('schneeball', x - h.groesse / 2, y - h.groesse / 2, h.groesse);
      const fx = h.plan.wx + dx + 65;
      h.$('funken').innerHTML = p < 0.98
        ? `<path class="strich f-schnee" d="M${fx - 120},352 C${fx - 80},344 ${fx - 60},${340 - hin * 6} ${fx - 20},${338 - hin * 6} C${fx + 30},${336 - hin * 6} ${fx + 62},${330 - hin * 34} ${fx + 96},${318 - hin * 34} C${fx + 88},334 ${fx + 100},346 ${fx + 122},352Z"/>
           <path class="strich f-senf" d="M${fx - 62},${336 - hin * 2} C${fx - 20},${344 - hin * 2} ${fx + 30},${342 - hin * 6} ${fx + 74},${326 - hin * 12} C${fx + 30},${328 - hin * 8} ${fx - 20},${330 - hin * 2} ${fx - 62},${336 - hin * 2}Z"/>`
        : '';
    });
    if (!h.aktuell()) return;
    h.leere();
    h.stelleWichtel(0, 0, 0);
    await h.warte(500);
  },

  /** Herz: Der Muffel wird verlegen, der Ball plumpst einfach in den Schnee. */
  async herz(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    const [sx, sy] = h.stabspitze();
    const ziel = [h.plan.mx + 90, 200];
    h.klang.glitzer();
    await h.gleite(1000, (p) => {
      if (!h.aktuell()) return;
      h.$('funken').innerHTML = [0, 0.15, 0.3]
        .map((spaeter, i) => {
          const q = Math.min(1, Math.max(0, (p - spaeter) / 0.7));
          if (q <= 0 || q >= 1) return '';
          const hx = sx + (ziel[0] - sx) * q;
          const hy = sy + (ziel[1] - sy) * q - Math.sin(q * Math.PI) * (90 + i * 26);
          return `<path class="strich f-rot" transform="translate(${hx} ${hy}) scale(${0.3 + i * 0.05})" d="M0,40 C-46,10 -52,-14 -44,-32 C-34,-50 -8,-46 0,-22 C8,-46 34,-50 44,-32 C52,-14 46,10 0,40Z"/>`;
        })
        .join('');
    });
    if (!h.aktuell()) return;
    h.muffel.dataset.laune = 'verlegen';
    h.sage('Oooh!');
    await h.gleite(500, (p) => {
      if (h.aktuell()) h.$('flug').innerHTML = h.nutze('schneeball', x - h.groesse / 2, y + p * p * (330 - y) - h.groesse / 2, h.groesse);
    });
    if (!h.aktuell()) return;
    h.klang.plopp();
    h.$('flug').innerHTML = `<path class="strich f-schnee" d="M${x - 44},340 C${x - 40},318 ${x - 16},326 ${x - 8},314 C${x + 10},306 ${x + 18},322 ${x + 30},322 C${x + 42},324 ${x + 46},332 ${x + 46},340Z"/>`;
    await h.warte(1200);
  },
};
