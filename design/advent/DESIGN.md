# Advent – Designsprache

Gilt für alles rund um das Adventskalender-Türchen: Karten mit QR-Code, Warteseite und Spiel
unter `kuhklasse.de/advent/`. Eigenständig, ohne Kühe und ohne Bezug zur Kuhklasse.

**Leitbild: „Winterwerkstatt“.** Weihnachtlich und verspielt im Inhalt – Tannenbaum,
Schneemann, Schlitten, Weihnachtsmann, Elfen, Geschenke –, aber ruhig und minimalistisch in der
Form. Wie ein skandinavisches Bilderbuch: flache, geometrische Figuren, wenige Farben, viel Weißraum.

## Farben

| Name | Wert | Einsatz |
| --- | --- | --- |
| Schnee | `#FFFFFF` | Hintergrund (beim Druck: das Papier) |
| Tanne | `#24483A` | Text, QR-Code, Tannenbäume, Elfen |
| Weihnachtsrot | `#B8433A` | die große Zahl, Weihnachtsmann, Schlitten, Schal |
| Senf | `#D9A441` | Sterne, Geschenkbänder, kleine Akzente |
| Frost | `#DDE7EC` | Schneehügel, Schatten am Schneemann |
| Holz | `#7A5A3A` | Stämme, Kufen, Sack |
| Haut | `#F1D3BF` | Gesichter |

Keine Verläufe, kein Glitzer, keine Schlagschatten, kein Neon.

## Schrift

**Jost**, eine klare, geometrische Groteskschrift (SIL Open Font License, `advent/fonts/`).
- Große Zahl: Jost SemiBold, in Weihnachtsrot.
- Überschriften: Jost Medium.
- Text: Jost Regular.
- Kleine Beschriftungen: Großbuchstaben mit weiter Laufweite (0,25 em).

## Figuren

- **Flach und geometrisch:** Dreiecke, Kreise, Rechtecke mit leicht runden Ecken. Keine
  Umrisslinien, außer ganz dünn am Schneemann, damit er auf Weiß sichtbar bleibt.
- **Reduziert:** Gesichter höchstens zwei Punkte, kein Mund oder nur ein kleiner Strich.
  Keine Details wie Knöpfe, Falten oder Schattierungen.
- **Gleiche Größenordnung:** Alle Figuren stehen auf einer gemeinsamen Schneelinie und haben
  ungefähr dieselbe Höhe wie ein kleiner Tannenbaum.
- **Sparsam:** pro Fläche eine kleine Szene, nicht mehr. Sterne und Schneeflocken nur als
  kleine Punkte oder vierstrahlige Funken.

## Bewegung (Webseite)

Ruhig und freundlich: Figuren dürfen sanft wippen, Schnee langsam fallen, Sterne leise funkeln.
Alles kurz und weich, „Bewegung reduzieren“ am Gerät wird beachtet.

## Karten mit QR-Code

- **Format:** DIN A5 quer (210 × 148,5 mm), 2 Karten auf einem DIN-A4-Blatt hochkant.
  Ein Schnitt in der Mitte; Schnittmarken an den Rändern.
- **Aufbau:** links Text („ADVENTSKALENDER“, große „16.“, „Dezember“, Anleitung, Adresse),
  rechts der QR-Code ohne Beschriftung, unten über die ganze Breite eine kleine Winterszene.
  Einzelne kleine Sterne und Schneepunkte verteilt im oberen Bereich, nie im Freiraum des QR-Codes.
- **QR-Code:** Tanne auf Weiß, 40 mm breit, auf einem weißen Schild mit feinem Frost-Rand und
  7 mm Innenabstand (das ist der nötige Freiraum). Hinter der Oberkante guckt ein Wichtel hervor
  und hält sich mit beiden Händen fest; er bleibt immer außerhalb des Freiraums. Fehlerkorrektur Q.
  Ziel: `https://kuhklasse.de/advent/`.
- **Druck:** auf weißem Papier oder Karton (ca. 250 g/m²). Alle Inhalte halten mindestens 8 mm
  Abstand zum Kartenrand.

## WhatsApp-Status

- **Format:** 1080 × 1920 px (9:16), Vorlage `status-vorlage.html`, fertige Bilder `status-<tag>.png`
  (`status-16.png`, `status-17.png`). Den Tag wählt die Adresse: `status-vorlage.html?tag=17`.
  Zum Speichern die Vorlage über einen lokalen Server öffnen (siehe `docs/ENTWICKLUNG.md`) und das
  540 × 960 px große Feld mit Pixeldichte 2 abfotografieren.
- **Aufbau:** oben Titel und eine kurze Frage, in der Mitte ein echter Screenshot aus dem
  Spiel im Frost-Rahmen (Wichtel hält sich an der Oberkante fest), unten die Adresse als roter Knopf.
  Darüber am 16. „Bis Heiligabend jeden Tag eine neue Strecke.“, ab dem 17. die Besonderheit des
  Tages („Heute: Goldsterne zählen dreifach.“, Texte in `TAGE` in der Vorlage). An Tagen mit
  Goldsternen steht zusätzlich ein großer Goldstern „×3“ wie ein Aufkleber am rechten Rand des
  Screenshots, im freien Himmel auf Höhe des Treffers („Goldstern +24“): So erklärt er die Szene.
  Nicht oben links: Dort legt WhatsApp Profilbild und Namen über den Status.
- **Ränder:** Oben und unten je etwa 100 px nur Sterne und Schneepunkte, dort liegen die Leisten
  von WhatsApp (Fortschrittsbalken, „Antworten“).
- **Nacht (18.):** eigenes Konzept, randloses Nachtplakat. Die Szene füllt die ganze Breite ohne
  Rahmen und ohne Anzeige (Fenster 540 × 620 px), der Hintergrund hat genau die Spielfarben
  (Himmel `#43524d`, Boden `#3c4d49`), damit keine Kante zu sehen ist. Titel weiß, „Heute Nacht:“
  in Senf (Rot ist auf dem dunklen Grund zu schwach). Szene kurz nach einem Treffer in den Kirchturm:
  Polarlicht, leuchtende Glocke, Rentiere mit Leuchtnase. Die Schneeflocken sind zufällig; die
  Aufnahme ist so gewählt, dass keine Flocke vor dem Text, auf „Polarlicht!“ oder an der Oberkante liegt.
- **Screenshot:** `status-szene-<tag>.png`, Spiel vom jeweiligen Tag in einem Fenster von
  472 × 496 px mit Pixeldichte 2; Tonknopf und Ortsname ausgeblendet. Möglichst die Besonderheit
  des Tages zeigen (am 17. ein Treffer in einen Goldstern-Schornstein). Keine Rangliste zeigen (echte Namen).
