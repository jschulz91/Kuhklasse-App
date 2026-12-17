-- Schornstein-Post: Rangliste für den Adventskalender (kuhklasse.de/schornstein/)
--
-- Im Supabase-Dashboard unter „SQL Editor“ einfügen und ausführen.
-- Die Datei kann mehrfach ausgeführt werden; vorhandene Daten bleiben erhalten.
--
-- Sicherheit: Die Webseite kommt nicht direkt an die Tabellen (Row Level Security ohne Regeln).
-- Sie darf nur die Funktionen unten aufrufen. Die prüfen, ob Spieler, Tag und Punkte passen.
--
-- Wertung: Gezählt wird nur am Tag selbst (deutsche Zeit), der Bestwert je Spieler und Tag.
-- Gesamt: Platzpunkte 10-8-6-5-4-3-2-1 je Tag, der schlechteste Tag wird gestrichen.
-- Wird nach einer Gruppe gefiltert, werden die Plätze innerhalb dieser Gruppe berechnet.
--
-- Pflege im Dashboard (SQL Editor oder Table Editor → advent_spieler):
--   Spieler ausblenden (bleibt gespeichert, erscheint aber in keiner Rangliste mehr):
--     update advent_spieler set versteckt = true where name = 'Name';
--   Namen korrigieren:
--     update advent_spieler set name = 'Neuer Name' where name = 'Alter Name';
--   Spieler ganz löschen (mit allen Ergebnissen):
--     delete from advent_spieler where name = 'Name';

create extension if not exists pgcrypto with schema extensions;

-- ---------- Tabellen ----------

create table if not exists advent_einstellungen (
  id int primary key default 1 check (id = 1),
  jahr int not null default 2026,
  -- Testbetrieb: Ergebnisse werden für jeden Tag angenommen. Vor dem Start abschalten (siehe unten).
  testbetrieb boolean not null default true
);
insert into advent_einstellungen (id) values (1) on conflict do nothing;

create table if not exists advent_spieler (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 20),
  gruppe text not null check (gruppe in ('adventskalender', 'kuhklasse', 'gast')),
  nummer int check (nummer between 1 and 24), -- nur in der Gruppe Adventskalender
  erstellt timestamptz not null default now(),
  check (nummer is null or gruppe = 'adventskalender')
);
-- Ausgeblendete Spieler erscheinen in keiner Rangliste (für unpassende Namen)
alter table advent_spieler add column if not exists versteckt boolean not null default false;
create unique index if not exists advent_spieler_name on advent_spieler (gruppe, lower(name));
create unique index if not exists advent_spieler_nummer on advent_spieler (nummer) where nummer is not null;

-- Geräteschlüssel: Jedes Gerät hat einen geheimen Zufallsschlüssel, gespeichert wird nur der Hash.
-- Ein Spieler kann mehrere Geräte haben.
create table if not exists advent_schluessel (
  hash text primary key,
  spieler_id uuid not null references advent_spieler (id) on delete cascade,
  erstellt timestamptz not null default now()
);

create table if not exists advent_ergebnisse (
  id bigint generated always as identity primary key,
  spieler_id uuid not null references advent_spieler (id) on delete cascade,
  tag int not null check (tag between 16 and 24),
  punkte int not null check (punkte >= 0),
  treffer int not null,
  wuerfe int not null,
  dauer numeric not null, -- Sekunden
  erstellt timestamptz not null default now()
);
create index if not exists advent_ergebnisse_tag on advent_ergebnisse (tag, spieler_id, punkte desc);
create index if not exists advent_ergebnisse_spieler on advent_ergebnisse (spieler_id, erstellt desc);

-- Kurzer Code, um auf einem weiteren Gerät mit demselben Namen zu spielen (15 Minuten gültig)
create table if not exists advent_codes (
  code text primary key,
  spieler_id uuid not null references advent_spieler (id) on delete cascade,
  gueltig_bis timestamptz not null
);

alter table advent_einstellungen enable row level security;
alter table advent_spieler enable row level security;
alter table advent_schluessel enable row level security;
alter table advent_ergebnisse enable row level security;
alter table advent_codes enable row level security;
revoke all on advent_einstellungen, advent_spieler, advent_schluessel, advent_ergebnisse, advent_codes
  from anon, authenticated;

-- ---------- Hilfsfunktionen (nicht von außen aufrufbar) ----------

create or replace function advent_hash(p_text text) returns text
language sql immutable set search_path = public as $$
  select encode(extensions.digest(p_text, 'sha256'), 'hex');
$$;

-- Heutiger Adventstag in deutscher Zeit (16–24) oder null
create or replace function advent_heute() returns int
language sql stable set search_path = public as $$
  select case
    when extract(year from jetzt) = e.jahr and extract(month from jetzt) = 12
      and extract(day from jetzt) between 16 and 24
    then extract(day from jetzt)::int
  end
  from (select now() at time zone 'Europe/Berlin' as jetzt) z, advent_einstellungen e;
$$;

-- Bis zu welchem Adventstag Ergebnisse noch zählen: heute (16.–24.), am 25.12. noch der 24.,
-- sonst null. Verpasste Tage lassen sich so bis einschließlich 25.12. nachspielen und werten.
create or replace function advent_wertbar_bis() returns int
language sql stable set search_path = public as $$
  select case
    when extract(year from jetzt) = e.jahr and extract(month from jetzt) = 12
      and extract(day from jetzt) between 16 and 25
    then least(extract(day from jetzt)::int, 24)
  end
  from (select now() at time zone 'Europe/Berlin' as jetzt) z, advent_einstellungen e;
$$;

create or replace function advent_spieler_von(p_schluessel text) returns advent_spieler
language plpgsql stable set search_path = public as $$
declare
  s advent_spieler;
begin
  select sp.* into s
  from advent_schluessel k join advent_spieler sp on sp.id = k.spieler_id
  where k.hash = advent_hash(p_schluessel);
  if s.id is null then
    raise exception 'unbekannt';
  end if;
  return s;
end;
$$;

-- Unpassende Namen erkennen. Der Name wird vorher vereinheitlicht: klein, ä → ae usw.,
-- Ziffern als Buchstaben (4 → a, 3 → e, 1 → i, 0 → o …), doppelte Buchstaben einfach.
-- „teilwoerter“ sind eindeutig und werden auch mitten im Namen gefunden („A r s c h l o c h“, „4rschl0ch“).
-- „ganzwoerter“ zählen nur als ganzes Wort – so bleiben z. B. „Barsch“ oder „Ignazio“ erlaubt.
create or replace function advent_name_erlaubt(p_name text) returns boolean
language plpgsql immutable set search_path = public as $$
declare
  teilwoerter text[] := array[
    'arschloch', 'fotze', 'fick', 'wichser', 'hurensohn', 'nutte', 'schlampe', 'missgeburt',
    'spast', 'behindert', 'scheiss', 'kanake', 'neger', 'nigger', 'nigga', 'schwuchtel',
    'hitler', 'siegheil', 'vergewalt', 'paedo', 'penis', 'vagina', 'pimmel', 'porno',
    'fuck', 'bitch', 'cunt', 'whore', 'faggot', 'motherf'];
  ganzwoerter text[] := array[
    'arsch', 'hure', 'titte', 'titten', 'kacke', 'pisse', 'muschi', 'schwanz', 'mongo', 'opfer',
    'nazi', 'nazis', 'sex', 'porn', 'shit', 'slut', 'dildo', 'kz', 'nsdap'];
  v text;
  v_kompakt text;
  v_wort text;
  w text;
begin
  v := lower(coalesce(p_name, ''));
  v := replace(replace(replace(replace(v, 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss');
  v := translate(v, '4310@$57!|', 'aeioasstii');
  v := regexp_replace(v, '(.)\1+', '\1', 'g'); -- „fiiick“ → „fick“
  v_kompakt := regexp_replace(v, '[^a-z]', '', 'g');

  foreach w in array teilwoerter loop
    if position(regexp_replace(w, '(.)\1+', '\1', 'g') in v_kompakt) > 0 then
      return false;
    end if;
  end loop;
  foreach w in array ganzwoerter loop
    w := regexp_replace(w, '(.)\1+', '\1', 'g');
    if v_kompakt = w then
      return false;
    end if;
    foreach v_wort in array regexp_split_to_array(v, '[^a-z]+') loop
      if v_wort = w then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$$;

create or replace function advent_profil(s advent_spieler) returns json
language sql immutable as $$
  select json_build_object('name', s.name, 'gruppe', s.gruppe, 'nummer', s.nummer);
$$;

-- ---------- Funktionen für die Webseite ----------

-- Anmelden. Gibt das Profil zurück. Der Name lässt sich danach nicht mehr ändern:
-- Ist das Gerät schon angemeldet, kommt einfach das bestehende Profil zurück.
-- Fehler: name_ungueltig, name_unpassend, gruppe_ungueltig, nummer_ungueltig, name_vergeben, nummer_vergeben,
--         schluessel_ungueltig
create or replace function advent_anmelden(p_schluessel text, p_name text, p_gruppe text, p_nummer int default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_spieler_id uuid;
  s advent_spieler;
begin
  if p_schluessel is null or char_length(p_schluessel) < 32 then
    raise exception 'schluessel_ungueltig';
  end if;
  -- 2 bis 20 Zeichen, davon mindestens 2 Buchstaben (keine Namen nur aus Zeichen oder Emojis)
  if char_length(v_name) not between 2 and 20 or v_name ~ '[[:cntrl:]<>]'
     or char_length(regexp_replace(v_name, '[^A-Za-zÀ-ÖØ-öø-ÿẞ]', '', 'g')) < 2 then
    raise exception 'name_ungueltig';
  end if;
  if p_gruppe is null or p_gruppe not in ('adventskalender', 'kuhklasse', 'gast') then
    raise exception 'gruppe_ungueltig';
  end if;
  if p_nummer is not null and (p_gruppe <> 'adventskalender' or p_nummer not between 1 and 24) then
    raise exception 'nummer_ungueltig';
  end if;

  select spieler_id into v_spieler_id from advent_schluessel where hash = advent_hash(p_schluessel);
  if v_spieler_id is not null then
    select * into s from advent_spieler where id = v_spieler_id;
    return advent_profil(s);
  end if;

  if not advent_name_erlaubt(v_name) then
    raise exception 'name_unpassend';
  end if;

  if exists (select 1 from advent_spieler
             where gruppe = p_gruppe and lower(name) = lower(v_name)) then
    raise exception 'name_vergeben';
  end if;
  if p_nummer is not null and exists (select 1 from advent_spieler where nummer = p_nummer) then
    raise exception 'nummer_vergeben';
  end if;

  insert into advent_spieler (name, gruppe, nummer) values (v_name, p_gruppe, p_nummer)
    returning * into s;
  insert into advent_schluessel (hash, spieler_id) values (advent_hash(p_schluessel), s.id);
  return advent_profil(s);
end;
$$;

-- Profil zu einem Geräteschlüssel (Fehler: unbekannt)
create or replace function advent_ich(p_schluessel text) returns json
language plpgsql security definer set search_path = public as $$
begin
  return advent_profil(advent_spieler_von(p_schluessel));
end;
$$;

-- Ergebnis einer Runde eintragen. Gibt Platz und Bestwert des Tages zurück (über alle Gruppen).
-- Fehler: unbekannt, tag_ungueltig, unplausibel, zu_schnell
-- Höchste mögliche Punktzahl für eine Anzahl Treffer an einem Tag (siehe schornstein/spiel.js):
-- Der k-te Treffer einer Serie zählt höchstens 2 (Volltreffer) × Faktor, der Faktor steigt alle
-- 5 Treffer um eins bis höchstens 5. Goldsterne (×3) gibt es nur am 17. und 24.
-- Ändern sich im Spiel Faktor, Volltreffer- oder Gold-Regeln, muss diese Funktion mit.
create or replace function advent_hoechstpunkte(p_tag int, p_treffer int) returns int
language sql immutable set search_path = public as $$
  select (coalesce(sum(2 * least(1 + k / 5, 5)), 0)
          * case when p_tag in (17, 24) then 3 else 1 end)::int
  from generate_series(1, greatest(p_treffer, 0)) as k;
$$;

create or replace function advent_ergebnis_eintragen(
  p_schluessel text, p_tag int, p_punkte int, p_treffer int, p_wuerfe int, p_dauer numeric
) returns json
language plpgsql security definer set search_path = public as $$
declare
  s advent_spieler := advent_spieler_von(p_schluessel);
  v_test boolean;
  v_best int;
  v_naechster int;
  v_platz int;
  v_von int;
begin
  select testbetrieb into v_test from advent_einstellungen;
  if p_tag is null or p_tag not between 16 and 24
     or (not v_test and (advent_wertbar_bis() is null or p_tag > advent_wertbar_bis())) then
    raise exception 'tag_ungueltig';
  end if;

  -- Prüfung, ob die Zahlen zusammenpassen können:
  -- Punkte höchstens so viele, wie die Treffer nach den Spielregeln hergeben (advent_hoechstpunkte),
  -- höchstens ein Wurf alle 0,28 Sekunden,
  -- höchstens 3,5 Häuser je Sekunde (schmalstes Haus plus Lücke 17 Einheiten, Höchsttempo 58).
  if p_punkte is null or p_treffer is null or p_wuerfe is null or p_dauer is null
     or p_punkte < 0 or p_treffer < 0 or p_treffer > p_wuerfe
     or p_dauer < 1 or p_dauer > 3600
     or p_wuerfe > p_dauer / 0.28 + 2
     or p_treffer > p_dauer * 3.5 + 3
     or p_punkte > advent_hoechstpunkte(p_tag, p_treffer) then
    raise exception 'unplausibel';
  end if;

  if exists (select 1 from advent_ergebnisse
             where spieler_id = s.id and erstellt > now() - interval '5 seconds') then
    raise exception 'zu_schnell';
  end if;

  insert into advent_ergebnisse (spieler_id, tag, punkte, treffer, wuerfe, dauer)
    values (s.id, p_tag, p_punkte, p_treffer, p_wuerfe, p_dauer);

  select max(punkte) into v_best from advent_ergebnisse where spieler_id = s.id and tag = p_tag;

  -- Platz, Teilnehmer und der nächstbessere Bestwert (für „Noch … Punkte bis Platz …“)
  select count(*) filter (where b.p > v_best) + 1, count(*), min(b.p) filter (where b.p > v_best)
    into v_platz, v_von, v_naechster
  from (
    select max(e.punkte) as p from advent_ergebnisse e join advent_spieler sp on sp.id = e.spieler_id
    where e.tag = p_tag and not sp.versteckt group by e.spieler_id
  ) b;

  return json_build_object(
    'bestwert', v_best,
    'platz', v_platz,
    'von', v_von,
    'naechster_punkte', v_naechster,
    'naechster_platz', case when v_naechster is null then null else (
      select count(*) + 1 from (
        select max(e.punkte) as p from advent_ergebnisse e join advent_spieler sp on sp.id = e.spieler_id
        where e.tag = p_tag and not sp.versteckt group by e.spieler_id
      ) b where b.p > v_naechster) end
  );
end;
$$;

-- Tageswertung, optional nur eine Gruppe
create or replace function advent_rangliste_tag(p_tag int, p_gruppe text default null)
returns table (platz int, name text, gruppe text, nummer int, punkte int)
language sql stable security definer set search_path = public as $$
  with beste as (
    select e.spieler_id, max(e.punkte) as punkte
    from advent_ergebnisse e join advent_spieler s on s.id = e.spieler_id
    where e.tag = p_tag and (p_gruppe is null or s.gruppe = p_gruppe) and not s.versteckt
    group by e.spieler_id
  )
  select (rank() over (order by b.punkte desc))::int, s.name, s.gruppe, s.nummer, b.punkte
  from beste b join advent_spieler s on s.id = b.spieler_id
  where (p_gruppe is null or s.gruppe = p_gruppe) and not s.versteckt
  order by 1, s.name;
$$;

-- Gesamtwertung, optional nur eine Gruppe.
-- tage = Tage mit Platzpunkten, gestrichen = Punkte des gestrichenen Tages
create or replace function advent_rangliste_gesamt(p_gruppe text default null)
returns table (platz int, name text, gruppe text, nummer int, punkte int, tage int, gestrichen int)
language sql stable security definer set search_path = public as $$
  with bis as (
    -- bis zu welchem Tag gewertet wird: heute (im Advent), sonst der letzte Tag mit Ergebnissen
    select least(coalesce(advent_heute(), (select max(tag) from advent_ergebnisse), 16), 24) as tag
  ),
  beste as (
    select e.spieler_id, e.tag, max(e.punkte) as punkte
    from advent_ergebnisse e join advent_spieler s on s.id = e.spieler_id
    where (p_gruppe is null or s.gruppe = p_gruppe) and not s.versteckt and e.tag <= (select tag from bis)
    group by e.spieler_id, e.tag
  ),
  plaetze as (
    select spieler_id, tag, rank() over (partition by tag order by punkte desc) as platz
    from beste
  ),
  tagespunkte as (
    -- jeder Spieler an jedem Tag bis heute, verpasste Tage mit 0 Punkten
    select sp.spieler_id, t.tag,
      coalesce(case p.platz when 1 then 10 when 2 then 8 when 3 then 6 when 4 then 5
                            when 5 then 4 when 6 then 3 when 7 then 2 when 8 then 1 end, 0) as punkte,
      p.platz is not null as gespielt
    from (select distinct spieler_id from beste) sp
    cross join generate_series(16, (select tag from bis)) as t(tag)
    left join plaetze p on p.spieler_id = sp.spieler_id and p.tag = t.tag
  ),
  summen as (
    select spieler_id,
      sum(punkte)::int as roh,
      (case when count(*) >= 2 then min(punkte) else 0 end)::int as gestrichen,
      count(*) filter (where gespielt)::int as tage
    from tagespunkte
    group by spieler_id
  )
  select (rank() over (order by su.roh - su.gestrichen desc))::int,
    s.name, s.gruppe, s.nummer, su.roh - su.gestrichen, su.tage, su.gestrichen
  from summen su join advent_spieler s on s.id = su.spieler_id
  order by 1, s.name;
$$;

-- Code für ein weiteres Gerät erzeugen (15 Minuten gültig)
create or replace function advent_code_erzeugen(p_schluessel text) returns text
language plpgsql security definer set search_path = public as $$
declare
  s advent_spieler := advent_spieler_von(p_schluessel);
  v_zeichen text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- ohne 0/O und 1/I
  v_code text;
begin
  delete from advent_codes where spieler_id = s.id or gueltig_bis < now();
  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_zeichen, 1 + floor(random() * length(v_zeichen))::int, 1);
    end loop;
    exit when not exists (select 1 from advent_codes where code = v_code);
  end loop;
  insert into advent_codes (code, spieler_id, gueltig_bis) values (v_code, s.id, now() + interval '15 minutes');
  return v_code;
end;
$$;

-- Code auf dem neuen Gerät einlösen. Gibt das Profil zurück. Fehler: code_ungueltig, schluessel_ungueltig
create or replace function advent_code_einloesen(p_code text, p_schluessel text) returns json
language plpgsql security definer set search_path = public as $$
declare
  v_spieler_id uuid;
  s advent_spieler;
begin
  if p_schluessel is null or char_length(p_schluessel) < 32 then
    raise exception 'schluessel_ungueltig';
  end if;
  delete from advent_codes where code = upper(btrim(p_code)) and gueltig_bis > now()
    returning spieler_id into v_spieler_id;
  if v_spieler_id is null then
    raise exception 'code_ungueltig';
  end if;
  insert into advent_schluessel (hash, spieler_id) values (advent_hash(p_schluessel), v_spieler_id)
    on conflict (hash) do update set spieler_id = excluded.spieler_id;
  select * into s from advent_spieler where id = v_spieler_id;
  return advent_profil(s);
end;
$$;

-- ---------- Rechte: von außen nur die Funktionen für die Webseite ----------

-- Nur die advent_-Funktionen anfassen, damit andere Teile des Projekts unberührt bleiben.
revoke execute on function
  advent_hash(text),
  advent_heute(),
  advent_wertbar_bis(),
  advent_spieler_von(text),
  advent_name_erlaubt(text),
  advent_hoechstpunkte(int, int),
  advent_profil(advent_spieler),
  advent_anmelden(text, text, text, int),
  advent_ich(text),
  advent_ergebnis_eintragen(text, int, int, int, int, numeric),
  advent_rangliste_tag(int, text),
  advent_rangliste_gesamt(text),
  advent_code_erzeugen(text),
  advent_code_einloesen(text, text)
from public, anon, authenticated;
grant execute on function
  advent_anmelden(text, text, text, int),
  advent_ich(text),
  advent_ergebnis_eintragen(text, int, int, int, int, numeric),
  advent_rangliste_tag(int, text),
  advent_rangliste_gesamt(text),
  advent_code_erzeugen(text),
  advent_code_einloesen(text, text)
to anon, authenticated;

-- ---------- Vor dem Start am 16. Dezember (einzeln ausführen) ----------
--
--   update advent_einstellungen set testbetrieb = false;
--   delete from advent_ergebnisse;          -- Testergebnisse löschen
--   delete from advent_spieler;             -- falls auch die Testnamen weg sollen
