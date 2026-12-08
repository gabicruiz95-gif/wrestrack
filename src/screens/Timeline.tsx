import { useEffect, useMemo, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PROMOTION_BY_ID, type PromotionId } from '../data/meta';
import { EpisodeRow } from '../components/EpisodeRow';
import { useProgress, useStore } from '../lib/store';

export default function Timeline() {
  const { id } = useParams<{ id: PromotionId }>();
  const promo = id ? PROMOTION_BY_ID[id] : undefined;
  const { timeline, isWatched, setWatched, today } = useStore();
  const { next, backlog } = useProgress(promo?.id ?? 'wwe');
  const nextRef = useRef<HTMLDivElement>(null);

  const list = useMemo(() => {
    if (!promo) return [];
    // Todo lo emitido + las próximas 3 semanas
    const limit = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
    return timeline(promo.id).filter((e) => e.date <= limit);
  }, [promo, timeline]);

  useEffect(() => {
    nextRef.current?.scrollIntoView({ block: 'center' });
  }, [promo?.id]);

  if (!promo) return <div className="empty">Promoción desconocida.</div>;

  const markUpTo = (index: number) => {
    const ids = list.slice(0, index + 1).filter((e) => e.date <= today && !isWatched(e)).map((e) => e.id);
    setWatched(ids, true);
  };

  return (
    <div>
      <div className="page-head">
        <Link to="/" className="link small">← Siguiente</Link>
        <h1>{promo.name}</h1>
        <p className="muted">{backlog} pendientes · línea temporal con semanales y eventos en orden</p>
      </div>
      <div className="list">
        {list.map((e, i) => (
          <div key={e.id} ref={e.id === next?.id ? nextRef : undefined}>
            <EpisodeRow episode={e} onMarkUpTo={() => markUpTo(i)} />
          </div>
        ))}
      </div>
    </div>
  );
}
