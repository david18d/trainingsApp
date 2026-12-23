import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { Icon } from '../components/Icon';
import { buildContext } from '../logic/engine';
import { V } from '../variant';

const NAECHSTE = 3;

/** Erfolge: was als Nächstes kommt, was geschafft ist, und auf Wunsch der Rest. */
export function ErfolgeListe() {
  const [alle, setAlle] = useState(false);
  const data = useLiveQuery(async () => {
    const [unlocked, ctx] = await Promise.all([db.achievements.toArray(), buildContext()]);
    return { ids: new Set(unlocked.map((a) => a.id)), ctx };
  }, []);
  if (!data) return null;
  const { ids, ctx } = data;
  const geschafft = V.achievements.filter((a) => ids.has(a.id));
  const offen = V.achievements
    .filter((a) => !ids.has(a.id))
    .map((a) => ({ a, p: a.progress?.(ctx) ?? null }))
    .sort((x, y) => (y.p ? y.p.current / y.p.target : -1) - (x.p ? x.p.current / x.p.target : -1));

  const zeile = ({ a, p }: (typeof offen)[number]) => (
    <div key={a.id} className="zeile">
      <span className="grow">
        <span className="spread"><span className="titel">{a.titel}</span><span className="small muted" style={{ flex: 'none' }}>{p?.label ?? 'kommt noch'}</span></span>
        {p && <span className="bar" style={{ height: 6, marginTop: 8 }}><span style={{ width: `${(p.current / p.target) * 100}%` }} /></span>}
      </span>
    </div>
  );

  return (
    <>
      {offen.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">Als Nächstes</span>
          <div className="card liste">{offen.slice(0, NAECHSTE).map(zeile)}</div>
        </section>
      )}
      <section className="stack" style={{ gap: 8 }}>
        <span className="eyebrow">Geschafft · {geschafft.length} von {V.achievements.length}</span>
        {geschafft.length === 0 ? <p className="muted">Dein erstes Abzeichen gibt es nach dem ersten Training.</p> : (
          <div className="grid3">
            {geschafft.map((a) => (
              <div key={a.id} className="card abzeichen">
                <span className="medaille"><Icon name={a.icon} size={22} /></span>
                <span>{a.titel}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      {offen.length > NAECHSTE && (alle ? (
        <section className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">Noch offen</span>
          <div className="card liste">{offen.slice(NAECHSTE).map(zeile)}</div>
        </section>
      ) : (
        <button className="btn ghost" onClick={() => setAlle(true)}>Alle offenen Erfolge zeigen ({offen.length - NAECHSTE})</button>
      ))}
    </>
  );
}
