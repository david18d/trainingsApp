import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Zwei Apps aus einem Code: BackUp unter /trainingsApp/, LOCKED unter /trainingsApp/locked/.
// `vite build` baut BackUp, `vite build --mode locked` baut LOCKED nach dist/locked.
const ROOT = '/trainingsApp/';

const APPS = {
  backup: {
    base: ROOT,
    outDir: 'dist',
    publicDir: 'public',
    name: 'BackUp',
    description: 'Rücken stärken, Kraft aufbauen, zurück an die Wand.',
    farbe: '#FFF7EE',
    statusBar: 'default'
  },
  locked: {
    base: `${ROOT}locked/`,
    outDir: 'dist/locked',
    publicDir: 'public-locked',
    name: 'LOCKED',
    description: 'Klettertraining für Finger, Zug, Wand, Core, Antagonisten und Mobility.',
    farbe: '#0B0D0E',
    statusBar: 'black'
  }
} as const;

export default defineConfig(({ mode }) => {
  const app = mode === 'locked' ? APPS.locked : APPS.backup;

  const html: Plugin = {
    name: 'app-html',
    transformIndexHtml: (s) =>
      s.replaceAll('%APP_NAME%', app.name).replaceAll('%APP_FARBE%', app.farbe).replaceAll('%APP_STATUSBAR%', app.statusBar)
  };

  return {
    base: app.base,
    publicDir: app.publicDir,
    build: { outDir: app.outDir, emptyOutDir: true },
    plugins: [
      react(),
      html,
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          id: app.base,
          name: app.name,
          short_name: app.name,
          description: app.description,
          lang: 'de',
          start_url: app.base,
          scope: app.base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: app.farbe,
          theme_color: app.farbe,
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // BackUp darf die zweite App (unter /locked/) nicht abfangen
          globIgnores: ['locked/**'],
          navigateFallbackDenylist: mode === 'locked' ? [] : [/^\/trainingsApp\/locked\//]
        }
      })
    ],
    test: {
      include: ['src/**/*.test.ts']
    }
  };
});
