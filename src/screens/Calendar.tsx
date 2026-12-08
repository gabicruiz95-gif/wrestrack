import { useMemo, useState } from 'react';
import { EpisodeRow } from '../components/EpisodeRow';
import { addMonths, formatDay, formatMonth } from '../lib/dates';
import { useStore } from '../lib/store';

export default function Calendar() {
  const { catalog, settings, today } = useStore();
  const [month, setMonth] = useState(today.slice(0, 7));
  const days = useMemo(() => {
    const followed = new Set(settings.followed);
    const map = new Map<string, typeof catalog>();
    for (const e of catalog) {
      if (!e.date.startsWith(month) || !e.promotions.some((p) => followed.has(p))) continue;
      map.set(e.date, [...(map.get(e.date) ?? []), e]);
    }
    return [...map.entries()];
  }, [catalog, month, settings.followed]);

  return (
    <div>
      <div className="month-nav">
        <button onClick={() => setMonth(addMonths(month, -1))} aria-label="Mes anterior">‹</button>
        <h1>{formatMonth(month)}</h1>
        <button onClick={() => setMonth(addMonths(month, 1))} aria-label="Mes siguiente">›</button>
      </div>
      {month !== today.slice(0, 7) && (
        <button className="link small center" onClick={() => setMonth(today.slice(0, 7))}>Volver a hoy</button>
      )}
      {days.length === 0 && <div className="empty">No hay episodios este mes.</div>}
      {days.map(([date, eps]) => (
        <section key={date} className={`day ${date === today ? 'today' : ''}`}>
          <h3>{date === today ? 'Hoy · ' : ''}{formatDay(date)}</h3>
          <div className="list">
            {eps.map((e) => (
              <EpisodeRow key={e.id} episode={e} showDate={false} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
