// Genera el catálogo de episodios a partir de reglas semanales + events.json.
// Uso: node scripts/seed/generate.ts
// Salidas: src/data/catalog.json (copia offline de la app) y supabase/seed.sql
import { readFileSync, writeFileSync } from 'node:fs';
import { SHOWS, SHOW_BY_ID, episodeSortKey, type Episode, type PromotionId } from '../../src/data/meta.ts';

interface Special { show: string; date: string; title: string; order?: number; promotions?: PromotionId[]; card?: string }
interface Config {
  range: { from: string; to: string };
  specials: Special[];
  renames: Special[];
  weeklyDates: Record<string, string[]>;
  namedWeeks?: { from: string; to: string; name: string }[];
  extraWeekly?: { show: string; date: string }[];
}

const root = new URL('../../', import.meta.url);
const cfg: Config = JSON.parse(readFileSync(new URL('scripts/seed/events.json', root), 'utf8'));

const iso = (d: Date) => d.toISOString().slice(0, 10);
const parse = (s: string) => new Date(`${s}T00:00:00Z`);

const episodes = new Map<string, Episode>();
const add = (e: Episode) => {
  if (episodes.has(e.id)) throw new Error(`id duplicado: ${e.id}`);
  episodes.set(e.id, e);
};

// Días con PPV de AEW: ese sábado no se genera Collision.
const aewPpvDays = new Set(cfg.specials.filter((s) => s.show === 'aew-ppv').map((s) => s.date));

for (const show of SHOWS) {
  if (show.kind !== 'weekly') continue;
  let dates: string[] = [];
  if (cfg.weeklyDates[show.id]) {
    dates = cfg.weeklyDates[show.id];
  } else if (show.weekday !== undefined) {
    const start = parse(show.since ?? cfg.range.from);
    const end = parse(cfg.range.to);
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      if (d.getUTCDay() === show.weekday) dates.push(iso(d));
    }
  }
  if (show.id === 'collision') dates = dates.filter((d) => !aewPpvDays.has(d));
  for (const x of cfg.extraWeekly ?? []) if (x.show === show.id && !dates.includes(x.date)) dates.push(x.date);
  dates.sort();
  dates.forEach((date, i) => {
    const title = show.id === 'aaa-fox' ? `AAA en FOX #${i + 1}` : show.name;
    add({ id: `${show.id}-${date}`, show: show.id, promotions: [show.promotion], date, order: 0, title });
  });
}

// Especiales con nombre de AEW: se aplican a Dynamite/Collision dentro del rango
for (const n of cfg.namedWeeks ?? []) {
  const hits = [...episodes.values()].filter(
    (e) => (e.show === 'dynamite' || e.show === 'collision') && e.date >= n.from && e.date <= n.to,
  );
  if (!hits.length) console.warn(`namedWeeks sin episodio: ${n.from} ${n.name}`);
  for (const e of hits) {
    const show = SHOW_BY_ID[e.show].name;
    e.title = n.name.includes(show) ? n.name : `${show}: ${n.name}`;
  }
}

for (const r of cfg.renames) {
  const e = episodes.get(`${r.show}-${r.date}`);
  if (!e) throw new Error(`rename sin episodio: ${r.show} ${r.date}`);
  e.title = r.title;
  if (r.promotions) e.promotions = r.promotions;
}

for (const s of cfg.specials) {
  const show = SHOW_BY_ID[s.show];
  if (!show) throw new Error(`show desconocido: ${s.show}`);
  add({
    id: `${s.show}-${s.date}`,
    show: s.show,
    promotions: s.promotions ?? [show.promotion],
    date: s.date,
    order: s.order ?? 1,
    title: s.title,
    card: s.card ?? null,
  });
}

const list = [...episodes.values()].sort((a, b) =>
  episodeSortKey(a) < episodeSortKey(b) ? -1 : episodeSortKey(a) > episodeSortKey(b) ? 1 : a.id.localeCompare(b.id),
);

writeFileSync(new URL('src/data/catalog.json', root), JSON.stringify(list) + '\n');

const q = (v: string | null | undefined) => (v == null ? 'null' : `'${v.replace(/'/g, "''")}'`);
const rows = list.map(
  (e) =>
    `(${q(e.id)}, ${q(e.show)}, array[${e.promotions.map(q).join(',')}]::text[], ${q(e.date)}, ${e.order}, ${q(e.title)}, ${q(e.card)})`,
);
const sql = `-- Generado por scripts/seed/generate.ts. Se puede volver a ejecutar sin duplicar.
insert into public.episodes (id, show, promotions, air_date, air_order, title, card) values
${rows.join(',\n')}
on conflict (id) do update set
  show = excluded.show, promotions = excluded.promotions, air_date = excluded.air_date,
  air_order = excluded.air_order, title = excluded.title,
  card = coalesce(public.episodes.card, excluded.card);
`;
writeFileSync(new URL('supabase/seed.sql', root), sql);
console.log(`${list.length} episodios generados`);
