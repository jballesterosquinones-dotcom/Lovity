-- Módulo de marketing: cuestionario del público de cada campaña y piezas de varios tipos.
-- El público (edad, nivel socioeconómico, estilo de vida, motivaciones de salud, ubicación, tono) orienta a la IA al
-- escribir y diseñar; las variables de salud nunca se usan para segmentar en las redes.
-- Las piezas pueden ser imagen, carrusel o video/reel, generadas con IA o subidas por Marketing (archivos en el almacén).

alter table public.marketing_campanas add column if not exists audiencia jsonb;

alter table public.marketing_piezas
  add column if not exists tipo text not null default 'imagen' check (tipo in ('imagen', 'carrusel', 'video')),
  add column if not exists origen text not null default 'ia' check (origen in ('ia', 'subida')),
  -- [{ruta, mime, nombre, peso}] en el almacén privado "marketing".
  add column if not exists archivos jsonb not null default '[]'::jsonb,
  -- Carrusel: {diapositivas: [{titular, texto}]}; video de IA: {guion: [{segundos, escena, en_pantalla, voz}]}.
  add column if not exists contenido jsonb not null default '{}'::jsonb;

-- Diseños propios: fotos y videos de hasta 50 MB (límite por archivo del almacén).
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/quicktime', 'video/webm']
where id = 'marketing';
