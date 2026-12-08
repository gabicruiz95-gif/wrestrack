import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import bundledCatalog from '../data/catalog.json';
import { episodeSortKey, PROMOTIONS, type Episode, type PromotionId } from '../data/meta';
import { supabase } from './supabase';
import { todayISO } from './dates';

export interface Settings {
  followed: PromotionId[];
  startPoints: Partial<Record<PromotionId, string>>;
  spoilerFree: boolean;
  updatedAt: string;
}

type Op = { kind: 'add'; id: string; at: string } | { kind: 'del'; id: string };
export type SyncStatus = 'local' | 'offline' | 'syncing' | 'synced' | 'error';

const LS = {
  catalog: 'wt.catalog',
  watched: 'wt.watched',
  settings: 'wt.settings',
  queue: 'wt.queue',
};

const DEFAULT_SETTINGS: Settings = {
  followed: PROMOTIONS.map((p) => p.id),
  startPoints: {},
  spoilerFree: true,
  updatedAt: new Date(0).toISOString(),
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

const sortEpisodes = (list: Episode[]) =>
  [...list].sort((a, b) => episodeSortKey(a).localeCompare(episodeSortKey(b)) || a.id.localeCompare(b.id));

interface Row {
  id: string; show: string; promotions: PromotionId[]; air_date: string; air_order: number; title: string; card: string | null;
}
const fromRow = (r: Row): Episode => ({
  id: r.id, show: r.show, promotions: r.promotions, date: r.air_date, order: r.air_order, title: r.title, card: r.card,
});

interface Store {
  catalog: Episode[];
  byId: Map<string, Episode>;
  watched: Record<string, string>;
  settings: Settings;
  session: Session | null;
  sync: SyncStatus;
  syncError: string | null;
  cloudEnabled: boolean;
  today: string;
  isWatched: (e: Episode) => boolean;
  timeline: (p: PromotionId) => Episode[];
  setWatched: (ids: string[], value: boolean) => void;
  updateSettings: (patch: Partial<Omit<Settings, 'updatedAt'>>) => void;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<Episode[]>(() => sortEpisodes(load(LS.catalog, bundledCatalog as Episode[])));
  const [watched, setWatchedState] = useState<Record<string, string>>(() => load(LS.watched, {}));
  const [settings, setSettings] = useState<Settings>(() => ({ ...DEFAULT_SETTINGS, ...load(LS.settings, {}) }));
  const [session, setSession] = useState<Session | null>(null);
  const [sync, setSync] = useState<SyncStatus>(supabase ? 'offline' : 'local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const queue = useRef<Op[]>(load(LS.queue, []));
  const settingsDirty = useRef(false);
  const today = todayISO();

  useEffect(() => save(LS.watched, watched), [watched]);
  useEffect(() => save(LS.settings, settings), [settings]);

  // --- Catálogo: copia incluida en la app, actualizada desde Supabase si hay conexión
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const rows: Row[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase!
          .from('episodes')
          .select('id, show, promotions, air_date, air_order, title, card')
          .order('air_date')
          .range(from, from + 999);
        if (error) return;
        rows.push(...(data as Row[]));
        if (!data || data.length < 1000) break;
      }
      if (rows.length) {
        const list = sortEpisodes(rows.map(fromRow));
        setCatalog(list);
        save(LS.catalog, list);
      }
    })();
  }, []);

  // --- Sesión
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id ?? null;

  const flush = useCallback(async () => {
    if (!supabase || !userId) return;
    try {
      setSync('syncing');
      while (queue.current.length) {
        const op = queue.current[0];
        const res =
          op.kind === 'add'
            ? await supabase.from('watched').upsert({ user_id: userId, episode_id: op.id, watched_at: op.at })
            : await supabase.from('watched').delete().match({ user_id: userId, episode_id: op.id });
        if (res.error) throw res.error;
        queue.current.shift();
        save(LS.queue, queue.current);
      }
      if (settingsDirty.current) {
        const s = settingsRef.current;
        const { error } = await supabase.from('user_settings').upsert({
          user_id: userId, followed: s.followed, start_points: s.startPoints, spoiler_free: s.spoilerFree, updated_at: s.updatedAt,
        });
        if (error) throw error;
        settingsDirty.current = false;
      }
      setSync('synced');
      setSyncError(null);
    } catch (e) {
      setSync(navigator.onLine ? 'error' : 'offline');
      setSyncError(e instanceof Error ? e.message : String(e));
    }
  }, [userId]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // --- Al iniciar sesión: fusionar lo local con la nube y escuchar cambios de otros dispositivos
  useEffect(() => {
    if (!supabase || !userId) {
      if (supabase) setSync('offline');
      return;
    }
    const sb = supabase;
    let cancelled = false;
    (async () => {
      setSync('syncing');
      const [w, s] = await Promise.all([
        sb.from('watched').select('episode_id, watched_at'),
        sb.from('user_settings').select('*').maybeSingle(),
      ]);
      if (cancelled) return;
      if (w.error || s.error) {
        setSync('error');
        setSyncError((w.error ?? s.error)!.message);
        return;
      }
      const remote: Record<string, string> = {};
      for (const r of w.data ?? []) remote[r.episode_id] = r.watched_at;
      const pendingDel = new Set(queue.current.filter((o) => o.kind === 'del').map((o) => o.id));
      setWatchedState((local) => {
        const merged = { ...remote };
        for (const id of pendingDel) delete merged[id];
        for (const [id, at] of Object.entries(local)) {
          if (!(id in remote)) {
            merged[id] = at;
            if (!queue.current.some((o) => o.kind === 'add' && o.id === id)) queue.current.push({ kind: 'add', id, at });
          }
        }
        save(LS.queue, queue.current);
        return merged;
      });
      const rs = s.data;
      if (rs && rs.updated_at > settingsRef.current.updatedAt) {
        setSettings({ followed: rs.followed, startPoints: rs.start_points ?? {}, spoilerFree: rs.spoiler_free, updatedAt: rs.updated_at });
      } else {
        settingsDirty.current = true;
      }
      await flush();
    })();

    const channel = sb
      .channel(`user-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'watched' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const old = payload.old as { user_id?: string; episode_id?: string };
          if (old.user_id && old.user_id !== userId) return;
          if (old.episode_id) setWatchedState((m) => { const n = { ...m }; delete n[old.episode_id!]; return n; });
        } else {
          const row = payload.new as { user_id: string; episode_id: string; watched_at: string };
          if (row.user_id !== userId) return;
          setWatchedState((m) => (m[row.episode_id] ? m : { ...m, [row.episode_id]: row.watched_at }));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_settings', filter: `user_id=eq.${userId}` }, (payload) => {
        const rs = payload.new as { followed: PromotionId[]; start_points: Settings['startPoints']; spoiler_free: boolean; updated_at: string };
        if (rs?.updated_at && rs.updated_at > settingsRef.current.updatedAt) {
          setSettings({ followed: rs.followed, startPoints: rs.start_points ?? {}, spoilerFree: rs.spoiler_free, updatedAt: rs.updated_at });
        }
      })
      .subscribe();

    const onOnline = () => flush();
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
      sb.removeChannel(channel);
    };
  }, [userId, flush]);

  const byId = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog]);

  const startKeys = useMemo(() => {
    const keys: Partial<Record<PromotionId, string>> = {};
    for (const [p, id] of Object.entries(settings.startPoints) as [PromotionId, string][]) {
      const e = byId.get(id);
      if (e) keys[p] = episodeSortKey(e);
    }
    return keys;
  }, [settings.startPoints, byId]);

  const isWatched = useCallback(
    (e: Episode) => {
      if (watched[e.id]) return true;
      const k = episodeSortKey(e);
      return e.promotions.some((p) => startKeys[p] !== undefined && k < startKeys[p]!);
    },
    [watched, startKeys],
  );

  const timelines = useMemo(() => {
    const m = new Map<PromotionId, Episode[]>();
    for (const p of PROMOTIONS) m.set(p.id, catalog.filter((e) => e.promotions.includes(p.id)));
    return m;
  }, [catalog]);
  const timeline = useCallback((p: PromotionId) => timelines.get(p) ?? [], [timelines]);

  const setWatched = useCallback(
    (ids: string[], value: boolean) => {
      const at = new Date().toISOString();
      setWatchedState((m) => {
        const n = { ...m };
        for (const id of ids) {
          queue.current = queue.current.filter((o) => o.id !== id);
          if (value) {
            if (n[id]) continue;
            n[id] = at;
            queue.current.push({ kind: 'add', id, at });
          } else {
            if (!n[id]) continue;
            delete n[id];
            queue.current.push({ kind: 'del', id });
          }
        }
        save(LS.queue, queue.current);
        return n;
      });
      setTimeout(flush, 0);
    },
    [flush],
  );

  const updateSettings = useCallback(
    (patch: Partial<Omit<Settings, 'updatedAt'>>) => {
      setSettings((s) => {
        const next = { ...s, ...patch, updatedAt: new Date().toISOString() };
        settingsRef.current = next;
        return next;
      });
      settingsDirty.current = true;
      setTimeout(flush, 0);
    },
    [flush],
  );

  const signOut = useCallback(async () => {
    await supabase?.auth.signOut();
  }, []);

  const value: Store = {
    catalog, byId, watched, settings, session, sync, syncError, cloudEnabled: !!supabase, today,
    isWatched, timeline, setWatched, updateSettings, signOut,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
}

/** Siguiente episodio sin ver ya emitido, y cuántos quedan pendientes. */
export function useProgress(p: PromotionId) {
  const { timeline, isWatched, today } = useStore();
  return useMemo(() => {
    const list = timeline(p);
    const aired = list.filter((e) => e.date <= today);
    const pending = aired.filter((e) => !isWatched(e));
    const upcoming = list.find((e) => e.date > today) ?? null;
    return { next: pending[0] ?? null, backlog: pending.length, upcoming, total: aired.length };
  }, [timeline, isWatched, today, p]);
}
