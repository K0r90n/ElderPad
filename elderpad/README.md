# ElderPad einrichten

Am Ende zeigt das iPad an der Wand nur noch das Dashboard, Tag und Nacht. Du brauchst das iPad, ein iPhone und einen Computer mit Browser. Dauer: etwa 45 Minuten. Entwickelt für ein iPad Pro 9,7" von 2016 mit iPadOS 16. Das iPad muss nicht mit deiner Apple-ID angemeldet sein.

## 1. Kalender und Fotos auf dem iPhone freigeben

**Kalender-App**

1. **Kalender › Kalender hinzufügen**. Er muss in iCloud liegen, nicht „Auf meinem iPhone“.
2. Beim neuen Kalender auf das **i** tippen und **Öffentlicher Kalender** einschalten.
3. **Link teilen › Kopieren**. Der Link beginnt mit `webcal://`.
4. Unter **Person hinzufügen** die Familie einladen, damit alle Termine eintragen können.

**Fotos-App**

1. **Alben › + › Neues geteiltes Album**.
2. Im Album auf das Personen-Symbol tippen und **Öffentliche Website** einschalten.
3. **Link teilen** und den Link kopieren.
4. Fotos hinzufügen. Videos werden übersprungen.

Beide Links kann jeder öffnen, der sie kennt. Trage sie nur bei Cloudflare ein.

## 2. Dienst bei Cloudflare anlegen

1. Auf [dash.cloudflare.com](https://dash.cloudflare.com) ein kostenloses Konto anlegen.
2. **Workers & Pages › Create › Create Worker** (Vorlage „Hello World“), Name `elderpad`, **Deploy**.
3. **Edit code** öffnen, alles löschen, den ganzen Inhalt von [`worker.js`](worker.js) einfügen, **Deploy**.
4. Unter **Settings › Variables and Secrets › Add** diese Einträge anlegen, Typ **Secret**:

| Name | Inhalt |
|---|---|
| `SCHLUESSEL` | Ein langes, selbst ausgedachtes Wort. Schützt die Seite vor Fremden. |
| `KALENDER_URL` | Der `webcal://`-Link. Mehrere mit Leerzeichen trennen. |
| `FOTOALBUM_URL` | Der Link zum Fotoalbum. |
| `WETTER_ORT` | Freiwillig: Ortsname, Postleitzahl oder Koordinaten, z. B. `Bonn`, `53113` oder `50.73,7.10`. Findet er deinen Ort nicht, nimm Koordinaten. |

5. Am Computer testen: `https://elderpad.DEINNAME.workers.dev/?k=DEIN_SCHLUESSEL`

## 3. iPad für den Dauerbetrieb einstellen

Unter **Einstellungen**:

- **Anzeige & Helligkeit › Automatische Sperre:** Nie
- **Bedienungshilfen › Anzeige & Textgröße › Auto-Helligkeit:** an
- **Allgemein › Datum & Uhrzeit:** automatisch, Zeitzone Berlin
- **Allgemein › Softwareupdate › Automatische Updates:** aus, weil ein Neustart den Geführten Zugriff beendet
- **Fokus › Nicht stören:** dauerhaft an

## 4. Dashboard auf den Home-Bildschirm legen

1. In **Safari** die Adresse mit `?k=…` öffnen.
2. **Teilen › Zum Home-Bildschirm › Hinzufügen**.
3. Safari schließen und das Dashboard über das neue Symbol starten.

## 5. Nur das Dashboard zulassen

1. **Einstellungen › Bedienungshilfen › Geführter Zugriff** einschalten.
2. Unter **Code-Einstellungen** einen Code festlegen, unter **Automatische Sperre** „Nie“ wählen.
3. Dashboard öffnen und dreimal schnell die Home-Taste drücken.
4. Unter **Optionen** alles ausschalten, auch **Berühren**. Dann **Starten**.

Zum Beenden dreimal die Home-Taste drücken und den Code eingeben. Nach einem Neustart des iPads musst du den Geführten Zugriff neu starten.

## Im Alltag

- Neue Termine erscheinen nach spätestens 5 Minuten, neue Fotos nach spätestens einer Stunde.
- Neue Version: Inhalt von `worker.js` bei Cloudflare ersetzen, **Deploy**. Das iPad lädt sich innerhalb von 10 Minuten selbst neu.
- Ohne Internet bleiben die zuletzt geladenen Termine stehen.
- Ein Akku, der jahrelang voll am Strom hängt, kann sich wölben. Prüfe alle paar Wochen, ob sich das Display an der Kante anhebt, und nimm das iPad dann sofort vom Strom.

## Fehlersuche

Öffne am Computer `https://elderpad.DEINNAME.workers.dev/test?k=DEIN_SCHLUESSEL`. Dort steht für Kalender, Fotos und Wetter jeweils OK oder der Grund für den Fehler. Die Seite enthält einen Link zu einem deiner Fotos, stelle sie also nicht in ein Issue.
