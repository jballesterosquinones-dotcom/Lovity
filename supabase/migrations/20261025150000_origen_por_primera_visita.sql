-- Atribución de origen por la primera visita de cada visitante.
-- Indicadores de uso de un periodo (solo Dirección). Las horas se agrupan en hora del centro de México.
create or replace function public.metricas_uso(p_dias int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  desde timestamptz := now() - make_interval(days => greatest(1, least(p_dias, 365)));
  resultado jsonb;
begin
  if not public.es_administrador() then raise exception 'sin_permiso'; end if;

  with ev as (select * from eventos_uso where creado >= desde),
  sesiones as (
    select sesion, min(visitante) as visitante, min(creado) as inicio,
      -- Duración: del primer al último evento, más el último intervalo de latido.
      extract(epoch from (max(creado) - min(creado)))::int + 30 as segundos,
      count(*) filter (where tipo = 'vista') as vistas
    from ev group by sesion
  ),
  primeras as (select visitante, min(creado) as primera from eventos_uso group by visitante),
  hoy_mx as (select (now() at time zone 'America/Mexico_City')::date as d)
  select jsonb_build_object(
    'visitantes', (select count(distinct visitante) from ev),
    'usuarios', (select count(distinct usuario) from ev where usuario is not null),
    'nuevos', (select count(*) from primeras where primera >= desde),
    'sesiones', (select count(*) from sesiones),
    'vistas', (select count(*) from ev where tipo = 'vista'),
    'segundos_promedio', (select coalesce(round(avg(segundos)), 0) from sesiones),
    'vistas_por_sesion', (select coalesce(round(avg(vistas)::numeric, 1), 0) from sesiones),
    'dau', (select count(distinct visitante) from eventos_uso, hoy_mx where (creado at time zone 'America/Mexico_City')::date = hoy_mx.d),
    'wau', (select count(distinct visitante) from eventos_uso where creado >= now() - interval '7 days'),
    'mau', (select count(distinct visitante) from eventos_uso where creado >= now() - interval '30 days'),
    'dau_usuarios', (select count(distinct usuario) from eventos_uso, hoy_mx where usuario is not null and (creado at time zone 'America/Mexico_City')::date = hoy_mx.d),
    'mau_usuarios', (select count(distinct usuario) from eventos_uso where usuario is not null and creado >= now() - interval '30 days'),
    'serie', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', d::date, 'visitantes', coalesce(v.visitantes, 0), 'usuarios', coalesce(v.usuarios, 0)) order by d), '[]'::jsonb)
      from generate_series((desde at time zone 'America/Mexico_City')::date, (now() at time zone 'America/Mexico_City')::date, interval '1 day') d
      left join (
        select (creado at time zone 'America/Mexico_City')::date as fecha, count(distinct visitante) as visitantes, count(distinct usuario) as usuarios
        from ev group by 1
      ) v on v.fecha = d::date
    ),
    'por_area', (select coalesce(jsonb_agg(jsonb_build_object('area', area, 'visitantes', n, 'vistas', vistas) order by n desc), '[]'::jsonb)
      from (select area, count(distinct visitante) as n, count(*) filter (where tipo = 'vista') as vistas from ev group by area) a),
    'rutas', (select coalesce(jsonb_agg(jsonb_build_object('ruta', ruta, 'vistas', n) order by n desc), '[]'::jsonb)
      from (select ruta, count(*) as n from ev where tipo = 'vista' group by ruta order by n desc limit 10) r),
    'dispositivos', (select coalesce(jsonb_agg(jsonb_build_object('dispositivo', dispositivo, 'visitantes', n) order by n desc), '[]'::jsonb)
      from (select coalesce(dispositivo, 'escritorio') as dispositivo, count(distinct visitante) as n from ev group by 1) x),
    'referentes', (select coalesce(jsonb_agg(jsonb_build_object('referente', referente, 'visitantes', n) order by n desc), '[]'::jsonb)
      from (
        select referente, count(*) as n from (
          -- Cada visitante cuenta una vez, por el origen de su primera visita del periodo.
          select distinct on (visitante) coalesce(nullif(utm, ''), nullif(referente, ''), 'Directo') as referente
          from ev where tipo = 'vista' order by visitante, creado
        ) primera group by referente order by n desc limit 6
      ) x)
  ) into resultado;
  return resultado;
end;
$$;

