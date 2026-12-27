-- sfuei: tabelle della bacheca condivisa (Supabase / Postgres)
-- Tutti possono leggere. Scrive solo chi è entrato (accesso anonimo: ogni telefono ha la sua identità).
-- Le foto (sui pin e nel profilo) le carica solo chi è entrato con Google.
-- Ognuno modifica o cancella solo le proprie cose.
-- Si può eseguire più volte senza danni: non cancella mai dati.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 1 and 24),
  created_at timestamptz not null default now()
);
-- Foto profilo: solo il percorso del file nel deposito "pin-foto", sempre nella cartella della persona
alter table profiles add column if not exists photo text
  check (photo is null or photo ~ ('^' || id::text || '/[0-9a-f-]{36}[.]jpg$'));

-- Pin delle persone: eventi, ritrovi e posti a tempo
create table if not exists pins (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references profiles on delete cascade,
  kind text not null check (kind in ('musica','cultura','feste','cibo','sport','incontri','poi')),
  title text not null check (char_length(title) between 1 and 80),
  descr text check (char_length(descr) <= 500),
  place text check (char_length(place) <= 80),
  tag text check (char_length(tag) <= 24),
  address text check (char_length(address) <= 120),
  lat double precision not null check (lat between 45.5 and 46.7),
  lon double precision not null check (lon between 12.3 and 14.0),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at and ends_at <= starts_at + interval '7 days'),
  created_at timestamptz not null default now()
);
create index if not exists pins_time on pins (ends_at);
-- Foto del pin: solo il percorso del file nel deposito "pin-foto", sempre nella cartella di chi ha attaccato il pin
alter table pins add column if not exists photo text
  check (photo is null or photo ~ ('^' || author::text || '/[0-9a-f-]{36}[.]jpg$'));

-- "Ci vado": target è l'id di un evento (es. 'r12') o di un pin (uuid in testo)
create table if not exists goings (
  target text not null check (char_length(target) <= 80),
  who uuid not null default auth.uid() references profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (target, who)
);

-- Bacheca: i messaggi attaccati a un evento o a un pin
create table if not exists notes (
  id uuid primary key default gen_random_uuid(),
  target text not null check (char_length(target) <= 80),
  author uuid not null default auth.uid() references profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 280),
  created_at timestamptz not null default now()
);
create index if not exists notes_target on notes (target, created_at);

-- "C'è ancora?": conferme sui pin delle persone
create table if not exists stills (
  pin uuid not null references pins on delete cascade,
  who uuid not null default auth.uid() references profiles on delete cascade,
  yes boolean not null,
  created_at timestamptz not null default now(),
  primary key (pin, who)
);

-- Note sulla mappa: puntini che restano finché la gente li trova utili
create table if not exists marks (
  id uuid primary key default gen_random_uuid(),
  author uuid not null default auth.uid() references profiles on delete cascade,
  body text not null check (char_length(body) between 3 and 140),
  lat double precision not null check (lat between 45.5 and 46.7),
  lon double precision not null check (lon between 12.3 and 14.0),
  created_at timestamptz not null default now()
);
-- Voto su una nota: 1 = utile, -1 = inutile, uno per persona
create table if not exists mark_votes (
  mark uuid not null references marks on delete cascade,
  who uuid not null default auth.uid() references profiles on delete cascade,
  v smallint not null check (v in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (mark, who)
);

-- Voto a un posto fisso: 1 = vale la visita, -1 = si può saltare. place è l'id del posto (es. 'p-rigolato').
create table if not exists place_votes (
  place text not null check (char_length(place) <= 80),
  who uuid not null default auth.uid() references auth.users on delete cascade,
  v smallint not null check (v in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (place, who)
);

-- Segnalazioni di errori ("Segnala"): si possono solo mandare, le legge chi gestisce il progetto
create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  target text not null check (char_length(target) <= 80),
  who uuid not null default auth.uid() references auth.users on delete cascade,
  body text check (char_length(body) <= 500),
  created_at timestamptz not null default now()
);

-- Freno agli abusi: un tetto di inserimenti al giorno per persona
create or replace function sf_limit() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  execute format('select count(*) from %I where %I = $1 and created_at > now() - interval ''1 day''', tg_table_name, tg_argv[0])
    into n using auth.uid();
  if n >= tg_argv[1]::int then
    raise exception 'Per oggi basta così: riprova domani.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create or replace trigger pins_limit before insert on pins for each row execute function sf_limit('author', '20');
create or replace trigger notes_limit before insert on notes for each row execute function sf_limit('author', '200');
create or replace trigger marks_limit before insert on marks for each row execute function sf_limit('author', '30');
create or replace trigger goings_limit before insert on goings for each row execute function sf_limit('who', '300');
create or replace trigger reports_limit before insert on reports for each row execute function sf_limit('who', '30');

-- Chi è entrato con Google (o comunque non è più un ospite anonimo). Guarda l'utente vero e non il gettone
-- che il telefono ha in tasca, così vale subito dopo l'accesso. Sta in uno schema che l'app non può chiamare da fuori.
create schema if not exists private;
create or replace function private.sf_named() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select not u.is_anonymous from auth.users u where u.id = (select auth.uid())), false)
$$;
revoke all on function private.sf_named() from public;
grant usage on schema private to authenticated;
grant execute on function private.sf_named() to authenticated;

-- Permessi: dal 2026 Supabase non espone più da solo le tabelle nuove, vanno dati a mano.
grant usage on schema public to anon, authenticated;
grant select on profiles, pins, goings, notes, stills, marks, mark_votes, place_votes to anon, authenticated;
grant insert, update on profiles to authenticated;
grant insert, update, delete on pins, stills, mark_votes, place_votes to authenticated;
grant insert, delete on goings, notes, marks to authenticated;
grant insert on reports to authenticated;

alter table profiles enable row level security;
alter table pins enable row level security;
alter table goings enable row level security;
alter table notes enable row level security;
alter table stills enable row level security;
alter table marks enable row level security;
alter table mark_votes enable row level security;
alter table place_votes enable row level security;
alter table reports enable row level security;

-- Regole: chi può fare cosa, riga per riga.
-- (tabella, nome della regola, azione, chi, quali righe può vedere o toccare, quali righe può scrivere)
do $$
declare r record;
begin
  for r in select * from (values
    ('profiles', 'leggi profili', 'select', null, 'true', null),
    ('profiles', 'crea il tuo profilo', 'insert', 'authenticated', null, 'id = auth.uid() and (photo is null or private.sf_named())'),
    ('profiles', 'cambia il tuo profilo', 'update', 'authenticated', 'id = auth.uid()', 'id = auth.uid() and (photo is null or private.sf_named())'),
    ('pins', 'leggi pin', 'select', null, 'true', null),
    ('pins', 'attacca pin', 'insert', 'authenticated', null, 'author = auth.uid() and (photo is null or private.sf_named())'),
    ('pins', 'cambia i tuoi pin', 'update', 'authenticated', 'author = auth.uid()', 'author = auth.uid() and (photo is null or private.sf_named())'),
    ('pins', 'stacca i tuoi pin', 'delete', 'authenticated', 'author = auth.uid()', null),
    ('goings', 'leggi ci vado', 'select', null, 'true', null),
    ('goings', 'ci vado', 'insert', 'authenticated', null, 'who = auth.uid()'),
    ('goings', 'non ci vado più', 'delete', 'authenticated', 'who = auth.uid()', null),
    ('notes', 'leggi bacheca', 'select', null, 'true', null),
    ('notes', 'scrivi in bacheca', 'insert', 'authenticated', null, 'author = auth.uid()'),
    ('notes', 'togli il tuo messaggio', 'delete', 'authenticated', 'author = auth.uid()', null),
    ('stills', 'leggi conferme', 'select', null, 'true', null),
    ('stills', 'conferma', 'insert', 'authenticated', null, 'who = auth.uid()'),
    ('stills', 'cambia conferma', 'update', 'authenticated', 'who = auth.uid()', 'who = auth.uid()'),
    ('stills', 'togli conferma', 'delete', 'authenticated', 'who = auth.uid()', null),
    ('marks', 'leggi note', 'select', null, 'true', null),
    ('marks', 'lascia nota', 'insert', 'authenticated', null, 'author = auth.uid()'),
    ('marks', 'stacca la tua nota', 'delete', 'authenticated', 'author = auth.uid()', null),
    ('mark_votes', 'leggi voti', 'select', null, 'true', null),
    ('mark_votes', 'vota', 'insert', 'authenticated', null, 'who = auth.uid()'),
    ('mark_votes', 'cambia voto', 'update', 'authenticated', 'who = auth.uid()', 'who = auth.uid()'),
    ('mark_votes', 'togli voto', 'delete', 'authenticated', 'who = auth.uid()', null),
    ('place_votes', 'leggi voti ai posti', 'select', null, 'true', null),
    ('place_votes', 'vota un posto', 'insert', 'authenticated', null, 'who = auth.uid()'),
    ('place_votes', 'cambia voto al posto', 'update', 'authenticated', 'who = auth.uid()', 'who = auth.uid()'),
    ('place_votes', 'togli voto al posto', 'delete', 'authenticated', 'who = auth.uid()', null),
    ('reports', 'segnala', 'insert', 'authenticated', null, 'who = auth.uid()')
  ) as t(tbl, name, cmd, who, rows_ok, new_ok) loop
    if exists (select 1 from pg_policies where schemaname = 'public' and tablename = r.tbl and policyname = r.name) then
      execute format('alter policy %I on public.%I to %s', r.name, r.tbl, coalesce(r.who, 'public'))
        || coalesce(' using (' || r.rows_ok || ')', '') || coalesce(' with check (' || r.new_ok || ')', '');
    else
      execute format('create policy %I on public.%I for %s to %s', r.name, r.tbl, r.cmd, coalesce(r.who, 'public'))
        || coalesce(' using (' || r.rows_ok || ')', '') || coalesce(' with check (' || r.new_ok || ')', '');
    end if;
  end loop;
end $$;

-- Deposito delle foto (pin e profilo): pubblico in lettura, solo JPEG fino a 512 KB.
-- Carica solo chi è entrato con Google, e ognuno carica e toglie solo dentro la propria cartella
-- (il nome della cartella è la sua identità).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pin-foto', 'pin-foto', true, 524288, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

do $$
declare r record;
begin
  for r in select * from (values
    ('sfuei: carica la tua foto', 'insert', null, $q$bucket_id = 'pin-foto' and (storage.foldername(name))[1] = auth.uid()::text and private.sf_named()$q$),
    ('sfuei: vedi le tue foto', 'select', $q$bucket_id = 'pin-foto' and (storage.foldername(name))[1] = auth.uid()::text$q$, null),
    ('sfuei: togli la tua foto', 'delete', $q$bucket_id = 'pin-foto' and (storage.foldername(name))[1] = auth.uid()::text$q$, null)
  ) as t(name, cmd, rows_ok, new_ok) loop
    if exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = r.name) then
      execute format('alter policy %I on storage.objects to authenticated', r.name)
        || coalesce(' using (' || r.rows_ok || ')', '') || coalesce(' with check (' || r.new_ok || ')', '');
    else
      execute format('create policy %I on storage.objects for %s to authenticated', r.name, r.cmd)
        || coalesce(' using (' || r.rows_ok || ')', '') || coalesce(' with check (' || r.new_ok || ')', '');
    end if;
  end loop;
end $$;

-- Fa rileggere subito le tabelle al servizio che risponde all'app
notify pgrst, 'reload schema';
