import type { CapacitorConfig } from '@capacitor/cli';

// Android-App von LOCKED. appId und die Standard-Adresse (https://localhost) nie ändern,
// sonst lassen sich installierte Apps nicht aktualisieren bzw. ihre Daten sind weg.
const config: CapacitorConfig = {
  appId: 'io.github.david18d.locked',
  appName: 'LOCKED',
  webDir: 'dist-android',
  backgroundColor: '#0B0D0E',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'DARK' }
  }
};

export default config;
