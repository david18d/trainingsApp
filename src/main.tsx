import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/outfit/latin-600.css';
import '@fontsource/outfit/latin-700.css';
import '@fontsource/outfit/latin-800.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-800.css';
import './styles.css';
import { App } from './App';
import { ensureSeed } from './db';
import { refresh } from './logic/engine';
import { V } from './variant';

document.documentElement.dataset.app = V.id;

registerSW({ immediate: true });

async function start() {
  // Daten dauerhaft behalten (Safari löscht sonst ggf. nach längerer Nichtnutzung)
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* nicht schlimm */
  }
  await ensureSeed();
  const celebrations = await refresh();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App initialCelebrations={celebrations} />
    </StrictMode>
  );
}

start();
