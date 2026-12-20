import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { Icon } from '../components/Icon';
import { COMEBACK_EINHEITEN, COMEBACK_WOCHEN } from '../logic/achievements';
import { V } from '../variant';

const ACHIEVEMENTS = V.achievements;
import { buildContext } from '../logic/engine';
import { entryScore, formatScore, hantelVon } from '../logic/rules';
import { pbAchievementId } from '../logic/achievements';
import { LevelKarten } from '../components/Punkte';

const HOLDS = 20;
const SHAPES = ['50% 40% 60% 45%', '45% 60% 40% 55%', '60% 45% 50% 40%', '40% 55% 45% 60%'];

function Route({ einheiten, wochen }: { einheiten: number; wochen: number }) {
  const perHold = COMEBACK_EINHEITEN / HOLDS;
  const reached = Math.min(HOLDS, Math.floor(einheiten / perHold));
  const toNext = reached >= HOLDS ? 0 : perHold - (einheiten % perHold);
  const holds = Array.from({ length: HOLDS }, (_, i) => {
    const s = 16 + ((i * 7) % 9);
    return { left: `calc(${50 + 38 * Math.sin(i * 1.15)}% - ${s / 2}px)`, top: 204 - i * 7.9 - s / 2, s, r: SHAPES[i % 4], state: i < reached ? 'on' : i === reached ? 'next' : 'off' };
  });
  const me = reached > 0 ? holds[reached - 1] : null;
  return (
    <section className="card stack" style={{ background: 'var(--ink)', color: '#fff', borderRadius: 28, gap: 12 }}>
      <div className="spread">
        <h2 style={{ fontSize: 19 }}>Deine Comeback-Route</h2>
        <span style={{ color: '#F5C7A3', fontWeight: 600, fontSize: 14 }}>{Math.min(einheiten, COMEBACK_EINHEITEN)} / {COMEBACK_EINHEITEN}</span>
      </div>
      <div role="img" aria-label={`${reached} von ${HOLDS} Griffen erreicht`} style={{ position: 'relative', height: 216, borderRadius: 18, background: '#3A2A1F', overflow: 'hidden' }}>
        <div className="row" style={{ position: 'absolute', left: '50%', top: 8, transform: 'translateX(-50%)', whiteSpace: 'nowrap', gap: 6, padding: '5px 10px', borderRadius: 12, background: 'var(--cream)', color: 'var(--ink)', fontSize: 12, fontWeight: 700 }}>
          <Icon name="mountain" size={14} stroke={2.5} /> Bereit fürs Bouldern
        </div>
        {holds.map((h, i) => (
          <span key={i} style={{
            position: 'absolute', left: h.left, top: h.top, width: h.s, height: h.s, borderRadius: h.r, boxSizing: 'border-box',
            background: h.state === 'on' ? '#E2550B' : h.state === 'next' ? 'transparent' : '#5A4535',
            border: `2px solid ${h.state === 'on' ? '#F5A46E' : h.state === 'next' ? '#F5C7A3' : '#5A4535'}`
          }} />
        ))}
        {me && (
          <span style={{ position: 'absolute', left: `calc(${me.left.slice(5, -1)} + ${me.s + 6}px)`, top: me.top - 2, padding: '3px 8px', borderRadius: 10, background: '#fff', color: 'var(--ink)', fontSize: 12, fontWeight: 800 }}>Du</span>
        )}
      </div>
      <p style={{ fontSize: 14, color: '#E8D9CB', lineHeight: 1.45 }}>
        Jeder Griff steht für {perHold} Trainings.{' '}
        {toNext > 0 ? `Noch ${toNext} bis zum nächsten.` : 'Oben angekommen!'} Woche {Math.min(wochen, COMEBACK_WOCHEN)} von {COMEBACK_WOCHEN}.
      </p>
    </section>
  );
}

export function AchievementsScreen() {
  const data = useLiveQuery(async () => {
    const [unlocked, ctx, sessions, exercises] = await Promise.all([db.achievements.toArray(), buildContext(), db.sessions.toArray(), db.exercises.toArray()]);
    return { unlocked, ctx, sessions, exercises };
  }, []);
  if (!data) return <div className="screen" />;
  const { unlocked, ctx, sessions, exercises } = data;
  const has = (id: string) => unlocked.find((a) => a.id === id);

  // Getrennt nach Kurz-/Langhantel
  const bests = exercises
    .flatMap((ex) => {
      const eintraege = sessions.flatMap((s) => s.eintraege.filter((e) => e.exerciseId === ex.id));
      return [...new Set(eintraege.map(hantelVon))].sort().map((hantel) => {
        const scores = eintraege.filter((e) => hantelVon(e) === hantel).map((e) => entryScore(e, ex.messart));
        return { ex, hantel, best: Math.max(...scores) };
      });
    })
    .filter((x) => x.best > 0);

  const total = ACHIEVEMENTS.length;
  const done = ACHIEVEMENTS.filter((a) => has(a.id)).length;

  return (
    <div className="screen">
      <h1>Erfolge</h1>
      <LevelKarten gesamt={ctx.punkte} />
      {V.id === 'backup' && <Route einheiten={ctx.einheitenGesamt} wochen={ctx.wochenSeitStart} />}

      <div className="spread">
        <h2>Abzeichen</h2>
        <span className="small muted">{done} von {total}</span>
      </div>
      <div className="grid3">
        {ACHIEVEMENTS.map((a) => {
          const u = has(a.id);
          const p = a.progress?.(ctx);
          return (
            <div key={a.id} className="card" style={{ padding: '12px 8px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center', opacity: u ? 1 : 0.8 }}>
              <span style={{ width: 48, height: 48, borderRadius: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', background: u ? 'var(--peach)' : 'var(--track)', color: u ? 'var(--orange-dark)' : 'var(--soft)' }}>
                <Icon name={u ? a.icon : 'lock'} size={22} />
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>{a.titel}</span>
              {u ? (
                <span className="small muted">geschafft</span>
              ) : p ? (
                <>
                  <span className="bar" style={{ width: '80%' }}><span style={{ width: `${(p.current / p.target) * 100}%` }} /></span>
                  <span className="muted" style={{ fontSize: 11 }}>{a.id === 'bereit_bouldern' ? `${Math.round(p.current)} %` : p.label}</span>
                </>
              ) : (
                <span className="muted" style={{ fontSize: 11 }}>kommt noch</span>
              )}
            </div>
          );
        })}
      </div>

      <h2 style={{ marginTop: 8 }}>Deine Bestleistungen</h2>
      {bests.length === 0 ? (
        <p className="muted">Nach dem ersten Training stehen hier deine Bestwerte.</p>
      ) : (
        <div className="card stack" style={{ gap: 0, padding: '6px 16px' }}>
          {bests.map(({ ex, hantel, best }, i) => (
            <div key={ex.id + hantel} className="spread" style={{ minHeight: 48, borderTop: i ? '1px solid var(--set-border)' : undefined }}>
              <span className="row" style={{ gap: 8 }}>
                {has(pbAchievementId(ex.id, hantel)) && <span style={{ color: 'var(--orange-dark)', display: 'flex' }}><Icon name="bolt" size={16} /></span>}
                {ex.name}{hantel && <span className="muted"> · {hantel}</span>}
              </span>
              <b>{formatScore(best, ex.messart)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
