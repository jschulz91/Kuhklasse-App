// Wurfrunde: Der Wichtel hat genug Schneebälle gesammelt, jetzt wirft das Kind.
// Zurückziehen und loslassen, gepunktete Linie zeigt die Richtung. Der Muffel guckt
// abwechselnd hinter drei Schneehaufen hervor. Antwortet mit der Zahl der Treffer.

const WUERFE = 3;
const FALL = 620; // Schwerkraft
const MAX_ZUG = 84; // so weit lässt sich die Schleuder ziehen
const BALL = 32;
const OBEN = 2600; // ms, so lange guckt der Muffel heraus
const HOCH = 260;
const WEG = 420; // ms versteckt, bevor er woanders auftaucht

export function wurfrunde(h) {
  const { $, plan, szene, muffel, nutze, klang } = h;
  const platz = $('muffel-platz');
  const schmal = plan().breite < 700;

  const schleuder = () => [plan().wx + (schmal ? 158 : 170), 258];
  const verstecke = () => {
    const [sx] = schleuder();
    const b = plan().breite;
    if (schmal) {
      return [
        { x: sx + 108, b: 292, s: 0.5 },
        { x: b - 62, b: 298, s: 0.5 },
        { x: (sx + 108 + b - 62) / 2, b: 356, s: 0.6 },
      ];
    }
    const [von, bis] = [sx + 190, b - 110];
    return [
      { x: von, b: 326, s: 0.66 },
      { x: (von + bis) / 2, b: 292, s: 0.58 },
      { x: bis, b: 342, s: 0.7 },
    ];
  };

  return new Promise((fertig) => {
    let uebrig = WUERFE;
    let treffer = 0;
    let ort = 1;
    let uhr = 0; // Zeit seit dem Auftauchen
    let getroffen = 0; // Rest-Zeit, in der er verdutzt stehen bleibt
    let zug = null; // { id, start, dx, dy }
    let ball = null; // { x, y, vx, vy }
    let schonGezogen = false;
    let klecks = null; // { x, y, rest }
    let letztes = performance.now();
    let zeit = 0;
    let gemalt = -1;

    const zuHaufen = ({ x, b, s }) => {
      const w = 250 * s;
      const t = 104 * s;
      return `<path class="strich f-schnee" d="M${x - w / 2},${b} C${x - w * 0.46},${b - t * 0.6} ${x - w * 0.24},${b - t * 1.05} ${x},${b - t} C${x + w * 0.24},${b - t * 0.95} ${x + w * 0.45},${b - t * 0.55} ${x + w / 2},${b} C${x + w * 0.2},${b + 7} ${x - w * 0.2},${b + 7} ${x - w / 2},${b}Z"/>`;
    };
    /** 0 = versteckt, 1 = ganz oben */
    const hoehe = () => {
      if (getroffen > 0) return 1;
      if (uhr < HOCH) return uhr / HOCH;
      if (uhr < HOCH + OBEN) return 1;
      return Math.max(0, 1 - (uhr - HOCH - OBEN) / HOCH);
    };
    const muffelOben = (v, hoch) => {
      const spitze = v.b - 104 * v.s;
      const [unten, oben] = [v.b - 30 * v.s, spitze - 148 * v.s];
      return unten + (oben - unten) * hoch;
    };
    const tempo = () => Math.sqrt(1.25 * FALL * (plan().breite - schleuder()[0]));
    const abwurf = (dx, dy) => {
      const k = tempo() / MAX_ZUG;
      const [sx, sy] = schleuder();
      return { x: sx + dx, y: sy + dy, vx: -dx * k, vy: -dy * k };
    };

    const ortAuf = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(szene.getScreenCTM().inverse());
      return [p.x, p.y];
    };
    const runter = (e) => {
      if (ball || zug || uebrig <= 0) return;
      e.preventDefault();
      try {
        szene.setPointerCapture(e.pointerId);
      } catch {
        /* geht auch ohne */
      }
      zug = { id: e.pointerId, start: ortAuf(e), dx: 0, dy: 0 };
      schonGezogen = true;
      h.sage('');
    };
    const ziehe = (e) => {
      if (!zug || e.pointerId !== zug.id) return;
      const [x, y] = ortAuf(e);
      const [dx, dy] = [x - zug.start[0], y - zug.start[1]];
      const f = Math.min(1, MAX_ZUG / (Math.hypot(dx, dy) || 1));
      zug.dx = dx * f;
      zug.dy = dy * f;
    };
    const los = (e) => {
      if (!zug || e.pointerId !== zug.id) return;
      if (e.type === 'pointerup' && Math.hypot(zug.dx, zug.dy) > 16) {
        ball = abwurf(zug.dx, zug.dy);
        uebrig--;
        klang.wurf();
      }
      zug = null;
    };
    const lauscher = [['pointerdown', runter], ['pointermove', ziehe], ['pointerup', los], ['pointercancel', los]];
    for (const [art, f] of lauscher) szene.addEventListener(art, f);

    const aufraeumen = () => {
      for (const [art, f] of lauscher) szene.removeEventListener(art, f);
      szene.classList.remove('wirft');
      $('versteck').removeAttribute('clip-path');
      for (const id of ['haufen-hinten', 'haufen-vorn', 'schleuder']) $(id).innerHTML = '';
    };

    const maleSchleuder = () => {
      const [sx, sy] = schleuder();
      // Bis zum ersten Zug macht der Ball vor, wie es geht
      const vor = schonGezogen || h.still ? 0 : Math.max(0, Math.sin(zeit / 420)) * 34;
      const [dx, dy] = zug ? [zug.dx, zug.dy] : [-vor, vor * 0.5];
      const geladen = !ball && uebrig > 0;
      const [bx, by] = geladen ? [sx + dx, sy + dy] : [sx, sy + 4];
      let punkte = '';
      if (zug && Math.hypot(dx, dy) > 16) {
        const a = abwurf(dx, dy);
        punkte = Array.from({ length: 13 }, (_, i) => {
          const t = (i + 1) * 0.075;
          return `<circle class="ziellinie" cx="${a.x + a.vx * t}" cy="${a.y + a.vy * t + (FALL / 2) * t * t}" r="${6.5 - i * 0.3}"/>`;
        }).join('');
      }
      const rest = Array.from({ length: uebrig - (geladen ? 1 : 0) }, (_, i) => nutze('schneeball', sx - 46 + i * 30, 342, 28)).join('');
      $('schleuder').innerHTML = `
        <path class="band" d="M${sx + 17},${sy - 2} L${bx},${by}"/>
        <path class="gabel gabel--rand" d="M${sx},336 V290 C${sx},276 ${sx - 18},276 ${sx - 18},${sy - 6} M${sx},290 C${sx},276 ${sx + 18},276 ${sx + 18},${sy - 6}"/>
        <path class="gabel" d="M${sx},336 V290 C${sx},276 ${sx - 18},276 ${sx - 18},${sy - 6} M${sx},290 C${sx},276 ${sx + 18},276 ${sx + 18},${sy - 6}"/>
        ${geladen ? nutze('schneeball', bx - BALL / 2, by - BALL / 2, BALL) : ''}
        <path class="band" d="M${sx - 17},${sy - 2} L${bx},${by}"/>${rest}${punkte}
        ${ball ? nutze('schneeball', ball.x - BALL / 2, ball.y - BALL / 2, BALL) : ''}
        ${klecks ? `<path class="strich f-schnee" opacity="${Math.min(1, klecks.rest / 250)}" d="M${klecks.x - 26},${klecks.y} q4,-16 14,-10 q6,-18 16,-4 q14,-8 22,14 q-26,8 -52,0z"/>` : ''}`;
    };

    const bild = (jetzt) => {
      if (!h.aktuell()) {
        aufraeumen();
        return; // neu gestartet: der alte Ablauf endet hier
      }
      const d = Math.min(50, jetzt - letztes);
      letztes = jetzt;
      const pause = h.pausiert();
      if (!pause) {
        zeit += d;
        if (getroffen > 0) {
          getroffen -= d;
          if (getroffen <= 0) uhr = HOCH + OBEN; // danach duckt er sich weg
        } else uhr += d;
        if (uhr > HOCH * 2 + OBEN + WEG) {
          uhr = 0;
          ort = (ort + 1 + Math.floor(Math.random() * 2)) % 3;
          delete muffel.dataset.nass;
          muffel.dataset.laune = 'frech';
        }
        if (klecks && (klecks.rest -= d) <= 0) klecks = null;
      }

      const v = verstecke()[ort];
      const hoch = hoehe();
      const oben = muffelOben(v, h.still ? Math.round(hoch) : hoch);
      platz.setAttribute('transform', `translate(${v.x - 100 * v.s} ${oben}) scale(${v.s})`);
      $('schnitt').setAttribute('height', v.b + 2000);
      const marke = ort + plan().breite * 10;
      if (gemalt !== marke) {
        gemalt = marke;
        const alle = verstecke();
        $('haufen-hinten').innerHTML = alle.filter((a) => a.b < v.b).map(zuHaufen).join('');
        $('haufen-vorn').innerHTML = alle.filter((a) => a.b >= v.b).sort((a, b) => a.b - b.b).map(zuHaufen).join('');
      }

      if (ball && !pause) {
        // kleine Schritte, damit ein schneller Ball nicht durch den Muffel hindurchfliegt
        for (let i = 0; i < 5 && ball; i++) {
          const t = d / 5000;
          ball.vy += FALL * t;
          ball.x += ball.vx * t;
          ball.y += ball.vy * t;
          const nah = Math.hypot(ball.x - v.x, ball.y - (oben + 92 * v.s)) < 72 * v.s + BALL / 2;
          if (nah && hoch > 0.4 && getroffen <= 0) {
            treffer++;
            getroffen = 1100;
            ball = null;
            h.muffelGetroffen();
            h.sage(['Treffer!', 'Volltreffer!', 'Und noch einer!'][treffer - 1]);
          } else if (ball.y > 352 || ball.x > plan().breite + 80 || ball.x < -300) {
            klecks = { x: ball.x, y: 352, rest: 700 };
            klang.plopp();
            ball = null;
          }
        }
      }
      maleSchleuder();

      if (uebrig <= 0 && !ball && getroffen <= 0 && !klecks) {
        aufraeumen();
        h.sage('');
        fertig(treffer);
        return;
      }
      requestAnimationFrame(bild);
    };

    szene.classList.add('wirft');
    $('versteck').setAttribute('clip-path', 'url(#boden-schnitt)');
    muffel.dataset.laune = 'frech';
    muffel.dataset.arm = '';
    h.sage('Jetzt wirfst du!');
    requestAnimationFrame(bild);
  });
}
