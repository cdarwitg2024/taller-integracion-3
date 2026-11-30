-- Ejecutar después de crear_logs_validacion_qr.sql y de la RPC de entrega.
BEGIN;

ALTER TABLE public.logs_validacion_qr
  ADD COLUMN IF NOT EXISTS metodo text CHECK (metodo IN ('qr', 'token')),
  ADD COLUMN IF NOT EXISTS detalle text,
  ADD COLUMN IF NOT EXISTS validado_en timestamptz;

UPDATE public.logs_validacion_qr AS l
SET validado_en = COALESCE((to_jsonb(l)->>'creado_en')::timestamptz, l.validado_en),
    detalle = COALESCE(l.detalle, to_jsonb(l)->>'motivo_rechazo')
WHERE l.validado_en IS NULL;
ALTER TABLE public.logs_validacion_qr ALTER COLUMN validado_en SET DEFAULT now();
CREATE INDEX IF NOT EXISTS idx_logs_qr_validado ON public.logs_validacion_qr (validado_en DESC, id DESC);
ALTER TABLE public.logs_validacion_qr ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.logs_validacion_qr FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, pedido_id, cafeteria_id, usuario_id, metodo, resultado, detalle, validado_en)
  ON public.logs_validacion_qr TO authenticated;
GRANT INSERT ON public.logs_validacion_qr TO service_role;
DO $$
DECLARE
  secuencia regclass := pg_get_serial_sequence('public.logs_validacion_qr', 'id')::regclass;
BEGIN
  IF secuencia IS NOT NULL THEN
    EXECUTE format('GRANT USAGE ON SEQUENCE %s TO service_role', secuencia);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.puede_leer_validaciones_qr(p_cafeteria_id bigint)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.usuarios u
    JOIN public.roles r ON r.id = u.rol_id
    JOIN public.cafeteria_usuarios cu ON cu.usuario_id = u.id
    WHERE u.auth_user_id = auth.uid() AND u.activo IS TRUE
      AND lower(translate(btrim(r.nombre), 'Ññ', 'Nn')) = 'dueno'
      AND cu.cafeteria_id = p_cafeteria_id
  );
$$;
REVOKE ALL ON FUNCTION public.puede_leer_validaciones_qr(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.puede_leer_validaciones_qr(bigint) TO authenticated;

DROP POLICY IF EXISTS logs_validacion_qr_insert_empleado ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_insert_empleado_dueno ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_insert_staff ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_insert_operador_cafeteria ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_select_staff ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_select_dueno_cafeteria ON public.logs_validacion_qr;
DROP POLICY IF EXISTS logs_validacion_qr_select_dueno ON public.logs_validacion_qr;
CREATE POLICY logs_validacion_qr_select_dueno ON public.logs_validacion_qr
  FOR SELECT TO authenticated USING (public.puede_leer_validaciones_qr(cafeteria_id));

CREATE OR REPLACE FUNCTION public.confirmar_entrega_pedido_auditada(
  p_pedido_id bigint,
  p_cafeteria_id bigint,
  p_credencial text,
  p_usuario_id bigint,
  p_metodo text
) RETURNS SETOF public.pedidos
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  entregado public.pedidos%ROWTYPE;
  metodo_entrega text;
BEGIN
  FOR entregado IN
    SELECT * FROM public.confirmar_entrega_pedido(p_pedido_id, p_cafeteria_id, p_credencial)
  LOOP
    metodo_entrega := COALESCE(p_metodo, CASE
      WHEN CASE WHEN pg_typeof(entregado.qr_token) = 'uuid'::regtype
        THEN replace(entregado.qr_token::text, '-', '') = lower(replace(p_credencial, '-', ''))
        ELSE entregado.qr_token::text = p_credencial
      END THEN 'qr'
      ELSE 'token'
    END);
    INSERT INTO public.logs_validacion_qr (
      pedido_id, cafeteria_id, usuario_id, metodo, resultado, detalle, validado_en
    ) VALUES (
      entregado.id, entregado.cafeteria_id, p_usuario_id, metodo_entrega,
      'entregado', 'Entrega validada', entregado.entregado_en
    );
    RETURN NEXT entregado;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.confirmar_entrega_pedido_auditada(bigint, bigint, text, bigint, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirmar_entrega_pedido_auditada(bigint, bigint, text, bigint, text)
  TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
