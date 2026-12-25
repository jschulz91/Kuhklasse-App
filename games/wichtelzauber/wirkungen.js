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

  /** Dreieck: Eine Tanne wächst aus dem Schnee, der Ball landet als Stern auf der Spitze. */
  async dreieck(h) {
    const [ballX, y] = h.setzeBall(0.5, h.groesse);
    // rechts neben den gesammelten Schneebällen, aber nicht auf dem Muffel
    const x = Math.max(ballX, Math.min(h.plan.wx + 272, h.plan.mx - 26));
    const boden = 346;
    const hoch = 142;
    const spitze = boden - hoch;
    const baum = (p) => h.nutze('baum', x - hoch * p * 0.364, boden - hoch * p, hoch * p * 0.727, hoch * p);
    h.klang.waechst();
    await h.gleite(800, (p) => {
      if (h.aktuell()) h.$('funken').innerHTML = p > 0.05 ? baum(p) : '';
    });
    if (!h.aktuell()) return;
    await h.gleite(350, (p) => {
      const by = y + (spitze - y) * p * p;
      const bx = ballX + (x - ballX) * p;
      if (h.aktuell()) h.$('flug').innerHTML = h.nutze('schneeball', bx - h.groesse / 2, by - h.groesse / 2, h.groesse);
    });
    if (!h.aktuell()) return;
    h.sage('Ein Tannenbaum!');
    h.klang.zauber();
    h.$('flug').innerHTML = '';
    h.muffel.dataset.laune = 'verdutzt';
    const kugeln = [[-14, 50, 'rot'], [15, 62, 'senf'], [-24, 86, 'himmel'], [4, 92, 'rot'], [-34, 118, 'senf'], [-8, 124, 'himmel'], [24, 116, 'rot']];
    await h.gleite(700, (p) => {
      if (!h.aktuell()) return;
      const n = Math.ceil(p * kugeln.length);
      h.$('funken').innerHTML = `${baum(1)}${kugeln
        .slice(0, n)
        .map(([dx, dy, farbe]) => `<circle class="strich f-${farbe}" cx="${x + dx}" cy="${spitze + dy}" r="6"/>`)
        .join('')}<path class="strich f-senf" transform="translate(${x - 22} ${spitze - 24}) scale(1.1)" d="M20,3 l5,11 12,1 -9,8 3,12 -11,-6 -11,6 3,-12 -9,-8 12,-1z"/>`;
    });
    await h.warte(1200);
  },

  /** Mond: Der Ball steigt auf und wird zum Mond, der Muffel nickt ein. */
  async mond(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    const [zx, zy] = [h.plan.breite < 700 ? h.plan.breite - 70 : h.plan.mx + 20, 58]; // neben der Sprechblase
    const sterne = Array.from({ length: 16 }, (_, i) => [((i * 157) % 100) / 100 * h.plan.breite, 12 + ((i * 47) % 130), 2 + (i % 3)]);
    // Ein Z, das der Muffel schnarcht
    const zett = (t, i) => {
      const q = (t + i / 3) % 1;
      const g = 0.7 + q * 0.7;
      return `<path class="schnarch" opacity="${Math.sin(q * Math.PI)}" transform="translate(${h.plan.mx + 40 - q * 46} ${212 - q * 86}) scale(${g})" d="M0,0 H17 L0,19 H17"/>`;
    };
    const himmel = (dunkel, p, t) => {
      const mx = x + (zx - x) * p;
      const my = y + (zy - y) * p;
      const r = (h.groesse / 2) * (1 - p) + 42 * p;
      h.$('funken').innerHTML = `<rect class="nacht" x="-2000" y="-2000" width="6000" height="5000" opacity="${dunkel * 0.62}"/>
        <g opacity="${dunkel}">${sterne.map(([sx, sy, sr]) => `<circle class="f-schnee" cx="${sx}" cy="${sy}" r="${sr}"/>`).join('')}</g>
        <circle class="gluehen" cx="${mx}" cy="${my}" r="${r * 1.35}" opacity="${dunkel}"/>
        <circle class="strich f-creme" cx="${mx}" cy="${my}" r="${r}"/>
        <g opacity="${p}"><path class="f-schnauze" d="M${mx - 20},${my - 14} a8,8 0 1 0 16,0 a8,8 0 1 0 -16,0 M${mx + 6},${my + 14} a10,10 0 1 0 20,0 a10,10 0 1 0 -20,0 M${mx - 16},${my + 18} a5,5 0 1 0 10,0 a5,5 0 1 0 -10,0"/></g>
        ${t === null ? '' : [0, 1, 2].map((i) => zett(t, i)).join('')}`;
    };
    h.$('flug').innerHTML = '';
    h.klang.nacht();
    await h.gleite(1100, (p) => {
      if (h.aktuell()) himmel(p, p, null);
    });
    if (!h.aktuell()) return;
    h.muffel.dataset.laune = 'schlaeft';
    h.sage('Pssst!');
    await h.gleite(1900, (p) => {
      if (h.aktuell()) himmel(1, 1, h.still ? 0.2 : p * 1.6);
    });
    if (h.still) await h.warte(900);
    await h.gleite(400, (p) => {
      if (h.aktuell()) h.$('funken').setAttribute('opacity', 1 - p);
    });
    h.$('funken').removeAttribute('opacity');
    if (!h.aktuell()) return;
    h.leere();
    h.muffel.dataset.laune = 'verdutzt';
  },

  /** Schleife: Der Ball fährt Achterbahn und saust davon, dem Muffel wird schwindelig. */
  async schleife(h) {
    const [x, y] = h.setzeBall(0.5, h.groesse);
    const mitte = 238; // unter der Sprechblase
    const [links, rechts] = [h.plan.wx + 160 + h.groesse / 2, h.plan.mx + 10 - h.groesse / 2]; // zwischen den beiden
    const mx = (links + rechts) / 2;
    const weit = Math.max(50, (rechts - links) / 2);
    // Bahn: hinunter, zweimal die liegende Acht, dann hinaus
    const ort = (t) => {
      if (t < 0.1) return [x + (mx - x) * (t / 0.1), y + (mitte - y) * (t / 0.1)];
      if (t < 0.84) {
        const w = ((t - 0.1) / 0.74) * Math.PI * 4;
        return [mx + Math.sin(w) * weit, mitte - Math.sin(w * 2) * 52];
      }
      const q = (t - 0.84) / 0.16;
      return [mx + q * 240, mitte - q * 460];
    };
    h.sage('Huiii!');
    h.klang.huii();
    h.muffel.dataset.laune = 'verdutzt';
    await h.gleite(2600, (p) => {
      if (!h.aktuell()) return;
      const [bx, by] = ort(p);
      const spur = Array.from({ length: 22 }, (_, i) => ort(Math.max(0, p - i * 0.009)));
      h.$('funken').innerHTML = `<path class="flugspur" d="M${spur.map((a) => a.join(',')).join(' L')}"/>`;
      h.$('flug').innerHTML = h.nutze('schneeball', bx - h.groesse / 2, by - h.groesse / 2, h.groesse);
    });
    if (!h.aktuell()) return;
    h.leere();
    await h.warte(300);
  },
};
