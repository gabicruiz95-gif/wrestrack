# Wrestrack

Tracker de lucha libre al estilo Trakt para **WWE, NXT, AEW y AAA**. Cada promoción es una sola línea temporal cronológica que mezcla semanales y eventos (Raw → SmackDown → PLE → Raw…), y la app te dice cuál es el siguiente episodio que te toca ver.

- **Siguiente**: una tarjeta por promoción con el siguiente episodio sin ver y cuántos tienes pendientes.
- **Calendario**: episodios del mes de las promociones que sigues.
- **Historial**: lo que has marcado como visto, por día.
- **Ajustes**: promociones que sigues, «voy por…» (todo lo anterior cuenta como visto), modo sin spoilers y cuenta.
- **Línea temporal** de cada promoción con «Visto hasta aquí».

React + TypeScript + Vite. La APK se genera con Capacitor (`android/`) y el HTML con `vite-plugin-singlefile` (`npm run build:html`). La APK se firma con `android/app/wrestrack.keystore`, incluida a propósito para que cada versión se instale encima de la anterior.

## Descargas

Cada cambio en `main` publica una versión nueva:

- **Android:** https://github.com/gabicruiz95-gif/wrestrack/releases/latest/download/wrestrack.apk
- **HTML (un solo archivo):** https://github.com/gabicruiz95-gif/wrestrack/releases/latest/download/wrestrack.html

Las dos versiones comparten cuenta y progreso a través de Supabase.

## Desarrollo

```bash
npm install
npm run dev
```

Sin `.env.local` la app funciona en modo local: el progreso se guarda en el navegador.

## Sincronización con Supabase

1. Crea un proyecto en https://supabase.com.
2. En **SQL Editor**, pega y ejecuta `supabase/schema.sql` y después `supabase/seed.sql`.
3. Copia `.env.example` a `.env.local` con la *Project URL* y la *anon public key* (Settings → API).
4. En la app, **Ajustes → Cuenta**: crea una cuenta con correo y contraseña. El progreso y los ajustes se sincronizan en tiempo real entre la web y el móvil, y funcionan sin conexión (los cambios se envían al volver).

Tablas: `episodes` (catálogo, lectura pública), `watched` y `user_settings` (por usuario, protegidas con RLS).

## Catálogo

El catálogo vive en la tabla `episodes` y se puede editar a mano desde el panel de Supabase (por ejemplo, añadir la cartelera en `card`). La app incluye además una copia (`src/data/catalog.json`) para funcionar sin conexión.

Para regenerarlo:

```bash
npm run seed   # lee scripts/seed/events.json → src/data/catalog.json + supabase/seed.sql
```

- Los **semanales** (Raw lunes, SmackDown viernes, NXT martes, Dynamite miércoles, Collision sábado) se generan por regla desde enero de 2025. Collision se omite los días de PPV de AEW.
- **AAA en FOX** usa fechas exactas (`weeklyDates`), porque su emisión es irregular.
- **Eventos** (PLE, PPV, Saturday Night's Main Event, eventos AAA) y los **especiales semanales** (New Year's Evil, Raw de Navidad…) están en `events.json`, con fuentes de thesmackdownhotel.com y Wikipedia.

Ojo: las reglas semanales son una aproximación. Semanas sin programa, cambios de día o episodios grabados hay que corregirlos a mano en `events.json` o directamente en Supabase. Volver a ejecutar `seed.sql` no pisa las carteleras ya escritas.

## Próximas fases

Notificaciones y valoraciones.
