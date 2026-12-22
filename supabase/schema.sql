-- sfuei: tabelle della bacheca condivisa (Supabase / Postgres)
-- Tutti possono leggere. Scrive solo chi è entrato (accesso anonimo: ogni telefono ha la sua identità).
-- Ognuno modifica o cancella solo le proprie cose.
-- Si può eseguire più volte senza danni: non cancella mai dati.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 1 and 24),
  created_at timestamptz not null default now()
);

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

drop trigger if exists pins_limit on pins;
create trigger pins_limit before insert on pins for each row execute function sf_limit('author', '20');
drop trigger if exists notes_limit on notes;
create trigger notes_limit before insert on notes for each row execute function sf_limit('author', '200');
drop trigger if exists marks_limit on marks;
create trigger marks_limit before insert on marks for each row execute function sf_limit('author', '30');
drop trigger if exists goings_limit on goings;
create trigger goings_limit before insert on goings for each row execute function sf_limit('who', '300');
drop trigger if exists reports_limit on reports;
create trigger reports_limit before insert on reports for each row execute function sf_limit('who', '30');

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

drop policy if exists "leggi profili" on profiles;
create policy "leggi profili" on profiles for select using (true);
drop policy if exists "crea il tuo profilo" on profiles;
create policy "crea il tuo profilo" on profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists "cambia il tuo profilo" on profiles;
create policy "cambia il tuo profilo" on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "leggi pin" on pins;
create policy "leggi pin" on pins for select using (true);
drop policy if exists "attacca pin" on pins;
create policy "attacca pin" on pins for insert to authenticated with check (author = auth.uid());
drop policy if exists "cambia i tuoi pin" on pins;
create policy "cambia i tuoi pin" on pins for update to authenticated using (author = auth.uid()) with check (author = auth.uid());
drop policy if exists "stacca i tuoi pin" on pins;
create policy "stacca i tuoi pin" on pins for delete to authenticated using (author = auth.uid());

drop policy if exists "leggi ci vado" on goings;
create policy "leggi ci vado" on goings for select using (true);
drop policy if exists "ci vado" on goings;
create policy "ci vado" on goings for insert to authenticated with check (who = auth.uid());
drop policy if exists "non ci vado più" on goings;
create policy "non ci vado più" on goings for delete to authenticated using (who = auth.uid());

drop policy if exists "leggi bacheca" on notes;
create policy "leggi bacheca" on notes for select using (true);
drop policy if exists "scrivi in bacheca" on notes;
create policy "scrivi in bacheca" on notes for insert to authenticated with check (author = auth.uid());
drop policy if exists "togli il tuo messaggio" on notes;
create policy "togli il tuo messaggio" on notes for delete to authenticated using (author = auth.uid());

drop policy if exists "leggi conferme" on stills;
create policy "leggi conferme" on stills for select using (true);
drop policy if exists "conferma" on stills;
create policy "conferma" on stills for insert to authenticated with check (who = auth.uid());
drop policy if exists "cambia conferma" on stills;
create policy "cambia conferma" on stills for update to authenticated using (who = auth.uid()) with check (who = auth.uid());
drop policy if exists "togli conferma" on stills;
create policy "togli conferma" on stills for delete to authenticated using (who = auth.uid());

drop policy if exists "leggi note" on marks;
create policy "leggi note" on marks for select using (true);
drop policy if exists "lascia nota" on marks;
create policy "lascia nota" on marks for insert to authenticated with check (author = auth.uid());
drop policy if exists "stacca la tua nota" on marks;
create policy "stacca la tua nota" on marks for delete to authenticated using (author = auth.uid());

drop policy if exists "leggi voti" on mark_votes;
create policy "leggi voti" on mark_votes for select using (true);
drop policy if exists "vota" on mark_votes;
create policy "vota" on mark_votes for insert to authenticated with check (who = auth.uid());
drop policy if exists "cambia voto" on mark_votes;
create policy "cambia voto" on mark_votes for update to authenticated using (who = auth.uid()) with check (who = auth.uid());
drop policy if exists "togli voto" on mark_votes;
create policy "togli voto" on mark_votes for delete to authenticated using (who = auth.uid());

drop policy if exists "leggi voti ai posti" on place_votes;
create policy "leggi voti ai posti" on place_votes for select using (true);
drop policy if exists "vota un posto" on place_votes;
create policy "vota un posto" on place_votes for insert to authenticated with check (who = auth.uid());
drop policy if exists "cambia voto al posto" on place_votes;
create policy "cambia voto al posto" on place_votes for update to authenticated using (who = auth.uid()) with check (who = auth.uid());
drop policy if exists "togli voto al posto" on place_votes;
create policy "togli voto al posto" on place_votes for delete to authenticated using (who = auth.uid());

drop policy if exists "segnala" on reports;
create policy "segnala" on reports for insert to authenticated with check (who = auth.uid());

-- Fa rileggere subito le tabelle al servizio che risponde all'app
notify pgrst, 'reload schema';
