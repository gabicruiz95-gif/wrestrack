import { useMemo, useState, type FormEvent } from 'react';
import { PROMOTIONS, type PromotionId } from '../data/meta';
import { formatDay } from '../lib/dates';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';

function StartPoint({ id }: { id: PromotionId }) {
  const { timeline, settings, updateSettings, today } = useStore();
  const options = useMemo(() => timeline(id).filter((e) => e.date <= today).reverse(), [timeline, id, today]);
  const value = settings.startPoints[id] ?? '';
  return (
    <label className="field">
      <span>Voy por…</span>
      <select
        value={value}
        onChange={(ev) => {
          const sp = { ...settings.startPoints };
          if (ev.target.value) sp[id] = ev.target.value;
          else delete sp[id];
          updateSettings({ startPoints: sp });
        }}
      >
        <option value="">Desde el principio del catálogo</option>
        {options.map((e) => (
          <option key={e.id} value={e.id}>
            {formatDay(e.date)} · {e.title}
          </option>
        ))}
      </select>
    </label>
  );
}

function Account() {
  const { session, sync, syncError, signOut, cloudEnabled } = useStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!cloudEnabled) {
    return (
      <p className="muted">
        Sincronización no configurada en esta versión. Tu progreso se guarda solo en este dispositivo.
      </p>
    );
  }
  if (session) {
    const label = { local: 'Solo local', offline: 'Sin conexión', syncing: 'Sincronizando…', synced: 'Sincronizado', error: 'Error' }[sync];
    return (
      <div className="stack-sm">
        <p>
          Conectado como <strong>{session.user.email}</strong>
        </p>
        <p className="muted">
          Estado: {label}
          {syncError && sync === 'error' ? ` (${syncError})` : ''}
        </p>
        <button onClick={signOut}>Cerrar sesión</button>
      </div>
    );
  }

  const submit = async (mode: 'in' | 'up', ev?: FormEvent) => {
    ev?.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMsg(null);
    const res =
      mode === 'in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.href.split('#')[0] } });
    setBusy(false);
    if (res.error) setMsg(res.error.message);
    else if (mode === 'up' && !res.data.session) setMsg('Te hemos enviado un correo. Pulsa el enlace para confirmar (si después se abre una página de error, no pasa nada) y vuelve aquí a pulsar «Entrar».');
  };

  return (
    <form className="stack-sm" onSubmit={(ev) => submit('in', ev)}>
      <p className="muted">Inicia sesión para sincronizar tu progreso entre la web y el móvil.</p>
      <input type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      <input
        type="password" placeholder="Contraseña (mín. 6)" value={password} minLength={6}
        onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password"
      />
      <div className="row-buttons">
        <button className="primary" type="submit" disabled={busy}>Entrar</button>
        <button type="button" disabled={busy} onClick={() => submit('up')}>Crear cuenta</button>
      </div>
      {msg && <p className="muted">{msg}</p>}
    </form>
  );
}

export default function Settings() {
  const { settings, updateSettings, catalog } = useStore();
  const toggle = (id: PromotionId) => {
    const set = new Set(settings.followed);
    if (set.has(id)) set.delete(id);
    else set.add(id);
    updateSettings({ followed: PROMOTIONS.map((p) => p.id).filter((p) => set.has(p)) });
  };

  return (
    <div className="stack">
      <h1>Ajustes</h1>

      <section className="panel">
        <h2>Promociones</h2>
        {PROMOTIONS.map((p) => (
          <div key={p.id} className="promo-setting">
            <label className="switch">
              <input type="checkbox" checked={settings.followed.includes(p.id)} onChange={() => toggle(p.id)} />
              <span className="badge" style={{ background: p.color }}>{p.name}</span>
            </label>
            {settings.followed.includes(p.id) && <StartPoint id={p.id} />}
          </div>
        ))}
        <p className="muted small">
          «Voy por» marca como visto todo lo anterior al episodio elegido; ese episodio será tu siguiente.
        </p>
      </section>

      <section className="panel">
        <h2>Spoilers</h2>
        <label className="switch">
          <input type="checkbox" checked={settings.spoilerFree} onChange={(e) => updateSettings({ spoilerFree: e.target.checked })} />
          <span>Modo sin spoilers (oculta carteleras de lo que no has visto)</span>
        </label>
      </section>

      <section className="panel">
        <h2>Cuenta y sincronización</h2>
        <Account />
      </section>

      <p className="muted small center">Catálogo: {catalog.length} episodios · Wrestrack</p>
    </div>
  );
}
