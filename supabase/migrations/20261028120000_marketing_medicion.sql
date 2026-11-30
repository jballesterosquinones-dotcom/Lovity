-- Módulo de marketing, fase 1: origen de cada solicitud, gasto por campaña, datos legales de la publicidad
-- y tablero de resultados (CAC y MER calculados con las suscripciones pagadas de EleviaMD, no con lo que reportan las redes).

-- ---------------------------------------------------------------- Origen de las solicitudes de la landing
-- origen: { visitante, primero: {utm_*, gclid, fbclid, ttclid, fecha}, ultimo: {...} } (solo campos de la lista blanca, sin datos de salud).
alter table public.leads add column if not exists origen jsonb not null default '{}'::jsonb check (pg_column_size(origen) <= 4000);
alter table public.leads add column if not exists como_nos_conociste text check (como_nos_conociste in ('meta', 'google', 'tiktok', 'recomendacion', 'medico', 'whatsapp', 'otro'));
-- Consentimiento separado del clínico (LFPDPPP) para medir la publicidad y recibir comunicaciones.
alter table public.leads add column if not exists acepta_publicidad boolean not null default false;
create index if not exists leads_campana on public.leads ((origen -> 'ultimo' ->> 'utm_campaign'));

-- ---------------------------------------------------------------- Gasto diario por campaña y red
-- Hoy se captura a mano; cuando se conecten las APIs de Meta, Google y TikTok se llenará solo (fuente = 'api').
create table if not exists public.marketing_gasto (
  fecha date not null,
  campana_id uuid not null references public.marketing_campanas (id) on delete cascade,
  red text not null check (red in ('meta', 'google', 'tiktok')),
  gasto numeric(12, 2) not null default 0 check (gasto >= 0),
  impresiones int not null default 0 check (impresiones >= 0),
  clics int not null default 0 check (clics >= 0),
  fuente text not null default 'manual' check (fuente in ('manual', 'api')),
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  actualizado timestamptz not null default now(),
  primary key (fecha, campana_id, red)
);
alter table public.marketing_gasto enable row level security;
create policy "marketing gestiona el gasto" on public.marketing_gasto for all to authenticated
  using (public.tiene_rol(array['marketing'])) with check (public.tiene_rol(array['marketing']));

-- ---------------------------------------------------------------- Datos legales que acompañan a cada anuncio
create table if not exists public.marketing_legal (
  id boolean primary key default true check (id),
  razon_social text not null default '' check (char_length(razon_social) <= 200),
  medico_responsable text not null default '' check (char_length(medico_responsable) <= 120),
  cedula text not null default '' check (char_length(cedula) <= 20),
  institucion text not null default '' check (char_length(institucion) <= 200),
  permiso_publicidad text not null default '' check (char_length(permiso_publicidad) <= 60),
  aviso_publicidad text not null default '' check (char_length(aviso_publicidad) <= 60),
  leyenda text not null default 'Tratamiento sujeto a valoración médica.' check (char_length(leyenda) <= 300),
  condiciones_suscripcion text not null default 'Precio mensual con pago por adelantado de 3, 6 o 12 meses. Se renueva al vencer, con aviso 5 días antes; cancela cuando quieras desde la app.' check (char_length(condiciones_suscripcion) <= 600),
  actualizado timestamptz not null default now(),
  autor uuid references auth.users (id) on delete set null default auth.uid()
);
insert into public.marketing_legal (id) values (true) on conflict do nothing;
alter table public.marketing_legal enable row level security;
create policy "marketing lee datos legales" on public.marketing_legal for select to authenticated using (public.tiene_rol(array['marketing']));
create policy "marketing edita datos legales" on public.marketing_legal for update to authenticated
  using (public.tiene_rol(array['marketing'])) with check (public.tiene_rol(array['marketing']));

-- ---------------------------------------------------------------- Tablero de resultados
-- Atribución: una solicitud pertenece a la campaña de su último toque (utm_campaign);
-- una cuenta o suscripción, a la última visita con campaña de cualquiera de los navegadores de ese usuario.
create or replace function public.marketing_tablero(p_dias int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  hasta date := (now() at time zone 'America/Mexico_City')::date;
  desde date := hasta - greatest(1, least(p_dias, 365)) + 1;
  resultado jsonb;
begin
  if not public.tiene_rol(array['marketing']) then raise exception 'sin_permiso'; end if;

  with
  campanas as (select id, nombre, clave, estado, linea from marketing_campanas),
  gasto as (select * from marketing_gasto where fecha between desde and hasta),
  -- Visitas con campaña: el utm se guarda como "fuente / medio / campaña".
  toques as (
    select e.visitante, e.creado, c.id as campana_id, lower(split_part(e.utm, ' / ', 1)) as fuente
    from eventos_uso e
    join campanas c on c.clave = (string_to_array(lower(e.utm), ' / '))[cardinality(string_to_array(e.utm, ' / '))]
    where e.utm is not null and e.utm <> '' and e.tipo = 'vista'
  ),
  navegadores as (select distinct visitante, usuario from eventos_uso where usuario is not null),
  toque_usuario as (
    select distinct on (n.usuario) n.usuario, t.campana_id, t.fuente
    from navegadores n join toques t on t.visitante = n.visitante
    order by n.usuario, t.creado desc
  ),
  solicitudes as (
    select l.id, (l.created_at at time zone 'America/Mexico_City')::date as fecha, l.como_nos_conociste,
      c.id as campana_id, lower(l.origen -> 'ultimo' ->> 'utm_source') as fuente
    from leads l left join campanas c on c.clave = lower(l.origen -> 'ultimo' ->> 'utm_campaign')
    where l.profile = 'paciente' and (l.created_at at time zone 'America/Mexico_City')::date between desde and hasta
  ),
  cuentas as (
    select u.id, tu.campana_id, tu.fuente
    from auth.users u left join toque_usuario tu on tu.usuario = u.id
    where (u.created_at at time zone 'America/Mexico_City')::date between desde and hasta
      and not exists (select 1 from equipo e where e.user_id = u.id)
      and not exists (select 1 from medicos m where m.user_id = u.id)
  ),
  -- Suscripción nueva = primer pago de ese paciente dentro del periodo (las renovaciones no cuentan como adquisición).
  pagos as (
    select s.*, (s.pagado_en at time zone 'America/Mexico_City')::date as fecha,
      not exists (select 1 from suscripciones s2 where s2.paciente_id = s.paciente_id and s2.pagado_en < s.pagado_en) as nueva
    from suscripciones s where s.pagado_en is not null and (s.pagado_en at time zone 'America/Mexico_City')::date between desde and hasta
  ),
  nuevas as (select p.*, tu.campana_id, tu.fuente from pagos p left join toque_usuario tu on tu.usuario = p.paciente_id where p.nueva),
  fuente_red as (select * from (values ('meta', 'meta'), ('facebook', 'meta'), ('instagram', 'meta'), ('google', 'google'), ('youtube', 'google'), ('tiktok', 'tiktok')) v (fuente, red))
  select jsonb_build_object(
    'desde', desde, 'hasta', hasta,
    'gasto', (select coalesce(sum(gasto), 0) from gasto),
    'impresiones', (select coalesce(sum(impresiones), 0) from gasto),
    'clics', (select coalesce(sum(clics), 0) from gasto),
    'solicitudes', (select count(*) from solicitudes),
    'solicitudes_pauta', (select count(*) from solicitudes where campana_id is not null),
    'cuentas', (select count(*) from cuentas),
    'cuentas_pauta', (select count(*) from cuentas where campana_id is not null),
    'suscripciones', (select count(*) from nuevas),
    'suscripciones_pauta', (select count(*) from nuevas where campana_id is not null),
    'ingresos', (select coalesce(sum(total), 0) from pagos),
    'ingresos_nuevos', (select coalesce(sum(total), 0) from nuevas),
    'ingresos_pauta', (select coalesce(sum(total), 0) from nuevas where campana_id is not null),
    'por_campana', (
      select coalesce(jsonb_agg(x order by x.gasto desc, x.suscripciones desc), '[]'::jsonb) from (
        select c.id, c.nombre, c.estado, c.linea,
          (select coalesce(sum(g.gasto), 0) from gasto g where g.campana_id = c.id) as gasto,
          (select coalesce(sum(g.clics), 0) from gasto g where g.campana_id = c.id) as clics,
          (select count(distinct t.visitante) from toques t where t.campana_id = c.id and (t.creado at time zone 'America/Mexico_City')::date between desde and hasta) as visitantes,
          (select count(*) from solicitudes s where s.campana_id = c.id) as solicitudes,
          (select count(*) from cuentas k where k.campana_id = c.id) as cuentas,
          (select count(*) from nuevas n where n.campana_id = c.id) as suscripciones,
          (select coalesce(sum(n.total), 0) from nuevas n where n.campana_id = c.id) as ingresos
        from campanas c
      ) x where x.gasto > 0 or x.visitantes > 0 or x.solicitudes > 0 or x.suscripciones > 0 or x.estado in ('activa', 'pausada')
    ),
    'por_red', (
      select coalesce(jsonb_agg(jsonb_build_object('red', r.red,
        'gasto', (select coalesce(sum(g.gasto), 0) from gasto g where g.red = r.red),
        'solicitudes', (select count(*) from solicitudes s join fuente_red f on f.fuente = s.fuente where s.campana_id is not null and f.red = r.red),
        'suscripciones', (select count(*) from nuevas n join fuente_red f on f.fuente = n.fuente where n.campana_id is not null and f.red = r.red),
        'ingresos', (select coalesce(sum(n.total), 0) from nuevas n join fuente_red f on f.fuente = n.fuente where n.campana_id is not null and f.red = r.red)
      ) order by r.orden), '[]'::jsonb)
      from (values ('meta', 1), ('google', 2), ('tiktok', 3)) r (red, orden)
    ),
    'por_plan', (
      select coalesce(jsonb_agg(jsonb_build_object('plan', pl.id, 'nombre', pl.nombre, 'precio', pl.precio_mensual,
        'nuevas', (select count(*) from nuevas n where n.plan = pl.id),
        'pauta', (select count(*) from nuevas n where n.plan = pl.id and n.campana_id is not null),
        'ingresos', (select coalesce(sum(n.total), 0) from nuevas n where n.plan = pl.id)
      ) order by pl.precio_mensual), '[]'::jsonb) from planes pl
    ),
    'como_nos_conociste', (
      select coalesce(jsonb_agg(jsonb_build_object('respuesta', respuesta, 'n', n) order by n desc), '[]'::jsonb)
      from (select coalesce(como_nos_conociste, 'sin_respuesta') as respuesta, count(*) as n from solicitudes group by 1) x
    ),
    'serie', (
      select coalesce(jsonb_agg(jsonb_build_object('fecha', d::date,
        'gasto', (select coalesce(sum(g.gasto), 0) from gasto g where g.fecha = d::date),
        'solicitudes', (select count(*) from solicitudes s where s.fecha = d::date),
        'suscripciones', (select count(*) from nuevas n where n.fecha = d::date)
      ) order by d), '[]'::jsonb)
      from generate_series(desde, hasta, interval '1 day') d
    )
  ) into resultado;
  return resultado;
end;
$$;
