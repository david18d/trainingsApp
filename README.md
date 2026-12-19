# BackUp

Trainings-App (PWA) zum Aufbau von Rücken, Rumpf und Kletterkraft – mit Schmerztagebuch, Wochenzielen, Serien und Erfolgen. Alle Daten bleiben lokal auf dem Gerät (IndexedDB).

Die vollständige Spezifikation steht in [SPEC.md](SPEC.md).

## Entwicklung

```bash
npm install
npm run dev      # lokaler Server
npm test         # Regel-Logik testen (Wochen, Serie, Joker, Pausieren)
npm run build    # Produktions-Build nach dist/
```

## Inhalte anpassen

Vordefinierte Übungen und Einheiten stehen in [`src/seed.ts`](src/seed.ts). Sie sind Platzhalter und sollten mit Physiotherapie/Arzt abgestimmt werden. Änderungen werden beim nächsten App-Start übernommen; die IDs bitte nicht ändern.

## Veröffentlichen (GitHub Pages)

Jeder Push auf `main` baut die App und veröffentlicht sie über GitHub Actions unter
`https://david18d.github.io/trainingsApp/`.

Einmalig nötig: im Repository unter **Settings → Pages → Build and deployment → Source** „GitHub Actions“ auswählen.

## Auf dem iPhone installieren

1. Die Adresse oben in **Safari** öffnen.
2. Teilen-Symbol → **Zum Home-Bildschirm**.
3. BackUp vom Home-Bildschirm starten (Vollbild, funktioniert offline).

## App-Icons neu erzeugen

```bash
npm run icons   # benötigt Playwright mit Chromium
```
