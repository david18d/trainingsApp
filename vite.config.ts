import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// LOCKED, veröffentlicht unter https://david18d.github.io/trainingsApp/locked/
// (Adresse bleibt, damit installierte Apps und ihre Daten erhalten bleiben).
// Unter /trainingsApp/ liegt nur eine Weiterleitung (root/), siehe package.json „build“.
const app = {
  base: '/trainingsApp/locked/',
  outDir: 'dist/locked',
  name: 'LOCKED',
  description: 'Klettertraining für Finger, Zug, Wand, Core, Antagonisten und Mobility.',
  farbe: '#0B0D0E',
  statusBar: 'black'
} as const;

// `vite build --mode android` baut dieselbe App für die Android-Hülle (ohne Service Worker).
export default defineConfig(({ mode }) => {
  const android = mode === 'android';

  const html: Plugin = {
    name: 'app-html',
    transformIndexHtml: (s) =>
      s.replaceAll('%APP_NAME%', app.name).replaceAll('%APP_FARBE%', app.farbe).replaceAll('%APP_STATUSBAR%', app.statusBar)
  };

  return {
    base: android ? '/' : app.base,
    build: { outDir: android ? 'dist-android' : app.outDir, emptyOutDir: true },
    plugins: [
      react(),
      html,
      VitePWA({
        disable: android,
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
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}']
        }
      })
    ],
    test: {
      include: ['src/**/*.test.ts']
    }
  };
});
