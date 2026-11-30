-- Expone la fecha de creación de la solicitud al estudiante autenticado.
-- Requiere C05 (exponer_solicitudes_afiliacion.sql) y sus dependencias de V04.
-- Idempotente: reemplaza la firma anterior de la RPC para agregar creado_en.
BEGIN;

DROP FUNCTION IF EXISTS public.consultar_mis_solicitudes_afiliacion();

CREATE FUNCTION public.consultar_mis_solicitudes_afiliacion()
RETURNS TABLE (id bigint, cafeteria_id bigint, campana_id bigint, estado text, codigo text,
               codigo_activo boolean, creado_en timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_estudiante bigint := public.estudiante_afiliacion_id();
BEGIN
    IF v_estudiante IS NULL THEN
        RAISE EXCEPTION 'estudiante_requerido' USING ERRCODE = '42501';
    END IF;
    RETURN QUERY
    SELECT s.id, c.cafeteria_id, s.campana_id, s.estado, s.codigo, s.codigo_activo, s.creado_en
    FROM public.solicitudes_afiliacion s JOIN public.campanas c ON c.id = s.campana_id
    WHERE s.estudiante_id = v_estudiante ORDER BY s.creado_en DESC, s.id DESC;
END;
$$;

REVOKE ALL ON FUNCTION
    public.consultar_mis_solicitudes_afiliacion()
    FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION
    public.consultar_mis_solicitudes_afiliacion()
    TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
