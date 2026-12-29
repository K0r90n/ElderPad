# ElderPadFamily einrichten

Das Dashboard für Angehörige und Pflege läuft als eigener Dienst bei Cloudflare, getrennt von ElderPad. Du brauchst einen Computer, dein Cloudflare-Konto und den `webcal://`-Link des Kalenders ([so bekommst du ihn](../elderpad/README.md)).

## 1. Datenbank anlegen

1. In Cloudflare **D1 SQL Database › Create Database**, Name `elder_pad_family`.
2. **Data location › Specify jurisdiction › eu**. Das lässt sich später nicht mehr ändern.
3. **Create**.

## 2. Dienst anlegen

1. **Workers & Pages › Create application › Start with Hello World!**, Name `elderpadfamily`, **Deploy**.
2. **Edit code** öffnen, alles löschen, den ganzen Inhalt von [`worker.js`](worker.js) einfügen, **Deploy**.
3. **Bindings › Add binding › D1 database**, Variable name `DB`, Datenbank `elder_pad_family`.
4. **Settings › Variables and Secrets › Add**, Typ **Secret**:

| Name | Inhalt |
|---|---|
| `KALENDER_URL` | Derselbe `webcal://`-Link wie bei ElderPad. |
| `ADMIN_CODE` | Zufälliger Code mit mindestens 16 Zeichen, nicht der `SCHLUESSEL` von ElderPad. |

Die Tabelle legt der Dienst beim ersten Aufruf selbst an.

## 3. Anmelden und einladen

1. Die Adresse des Workers öffnen und den `ADMIN_CODE` eingeben.
2. **Konto › Einladen**: Name und Rolle wählen, Link an die Person schicken.

Eine Einladung gilt 7 Tage und für höchstens 3 Geräte. Ein Gerät bleibt 180 Tage angemeldet.

| | Verwaltung | Angehörige | Pflege |
|---|---|---|---|
| Termine sehen, Änderung wünschen | ja | ja | ja |
| Infos zu Terminen | ändern | ändern | sehen |
| Änderungswünsche beantworten | ja | nein | nein |
| Aufgaben anlegen | ja | ja | nein |
| Aufgaben abhaken | alle | alle | eigene und gemeinsame |
| Einkaufsliste | ändern | ändern | ändern |
| Ansprechpartner und Notizen | ändern | ändern | sehen |
| Einträge „Nur Familie“ | ja | ja | nein |
| Personen einladen und sperren | ja | nein | nein |

Die Pflege sieht alles, was im Kalender selbst steht. Privates gehört als Info mit „Nur Familie“ ins Dashboard.

## 4. Freiwillig: Einkaufsliste mit Bring! verbinden

1. In Bring! ein eigenes Konto nur für das Dashboard anlegen und in eure Liste einladen. Nicht dein persönliches Konto verwenden.
2. Mit dem neuen Konto die Einladung annehmen.
3. Beim Worker `BRING_MAIL` und `BRING_PASSWORT` als **Secret** eintragen. `BRING_LISTE` (Name der Liste) ist nur bei mehreren Listen nötig.

Bring! bietet dafür keine offizielle Schnittstelle, der Abgleich kann also ausfallen. Alles andere läuft dann weiter.

## Gut zu wissen

- **Termine ändern:** weiter in der Kalender-App. ElderPadFamily schreibt nicht in iCloud, weil dafür ein Apple-Passwort bei Cloudflare liegen müsste, das auch Mails und Kontakte öffnet.
- **Kontakt übernehmen:** in der Kontakte-App **Kontakt teilen › In Dateien sichern**, dann unter **Wichtiges › Ansprechpartner › Neu** auswählen.
- **Handy verloren:** **Konto** › Person antippen › **Überall abmelden**, danach **Neue Einladung**.
