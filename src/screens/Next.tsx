import { Link } from 'react-router-dom';
import { PROMOTION_BY_ID, SHOW_BY_ID, type PromotionId } from '../data/meta';
import { daysBetween, formatDay, formatLong } from '../lib/dates';
import { useProgress, useStore } from '../lib/store';
import { SpoilerCard } from '../components/EpisodeRow';

function PromotionCard({ id }: { id: PromotionId }) {
  const { setWatched, today } = useStore();
  const { next, backlog, upcoming } = useProgress(id);
  const p = PROMOTION_BY_ID[id];
  return (
    <article className="next-card" style={{ borderTopColor: p.color }}>
      <header>
        <h2>{p.name}</h2>
        <Link to={`/p/${id}`} className="link small">
          Línea temporal →
        </Link>
      </header>
      {next ? (
        <>
          <div className="next-kicker">
            {SHOW_BY_ID[next.show]?.kind === 'special' ? 'Evento · ' : ''}
            {formatLong(next.date)}
          </div>
          <div className="next-title">{next.title}</div>
          <SpoilerCard episode={next} />
          <div className="next-actions">
            <button className="primary" onClick={() => setWatched([next.id], true)}>
              ✓ Visto
            </button>
            <span className="backlog">
              {backlog === 1 ? 'Es el único pendiente' : `${backlog} pendientes`}
            </span>
          </div>
        </>
      ) : (
        <div className="uptodate">
          <strong>¡Al día!</strong>
          {upcoming && (
            <span>
              Próximo: {upcoming.title}, {formatDay(upcoming.date)}
              {` (${daysBetween(today, upcoming.date) === 1 ? 'mañana' : `en ${daysBetween(today, upcoming.date)} días`})`}
            </span>
          )}
        </div>
      )}
    </article>
  );
}

export default function Next() {
  const { settings } = useStore();
  if (!settings.followed.length) {
    return (
      <div className="empty">
        No sigues ninguna promoción. <Link to="/ajustes">Elige en Ajustes</Link>.
      </div>
    );
  }
  return (
    <div className="stack">
      {settings.followed.map((id) => (
        <PromotionCard key={id} id={id} />
      ))}
    </div>
  );
}
