-- Módulo de marketing, fase 0: rol Marketing (CMO) y registro de campañas de pauta digital con su enlace de seguimiento (utm).
-- La creación con IA, la publicación en Meta / Google / TikTok y los resultados llegan en fases siguientes.

alter table public.equipo drop constraint if exists equipo_rol_check;
alter table public.equipo add constraint equipo_rol_check check (rol in ('direccion', 'ventas', 'almacen', 'contabilidad', 'marketing'));

create table if not exists public.marketing_campanas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 3 and 120),
  -- utm_campaign con el que se reconocen las visitas y solicitudes que trae la campaña.
  clave text not null unique check (clave ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(clave) <= 60),
  objetivo text not null check (objetivo in ('prospectos', 'suscripciones', 'reconocimiento', 'reactivacion')),
  linea text not null check (linea in ('peso', 'diabetes', 'bienestar', 'integral', 'marca')),
  redes text[] not null default '{}' check (redes <@ array['meta', 'google', 'tiktok']::text[]),
  segmento text not null default '' check (char_length(segmento) <= 400),
  geografia text[] not null default '{}' check (cardinality(geografia) <= 40),
  presupuesto_diario numeric(12, 2) not null default 0 check (presupuesto_diario >= 0),
  inicio date,
  fin date check (fin is null or inicio is null or fin >= inicio),
  estado text not null default 'borrador' check (estado in ('borrador', 'revision', 'aprobada', 'activa', 'pausada', 'terminada')),
  brief text not null default '' check (char_length(brief) <= 4000),
  notas text not null default '' check (char_length(notas) <= 4000),
  aprobada_por uuid references auth.users (id) on delete set null,
  aprobada_en timestamptz,
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists marketing_campanas_estado on public.marketing_campanas (estado, actualizado desc);

-- Cada cambio actualiza la fecha; aprobar deja registro de quién y cuándo.
create or replace function public.marketing_campana_cambio()
returns trigger language plpgsql set search_path = public as $$
begin
  new.actualizado := now();
  if new.estado = 'aprobada' and (tg_op = 'INSERT' or old.estado is distinct from 'aprobada') then
    new.aprobada_por := auth.uid();
    new.aprobada_en := now();
  end if;
  return new;
end;
$$;
drop trigger if exists marketing_campana_cambio on public.marketing_campanas;
create trigger marketing_campana_cambio before insert or update on public.marketing_campanas
  for each row execute function public.marketing_campana_cambio();

alter table public.marketing_campanas enable row level security;
create policy "marketing gestiona campañas" on public.marketing_campanas for all to authenticated
  using (public.tiene_rol(array['marketing'])) with check (public.tiene_rol(array['marketing']));

-- Resultados básicos por campaña a partir de las visitas medidas: el utm se guarda como "fuente / medio / campaña",
-- así que la campaña es el último tramo. "Cuentas" = visitantes de la campaña que después iniciaron sesión.
create or replace function public.marketing_resultados()
returns table (campana_id uuid, visitantes bigint, vistas bigint, cuentas bigint, ultima_visita timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tiene_rol(array['marketing']) then raise exception 'sin_permiso'; end if;
  return query
  with marcados as (
    select c.id, e.visitante, e.creado, e.tipo
    from eventos_uso e
    join marketing_campanas c on c.clave = (string_to_array(lower(e.utm), ' / '))[cardinality(string_to_array(e.utm, ' / '))]
    where e.utm is not null and e.utm <> ''
  ),
  por_visitante as (select id, visitante, min(creado) as primera from marcados group by id, visitante)
  select c.id,
    (select count(*) from por_visitante p where p.id = c.id),
    (select count(*) from marcados m where m.id = c.id and m.tipo = 'vista'),
    (select count(distinct e.usuario) from por_visitante p join eventos_uso e on e.visitante = p.visitante and e.usuario is not null and e.creado >= p.primera where p.id = c.id),
    (select max(m.creado) from marcados m where m.id = c.id)
  from marketing_campanas c;
end;
$$;
