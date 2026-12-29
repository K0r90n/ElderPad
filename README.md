# ElderPad

Ein Kalender für die Wand, der Menschen mit Demenz durch den Tag begleitet. Dazu ein zweites Dashboard, mit dem sich Angehörige und Pflege abstimmen.

![ElderPad an der Wand](docs/bilder/elderpad.png)

Alle Namen und Termine auf den Bildern sind erfunden.

## Was ist drin?

| | ElderPad | ElderPadFamily |
|---|---|---|
| **Für wen** | den Menschen mit Demenz | Angehörige und Pflege |
| **Wo** | altes iPad an der Wand | Handy oder Computer |
| **Was** | Wochentag, Datum, große Uhr, Tageszeit, Wetter, Termine und Familienfotos | Termine mit Infos und Änderungswünschen, Aufgaben, Einkaufsliste, Ansprechpartner und Notizen |
| **Anleitung** | [elderpad](elderpad/README.md) | [elderpadfamily](elderpadfamily/README.md) |

ElderPad läuft auch allein. ElderPadFamily kannst du später ergänzen.

![ElderPadFamily](docs/bilder/elderpadfamily.png)

## So funktioniert es

- **Gepflegt wird mit dem iPhone.** Termine kommen aus einem iCloud-Kalender, Fotos aus einem geteilten Album.
- **Vergangenes wird grau**, Laufendes grün, Kommendes blau, Ganztägiges orange.
- **Nichts zu bedienen.** Das iPad zeigt nur das Dashboard und nimmt keine Berührungen an.
- **Kleiner Dienst dazwischen.** Beide Dashboards laufen als eigener Worker bei [Cloudflare](https://workers.cloudflare.com/).

Du brauchst: ein iPad, ein iPhone mit iCloud, ein Cloudflare-Konto und etwa 45 Minuten für ElderPad.

## Ausprobieren ohne Einrichtung

Lade das Repo herunter (**Code › Download ZIP**), entpacke es und öffne `docs/index.html` im Browser. Die Demos enthalten nur erfundene Daten.

## Datenschutz

- Die Freigabelinks von Kalender und Fotoalbum kann jeder öffnen, der sie kennt. Trage sie nur als **Secret** bei Cloudflare ein, nie in eine Datei in diesem Repo.
- Das Dashboard an der Wand ist nur durch das geheime Wort in der Adresse geschützt. Gib die Adresse nicht weiter.
- Lade keine echten Termine, Fotos oder Bildschirmfotos hoch, auch nicht in Issues.

## Grenzen

- ElderPad ist ein privates Projekt und kein Medizinprodukt. Es ersetzt weder Betreuung noch einen Notruf.
- Fotoalben und Bring! haben dafür keine offizielle Schnittstelle. Ändern Apple oder Bring! etwas, kann dieser Teil ausfallen.
- Die Oberfläche gibt es nur auf Deutsch, die Zeitzone ist Berlin.

## Mitmachen

Ideen und Fehler gern als [Issue](../../issues). Wer am Code arbeitet, braucht Node.js ab Version 22.13, sonst nichts:

```
npm run build   # baut beide worker.js und die Demos in docs/
npm test
```

Geändert wird in den Ordnern `src`. Die Dateien `worker.js`, `docs/elderpad.html` und `docs/elderpadfamily.html` entstehen daraus.

## Dank

- Schrift: [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/) vom Braille Institute (SIL Open Font License)
- Wetter: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0, kostenlos für nicht kommerzielle Nutzung)
- Bring!-Abgleich nach dem Vorbild von [bring-api](https://github.com/miaucl/bring-api)

## Lizenz

ElderPad steht unter der [GNU General Public License, Version 3](LICENSE) oder einer späteren Version. Du darfst es nutzen, ändern und weitergeben. Gibst du eine eigene Version weiter, muss auch ihr Code unter dieser Lizenz offen sein. Die Schrift in `docs/fonts` hat eine [eigene Lizenz](docs/fonts/LICENSE).
