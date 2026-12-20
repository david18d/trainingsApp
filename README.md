# LOCKED

Klettertraining (PWA) für Finger, Zug & Power, Wand, Core, Antagonisten und Mobility – mit Punkten, Levels, Tests samt Niveau-Einordnung und Erfolgen. Alle Daten bleiben lokal auf dem Gerät (IndexedDB).

Live: `https://david18d.github.io/trainingsApp/locked/`

BackUp (Rücken + Klettern) war früher Teil dieses Repositorys und liegt jetzt in `david18d/backup`.

## Entwickeln

```
npm install
npm run dev
npm test
npm run build
```

`npm run build` baut LOCKED nach `dist/locked/` und legt unter `dist/` eine Weiterleitung (`root/`) ab.
Die Adresse `/trainingsApp/locked/` bitte nicht ändern: installierte Apps und ihre Daten hängen daran.

## Veröffentlichen

Jeder Push auf `main` baut die App und veröffentlicht sie über GitHub Actions (GitHub Pages).
