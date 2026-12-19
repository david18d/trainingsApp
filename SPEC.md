# Trainings-App – Spezifikation

## Ziel
Eine einfache Trainings-App (PWA) für eine Nutzerin mit iPhone 17. Sie hat Rückenprobleme mit Verdacht auf Bandscheibenvorfall und pausiert deshalb das Bouldern.
Damit soll sie (1) den unteren Rücken und den Rumpf aufbauen und (2) Kletterkraft aufbauen, damit sie in 1–2 Jahren stärker ins Bouldern zurückkehrt.
Achievements sollen sie motivieren. Die App darf **für die Nutzerin nie technisch wirken** (keine Begriffe wie JSON oder Datenbank).

## Technik
- Vite + TypeScript + React
- Dexie.js (IndexedDB) für alle Daten, lokal auf dem Gerät
- vite-plugin-pwa: offline-fähig, Installation über „Zum Home-Bildschirm“, App-Icon, Vollbild (`display: standalone`)
- Beim Start `navigator.storage.persist()` aufrufen
- Hosting: GitHub Pages (Base-Path beachten)
- Mobile-first, optimiert für das iPhone (Safe Areas, große Touch-Ziele, kein Hover)
- Sprache der UI: Deutsch

## Datenmodell
- **Exercise**: id, name, kategorie (`ruecken_rumpf` | `kletterkraft` | `ausgleich`), messart (`wdh` | `zeit` | `gewicht_wdh`), beschreibung, vordefiniert (bool), pausiert (bool), pausiertGrund
- **Unit** (Trainingseinheit): id, name, vordefiniert (bool), items[]: { exerciseId, saetze, zielWdh | zielSekunden | zielGewicht }, reihenfolge
- **Session** (absolviertes Training): id, datum, unitId, eintraege[]: { exerciseId, saetze[]: {wdh?, sekunden?, gewicht?}, schmerzVeraenderung (`besser` | `gleich` | `schlimmer`), schmerzWert? (0–10) }, dauer
- **PainLog** (Schmerztagebuch, max. 1 Eintrag pro Tag, editierbar): datum, stufe (0–10), orte[] (`unterer_ruecken`, `gesaess`, `bein_links`, `bein_rechts`), ausstrahlung (bool), taubheitKribbeln (bool), notiz
- **Achievement**: id, titel, beschreibung, icon, freigeschaltetAm
- **Settings**: wochenziel (Standard 3), schwelleUebungPausieren (Standard 5), anzahlSchlimmerBisPause (Standard 2), schwelleRuhetag (Standard 6), letztesBackup, backupErinnerungTage (Standard 28), jokerProMonat (Standard 1)
- **WeekStatus**: wocheStart, status (`erreicht` | `schmerzwoche` | `joker` | `verpasst`), anzahlSessions
- **Stats**: aktuelleSerie, besteSerie, einheitenGesamt

## Screens (Tab-Leiste unten)
1. **Start**
   - Großer Zähler „47 Einheiten insgesamt“ (kann nur steigen, ist die Hauptzahl)
   - Wochenring „2 von 3 diese Woche“
   - Klein darunter: aktuelle Serie, beste Serie, verfügbare Joker
   - Karte „Nächste Einheit: B – Kletterkraft“ mit Start-Button
   - Button „Schmerz heute eintragen“, falls für heute noch kein Eintrag existiert
   - Hinweis „Heute lieber Ruhetag?“, wenn die Tagesschmerzstufe ≥ schwelleRuhetag ist
2. **Training** (aktive Session)
   - Übung für Übung, Sätze abhaken, Werte vorausgefüllt mit Ziel bzw. letztem Wert
   - Timer für Halteübungen
   - Nach jeder Übung: Schnellauswahl besser / gleich / schlimmer, optional Skalenwert
   - Pausierte Übungen werden ausgegraut und übersprungen
3. **Einheiten**
   - Liste der vordefinierten und eigenen Einheiten
   - „Als Vorlage kopieren“ → Kopie erhält den Namen „Kopie von …“ und ist frei editierbar (Übungen hinzufügen/entfernen/sortieren, Sätze, Wdh., Zeit)
   - Vordefinierte Einheiten sind nicht direkt editierbar, nur kopierbar
4. **Übungen**
   - Bibliothek nach Kategorie, eigene Übungen anlegen
   - Pausierte Übungen mit Grund anzeigen und per Button wieder aktivieren
5. **Verlauf**
   - Kalender bzw. Liste der Sessions
   - Diagramme: Schmerzverlauf (Tageswerte), Fortschritt pro Übung (z. B. Haltezeit, Wdh.)
6. **Erfolge**: Achievements, gesperrte grau mit Fortschritt („7/10 Einheiten“)
7. **Einstellungen**: Wochenziel, Schwellwerte, Sichern / Wiederherstellen

## Schmerzskala
Schieberegler 0–10. Unter dem Regler steht immer die Beschreibung des aktuellen Werts; ungerade Werte zeigen „zwischen X und Y“.
- 0 – Kein Schmerz
- 2 – Leicht: merkt man, stört aber nicht
- 4 – Mäßig: lenkt ab, Alltag geht normal
- 6 – Deutlich: schränkt Bewegung und Alltag ein
- 8 – Stark: an anderes denken fällt schwer
- 10 – Schlimmster vorstellbarer Schmerz

Farbverlauf Grün → Gelb → Rot. Das tägliche Eintragen soll höchstens ~10 Sekunden dauern.

## Regeln / Logik
- **Wochenziel**: Die Woche läuft von Montag bis Sonntag. Erreicht ist sie, wenn die Anzahl der Sessions ≥ wochenziel ist.
- **Streak – darf nie zum Training trotz Schmerz verleiten.** Jede abgeschlossene Woche bekommt genau einen Status:
  - `erreicht`: Ziel geschafft → Streak +1
  - `schmerzwoche`: Ziel verfehlt, aber an mindestens einem Tag der Woche lag die Tagesschmerzstufe ≥ schwelleRuhetag oder sie hat einen vorgeschlagenen Ruhetag angenommen → die Woche ist neutral, die Streak bleibt stehen (kein +1, kein Bruch)
  - `joker`: Ziel verfehlt, aber ein Joker ist verfügbar → er wird automatisch eingesetzt, die Streak bleibt stehen. Standard: 1 Joker pro Kalendermonat, nicht ansparbar (Setting `jokerProMonat`).
  - `verpasst`: sonst → die Streak startet neu bei 0
- **Beste Serie** wird dauerhaft gespeichert und immer neben der aktuellen Serie angezeigt. Ein neuer Rekord wird gefeiert.
- Bei einer gebrochenen Streak gibt es nur einen positiven Text („Neue Serie startet – deine beste bleibt 8 Wochen“), keinen roten Hinweis und kein „verloren“.
- Schmerz- und Joker-Wochen werden im Verlauf neutral markiert (z. B. 🛡️ bzw. 🃏), nicht als Lücke.
- **Nächste Einheit**: Rotation durch die aktiven Einheiten in fester Reihenfolge (A → B → A …). Frei wählbar bleibt jede Einheit.
- **Übung automatisch pausieren**, wenn
  - schmerzWert ≥ schwelleUebungPausieren, oder
  - `schlimmer` in den letzten Sessions dieser Übung ≥ anzahlSchlimmerBisPause-mal in Folge.
  → Die Nutzerin bekommt einen freundlichen Hinweis („Übung X pausiert, weil sie zuletzt Schmerzen verursacht hat. Du kannst sie jederzeit wieder aktivieren.“). Die Übung wird nie gelöscht.
- **Ruhetag-Vorschlag** bei Tagesschmerz ≥ schwelleRuhetag. Das ist nur ein Vorschlag, kein Sperren.
- **Warnhinweise** (deutlich, aber nicht panisch):
  - Bei taubheitKribbeln = true: „Taubheit oder Kribbeln bitte ärztlich abklären lassen.“
  - Dauerhaft auf der Schmerztagebuch-Seite: „Sofort in die Notaufnahme bei Taubheit im Gesäß-/Genitalbereich oder Problemen mit Blase/Darm.“
- Alle Schwellwerte sind in den Einstellungen änderbar, mit dem Hinweis „mit Arzt/Physio abstimmen“.

## Achievements (erste Version)
- Erste Einheit
- 10 / 25 / 50 / 100 Einheiten
- Wochen-Streak: 2 / 4 / 8 / 12 / 26 / 52 Wochen Ziel in Folge erreicht
- Persönliche Bestleistung (pro Übung, z. B. längste Haltezeit, meiste Wdh.)
- Schmerztagebuch 7 / 30 Tage in Folge geführt
- Schmerzfreie Woche (alle Tageswerte ≤ 2)
- Comeback-Fortschritt: Balken über z. B. 100 Einheiten / 52 Wochen bis „Bereit fürs Bouldern“
- Neue beste Serie
Das Freischalten wird mit einer kleinen Animation gefeiert. Achievements werden nie wieder entzogen, auch nicht, wenn eine Serie bricht.

## Backup
- Einstellungen → „Sichern“: erzeugt eine Datei `training-backup-JJJJ-MM-TT.json` und öffnet das iOS-Teilen-Menü (`navigator.share` mit File, Fallback Download). Die Nutzerin speichert sie in iCloud Drive.
- „Wiederherstellen“: Datei auswählen → Rückfrage → alle Daten werden ersetzt.
- Nach backupErinnerungTage seit dem letzten Backup erscheint auf dem Start-Screen ein dezenter Hinweis „Zeit für ein Backup?“ mit Button.
- In der UI stehen nur Begriffe wie „Sichern“ und „Wiederherstellen“, nie „JSON“ oder „Export“.

## Vordefinierte Inhalte (Platzhalter – vom Entwickler mit Physio abstimmen)
Die Seed-Daten liegen in einer eigenen Datei `src/seed.ts`, damit sie leicht anzupassen sind.
- Übungen Rücken & Rumpf: Bird Dog, Glute Bridge, Dead Bug, Side Plank, McGill Curl-up
- Übungen Kletterkraft: Rudern mit Band, Negativ-Klimmzug, Hängen am Griffbrett, Schulterblatt-Klimmzug
- Übungen Ausgleich: Liegestütz (ggf. erhöht), Außenrotation mit Band
- Einheit A „Rücken & Rumpf“, Einheit B „Kletterkraft + Rumpf“

## Nicht in Version 1
- Kein Login, keine Cloud, kein Server
- Keine Push-Benachrichtigungen
- Kein Mehrbenutzerbetrieb

## Umsetzungsreihenfolge
1. Projekt-Setup, PWA-Manifest, Icons, Deployment auf GitHub Pages
2. Datenmodell + Seed-Daten
3. Training durchführen + Sessions speichern
4. Schmerztagebuch + Schmerz pro Übung + Pausier-Logik
5. Start-Screen mit Wochenziel und Vorschlag der nächsten Einheit
6. Einheiten kopieren/bearbeiten, eigene Übungen
7. Verlauf + Diagramme
8. Achievements
9. Sichern/Wiederherstellen + Erinnerung
10. Test auf dem iPhone (Safari, vom Home-Bildschirm gestartet)
