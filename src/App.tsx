import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppContext, type AppApi, type Route, type Tab } from './app-context';
import { Icon } from './components/Icon';
import { CelebrationModal } from './components/ui';
import type { Celebration } from './logic/engine';
import { refresh } from './logic/engine';
import { loadDraft } from './screens/training-draft';
import { StartScreen } from './screens/StartScreen';
import { TrainingScreen } from './screens/TrainingScreen';
import { PainScreen, PainDiaryScreen } from './screens/PainScreen';
import { UnitsScreen, UnitEditScreen } from './screens/UnitsScreen';
import { ExercisesScreen, ExerciseEditScreen } from './screens/ExercisesScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { AchievementsScreen } from './screens/AchievementsScreen';
import { MoreScreen } from './screens/MoreScreen';
import { SettingsScreen } from './screens/SettingsScreen';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'start', label: 'Start', icon: 'home' },
  { id: 'einheiten', label: 'Einheiten', icon: 'list' },
  { id: 'verlauf', label: 'Verlauf', icon: 'chart' },
  { id: 'erfolge', label: 'Erfolge', icon: 'trophy' },
  { id: 'mehr', label: 'Mehr', icon: 'more' }
];

export function App({ initialCelebrations }: { initialCelebrations: Celebration[] }) {
  const [tab, setTabState] = useState<Tab>('start');
  const [stack, setStack] = useState<Route[]>(() => {
    const draft = loadDraft();
    return draft ? [{ name: 'training', unitId: draft.unitId }] : [];
  });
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
    toast: (m) => setToastMsg(m)
  }), [tab, setTab]);

  const top = stack[stack.length - 1];

  return (
    <AppContext.Provider value={api}>
      <main style={{ display: top ? 'none' : undefined }}>
        {tab === 'start' && <StartScreen />}
        {tab === 'einheiten' && <UnitsScreen />}
        {tab === 'verlauf' && <HistoryScreen />}
        {tab === 'erfolge' && <AchievementsScreen />}
        {tab === 'mehr' && <MoreScreen />}
      </main>

      {!top && (
        <nav className="tabbar" aria-label="Hauptmenü">
          {TABS.map((t) => (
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
          {r.name === 'exercises' && <ExercisesScreen />}
          {r.name === 'exerciseEdit' && <ExerciseEditScreen id={r.id} />}
          {r.name === 'settings' && <SettingsScreen />}
        </div>
      ))}

      {toastMsg && <div className="toast" role="status" style={top ? { bottom: 'calc(var(--safe-bottom) + 96px)' } : undefined}>{toastMsg}</div>}
      {queue.length > 0 && <CelebrationModal item={queue[0]} onClose={() => setQueue((q) => q.slice(1))} />}
    </AppContext.Provider>
  );
}
