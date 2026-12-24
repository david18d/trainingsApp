import type { CapacitorConfig } from '@capacitor/cli';

// Android-App von LOCKED. appId und die Standard-Adresse (https://localhost) nie ändern,
// sonst lassen sich installierte Apps nicht aktualisieren bzw. ihre Daten sind weg.
const config: CapacitorConfig = {
  appId: 'io.github.david18d.locked',
  appName: 'LOCKED',
  webDir: 'dist-android',
  backgroundColor: '#0B0D0E',
  plugins: {
    SystemBars: { insetsHandling: 'css', style: 'DARK' },
    LocalNotifications: { smallIcon: 'ic_stat_schloss', iconColor: '#C8F03C' }
  }
};

export default config;
