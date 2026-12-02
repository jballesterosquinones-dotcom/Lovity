-- Planes 2026-12: se retira "Bienestar y belleza" (se conserva la fila por las suscripciones que la referencian)
-- y suben los precios mensuales base (plan de 3 meses) de Control de peso y diabetes e Integral.
update public.planes set activo = false where id = 'bienestar';
update public.planes set precio_mensual = 3900 where id = 'control';
update public.planes set precio_mensual = 5900 where id = 'integral';
