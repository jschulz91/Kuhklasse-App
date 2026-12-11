-- Update 11.12.2026 für die Rangliste der Schornstein-Post
--
-- Im Supabase-Dashboard unter „SQL Editor“ einfügen und einmal ausführen.
-- Ändert nur zwei Funktionen, Spieler und Ergebnisse bleiben erhalten.
-- (Steht genauso auch in schema.sql.)
--
-- 1. Engere Prüfung der Punkte: höchstens so viele, wie die Treffer nach den Spielregeln hergeben,
--    und höchstens 3,5 Häuser je Sekunde.
-- 2. Nach jeder Runde meldet die Datenbank zusätzlich den nächstbesseren Bestwert,
--    damit das Spiel „Noch … Punkte bis Platz …“ anzeigen kann.

-- Höchste mögliche Punktzahl für eine Anzahl Treffer an einem Tag (siehe schornstein/spiel.js):
-- Der k-te Treffer einer Serie zählt höchstens 2 (Volltreffer) × Faktor, der Faktor steigt alle
-- 5 Treffer um eins bis höchstens 5. Goldsterne (×3) gibt es nur am 18. und 24.
-- Ändern sich im Spiel Faktor, Volltreffer- oder Gold-Regeln, muss diese Funktion mit.
create or replace function advent_hoechstpunkte(p_tag int, p_treffer int) returns int
language sql immutable set search_path = public as $$
  select (coalesce(sum(2 * least(1 + k / 5, 5)), 0)
          * case when p_tag in (18, 24) then 3 else 1 end)::int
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
     or (not v_test and p_tag is distinct from advent_heute()) then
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

revoke execute on function advent_hoechstpunkte(int, int) from public, anon, authenticated;
