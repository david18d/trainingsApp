# LOCKED

Klettertraining als PWA (Vite, React, TypeScript, Dexie/IndexedDB). Kein Server, alle Daten liegen nur auf dem Gerät.
Live: https://david18d.github.io/trainingsApp/locked/

Die Schwester-App BackUp liegt in `david18d/backup`. Beide haben denselben Ursprung, der Code ist aber getrennt: Änderungen gelten nur hier, außer es sind ausdrücklich beide Apps gemeint.

## Arbeitsweise

- Antworten, UI-Texte, Kommentare und Commits auf Deutsch, kurz und einfach. In der UI keine Technikbegriffe.
- `main` ist der aktuelle Stand. **Jeder Push auf `main` geht sofort live.** Fertige, geprüfte Änderungen direkt pushen, ohne nachzufragen.
- Vor dem Push: `npm test` und `npm run build`. Der Build prüft auch die Typen, ungenutzte Importe sind Fehler.
- Commits beginnen mit `LOCKED: `.
- Für neue Regeln und Berechnungen einen Test ergänzen (`*.test.ts` neben dem Code).

## Aufbau

- `src/screens/`: Seiten. `src/components/`: Bausteine (Diagramm und Punkte-Chips in `Punkte.tsx`).
- `src/logic/`: Regeln ohne Oberfläche (Punkte, Level, Wochen, Serie, Zeitfenster).
- `src/variants/locked/`: Inhalte von LOCKED (Übungen, Trainings, Tests, Erfolge, Punkte-Faktoren).
- `src/db.ts`: Datenbank, Vorlagen anlegen und aktualisieren.
- `src/native.ts`: Unterschiede der Android-App (Capacitor, `android/`): Zurück-Taste, Teilen, Bildschirm anlassen.
- `src/mitteilungen.ts`: plant die Mitteilungen der Android-App bei jedem `refresh()` neu. Wann sie kommen, steht in `src/logic/erinnerungen.ts`.
- `src/styles.css`: Farben als CSS-Variablen, LOCKED-Stil unter `:root[data-app='locked']`.

## Android-App

- Web und Android entstehen aus demselben Code. Ein Push auf `main` aktualisiert beides: die Web-Version sofort, die APK nach ein paar Minuten.
- Neueste APK: https://github.com/david18d/trainingsApp/releases/download/android/LOCKED.apk. Nach Änderungen warten, bis der Lauf „Android-APK“ grün ist, die APK von dort laden und direkt in den Chat schicken. Nicht selbst signieren.
- Installiert wird von Hand über die alte Version, die Daten bleiben dabei erhalten.
- Web und App haben getrennte Daten. Umzug nur über „Sichern“ und „Sicherung wiederherstellen“.
- Der Schlüssel liegt in den Actions-Secrets `ANDROID_KEYSTORE_BASE64` und `ANDROID_KEYSTORE_PASSWORD` (nicht Codespaces). Das Repo ist öffentlich: Schlüssel und Passwort nie committen. Fehlen die Secrets, ist der Lauf trotzdem grün, legt aber keine APK ab.
- Die APK-Version kommt aus der Laufnummer von `android.yml`. Datei nicht umbenennen, sonst beginnt sie wieder bei 1 und Updates werden abgelehnt.
- Browser-Funktionen fehlen in der App teilweise (Teilen, Herunterladen, Bildschirm anlassen). Solche Dinge in `src/native.ts` lösen und in beiden Versionen prüfen.
- Chrome auf Android kann JSON-Dateien nicht teilen, deshalb lädt `backup.ts` sie dann herunter.

## Punkte

- Ein Satz = 1 Punkt × Faktor der Intensität: 1 → 0,5 · 2 → 0,75 · 3 → 1 · 4 → 1,25 · 5 → 1,5 (`satzpunkte.ts`).
- Bouldern, Routen und Board zählen nach Zeit: 10 Punkte pro Stunde × Faktor, also höchstens 15. `punkteProStunde` legt beim Board nur die Verteilung auf die Kategorien fest.
- „Freies Yoga“ zählt genauso nach Zeit (Messart `routen`), nur für Mobility und ohne Boulder-Eingabe (`nurZeit` in `plan.ts`).
- Beim Klettern (Kategorie `wand`) haben nur Board-Session und Board am Limit Intensität 5, alles andere höchstens 4.
- Sätze ab 5 min zählen ebenfalls nach Zeit.
- Zwei Kategorien teilen sich die Punkte je zur Hälfte. Gerundet wird auf Viertelpunkte.
- Punkte werden immer mit den aktuellen Faktoren berechnet, Änderungen wirken also **auch auf alte Trainings**. `session.punkte` dient nur als Ersatz, wenn es eine Übung nicht mehr gibt.
- Die Intensität ist pro Übung einstellbar und wird beim Antippen sofort gespeichert.

## Nicht kaputt machen

- Adresse `/trainingsApp/locked/`, `dbName` und `speicher` nicht ändern, sonst sind die Daten installierter Apps weg.
- Android: `appId`, Adresse der WebView (`https://localhost`) und Signaturschlüssel nicht ändern, sonst gehen Updates oder Daten verloren.
- IDs von Übungen, Trainings und Tests nicht ändern, der Verlauf verweist darauf.
- Neue Datenfelder optional halten. Ändert sich das Schema, eine neue Dexie-Version in `src/db.ts` anlegen, vorhandene nie umschreiben.
- Neue Tabellen in `ALL_TABLES` eintragen, sonst fehlen sie in der Sicherung.
- Eigene Anpassungen an Vorlagen (`kategorieGeaendert`, `intensitaetGeaendert`, `parameterGeaendert`, `textGeaendert`) nicht überschreiben.
- Bedienung ist fürs Handy: große Tippflächen, kein Hover.
