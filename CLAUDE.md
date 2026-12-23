# LOCKED

Klettertraining als PWA (Vite, React, TypeScript, Dexie/IndexedDB). Kein Server, alle Daten liegen nur auf dem Gerät.
Live: https://david18d.github.io/trainingsApp/locked/

Die Schwester-App BackUp liegt in `david18d/backup`. Beide haben denselben Ursprung, der Code ist aber getrennt: Änderungen gelten nur hier, außer es sind ausdrücklich beide Apps gemeint.

## Arbeitsweise

- Antworten, UI-Texte, Kommentare und Commits auf Deutsch, kurz und einfach. In der UI keine Technikbegriffe.
- `main` ist der aktuelle Stand. **Jeder Push auf `main` geht sofort live**, also nur auf Ansage pushen.
- Vor dem Push: `npm test` und `npm run build`. Der Build prüft auch die Typen, ungenutzte Importe sind Fehler.
- Commits beginnen mit `LOCKED: `.
- Für neue Regeln und Berechnungen einen Test ergänzen (`*.test.ts` neben dem Code).

## Aufbau

- `src/screens/`: Seiten. `src/components/`: Bausteine (Diagramm und Punkte-Chips in `Punkte.tsx`).
- `src/logic/`: Regeln ohne Oberfläche (Punkte, Level, Wochen, Serie, Zeitfenster).
- `src/variants/locked/`: Inhalte von LOCKED (Übungen, Trainings, Tests, Erfolge, Punkte-Faktoren).
- `src/db.ts`: Datenbank, Vorlagen anlegen und aktualisieren.
- `src/native.ts`: Unterschiede der Android-App (Capacitor, `android/`): Zurück-Taste, Teilen, Bildschirm anlassen.
- `src/styles.css`: Farben als CSS-Variablen, LOCKED-Stil unter `:root[data-app='locked']`.

## Punkte

- Ein Satz = 1 Punkt × Faktor der Intensität: 1 → 0,5 · 2 → 0,75 · 3 → 1 · 4 → 1,25 · 5 → 1,5 (`satzpunkte.ts`).
- Bouldern, Routen und Board zählen nach Zeit: 12 Punkte pro Stunde × Faktor. `punkteProStunde` legt beim Board nur die Verteilung auf die Kategorien fest.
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
- Eigene Anpassungen an Vorlagen (`kategorieGeaendert`, `intensitaetGeaendert`, `parameterGeaendert`) nicht überschreiben.
- Bedienung ist fürs Handy: große Tippflächen, kein Hover.
