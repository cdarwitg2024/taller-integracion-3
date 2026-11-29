-- Aplicar después de crear_solicitudes_stock.sql.
BEGIN;

CREATE OR REPLACE FUNCTION public.resolver_reposicion_stock(
    p_solicitud_id bigint, p_cafeteria_id bigint, p_estado text
)
RETURNS SETOF public.solicitudes_stock
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_dueno bigint;
    v_solicitud public.solicitudes_stock%ROWTYPE;
BEGIN
    IF p_estado IS NULL OR p_estado NOT IN ('aprobado', 'rechazado') THEN
        RAISE EXCEPTION 'Resolución inválida.' USING ERRCODE = '22023';
    END IF;

    SELECT u.id INTO v_dueno
    FROM public.usuarios u
    JOIN public.roles r ON r.id = u.rol_id
    WHERE u.auth_user_id = auth.uid()
      AND u.activo IS TRUE AND r.activo IS TRUE
      AND r.nombre IN ('dueño', 'dueno')
      AND EXISTS (
          SELECT 1 FROM public.cafeteria_usuarios cu
          WHERE cu.usuario_id = u.id AND cu.cafeteria_id = p_cafeteria_id
      );

    IF v_dueno IS NULL THEN
        RAISE EXCEPTION 'La solicitud ya fue resuelta o no tienes permiso para resolverla.'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.solicitudes_stock
       SET estado = p_estado, fecha_respuesta = statement_timestamp(),
           usuario_responde_id = v_dueno
     WHERE id = p_solicitud_id AND cafeteria_id = p_cafeteria_id AND estado = 'pendiente'
     RETURNING * INTO v_solicitud;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    IF p_estado = 'aprobado' THEN
        -- UPDATE bloquea la fila y suma sobre el stock vigente tras cualquier venta concurrente.
        UPDATE public.productos p
           SET stock = p.stock + v_solicitud.cantidad_solicitada,
               actualizado_en = statement_timestamp()
         WHERE p.id = v_solicitud.producto_id
           AND p.cafeteria_id = p_cafeteria_id AND p.eliminado_en IS NULL
           AND p.stock >= 0 AND v_solicitud.cantidad_solicitada > 0
           AND p.stock::bigint + v_solicitud.cantidad_solicitada <= 2147483647;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'No se pudo incrementar el stock. La solicitud sigue pendiente.'
                USING ERRCODE = '22023';
        END IF;
    END IF;

    RETURN NEXT v_solicitud;
END;
$$;

REVOKE ALL ON FUNCTION public.resolver_reposicion_stock(bigint, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resolver_reposicion_stock(bigint, bigint, text) TO authenticated;
REVOKE UPDATE ON public.solicitudes_stock FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS solicitudes_stock_update_dueno ON public.solicitudes_stock;

COMMIT;
