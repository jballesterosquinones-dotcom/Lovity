-- Historia clínica (estructura de la NOM-004-SSA3-2012, apartado 6.1). El paciente responde el interrogatorio
-- antes de su primera consulta (pre-registro); el médico lo revisa y completa, agrega la exploración física,
-- diagnósticos, pronóstico y plan, y la firma con su cédula. Una vez firmada, el paciente ya no la modifica.

create table if not exists public.historias_clinicas (
  paciente_id uuid primary key references auth.users (id) on delete cascade,
  -- Interrogatorio: lo llena el paciente (y lo corrige o completa el médico).
  interrogatorio jsonb not null default '{}'::jsonb,
  -- Exploración física, estudios, diagnósticos, pronóstico y plan: solo el médico.
  medico jsonb not null default '{}'::jsonb,
  estado text not null default 'borrador' check (estado in ('borrador', 'enviada', 'firmada')),
  paciente_actualizado timestamptz,
  enviada_en timestamptz,
  medico_id uuid references auth.users (id) on delete set null,
  medico_actualizado timestamptz,
  firmada_en timestamptz,
  firma jsonb,
  creado timestamptz not null default now()
);

alter table public.historias_clinicas enable row level security;

create policy "historia: paciente y su médico leen" on public.historias_clinicas for select to authenticated
  using (paciente_id = auth.uid() or public.es_medico_de(paciente_id));
create policy "historia: paciente la inicia" on public.historias_clinicas for insert to authenticated
  with check (paciente_id = auth.uid() or public.es_medico_de(paciente_id));
create policy "historia: paciente edita mientras no esté firmada" on public.historias_clinicas for update to authenticated
  using ((paciente_id = auth.uid() and estado <> 'firmada') or public.es_medico_de(paciente_id))
  with check (paciente_id = auth.uid() or public.es_medico_de(paciente_id));

-- El paciente solo puede tocar su interrogatorio y enviarlo; lo del médico (exploración, firma) queda intacto.
create or replace function public.proteger_historia()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() = new.paciente_id and not public.es_medico_de(new.paciente_id) then
    if tg_op = 'INSERT' then
      new.medico := '{}'::jsonb; new.medico_id := null; new.medico_actualizado := null; new.firmada_en := null; new.firma := null;
      if new.estado = 'firmada' then new.estado := 'borrador'; end if;
    else
      new.medico := old.medico; new.medico_id := old.medico_id; new.medico_actualizado := old.medico_actualizado;
      new.firmada_en := old.firmada_en; new.firma := old.firma;
      if new.estado = 'firmada' then new.estado := old.estado; end if;
    end if;
    new.paciente_actualizado := now();
    if new.estado = 'enviada' and (tg_op = 'INSERT' or old.estado <> 'enviada') then new.enviada_en := now(); end if;
  else
    -- Médico: registra quién y cuándo; al firmar guarda nombre y cédula vigentes.
    new.medico_id := auth.uid();
    new.medico_actualizado := now();
    if new.estado = 'firmada' and (tg_op = 'INSERT' or old.estado <> 'firmada' or new.firmada_en is distinct from old.firmada_en) then
      new.firmada_en := now();
      new.firma := (select jsonb_build_object('nombre', nombre, 'cedula', cedula, 'especialidad', especialidad) from medicos where user_id = auth.uid());
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists historia_protegida on public.historias_clinicas;
create trigger historia_protegida before insert or update on public.historias_clinicas for each row execute function public.proteger_historia();
