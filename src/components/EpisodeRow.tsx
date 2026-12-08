import { useState } from 'react';
import { PROMOTION_BY_ID, SHOW_BY_ID, type Episode } from '../data/meta';
import { formatDay } from '../lib/dates';
import { useStore } from '../lib/store';

export function PromoBadge({ id }: { id: Episode['promotions'][number] }) {
  const p = PROMOTION_BY_ID[id];
  return (
    <span className="badge" style={{ background: p.color }}>
      {p.name}
    </span>
  );
}

export function SpoilerCard({ episode }: { episode: Episode }) {
  const { settings, isWatched } = useStore();
  const [revealed, setRevealed] = useState(false);
  if (!episode.card) return null;
  const hidden = settings.spoilerFree && !isWatched(episode) && !revealed;
  if (hidden) {
    return (
      <button className="spoiler" onClick={() => setRevealed(true)}>
        Cartelera oculta · tocar para ver
      </button>
    );
  }
  return <p className="card-text">{episode.card}</p>;
}

interface Props {
  episode: Episode;
  showDate?: boolean;
  onMarkUpTo?: () => void;
}

export function EpisodeRow({ episode, showDate = true, onMarkUpTo }: Props) {
  const { isWatched, watched, setWatched, today } = useStore();
  const seen = isWatched(episode);
  const explicit = !!watched[episode.id];
  const future = episode.date > today;
  const show = SHOW_BY_ID[episode.show];
  return (
    <div className={`row ${seen ? 'seen' : ''} ${future ? 'future' : ''} ${show?.kind === 'special' ? 'special' : ''}`}>
      <button
        className={`check ${seen ? 'on' : ''}`}
        aria-label={seen ? 'Marcar como no visto' : 'Marcar como visto'}
        disabled={future || (seen && !explicit)}
        title={seen && !explicit ? 'Anterior a tu punto de inicio' : undefined}
        onClick={() => setWatched([episode.id], !seen)}
      >
        {seen ? '✓' : ''}
      </button>
      <div className="row-body">
        <div className="row-title">
          {episode.promotions.map((p) => (
            <PromoBadge key={p} id={p} />
          ))}
          <span>{episode.title}</span>
        </div>
        {showDate && <div className="row-meta">{formatDay(episode.date)}{future ? ' · próximamente' : ''}</div>}
        <SpoilerCard episode={episode} />
      </div>
      {onMarkUpTo && !seen && !future && (
        <button className="link small" onClick={onMarkUpTo}>
          Visto hasta aquí
        </button>
      )}
    </div>
  );
}
