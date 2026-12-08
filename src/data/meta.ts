// Promociones y programas. Compartido por la app y por el script de semilla.
export type PromotionId = 'wwe' | 'nxt' | 'aew' | 'aaa';

export interface Promotion {
  id: PromotionId;
  name: string;
  color: string;
}

export interface Show {
  id: string;
  promotion: PromotionId;
  name: string;
  kind: 'weekly' | 'special';
  /** Día de emisión (0 = domingo) para semanales generados por regla. */
  weekday?: number;
  /** Primer día en que se genera el semanal. */
  since?: string;
}

export const PROMOTIONS: Promotion[] = [
  { id: 'wwe', name: 'WWE', color: '#e11d2e' },
  { id: 'nxt', name: 'NXT', color: '#d4a017' },
  { id: 'aew', name: 'AEW', color: '#0ea5a4' },
  { id: 'aaa', name: 'AAA', color: '#1e7bd6' },
];

export const SHOWS: Show[] = [
  { id: 'raw', promotion: 'wwe', name: 'Raw', kind: 'weekly', weekday: 1, since: '2025-01-06' },
  { id: 'smackdown', promotion: 'wwe', name: 'SmackDown', kind: 'weekly', weekday: 5 },
  { id: 'wwe-ple', promotion: 'wwe', name: 'WWE PLE', kind: 'special' },
  { id: 'snme', promotion: 'wwe', name: "Saturday Night's Main Event", kind: 'special' },
  { id: 'nxt', promotion: 'nxt', name: 'NXT', kind: 'weekly', weekday: 2 },
  { id: 'nxt-ple', promotion: 'nxt', name: 'NXT PLE', kind: 'special' },
  { id: 'dynamite', promotion: 'aew', name: 'Dynamite', kind: 'weekly', weekday: 3 },
  { id: 'collision', promotion: 'aew', name: 'Collision', kind: 'weekly', weekday: 6 },
  { id: 'aew-ppv', promotion: 'aew', name: 'AEW PPV', kind: 'special' },
  { id: 'aaa-fox', promotion: 'aaa', name: 'AAA en FOX', kind: 'weekly' },
  { id: 'aaa-ple', promotion: 'aaa', name: 'AAA Evento', kind: 'special' },
];

export const SHOW_BY_ID: Record<string, Show> = Object.fromEntries(SHOWS.map((s) => [s.id, s]));
export const PROMOTION_BY_ID: Record<PromotionId, Promotion> = Object.fromEntries(
  PROMOTIONS.map((p) => [p.id, p]),
) as Record<PromotionId, Promotion>;

export interface Episode {
  id: string;
  show: string;
  promotions: PromotionId[];
  date: string; // YYYY-MM-DD (fecha de emisión en EE. UU.)
  order: number; // desempate dentro del mismo día
  title: string;
  card?: string | null; // cartelera (spoiler)
}

export function episodeSortKey(e: Pick<Episode, 'date' | 'order'>): string {
  return `${e.date}#${String(e.order).padStart(2, '0')}`;
}
