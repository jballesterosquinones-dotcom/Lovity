-- Área profesional de cada especialista, planes de alimentación hechos por el profesional y tratamientos por área.

-- ---------------------------------------------------------------- Área profesional
alter table public.medicos add column if not exists area text not null default 'medicina_general'
  check (area in ('nutricion', 'medicina_general', 'endocrinologia', 'medicina_interna', 'cardiologia', 'medicina_deporte', 'ginecologia', 'otra'));

-- Los especialistas existentes cuya especialidad habla de nutrición quedan en el área de nutrición.
update public.medicos set area = 'nutricion' where especialidad ilike '%nutri%';
update public.medicos set area = 'endocrinologia' where especialidad ilike '%endocrin%';

-- ---------------------------------------------------------------- Tratamientos por área
alter table public.indicaciones drop constraint if exists indicaciones_tipo_check;
alter table public.indicaciones add constraint indicaciones_tipo_check check (tipo in ('peptido', 'suplemento', 'medicamento', 'estudio', 'habito', 'otro'));
-- Estudios, hábitos y otros no siempre llevan dosis.
alter table public.indicaciones drop constraint if exists indicaciones_dosis_check;
alter table public.indicaciones add constraint indicaciones_dosis_check check (char_length(dosis) <= 80);
alter table public.indicaciones alter column dosis set default '';
alter table public.indicaciones drop constraint if exists indicaciones_nombre_check;
alter table public.indicaciones add constraint indicaciones_nombre_check check (char_length(nombre) between 2 and 120);

-- Medicamentos y péptidos solo los indica personal médico (no nutrición).
create or replace function public.valida_indicacion_por_area()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo in ('medicamento', 'peptido') and exists (select 1 from medicos where user_id = new.medico_id and area = 'nutricion') then
    raise exception 'area_no_permite';
  end if;
  return new;
end;
$$;
drop trigger if exists indicaciones_por_area on public.indicaciones;
create trigger indicaciones_por_area before insert or update of tipo on public.indicaciones
  for each row execute function public.valida_indicacion_por_area();

-- ---------------------------------------------------------------- Planes de alimentación
create table if not exists public.dietas (
  id uuid primary key default gen_random_uuid(),
  medico_id uuid not null references public.medicos (user_id) on delete cascade,
  paciente_id uuid not null references auth.users (id) on delete cascade,
  estado text not null default 'activa' check (estado in ('activa', 'terminada')),
  nombre text not null check (char_length(nombre) between 3 and 120),
  objetivo text not null default '' check (char_length(objetivo) <= 120),
  kcal int check (kcal between 800 and 6000),
  proteina_g numeric(6, 1) check (proteina_g between 0 and 600),
  carbohidratos_g numeric(6, 1) check (carbohidratos_g between 0 and 1000),
  grasa_g numeric(6, 1) check (grasa_g between 0 and 400),
  comidas int not null default 5 check (comidas between 2 and 7),
  patron text[] not null default '{}',
  evitar text[] not null default '{}',
  priorizar text[] not null default '{}',
  -- Equivalentes SMAE por tiempo de comida: { "desayuno": { "cereales_sg": 2, ... }, ... }.
  equivalentes jsonb not null default '{}'::jsonb,
  indicaciones text not null default '' check (char_length(indicaciones) <= 4000),
  hidratacion text not null default '' check (char_length(hidratacion) <= 200),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists dietas_paciente on public.dietas (paciente_id, estado);
-- Un solo plan de alimentación activo por paciente.
create unique index if not exists dietas_una_activa on public.dietas (paciente_id) where estado = 'activa';

alter table public.dietas enable row level security;
create policy "médico lee dietas de sus pacientes" on public.dietas for select to authenticated using (public.es_medico_de(paciente_id));
create policy "médico crea dietas" on public.dietas for insert to authenticated with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "médico actualiza sus dietas" on public.dietas for update to authenticated
  using (medico_id = auth.uid() and public.es_medico_de(paciente_id)) with check (medico_id = auth.uid() and public.es_medico_de(paciente_id));
create policy "paciente lee su dieta" on public.dietas for select to authenticated using (paciente_id = auth.uid());

-- El paciente necesita el nombre y el área de quien le hizo el plan (mis_medicos ya da nombre y especialidad).
