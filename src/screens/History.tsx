import { useMemo } from 'react';
import { EpisodeRow } from '../components/EpisodeRow';
import { formatLong } from '../lib/dates';
import { useStore } from '../lib/store';

export default function History() {
  const { watched, byId } = useStore();
  const groups = useMemo(() => {
    const items = Object.entries(watched)
      .map(([id, at]) => ({ e: byId.get(id), at }))
      .filter((x): x is { e: NonNullable<typeof x.e>; at: string } => !!x.e)
      .sort((a, b) => b.at.localeCompare(a.at) || b.e.date.localeCompare(a.e.date));
    const map = new Map<string, typeof items>();
    for (const it of items) {
      const d = new Date(it.at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      map.set(key, [...(map.get(key) ?? []), it]);
    }
    return [...map.entries()];
  }, [watched, byId]);

  if (!groups.length) {
    return <div className="empty">Aún no has marcado nada como visto.</div>;
  }
  return (
    <div>
      <h1>Historial</h1>
      {groups.map(([day, items]) => (
        <section key={day} className="day">
          <h3>Visto el {formatLong(day)}</h3>
          <div className="list">
            {items.map(({ e }) => (
              <EpisodeRow key={e.id} episode={e} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
