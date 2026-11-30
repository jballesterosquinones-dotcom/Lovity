-- Control de diabetes y prediabetes (planes Control de peso y diabetes, y Salud integral).
-- Perfil diabético con metas personalizadas (las ajusta el médico), registros de glucosa/insulina/carbohidratos/
-- cetonas/hipoglucemias (manuales o importados de un sensor) y chequeos clínicos periódicos.
-- Métricas según el consenso internacional de monitoreo continuo y los Estándares de la ADA.

-- ¿Tiene un plan que incluye el programa de diabetes? (fecha del centro de México)
create or replace function public.plan_diabetes(p_usuario uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from suscripciones where paciente_id = p_usuario and estado = 'activa' and plan in ('control', 'integral')
    and (now() at time zone 'America/Mexico_City')::date between inicio and fin);
$$;
revoke all on function public.plan_diabetes(uuid) from public, anon;
grant execute on function public.plan_diabetes(uuid) to authenticated;

create table if not exists public.diabetes_perfil (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  tipo text not null check (tipo in ('prediabetes', 'tipo1', 'tipo2', 'gestacional', 'lada', 'otra')),
  diagnostico int check (diagnostico between 1940 and 2100),
  tratamientos text[] not null default '{}',
  dispositivo text not null default 'glucometro' check (dispositivo in ('glucometro', 'libre', 'dexcom', 'otro', 'ninguno')),
  meta_min int not null default 70 check (meta_min between 54 and 120),
  meta_max int not null default 180 check (meta_max between 120 and 250),
  meta_ayuno_max int not null default 130 check (meta_ayuno_max between 90 and 200),
  meta_post_max int not null default 180 check (meta_post_max between 120 and 250),
  meta_hba1c numeric(3, 1) not null default 7.0 check (meta_hba1c between 5 and 9),
  metas_por uuid references auth.users (id) on delete set null,
  metas_nota text not null default '' check (char_length(metas_nota) <= 300),
  actualizado timestamptz not null default now()
);

create table if not exists public.diabetes_registros (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  fecha timestamptz not null,
  tipo text not null check (tipo in ('glucosa', 'insulina', 'carbohidratos', 'cetonas', 'hipoglucemia')),
  valor numeric(7, 2) not null check (valor >= 0 and valor <= 2000),
  -- glucosa: ayuno | antes_comida | despues_comida | antes_dormir | madrugada | otro | sensor
  -- insulina: basal | rapida | mixta ; hipoglucemia: síntomas y qué hizo
  detalle text not null default '' check (char_length(detalle) <= 120),
  fuente text not null default 'manual' check (fuente in ('manual', 'libre', 'dexcom', 'otro')),
  nota text not null default '' check (char_length(nota) <= 300),
  creado timestamptz not null default now(),
  unique (user_id, tipo, fecha, fuente)
);
create index if not exists diabetes_registros_usuario on public.diabetes_registros (user_id, tipo, fecha desc);

create table if not exists public.diabetes_chequeos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  clave text not null check (clave in ('hba1c', 'ojos', 'pies', 'rinon', 'lipidos', 'presion', 'dental', 'influenza', 'neumococo', 'hepatitis_b', 'educacion', 'nutricion')),
  fecha date not null,
  resultado text not null default '' check (char_length(resultado) <= 200),
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  creado timestamptz not null default now()
);
create index if not exists diabetes_chequeos_usuario on public.diabetes_chequeos (user_id, clave, fecha desc);

alter table public.diabetes_perfil enable row level security;
alter table public.diabetes_registros enable row level security;
alter table public.diabetes_chequeos enable row level security;

-- Paciente: lee siempre lo suyo; escribe solo con plan vigente. Médico asignado: lee todo y ajusta metas y chequeos.
create policy "diabetes: paciente lee su perfil" on public.diabetes_perfil for select to authenticated using (user_id = auth.uid() or public.es_medico_de(user_id));
create policy "diabetes: paciente crea su perfil" on public.diabetes_perfil for insert to authenticated with check (user_id = auth.uid() and public.plan_diabetes(auth.uid()));
create policy "diabetes: paciente o médico actualiza" on public.diabetes_perfil for update to authenticated
  using ((user_id = auth.uid() and public.plan_diabetes(auth.uid())) or public.es_medico_de(user_id))
  with check ((user_id = auth.uid() and public.plan_diabetes(auth.uid())) or public.es_medico_de(user_id));

create policy "diabetes: lectura de registros" on public.diabetes_registros for select to authenticated using (user_id = auth.uid() or public.es_medico_de(user_id));
create policy "diabetes: paciente registra" on public.diabetes_registros for insert to authenticated with check (user_id = auth.uid() and public.plan_diabetes(auth.uid()));
create policy "diabetes: paciente borra sus registros" on public.diabetes_registros for delete to authenticated using (user_id = auth.uid());

create policy "diabetes: lectura de chequeos" on public.diabetes_chequeos for select to authenticated using (user_id = auth.uid() or public.es_medico_de(user_id));
create policy "diabetes: registrar chequeo" on public.diabetes_chequeos for insert to authenticated
  with check ((user_id = auth.uid() and public.plan_diabetes(auth.uid())) or public.es_medico_de(user_id));
create policy "diabetes: borrar chequeo propio" on public.diabetes_chequeos for delete to authenticated using (autor = auth.uid());

-- Resumen de glucosa de los pacientes del médico (últimos 14 días) para priorizar a quién atender.
create or replace function public.resumen_diabetes_pacientes()
returns table (paciente_id uuid, tipo text, lecturas int, promedio numeric, en_rango numeric, bajo numeric, muy_bajo numeric, alto numeric, hipos_7d int, ultima timestamptz, ultima_valor numeric)
language sql stable security definer set search_path = public as $$
  select p.user_id, p.tipo,
    count(r.id)::int,
    round(avg(r.valor), 0),
    round(100.0 * count(*) filter (where r.valor between p.meta_min and p.meta_max) / nullif(count(r.id), 0), 0),
    round(100.0 * count(*) filter (where r.valor < 70) / nullif(count(r.id), 0), 1),
    round(100.0 * count(*) filter (where r.valor < 54) / nullif(count(r.id), 0), 1),
    round(100.0 * count(*) filter (where r.valor > p.meta_max) / nullif(count(r.id), 0), 0),
    (count(*) filter (where r.valor < 70 and r.fecha > now() - interval '7 days'))::int,
    max(r.fecha),
    (select valor from diabetes_registros x where x.user_id = p.user_id and x.tipo = 'glucosa' order by fecha desc limit 1)
  from diabetes_perfil p
  join asignaciones a on a.paciente_id = p.user_id and a.medico_id = auth.uid() and a.estado = 'activa'
  left join diabetes_registros r on r.user_id = p.user_id and r.tipo = 'glucosa' and r.fecha > now() - interval '14 days'
  group by p.user_id, p.tipo, p.meta_min, p.meta_max;
$$;
revoke all on function public.resumen_diabetes_pacientes() from public, anon;
grant execute on function public.resumen_diabetes_pacientes() to authenticated;
