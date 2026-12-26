# Kuhklasse – Technik und Pflege

Notizen für die Pflege der App: lokal testen, Wochen-Sets anlegen, neue Spiele,
Veröffentlichung. Die Beschreibung der App selbst steht im [README](../README.md).

---

## Lokal ausprobieren

Benötigt: Node.js (ab Version 20) und Python 3 (oder ein anderer statischer Server).

```bash
node scripts/build-index.mjs      # Sets prüfen, Index erzeugen – vor jedem Test
python3 -m http.server 8000       # dann http://localhost:8000/ öffnen
```

**Unter einem Unterpfad testen** (so wie später auf GitHub Pages):

```bash
mkdir -p /tmp/pages && ln -sfn "$PWD" /tmp/pages/kuhklasse-app
cd /tmp/pages && python3 -m http.server 8000
# → http://localhost:8000/kuhklasse-app/
```

Die Seite direkt als Datei (`file://…`) zu öffnen funktioniert nicht, weil Browser
dort keine JavaScript-Module laden.

---

## Neues Wochen-Set hinzufügen

Ein Set gehört zu einem Arbeitsblatt und einer Kalenderwoche. Die Kuhmaschine nimmt
automatisch das neueste Set. Ältere Sets bleiben im Elternbereich unter „Woche“ zum
Wiederholen auswählbar.

### Set-Datei anlegen

Datei `content/sets/kuhmaschine/<jahr>-kw<nn>.json` anlegen (Woche immer zweistellig,
also `2026-kw07.json`):

```json
{
  "spiel": "kuhmaschine",
  "jahr": 2026,
  "kw": 47,
  "titel": "Silben mit M, L, T",
  "notiz": "Arbeitsblatt Seite 12",
  "daten": {
    "anlaute": ["M", "L", "T"],
    "vokale": ["a", "e", "i", "o", "u"],
    "silben": ["Ma", "Lo", "Ti"],
    "woerter": ["Ma-ma", "To-ma-te"],
    "flugsilben": ["Ma", "Lo", "ma", "am", "Ol", "lo"],
    "saetze": ["Li-sa malt *die O-ma.", "Le-o-na ♥ es-sen."],
    "quatschsaetze": ["To-ma-ten ma-len Ma-ma."]
  }
}
```

Die Felder in `daten` sind Listen:

- **anlaute**: Großbuchstaben, z. B. `"M", "L", "T", "Sch"`
- **vokale**: z. B. `"a", "e", "i", "o", "u"`
- **silben**: einzelne Silben, z. B. `"Ma", "Lo", "Ti"` (leer = Anlaute × Vokale)
- **woerter**: Silben mit Bindestrich, 2 bis 4 Silben, z. B. `"Ma-ma", "To-ma-te"`
- **flugsilben** (für den Silbenflug): die Silben aus der Flugzeug-Tabelle, auch doppelte
- **saetze** (für den Satzzug): die Sätze vom Blatt. Wörter mit Leerzeichen, Silben mit
  Bindestrich trennen, Satzzeichen ans letzte Wort: `"An-ton isst Me-lo-ne in *der Son-ne."`.
  Ein `*` vor einem Wort macht es zum Merkwort (hohl geschrieben, wie „der“ auf dem Blatt).
  `♥` steht für das Herz auf dem Blatt. Bilder im Satz (z. B. die Pizza) als Merkwort schreiben.
  Wörter mit mehr als 4 Silben sind hier erlaubt.
- **quatschsaetze** (für „Stimmt das?“ im Satzzug): Sätze ohne Sinn, mit Wörtern vom Blatt,
  gleiche Schreibweise. Möglichst eindeutig Quatsch („Ma-ma ist in *der Me-lo-ne.“), nicht nur
  ungewöhnlich. Etwa so viele wie Sätze.

Dann lokal prüfen und pushen:

```bash
node scripts/build-index.mjs
```

### Was passiert, wenn ein Set fehlerhaft ist?

Das Skript `scripts/build-index.mjs` prüft jedes Set, lokal und im GitHub-Workflow.
Bei einem Fehler nennt es Datei und Problem, zum Beispiel:

```
✗ 1 Problem gefunden – es wurde nichts geschrieben.
  content/sets/kuhmaschine/2026-kw48.json
    – Wort "Tomate": Silben mit Bindestrich trennen (z. B. "Ma-ma").
```

Der Workflow bricht dann ab, und **die bisher veröffentlichte Seite bleibt unverändert**.
Datei korrigieren, erneut pushen, fertig.

### Wie die Maschine ein Set verwendet

Die Maschine mischt immer: Etwa die Hälfte sind Wörter aus `woerter`, die andere Hälfte
setzt sie zufällig aus `silben` zusammen.

Ist `silben` leer, kombiniert die Maschine `anlaute` × `vokale` zu Silben.
Bei zusammengesetzten Silben ist die erste Silbe groß, der Rest klein
(„Ma“ + „lo“ + „ti“ → „Maloti“). Wörter vom Blatt erscheinen genau so, wie sie im Set stehen.

Die **Zähluhr** oben rechts auf der Maschine zählt jede Kuh, also jedes gelesene Wort, von 0 bis 20.
Danach beginnt sie wieder bei 0. Der Stand bleibt beim Neuladen erhalten. Im Elternbereich unter „Kuh“
lässt sich die Uhr auf 0 stellen.

**Bitte keine Fotos oder Scans von Arbeitsblättern ins Repo legen.** Das Set enthält nur
die Silben und Wörter.

---

### Silbenflug nutzt dieselben Sets

Der Silbenflug liest die Leseblatt-Sets aus `content/sets/kuhmaschine/`, es gibt also nur
ein Set pro Leseblatt. Er nimmt `flugsilben`. Fehlt das Feld, nimmt er `silben`, und ohne
Silben kombiniert er `anlaute` und `vokale`. Für „Zufall“ hat er eigene Buchstaben im
Elternbereich und bildet daraus Silben wie „Ma“, „ma“, „am“ und „Am“. Ein Set darf auch nur `flugsilben` enthalten,
die Kuhmaschine nimmt dann ihre eigenen Buchstaben.

---

### Satzzug nutzt dieselben Sets

Auch der Satzzug liest die Leseblatt-Sets aus `content/sets/kuhmaschine/`. Er lädt beim Start
alle Sets und bietet im Elternbereich nur die an, die `saetze` haben. Voreingestellt ist
„Alle Leseblätter“: Sätze und Quatschsätze aller dieser Sets gemischt (ohne doppelte). Ein
einzelnes Blatt lässt sich wählen. Kommt ein neues Blatt dazu, springt eine Einzelauswahl wieder
auf „Alle Leseblätter“. „Stimmt das?“ braucht `quatschsaetze`, sonst läuft „Vorlesen“.

- **Vorlesen:** grüner Haken = gelesen (zählt), Pfeil im Kreis = kommt drei Sätze später wieder.
- **Stimmt das?** Sätze und Quatschsätze werden gemischt, höchstens zwei derselben Sorte
  hintereinander. Falsch: Die gewählte Antwort wackelt, die richtige wird umrandet, der Satz
  kommt drei Sätze später wieder.
- Lesekuh: Der Pfeil unten rechts (`#weiter`) setzt sie ein Wort weiter, ein Tipp auf einen Wagen
  setzt sie direkt dorthin. Am letzten Wort ist der Pfeil blass. Ist die Kuh im Elternbereich aus,
  fehlt auch der Pfeil. Die Knopfreihe ist ein Raster mit drei Spalten (Mitte: Haken usw., rechts:
  Pfeil), damit sich auf schmalen Handys nichts überdeckt.
- Die Schriftgröße passt `passeGroesseAn()` in `games/satzzug/game.js` an den Platz an: so groß wie
  möglich, der ganze Zug muss auf die Strecke passen. Alle Maße im Zug sind in `em`.
- Die Sätze zerlegt `zerlegeSatz()` aus `games/kuhmaschine/schema.js` (dort wird auch geprüft).

---

## Sperrliste

`content/sperrliste.json` enthält Zufallswörter, die nie erscheinen sollen:

- `woerter`: genau dieses Wort (Groß-/Kleinschreibung egal)
- `teile`: jedes Wort, das diesen Teil enthält

Die Sperrliste gilt für zusammengesetzte Silben, nicht für Wörter aus einem Set.

---

## Tripel (Mathe)

Übt das Zerlegen bis 10 mit den Tripel-Karten aus der Klasse. Oben steht der **Boss**, unten
zwei Zahlen, die zusammen den Boss ergeben. Eine der drei Zahlen fehlt, das Kind tippt
rechts die passende Zahl an.

- **Richtig:** Die Zahl erscheint grün auf der Karte, eine kleine Kuh guckt hinter der Karte
  hervor, und nach 1,6 Sekunden kommt die nächste Karte (oder sofort mit dem Pfeil).
- **Falsch:** Die gewählte Zahl wird durchgestrichen, die richtige markiert. Weiter geht es
  mit dem Pfeil. Die Karte kommt drei Karten später noch einmal.
- Oben in der Mitte steht, wie viele Karten in dieser Sitzung richtig und falsch waren.

Im Elternbereich: welche Kartenfarben (Rosa, Gelb, Rot, Orange, Blau, Grün), was fehlen soll
(gemischt, eine Zahl unten, der Boss) und wie viele Antworten zur Auswahl stehen (3, 4 oder
alle 1–10). Dort steht auch eine Kurzfassung des Elternbriefs.

Die Karten sind in `games/tripel/karten.js` festgelegt, abgeleitet aus dem Elternbrief.
Zu jeder Zerlegung gehört die Tauschkarte (9 | 1 und 1 | 9).

| Farbe | Karten |
| --- | --- |
| Rosa – Nachbarkarten | 2 = 1 + 1 bis 10 = 9 + 1 |
| Gelb – Handkarten | 6 = 5 + 1, 7 = 5 + 2, 8 = 5 + 3, 9 = 5 + 4 |
| Rot – Verdopplungen | 4 = 2 + 2, 6 = 3 + 3, 8 = 4 + 4, 10 = 5 + 5 |
| Orange – Zehnerkarten | 10 = 9 + 1, 8 + 2, 7 + 3, 6 + 4, 5 + 5 |
| Blau – restliche 5er und 7er | 5 = 3 + 2, 7 = 4 + 3 |
| Grün – Restaufgaben | 6 = 4 + 2, 8 = 6 + 2, 9 = 7 + 2, 9 = 6 + 3 |

Weicht der echte Kartensatz ab, reicht eine Änderung der Liste `paare` in `karten.js`.

---

## Verliebte Zahlen (Mathe)

Übt die Zahlenpaare, die zusammen 10 ergeben. Jede Kuh hält einen Ballon in Form einer
Herzhälfte mit einer Zahl. Zwei Kühe, deren Zahlen 10 ergeben, verlieben sich.

- **Paare** (`paare.js`): In einer Runde kommt jedes Paar höchstens einmal vor (1 + 9, 2 + 8,
  3 + 7, 4 + 6, 5 + 5, auf Wunsch 0 + 10). So hat jede Zahl genau einen Partner. Welche Zahl die
  linke und welche die rechte Herzhälfte bekommt, ist zufällig. `ZIEL` steht dort auf 10.
- **Weide:** Erste Kuh antippen (Ballon wird kräftiger, rote Perlen), dann die zweite. Passt sie,
  laufen beide in die Mitte der Weide, die anderen Kühe treten zurück, die Hälften werden ein
  ganzes Herz, das Herz fliegt zu den Herzen oben, das Pärchen läuft aus dem Bild. Passt sie
  nicht, schüttelt sich die Kuh, ihr Ballon wird kurz blau, die Rechenkette zeigt Lücke oder
  Überlauf, und die erste Kuh bleibt gewählt. Noch einmal auf die erste Kuh tippen wählt sie ab.
- **Verstecken:** wie Memory. Zwei Büsche aufdecken; passen die Zahlen nicht, verstecken sich die
  Kühe nach 1,7 Sekunden wieder (oder sofort beim nächsten Tipp).
- **Finale:** Sind alle gefunden, kommen alle Pärchen mit Herz und Plusaufgabe zurück, darunter
  der Pfeil für eine neue Runde.
- **Verlauf:** Ein Tipp auf die Herzen oben öffnet ihn (wie die Statistik bei Tripel). Gespeichert
  werden nur Versuche auf der Weide (`a` erste, `b` zweite Zahl), beim Verstecken gehört Raten dazu.
- **Elternbereich:** Spielart, 3 / 4 / alle Pärchen, mit oder ohne 0 und 10, Rechenkette an oder aus.
- **Farben:** Die Herzen sind aus Scheunenrot und Creme gemischt. Die Perlen sind rot und blau wie
  die Stifte auf dem Arbeitsblatt (Ausnahme von der Palette, wie die Tripel-Kartenfarben).
- **Bewegung:** Die Kühe werden zum Verlieben aus ihrem Platz genommen und in die Ebene `#effekte`
  gelegt (feste Lage, gleiten per Web Animations). Ist „Bewegung reduzieren“ eingestellt, stehen
  sie sofort in der Mitte, das Herz erscheint ohne Flug.

## Mischmasch (Kunst)

Farben mischen aus einem Tuschkasten mit Rot, Gelb, Blau, Weiß und Schwarz. Zwei Spielarten:
**Farbe treffen** (Tupfer in die Schale, dann auf den grünen Haken) und **Was kommt raus?**
(Mischung ansehen, Ergebnis aus drei Klecksen antippen).

- **Mischmodell** (`farben.js`, Funktion `mische`): Rot, Gelb, Blau werden im RYB-Würfel
  gemischt (Farbkreis nach Itten, Ecken sind die festen Mischfarben Orange, Grün, Lila, Braun).
  Weiß und Schwarz werden danach anteilig eingemischt, Schwarz zählt 1,5-fach.
- **Richtig** ist eine Mischung, wenn das Verhältnis der Tupfer zum Rezept passt
  (`gleichesVerhaeltnis`: 2 Gelb + 1 Blau = 4 Gelb + 2 Blau).
  Dann läuft eine große Kuh mit Flecken in der Zielfarbe hinter dem (abgeblendeten) Spielfeld
  von links nach rechts (`erzeugeKuh(name, zufall, { fleckenFarbe })`), danach kommt die nächste Farbe.
- **Tipp bei Fehlern:** Ist eine Farbe drin, die nicht ins Rezept gehört, wackelt das
  Wasserglas („ausspülen“). Sonst wackelt das Näpfchen, von dem am meisten fehlt. Nach drei
  Fehlversuchen erscheint das Rezept als Punkte unter dem Ziel (oder immer, wenn im
  Elternbereich eingeschaltet).
- **Zielfarben und Stufen** stehen in `STUFEN` in `farben.js`. Neue Farbe = neuer Eintrag mit
  `id`, `name` und `rezept` (Tupfer im kleinsten Verhältnis, Schlüssel `r y b w s`).

## Wichtelzauber (Weihnachten)

- **Zauberzeichen:** `FORMEN` in `games/wichtelzauber/zeichen.js`. `kraft` ist die Zahl der Schneebälle, die
  es dafür gibt. Was ein Zeichen bewirkt, steht unter demselben Namen in `wirkungen.js`. Für ein neues
  Zeichen beide Stellen ergänzen, es erscheint dann von selbst auf den Karten.
- **Schleuder:** `schleuder.js`. Ab `WURF_AB` (3) gesammelten Schneebällen gibt es drei Würfe.
- **Sachen zum Auspacken:** `sachen.js`, gezeichnet im Koordinatennetz von Wichtel oder Muffel
  (`wer` in `ARTEN`). Ein Zauberstab bestimmt
  auch die Farben der Funken. Gefundenes steht im `localStorage` unter `kuhklasse:wichtelzauber`.
- **Buchstaben und Zahlen:** `games/wichtelzauber/zeichen.js` enthält für jeden Buchstaben und jede Zahl die Striche
  als SVG-Pfade in Schreibrichtung. Schreibt die Klasse ein Zeichen anders, nur dort Reihenfolge oder
  Richtung ändern. Für einen neuen Buchstaben dort einen Eintrag ergänzen und in `index.html` ein
  `<symbol id="ding-X">` für das Anlautbild zeichnen. Der Buchstabe erscheint dann auch im Elternbereich.
  Wer den Buchstaben schon einzeln abgewählt oder das Spiel schon benutzt hat, muss ihn dort anwählen.
- **Erkennung:** Der Weg wird alle 2 Einheiten abgetastet. Der Finger schiebt den Fortschritt nur
  vorwärts und höchstens `VORAUS` Messpunkte weit, so lassen sich Ecken nicht abkürzen. Wie weit er
  abweichen darf, steht in `BREITEN` in `game.js`.
- **Punkte:** `ZIEL` (8) ist zugleich die Zahl der Geschenke. `VERSUCHE` (3) ist die Zahl der Fehler bis
  zum Treffer. Nach `LEICHT_AB` (2) Treffern hintereinander kommt ein leichtes Zeichen.
- **Riesenschneeball:** kommt nach `RIESEN_PAUSE` normalen Würfen, braucht zwei Zeichen und bringt
  `RIESEN_STERNE`. Nach zwei Treffern hintereinander setzt er aus, dann kommt erst das leichte Zeichen.
- **Funken** malt `maleFunken()` auf eine Leinwand über der Tafel, bei „Bewegung reduzieren“ keine.
- **Klänge** erzeugt `klang.js` im Browser, es gibt keine Tondateien.
- **Figuren** sind eigene Zeichnungen. Bitte keine bekannten Film- oder Buchfiguren einbauen.

---

## Neues Spiel anlegen

1. Ordner `games/<spiel-id>/` mit `index.html` anlegen (Vorlage: `games/kuhmaschine/`).
   Alle Pfade relativ schreiben, z. B. `../../shared/base.css`, niemals mit `/` am Anfang.
2. Eintrag in `content/games.json`:
   ```json
   {
     "id": "leserutsche",
     "titel": "Leserutsche",
     "fach": "lesen",
     "pfad": "games/leserutsche/",
     "bild": "assets/svg/kachel-leserutsche.svg",
     "sets": true
   }
   ```
   `fach` muss in `content/faecher.json` stehen. Ein Fach erscheint auf der
   Startseite erst, wenn es mindestens ein Spiel hat.
3. Kachelbild als SVG nach `assets/svg/` legen. Farben aus der Palette, 3 px dunkelbraune Kontur.
4. Nur wenn das Spiel Wochen-Sets nutzt (`"sets": true`): `games/<spiel-id>/schema.js` anlegen mit
   - `export const felder = [{ name, titel, hilfe, beispiel }, …]`: die erlaubten Felder in
     `daten`, jedes Feld ist eine Liste.
   - `export function pruefeDaten(daten)`, gibt eine Liste von Fehlermeldungen zurück (leer = gültig).

   Den Rahmen (`spiel`, `jahr`, `kw`, `titel`, `notiz`, Dateiname) prüft `shared/content.js`
   für alle Spiele gleich. Sets kommen nach `content/sets/<spiel-id>/`.
5. `node scripts/build-index.mjs` ausführen. Das Skript prüft auch, ob Ordner, Bild und
   Fach existieren.

Hilfreiche gemeinsame Bausteine in `shared/`:

| Datei | Inhalt |
| --- | --- |
| `tokens.css` | Palette, Schriften, Rundungen, Abstände |
| `base.css` | Kopfleiste, Knöpfe, Elternbereich, Verlauf |
| `settings.js` | Einstellungen im `localStorage` (mit Fallback) |
| `verlauf.js` | Antwortverlauf im `localStorage`, begrenzt auf die letzten N Einträge |
| `verlauf-ansicht.js` | Seitenleiste „Verlauf“ (nach Tag gruppiert, Filter, Löschen); das Spiel liefert nur die Spalten |
| `content.js` | Laden von Fächern, Spielen, Sets und Prüfung des Set-Rahmens |
| `ui.js` | Vollbild, Elternbereich, kleiner DOM-Helfer |
| `cow.js` | Kühe aus zufälligen SVG-Teilen |
| `hinweis.js` | Begrüßungshinweis beim ersten Besuch |

---

## Veröffentlichen auf GitHub Pages

Einmalig einrichten:

1. Repo auf GitHub → **Settings** → **Pages**.
2. Bei **Build and deployment** → **Source**: **GitHub Actions** wählen.
3. Fertig. Jeder Push auf `main` startet `.github/workflows/pages.yml`:
   Sets prüfen → Index erzeugen → Seite veröffentlichen.

Die Seite liegt dann unter `https://<benutzer>.github.io/<repo-name>/`. Alle Pfade sind relativ,
der Unterpfad funktioniert deshalb ohne Anpassung. Den Workflow kann man unter
**Actions** → *Seite veröffentlichen* → **Run workflow** auch von Hand starten.

Die Dateien `content/sets/*/index.json` erzeugt der Workflow. Sie stehen in `.gitignore`
und werden nicht von Hand bearbeitet.

---

## Grundschrift

Die Druckschrift ist ABeeZee (SIL Open Font License, liegt in `assets/fonts/`).
Für die Grundschrift ist ein Platz vorbereitet: Datei als
`assets/fonts/grundschrift.woff2` ablegen, danach kann man sie im Elternbereich unter
„Schrift“ wählen. Fehlt die Datei, zeigt der Elternbereich einen Hinweis und die Seite
nutzt die Druckschrift. Nur eine Schrift verwenden, deren Lizenz die Einbindung auf
einer Webseite erlaubt.

---

## Struktur

```
index.html                        Startseite: Fächer mit Spiel-Kacheln
games/kuhmaschine/                index.html, game.js, game.css, schema.js
games/silbenflug/                 index.html, game.js, game.css (Sets aus kuhmaschine)
games/satzzug/                    index.html, game.js, game.css (Sets aus kuhmaschine)
games/wichtelzauber/              index.html, game.js, game.css, zeichen.js, wirkungen.js,
                                  schleuder.js, sachen.js, klang.js
games/tripel/                     index.html, game.js, game.css, karten.js
games/verliebte-zahlen/           index.html, game.js, game.css, paare.js
games/mischmasch/                 index.html, game.js, game.css, farben.js
shared/                           gemeinsame Bausteine (siehe oben)
content/faecher.json              Fächer (Reihenfolge, Farbe)
content/games.json                Spieleliste
content/sperrliste.json           gesperrte Zufallswörter
content/sets/<spiel>/<jahr>-kw<nn>.json   Wochen-Sets
scripts/build-index.mjs           Prüfung + Index (Node, ohne Abhängigkeiten)
assets/fonts/, assets/svg/        Schriften, Kachelbilder
.github/workflows/pages.yml       Veröffentlichung
```
