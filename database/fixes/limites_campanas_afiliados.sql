-- Requiere C03 y el contrato V06–V09 con el beneficio por comprador y código.
BEGIN;

ALTER TABLE public.campanas
    ADD COLUMN tope_comision_clp bigint CHECK (tope_comision_clp BETWEEN 0 AND 9007199254740991),
    ADD COLUMN usos_maximos_por_comprador integer CHECK (usos_maximos_por_comprador > 0);
-- Las campañas existentes conservan la regla de V09 sin asignarles una configuración.
ALTER TABLE public.campanas ALTER COLUMN usos_maximos_por_comprador SET DEFAULT 1;

ALTER FUNCTION public.administrar_campana_afiliados(bigint,bigint,jsonb) SET SCHEMA afiliados_privado;
REVOKE ALL ON FUNCTION afiliados_privado.administrar_campana_afiliados(bigint,bigint,jsonb)
    FROM PUBLIC, anon, authenticated, service_role;

CREATE FUNCTION public.administrar_campana_afiliados(p_cafeteria_id bigint, p_campana_id bigint, p_cambios jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_campos jsonb := p_cambios - ARRAY['tope_comision_clp', 'usos_maximos_por_comprador'];
    v_tope numeric;
    v_usos numeric;
    v_id bigint := p_campana_id;
    v_resultado jsonb;
BEGIN
    IF NOT (p_cambios ?| ARRAY['tope_comision_clp', 'usos_maximos_por_comprador']) OR p_cambios IS NULL THEN
        RETURN afiliados_privado.administrar_campana_afiliados(p_cafeteria_id, p_campana_id, p_cambios);
    END IF;
    IF public.dueno_campana_id(p_cafeteria_id) IS NULL THEN
        RAISE EXCEPTION 'sin_acceso_cafeteria' USING ERRCODE = '42501';
    END IF;
    IF jsonb_typeof(p_cambios) <> 'object' OR p_cambios ? 'pausada' THEN
        RAISE EXCEPTION 'campana_invalida';
    END IF;
    IF p_cambios ? 'tope_comision_clp' AND p_cambios->'tope_comision_clp' <> 'null'::jsonb THEN
        IF jsonb_typeof(p_cambios->'tope_comision_clp') <> 'number' THEN RAISE EXCEPTION 'campana_invalida'; END IF;
        v_tope := (p_cambios->>'tope_comision_clp')::numeric;
        IF v_tope <> trunc(v_tope) OR v_tope NOT BETWEEN 0 AND 9007199254740991 THEN RAISE EXCEPTION 'campana_invalida'; END IF;
    END IF;
    IF p_cambios ? 'usos_maximos_por_comprador' THEN
        IF jsonb_typeof(p_cambios->'usos_maximos_por_comprador') <> 'number' THEN RAISE EXCEPTION 'campana_invalida'; END IF;
        v_usos := (p_cambios->>'usos_maximos_por_comprador')::numeric;
        IF v_usos <> trunc(v_usos) OR v_usos NOT BETWEEN 1 AND 2147483647 THEN RAISE EXCEPTION 'campana_invalida'; END IF;
    END IF;

    IF v_campos <> '{}'::jsonb OR p_campana_id IS NULL THEN
        v_resultado := afiliados_privado.administrar_campana_afiliados(p_cafeteria_id, p_campana_id, v_campos);
        v_id := (v_resultado->>'id')::bigint;
    END IF;

    UPDATE public.campanas c
    SET tope_comision_clp = CASE WHEN p_cambios ? 'tope_comision_clp' THEN v_tope::bigint ELSE c.tope_comision_clp END,
        usos_maximos_por_comprador = coalesce(v_usos::integer, c.usos_maximos_por_comprador),
        actualizado_en = clock_timestamp()
    WHERE c.id = v_id AND c.cafeteria_id = p_cafeteria_id
      AND c.estado <> 'finalizada' AND c.vigencia_hasta > clock_timestamp()
    RETURNING to_jsonb(c) INTO v_resultado;
    IF NOT FOUND THEN
        IF EXISTS (SELECT 1 FROM public.campanas WHERE id = v_id AND cafeteria_id = p_cafeteria_id) THEN
            RAISE EXCEPTION 'campana_finalizada';
        END IF;
        RAISE EXCEPTION 'sin_acceso_cafeteria' USING ERRCODE = '42501';
    END IF;
    RETURN v_resultado;
END;
$$;
REVOKE ALL ON FUNCTION public.administrar_campana_afiliados(bigint,bigint,jsonb) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.administrar_campana_afiliados(bigint,bigint,jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION afiliados_privado.tiene_uso_de_codigo(
    p_usuario bigint, p_afiliacion bigint, p_excluir_pedido bigint DEFAULT NULL
) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT count(*) >= (SELECT coalesce(c.usos_maximos_por_comprador, 1) FROM public.solicitudes_afiliacion s
        JOIN public.campanas c ON c.id = s.campana_id WHERE s.id = p_afiliacion)
    FROM public.movimientos_comision m JOIN public.pedidos p ON p.id = m.pedido_id
    WHERE m.afiliacion_id = p_afiliacion AND m.tipo = 'comision' AND m.estado <> 'revertida'
      AND p.usuario_id = p_usuario AND p.pago_estado = 'pagado' AND p.estado <> 'cancelado'
      AND p.id IS DISTINCT FROM p_excluir_pedido;
$$;

CREATE FUNCTION afiliados_privado.comision_con_tope(p_afiliacion bigint, p_tope bigint, p_comision bigint)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT CASE WHEN p_tope IS NULL THEN p_comision ELSE least(p_comision, greatest(0, p_tope - coalesce(sum(monto_clp), 0)))::bigint END
    FROM public.movimientos_comision WHERE afiliacion_id = p_afiliacion AND tipo = 'comision' AND estado <> 'revertida';
$$;
REVOKE ALL ON FUNCTION afiliados_privado.comision_con_tope(bigint,bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;

-- Conservar las variantes de V08 instaladas y fallar si sus puntos de integración difieren.
DO $migrar$
DECLARE
    v_cotizar text := pg_get_functiondef('afiliados_privado.cotizar_carrito(bigint,jsonb,text)'::regprocedure);
    v_pagar text := pg_get_functiondef('afiliados_privado.procesar_pago(bigint,jsonb,text,text,bigint,text)'::regprocedure);
    v_regla constant text := 'WHEN afiliados_privado.tiene_uso_de_codigo(v_comprador, v_afiliacion.id)';
    v_formula constant text := 'comision := round(total * v_campana.tasa_comision / 100);';
    v_bloqueo constant text := 'FOR SHARE OF s;';
    v_rechazo constant text := 'IF v_cotizacion.total IS DISTINCT FROM p_total_aceptado THEN';
BEGIN
    IF strpos(v_cotizar, v_regla) = 0 OR strpos(v_cotizar, v_formula) = 0
       OR strpos(v_pagar, v_bloqueo) = 0 OR strpos(v_pagar, v_rechazo) = 0 THEN
        RAISE EXCEPTION 'La definición de cotización o pago difiere de la versión esperada; revise las migraciones previas';
    END IF;
    EXECUTE replace(replace(v_cotizar, v_regla,
        'WHEN v_comprador = v_afiliacion.estudiante_id THEN ''codigo_propio'' ' || v_regla), v_formula,
        'comision := afiliados_privado.comision_con_tope(v_afiliacion.id, v_campana.tope_comision_clp, round(total * v_campana.tasa_comision / 100)::bigint);');
    EXECUTE replace(replace(v_pagar, v_bloqueo, 'FOR NO KEY UPDATE OF s;'), v_rechazo,
        'IF v_motivo IN (''codigo_propio'', ''beneficio_usado'', ''codigo_invalido'') OR v_cotizacion.total IS DISTINCT FROM p_total_aceptado THEN');
    v_cotizar := pg_get_functiondef('afiliados_privado.cotizar_carrito(bigint,jsonb,text)'::regprocedure);
    v_pagar := pg_get_functiondef('afiliados_privado.procesar_pago(bigint,jsonb,text,text,bigint,text)'::regprocedure);
    IF strpos(v_cotizar, 'WHEN v_comprador = v_afiliacion.estudiante_id THEN ''codigo_propio'' ' || v_regla) = 0
       OR strpos(v_cotizar, 'afiliados_privado.comision_con_tope(v_afiliacion.id, v_campana.tope_comision_clp,') = 0
       OR strpos(v_pagar, 'FOR NO KEY UPDATE OF s;') = 0
       OR strpos(v_pagar, 'IF v_motivo IN (''codigo_propio'', ''beneficio_usado'', ''codigo_invalido'') OR') = 0 THEN
        RAISE EXCEPTION 'La cotización o el pago no incorporaron las reglas de campaña esperadas';
    END IF;
END;
$migrar$;

NOTIFY pgrst, 'reload schema';
COMMIT;
