-- Betty Blues Band — esquema de base de datos para Supabase.
-- Pega este archivo completo en el SQL Editor de tu proyecto Supabase y ejecútalo una vez.

-- ======================================================================
-- Tipos
-- ======================================================================
create type public.app_role as enum ('admin', 'member');
create type public.instrument as enum ('voz', 'guitarra', 'bajo', 'bateria', 'teclados');
create type public.event_type as enum ('ensayo', 'concierto', 'otro');
create type public.rsvp_status as enum ('pendiente', 'confirmado', 'rechazado');

-- ======================================================================
-- Tablas
-- ======================================================================

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  app_role public.app_role not null default 'member',
  instrument public.instrument not null default 'voz',
  phone text,
  email text not null,
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  type public.event_type not null,
  title text not null,
  date date not null,
  time time,
  location text,
  notes text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.event_attendees (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.rsvp_status not null default 'pendiente',
  primary key (event_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.setlist_songs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text,
  link text,
  position int not null default 0,
  added_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.proposals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text,
  link text,
  proposed_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.proposal_votes (
  proposal_id uuid not null references public.proposals (id) on delete cascade,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (proposal_id, voter_id)
);

-- ======================================================================
-- Helpers
-- ======================================================================

-- SECURITY DEFINER para evitar recursión al comprobar el rol dentro de las
-- políticas RLS de la propia tabla profiles.
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles where id = uid and app_role = 'admin'
  );
$$;

-- Crea el perfil automáticamente cuando se crea un usuario de auth
-- (usado por la ruta de administración al dar de alta a un músico).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, app_role, instrument, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    new.email,
    coalesce((new.raw_user_meta_data ->> 'app_role')::public.app_role, 'member'),
    coalesce((new.raw_user_meta_data ->> 'instrument')::public.instrument, 'voz'),
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Límite de 5 propuestas vivas por músico en "Upcoming Hits".
create or replace function public.check_proposal_limit()
returns trigger
language plpgsql
as $$
begin
  if (select count(*) from public.proposals where proposed_by = new.proposed_by) >= 5 then
    raise exception 'Ya tienes 5 propuestas activas. Elimina una para proponer otra.';
  end if;
  return new;
end;
$$;

create trigger trg_proposal_limit
  before insert on public.proposals
  for each row execute function public.check_proposal_limit();

-- Límite de 3 votos por proponente (no 3 en total) y prohibición de
-- autovotarse: cada músico puede votar hasta 3 temas de CADA compañero que
-- haya propuesto canciones, no solo 3 votos en conjunto.
create or replace function public.check_vote_limit()
returns trigger
language plpgsql
as $$
declare
  proposer uuid;
begin
  select proposed_by into proposer from public.proposals where id = new.proposal_id;

  if proposer = new.voter_id then
    raise exception 'No puedes votar tu propia propuesta.';
  end if;

  if (
    select count(*)
    from public.proposal_votes pv
    join public.proposals p on p.id = pv.proposal_id
    where pv.voter_id = new.voter_id and p.proposed_by = proposer
  ) >= 3 then
    raise exception 'Ya has usado tus 3 votos para este compañero. Quita uno para votar otra de sus candidatas.';
  end if;

  return new;
end;
$$;

create trigger trg_vote_limit
  before insert on public.proposal_votes
  for each row execute function public.check_vote_limit();

-- ======================================================================
-- RLS
-- ======================================================================

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_attendees enable row level security;
alter table public.messages enable row level security;
alter table public.setlist_songs enable row level security;
alter table public.proposals enable row level security;
alter table public.proposal_votes enable row level security;

-- profiles: cualquier miembro autenticado puede ver la plantilla; solo el
-- propio Admin (vía API con service role) gestiona altas/bajas. Cada músico
-- puede editar sus propios datos de contacto.
create policy "profiles_select_all" on public.profiles
  for select to authenticated using (true);

create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()));

create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated using (public.is_admin(auth.uid()));

-- events
create policy "events_select_all" on public.events
  for select to authenticated using (true);

create policy "events_insert_any_member" on public.events
  for insert to authenticated with check (created_by = auth.uid());

create policy "events_update_owner_or_admin" on public.events
  for update to authenticated
  using (created_by = auth.uid() or public.is_admin(auth.uid()));

create policy "events_delete_owner_or_admin" on public.events
  for delete to authenticated
  using (created_by = auth.uid() or public.is_admin(auth.uid()));

-- event_attendees
create policy "attendees_select_all" on public.event_attendees
  for select to authenticated using (true);

create policy "attendees_insert_self_or_owner" on public.event_attendees
  for insert to authenticated
  with check (
    user_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.created_by = auth.uid())
    or public.is_admin(auth.uid())
  );

create policy "attendees_update_self_or_owner" on public.event_attendees
  for update to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.events e where e.id = event_id and e.created_by = auth.uid())
    or public.is_admin(auth.uid())
  );

create policy "attendees_delete_owner_or_admin" on public.event_attendees
  for delete to authenticated
  using (
    exists (select 1 from public.events e where e.id = event_id and e.created_by = auth.uid())
    or public.is_admin(auth.uid())
  );

-- messages: muro interno, de solo lectura compartida y escritura propia.
create policy "messages_select_all" on public.messages
  for select to authenticated using (true);

create policy "messages_insert_self" on public.messages
  for insert to authenticated with check (author_id = auth.uid());

create policy "messages_delete_self_or_admin" on public.messages
  for delete to authenticated
  using (author_id = auth.uid() or public.is_admin(auth.uid()));

-- setlist_songs: el setlist oficial lo mantiene la administración.
create policy "setlist_select_all" on public.setlist_songs
  for select to authenticated using (true);

create policy "setlist_write_admin" on public.setlist_songs
  for all to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- proposals ("Upcoming Hits")
create policy "proposals_select_all" on public.proposals
  for select to authenticated using (true);

create policy "proposals_insert_self" on public.proposals
  for insert to authenticated with check (proposed_by = auth.uid());

create policy "proposals_delete_self_or_admin" on public.proposals
  for delete to authenticated
  using (proposed_by = auth.uid() or public.is_admin(auth.uid()));

-- proposal_votes
create policy "votes_select_all" on public.proposal_votes
  for select to authenticated using (true);

create policy "votes_insert_self" on public.proposal_votes
  for insert to authenticated with check (voter_id = auth.uid());

create policy "votes_delete_self" on public.proposal_votes
  for delete to authenticated using (voter_id = auth.uid());

-- ======================================================================
-- Grants
-- ======================================================================
-- Creating tables with plain `create table` does NOT grant the PostgREST
-- roles any access — RLS policies above only apply once these base grants
-- exist, otherwise every query fails with "permission denied for table ...".

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.events,
  public.event_attendees,
  public.messages,
  public.setlist_songs,
  public.proposals,
  public.proposal_votes
to authenticated;

-- ======================================================================
-- Notificaciones push (Web Push)
-- ======================================================================

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "push_subs_select_own" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

create policy "push_subs_insert_own" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());

create policy "push_subs_update_own" on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "push_subs_delete_own" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- ======================================================================
-- Reacciones a mensajes
-- ======================================================================

create table public.message_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

alter table public.message_reactions enable row level security;

create policy "reactions_select_all" on public.message_reactions
  for select to authenticated using (true);

create policy "reactions_insert_own" on public.message_reactions
  for insert to authenticated with check (user_id = auth.uid());

create policy "reactions_delete_own" on public.message_reactions
  for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.message_reactions to authenticated;

-- ======================================================================
-- Realtime
-- ======================================================================
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.proposals;
alter publication supabase_realtime add table public.proposal_votes;
alter publication supabase_realtime add table public.event_attendees;
alter publication supabase_realtime add table public.message_reactions;
