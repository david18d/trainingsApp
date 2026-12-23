import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppContext, type AppApi, type Route, type Tab } from './app-context';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { Icon } from './components/Icon';
import { CelebrationModal } from './components/ui';
import type { Celebration } from './logic/engine';
import { refresh } from './logic/engine';
import { V } from './variant';
import { appVerlassen, beiZurueck, istAndroidApp } from './native';
import { loadDraft } from './screens/training-draft';
import { TrainingScreen } from './screens/TrainingScreen';
import { KategorieScreen } from './screens/KategorieScreen';
import { PainScreen, PainDiaryScreen } from './screens/PainScreen';
import { UnitsScreen, UnitEditScreen } from './screens/UnitsScreen';
import { ExercisesScreen, ExerciseEditScreen } from './screens/ExercisesScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { LockedStartScreen } from './screens/LockedStartScreen';
import { TestEditScreen } from './screens/TestsScreen';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'start', label: 'Start', icon: 'home' },
  { id: 'einheiten', label: 'Trainings', icon: 'list' },
  { id: 'uebungen', label: 'Übungen', icon: 'dumbbell' },
  { id: 'verlauf', label: 'Verlauf', icon: 'chart' },
  { id: 'einstellungen', label: 'Einstellungen', icon: 'settings' }
];

const VIEW_KEY = `${V.speicher}-ansicht`;

function loadView(): { tab: Tab; stack: Route[] } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(VIEW_KEY) ?? 'null');
    // Reiter und Seiten aus älteren Versionen (Tests, Erfolge, Mehr …) gibt es nicht mehr
    return v && TABS.some((t) => t.id === v.tab) && Array.isArray(v.stack) && !v.stack.some((r: { name: string }) => ['exercises', 'settings', 'mehr'].includes(r.name)) ? v : null;
  } catch {
    return null;
  }
}

export function App({ initialCelebrations }: { initialCelebrations: Celebration[] }) {
  // Nach einem Neuladen (z. B. Runterziehen) dort weitermachen, wo man war
  const [tab, setTabState] = useState<Tab>(() => loadView()?.tab ?? 'start');
  const [stack, setStack] = useState<Route[]>(() => {
    const view = loadView();
    if (view) return view.stack;
    const draft = loadDraft();
    return draft ? [{ name: 'training', unitId: draft.unitId }] : [];
  });
  useEffect(() => {
    sessionStorage.setItem(VIEW_KEY, JSON.stringify({ tab, stack }));
  }, [tab, stack]);
  const [queue, setQueue] = useState<Celebration[]>(initialCelebrations);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3500);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Bei Rückkehr in die App (z. B. neue Woche) neu auswerten
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh().then((c) => c.length && setQueue((q) => [...q, ...c]));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Zurück-Taste (Android): innerhalb der App zurückgehen statt sie zu schließen
  const live = useRef({ tab, stackLen: stack.length, queueLen: queue.length });
  live.current = { tab, stackLen: stack.length, queueLen: queue.length };
  const backHandler = useRef<(() => boolean) | null>(null);
  const lastRootBack = useRef(0);
  useEffect(() => {
    /** Gibt false zurück, wenn die App verlassen werden soll */
    const zurueck = (): boolean => {
      const { tab: t, stackLen, queueLen } = live.current;
      let handled = true;
      if (queueLen > 0) setQueue((q) => q.slice(1));
      else if (backHandler.current?.()) { /* vom Bildschirm erledigt */ }
      else if (stackLen > 0) setStack((s) => s.slice(0, -1));
      else if (t !== 'start') { setTabState('start'); window.scrollTo(0, 0); }
      else if (Date.now() - lastRootBack.current < 2500) handled = false;
      else {
        lastRootBack.current = Date.now();
        setToastMsg('Zum Schließen nochmal zurück');
      }
      return handled;
    };

    if (istAndroidApp) return beiZurueck(() => { if (!zurueck()) appVerlassen(); });

    history.replaceState({ backup: 'root' }, '');
    history.pushState({ backup: 'guard' }, '');
    const onPop = () => {
      if (zurueck()) history.pushState({ backup: 'guard' }, '');
      else history.back();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    setStack([]);
    window.scrollTo(0, 0);
  }, []);

  const api: AppApi = useMemo(() => ({
    tab,
    setTab,
    push: (r) => {
      setStack((s) => [...s, r]);
      window.scrollTo(0, 0);
    },
    pop: () => setStack((s) => s.slice(0, -1)),
    celebrate: (items) => items.length && setQueue((q) => [...q, ...items]),
    toast: (m) => setToastMsg(m),
    setBackHandler: (fn) => { backHandler.current = fn; }
  }), [tab, setTab]);

  // Reiter erst zeigen, wenn die Reihenfolge bekannt ist (sonst springen sie beim Start)
  const startMitte = useLiveQuery(async () => !!(await db.settings.get('main'))?.startMitte, []);
  const tabs = startMitte ? [TABS[1], TABS[2], TABS[0], TABS[3], TABS[4]] : TABS;

  const top = stack[stack.length - 1];

  return (
    <AppContext.Provider value={api}>
      <main style={{ display: top ? 'none' : undefined }}>
        {tab === 'start' && <LockedStartScreen />}
        {tab === 'einheiten' && <UnitsScreen />}
        {tab === 'uebungen' && <ExercisesScreen />}
        {tab === 'verlauf' && <HistoryScreen />}
        {tab === 'einstellungen' && <SettingsScreen />}
      </main>

      {!top && startMitte !== undefined && (
        <nav className="tabbar" aria-label="Hauptmenü">
          {tabs.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.icon} size={26} stroke={2} />
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      )}

      {stack.map((r, i) => (
        <div key={i} className="overlay" style={{ display: i === stack.length - 1 ? 'block' : 'none' }}>
          {r.name === 'training' && <TrainingScreen unitId={r.unitId} />}
          {r.name === 'pain' && <PainScreen datum={r.datum} />}
          {r.name === 'painDiary' && <PainDiaryScreen />}
          {r.name === 'unitEdit' && <UnitEditScreen unitId={r.unitId} />}
          {r.name === 'exerciseEdit' && <ExerciseEditScreen id={r.id} />}
          {r.name === 'test' && <TestEditScreen testId={r.testId} />}
          {r.name === 'kategorie' && <KategorieScreen art={r.art} />}
        </div>
      ))}

      {toastMsg && <div className="toast" role="status" style={top ? { bottom: 'calc(var(--safe-bottom) + 96px)' } : undefined}>{toastMsg}</div>}
      {queue.length > 0 && <CelebrationModal item={queue[0]} onClose={() => setQueue((q) => q.slice(1))} />}
    </AppContext.Provider>
  );
}
