-- Módulo de marketing, fase 2: estudio creativo. Piezas de anuncio (textos generados con IA y su imagen de fondo),
-- el resultado del verificador de reglas y la aprobación de una persona. Cada pieza guarda modelo e instrucción para auditoría.

create table if not exists public.marketing_piezas (
  id uuid primary key default gen_random_uuid(),
  campana_id uuid references public.marketing_campanas (id) on delete cascade,
  red text not null check (red in ('meta', 'google', 'tiktok')),
  formato text not null default '1:1' check (formato in ('1:1', '4:5', '9:16', '16:9')),
  angulo text not null default '' check (char_length(angulo) <= 80),
  titular text not null check (char_length(titular) between 1 and 120),
  texto text not null default '' check (char_length(texto) <= 600),
  llamado text not null default '' check (char_length(llamado) <= 40),
  -- Ruta en el almacén privado "marketing" del fondo generado; el logotipo y los textos se ponen encima con código.
  imagen text check (char_length(imagen) <= 300),
  escena text not null default '' check (char_length(escena) <= 600),
  estado text not null default 'borrador' check (estado in ('borrador', 'aprobada', 'rechazada')),
  verificacion jsonb not null default '[]'::jsonb,
  modelo text not null default '' check (char_length(modelo) <= 80),
  modelo_imagen text not null default '' check (char_length(modelo_imagen) <= 80),
  autor uuid references auth.users (id) on delete set null default auth.uid(),
  aprobada_por uuid references auth.users (id) on delete set null,
  aprobada_en timestamptz,
  creado timestamptz not null default now()
);
create index if not exists marketing_piezas_campana on public.marketing_piezas (campana_id, creado desc);

-- Aprobar deja registro de quién y cuándo; una pieza con hallazgos graves del verificador no se puede aprobar.
create or replace function public.marketing_pieza_cambio()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.estado = 'aprobada' and (tg_op = 'INSERT' or old.estado is distinct from 'aprobada') then
    if exists (select 1 from jsonb_array_elements(new.verificacion) h where h ->> 'nivel' = 'bloquea') then
      raise exception 'pieza_bloqueada';
    end if;
    new.aprobada_por := auth.uid();
    new.aprobada_en := now();
  end if;
  return new;
end;
$$;
drop trigger if exists marketing_pieza_cambio on public.marketing_piezas;
create trigger marketing_pieza_cambio before insert or update on public.marketing_piezas
  for each row execute function public.marketing_pieza_cambio();

alter table public.marketing_piezas enable row level security;
create policy "marketing gestiona piezas" on public.marketing_piezas for all to authenticated
  using (public.tiene_rol(array['marketing'])) with check (public.tiene_rol(array['marketing']));

-- Almacén privado de imágenes de marketing.
insert into storage.buckets (id, name, public) values ('marketing', 'marketing', false) on conflict (id) do nothing;
create policy "marketing lee imágenes" on storage.objects for select to authenticated using (bucket_id = 'marketing' and public.tiene_rol(array['marketing']));
create policy "marketing sube imágenes" on storage.objects for insert to authenticated with check (bucket_id = 'marketing' and public.tiene_rol(array['marketing']));
create policy "marketing borra imágenes" on storage.objects for delete to authenticated using (bucket_id = 'marketing' and public.tiene_rol(array['marketing']));
