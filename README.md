# Betty Blues Band — app interna

App privada para la banda: altas de músicos, calendario de ensayos/conciertos con confirmación de asistencia, mensajería interna y setlist con votación de "Upcoming Hits".

Stack: Next.js (App Router) + Supabase (Auth, Postgres, Realtime).

## 1. Crear el proyecto Supabase

1. Entra en [supabase.com](https://supabase.com) y crea un proyecto nuevo (plan gratuito de sobra para una banda).
2. En **SQL Editor**, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) completo y ejecútalo. Crea las tablas, los roles, las políticas de seguridad (RLS) y activa Realtime para mensajes/votos/asistencia.
3. En **Project Settings → API**, copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key (sección "Reveal") → `SUPABASE_SERVICE_ROLE_KEY` — **no la expongas nunca en el cliente**, solo se usa en las rutas de servidor que dan de alta/baja músicos.

Copia `.env.local.example` a `.env.local` y rellena esas tres variables.

## 2. Crear el primer Admin

La app permite que un Admin dé de alta al resto de músicos desde "Músicos", pero el primer Admin hay que crearlo a mano una vez:

1. En el dashboard de Supabase, ve a **Authentication → Users → Add user** y crea tu usuario (email + contraseña).
2. Vuelve a **SQL Editor** y ejecuta, sustituyendo el email:
   ```sql
   update public.profiles set app_role = 'admin' where email = 'tu@email.com';
   ```
3. Ya puedes entrar en la app con ese email/contraseña y dar de alta al resto de la banda desde la sección "Músicos".

## 3. Desarrollo local

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

## 4. Desplegar

Cualquier hosting de Next.js sirve (Vercel es el más directo): importa el repo, añade las mismas tres variables de entorno en la configuración del proyecto, y despliega.

## Estructura

- `src/app/(app)` — páginas protegidas (requieren login): Resumen, Calendario, Mensajes, Setlist, Músicos.
- `src/app/login` — login.
- `src/app/api/admin/users` — alta/baja de músicos (usa la service role key, solo accesible si el que llama es Admin).
- `src/components` — UI y vistas por sección.
- `src/lib/supabase` — clientes de Supabase (browser, server, admin).
- `supabase/schema.sql` — esquema completo de la base de datos y políticas de seguridad.
