-- Requiere C03 y el contrato V06–V09 con el beneficio por comprador y código.
BEGIN;

ALTER TABLE public.campanas
    ADD COLUMN IF NOT EXISTS tope_comision_clp bigint CHECK (tope_comision_clp BETWEEN 0 AND 9007199254740991),
    ADD COLUMN IF NOT EXISTS usos_maximos_por_comprador integer CHECK (usos_maximos_por_comprador > 0);
-- Las campañas existentes conservan la regla de V09 sin asignarles una configuración.
ALTER TABLE public.campanas
    ALTER COLUMN usos_maximos_por_comprador DROP NOT NULL,
    ALTER COLUMN usos_maximos_por_comprador SET DEFAULT 1;

DO $$
BEGIN
    IF to_regprocedure('afiliados_privado.administrar_campana_afiliados(bigint,bigint,jsonb)') IS NULL THEN
        ALTER FUNCTION public.administrar_campana_afiliados(bigint,bigint,jsonb) SET SCHEMA afiliados_privado;
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION afiliados_privado.administrar_campana_afiliados(bigint,bigint,jsonb)
    FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.administrar_campana_afiliados(p_cafeteria_id bigint, p_campana_id bigint, p_cambios jsonb)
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

CREATE OR REPLACE FUNCTION afiliados_privado.comision_con_tope(p_afiliacion bigint, p_tope bigint, p_comision bigint)
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
    SELECT CASE WHEN p_tope IS NULL THEN p_comision ELSE least(p_comision, greatest(0, p_tope - coalesce(sum(monto_clp), 0)))::bigint END
    FROM public.movimientos_comision WHERE afiliacion_id = p_afiliacion AND tipo = 'comision' AND estado <> 'revertida';
$$;
REVOKE ALL ON FUNCTION afiliados_privado.comision_con_tope(bigint,bigint,bigint) FROM PUBLIC, anon, authenticated, service_role;

-- Derivadas de V06–V09. Ante una variante desconocida, revisar antes de sobrescribir.
DO $$
BEGIN
    IF (SELECT md5(regexp_replace(prosrc, '[[:space:]]+', ' ', 'g')) FROM pg_proc
        WHERE oid = 'afiliados_privado.cotizar_carrito(bigint,jsonb,text)'::regprocedure)
       NOT IN ('5642b83f592f1b5827f00770607900fd', 'f2af5c7bf44c9bf2fb8b71b60be07000', 'f2af5c7bf44c9bf2fb8b71b60be07000')
       OR (SELECT md5(regexp_replace(prosrc, '[[:space:]]+', ' ', 'g')) FROM pg_proc
        WHERE oid = 'afiliados_privado.procesar_pago(bigint,jsonb,text,text,bigint,text)'::regprocedure)
       NOT IN ('9f7e3cdc6a92b49b8dab372f3f5ccae6', '3f2a9a915bff2061c7aaac22652bf09a') THEN
        RAISE EXCEPTION 'Cotización o pago difieren de V06–V09 auditadas; revisar la definición instalada';
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION afiliados_privado.cotizar_carrito(
    p_cafeteria_id bigint, p_items jsonb, p_codigo text
)
RETURNS TABLE (subtotal bigint, descuento_afiliado bigint, total bigint, comision bigint, motivo text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_comprador bigint;
    v_item jsonb;
    v_codigo text := upper(btrim(coalesce(p_codigo, '')));
    v_campana public.campanas;
    v_afiliacion public.solicitudes_afiliacion;
    v_normal numeric;
    v_oferta numeric;
    v_productos integer;
    v_encontrados integer;
BEGIN
    SELECT u.id INTO v_comprador FROM public.usuarios u
    JOIN public.roles r ON r.id = u.rol_id
    WHERE u.auth_user_id = auth.uid() AND u.activo AND r.activo;
    IF v_comprador IS NULL THEN
        RAISE EXCEPTION 'Se requiere la sesión de un usuario activo' USING ERRCODE = '42501';
    END IF;
    IF p_cafeteria_id IS NULL OR p_cafeteria_id <= 0 THEN
        RAISE EXCEPTION 'cafeteria_invalida' USING ERRCODE = '22023';
    END IF;
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'items_invalidos' USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_items) NOT BETWEEN 1 AND 100 THEN
        RAISE EXCEPTION 'El carrito requiere entre 1 y 100 líneas' USING ERRCODE = '22023';
    END IF;
    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
        IF jsonb_typeof(v_item) <> 'object'
           OR jsonb_typeof(v_item->'producto_id') IS DISTINCT FROM 'number'
           OR jsonb_typeof(v_item->'cantidad') IS DISTINCT FROM 'number'
           OR (v_item->>'producto_id') !~ '^[1-9][0-9]{0,18}$'
           OR (v_item->>'cantidad') !~ '^[1-9][0-9]{0,3}$' THEN
            RAISE EXCEPTION 'items_invalidos' USING ERRCODE = '22023';
        END IF;
        IF (v_item->>'producto_id')::numeric > 9223372036854775807
           OR (v_item->>'cantidad')::integer > 1000 THEN
            RAISE EXCEPTION 'items_fuera_de_limite' USING ERRCODE = '22023';
        END IF;
    END LOOP;
    IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_items) AS i(producto_id bigint, cantidad integer)
        GROUP BY i.producto_id HAVING sum(i.cantidad) > 1000) THEN
        RAISE EXCEPTION 'cantidad_fuera_de_limite' USING ERRCODE = '22023';
    END IF;

    WITH items AS (
        SELECT i.producto_id, sum(i.cantidad) AS cantidad
        FROM jsonb_to_recordset(p_items) AS i(producto_id bigint, cantidad integer)
        GROUP BY i.producto_id
    ), precios AS MATERIALIZED (
        SELECT i.cantidad, p.id, round(p.precio) AS precio_base,
            round(public.precio_promocional(p.id, p.cafeteria_id, p.precio)) AS precio
        FROM items i LEFT JOIN public.productos p ON p.id = i.producto_id
          AND p.cafeteria_id = p_cafeteria_id AND p.activo AND p.eliminado_en IS NULL
          AND p.precio BETWEEN 1 AND 99999999.99
    )
    SELECT count(*), count(id),
        coalesce(sum(precio * cantidad) FILTER (WHERE precio >= precio_base), 0),
        coalesce(sum(precio * cantidad) FILTER (WHERE precio < precio_base), 0)
    INTO v_productos, v_encontrados, v_normal, v_oferta FROM precios;
    IF v_productos <> v_encontrados THEN
        RAISE EXCEPTION 'producto_no_disponible' USING ERRCODE = '22023';
    END IF;
    subtotal := v_normal + v_oferta;
    descuento_afiliado := 0;
    total := subtotal;
    comision := 0;
    motivo := 'sin_codigo';
    IF v_codigo <> '' THEN
        -- Los códigos pendientes/rechazados son NULL por V04. No revelar sus IDs.
        SELECT s.* INTO v_afiliacion FROM public.solicitudes_afiliacion s
        JOIN public.campanas c ON c.id = s.campana_id
        JOIN public.usuarios u ON u.id = s.estudiante_id AND u.activo
        JOIN public.roles r ON r.id = u.rol_id AND r.activo AND lower(r.nombre) = 'estudiante'
        WHERE s.codigo = v_codigo AND c.cafeteria_id = p_cafeteria_id;
        IF NOT FOUND OR v_afiliacion.estado <> 'aprobada' THEN
            motivo := 'codigo_invalido';
        ELSIF NOT v_afiliacion.codigo_activo THEN
            motivo := 'codigo_desactivado';
        ELSE
            SELECT c.* INTO v_campana FROM public.campanas c WHERE c.id = v_afiliacion.campana_id;
            motivo := CASE
                WHEN v_campana.estado = 'pausada' THEN 'campana_pausada'
                WHEN v_campana.estado = 'finalizada' OR v_campana.vigencia_hasta <= statement_timestamp() THEN 'campana_finalizada'
                WHEN v_campana.vigencia_desde > statement_timestamp() THEN 'campana_no_iniciada'
                WHEN v_campana.estado NOT IN ('activa', 'aceptada') THEN 'campana_no_activa'
                WHEN NOT v_campana.confirmada_por_dueno
                    OR v_campana.version_confirmada IS DISTINCT FROM v_campana.version_condiciones THEN 'campana_no_aceptada'
                WHEN v_campana.tasa_descuento_oferta IS NULL THEN 'condiciones_incompletas'
                WHEN v_comprador = v_afiliacion.estudiante_id THEN 'codigo_propio'
                WHEN afiliados_privado.tiene_uso_de_codigo(v_comprador, v_afiliacion.id) THEN 'beneficio_usado'
                ELSE NULL END;
            IF motivo IS NULL THEN
                descuento_afiliado := round(v_normal * v_campana.tasa_descuento / 100)
                    + round(v_oferta * v_campana.tasa_descuento_oferta / 100);
                total := subtotal - descuento_afiliado;
                IF v_comprador <> v_afiliacion.estudiante_id THEN
                    comision := afiliados_privado.comision_con_tope(v_afiliacion.id, v_campana.tope_comision_clp, round(total * v_campana.tasa_comision / 100)::bigint);
                END IF;
            END IF;
        END IF;
    END IF;
    RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION afiliados_privado.procesar_pago(
    p_cafeteria_id bigint, p_items jsonb, p_franja_retiro text,
    p_codigo text, p_total_aceptado bigint, p_clave_idempotencia text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_usuario bigint;
    v_wallet public.wallets;
    v_solicitud jsonb;
    v_intento afiliados_privado.intentos_pago;
    v_resultado jsonb;
    v_codigo text := upper(btrim(coalesce(p_codigo, '')));
    v_afiliacion public.solicitudes_afiliacion;
    v_campana public.campanas;
    v_cotizacion record;
    v_detalles jsonb;
    v_producto record;
    v_stock integer;
    v_pedido public.pedidos;
    v_metodo bigint;
    v_qr text;
    v_retiro text;
    v_motivo text;
BEGIN
    SELECT u.id INTO v_usuario FROM public.usuarios u JOIN public.roles r ON r.id=u.rol_id
    WHERE u.auth_user_id=auth.uid() AND u.activo AND r.activo;
    IF v_usuario IS NULL THEN
        RAISE EXCEPTION 'sin_sesion' USING ERRCODE='42501';
    END IF;
    IF p_clave_idempotencia IS NULL OR length(p_clave_idempotencia) NOT BETWEEN 1 AND 128
        OR btrim(p_clave_idempotencia)=''
        OR p_total_aceptado IS NULL OR p_total_aceptado < 0
        OR p_franja_retiro IS NULL OR btrim(p_franja_retiro)='' THEN
        RAISE EXCEPTION 'confirmacion_invalida' USING ERRCODE='22023';
    END IF;
    v_solicitud := jsonb_build_object('cafeteria',p_cafeteria_id,'items',p_items,
        'franja',p_franja_retiro,'codigo',v_codigo,'total',p_total_aceptado);
    -- Serializa la misma clave antes de consultar el resultado, incluso si cambió el catálogo.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
        'V08:'||v_usuario::text||':'||p_clave_idempotencia,0));
    SELECT * INTO v_intento FROM afiliados_privado.intentos_pago
    WHERE usuario_id=v_usuario AND clave=p_clave_idempotencia;
    IF FOUND THEN
        IF v_intento.solicitud IS DISTINCT FROM v_solicitud THEN
            RETURN jsonb_build_object('ok',false,'motivo','clave_reintento_en_conflicto','cobrado',false);
        END IF;
        RETURN v_intento.resultado;
    END IF;

    -- V06 valida identidad, estructura, cantidades y pertenencia de productos antes de bloquear.
    PERFORM * FROM afiliados_privado.cotizar_carrito(p_cafeteria_id,p_items,NULL);
    <<compra>>
    BEGIN
        -- Orden compatible con el pago con stock: productos por ID -> Wallet -> V07.
        FOR v_producto IN
            SELECT p.id,p.stock,sum(i.cantidad) AS cantidad
            FROM jsonb_to_recordset(p_items) AS i(producto_id bigint,cantidad integer)
            JOIN public.productos p ON p.id=i.producto_id
            GROUP BY p.id ORDER BY p.id
        LOOP
            SELECT stock INTO v_stock FROM public.productos WHERE id=v_producto.id FOR UPDATE;
            IF v_stock < v_producto.cantidad OR v_stock IS NULL THEN
                v_resultado := jsonb_build_object('ok',false,'motivo','stock_insuficiente','cobrado',false);
                EXIT compra;
            END IF;
        END LOOP;
        SELECT * INTO v_wallet FROM public.wallets WHERE usuario_id=v_usuario FOR UPDATE;
        IF NOT FOUND THEN
            v_resultado := jsonb_build_object('ok',false,'motivo','sin_wallet','cobrado',false);
            EXIT compra;
        END IF;
        PERFORM afiliados_privado.bloquear_comprador(v_usuario,p_cafeteria_id);

        -- Mismo orden que V05: afiliación antes de campaña. Bloquea desactivación y pausa.
        SELECT s.* INTO v_afiliacion FROM public.solicitudes_afiliacion s
        JOIN public.campanas c ON c.id=s.campana_id
        WHERE s.codigo=v_codigo AND c.cafeteria_id=p_cafeteria_id FOR NO KEY UPDATE OF s;
        IF FOUND THEN
            SELECT * INTO v_campana FROM public.campanas WHERE id=v_afiliacion.campana_id FOR SHARE;
            -- statement_timestamp de V06 puede ser anterior a una espera por bloqueos.
            IF v_campana.vigencia_hasta <= clock_timestamp() THEN v_motivo := 'campana_finalizada';
            ELSIF v_campana.vigencia_desde > clock_timestamp() THEN v_motivo := 'campana_no_iniciada';
            END IF;
        END IF;
        -- Cotización y precios unitarios comparten la misma instantánea SQL.
        SELECT q.*, (
            SELECT jsonb_agg(jsonb_build_object('producto_id',p.id,'cantidad',i.cantidad,
                'precio_unitario',round(public.precio_promocional(p.id,p.cafeteria_id,p.precio)),
                'subtotal',round(public.precio_promocional(p.id,p.cafeteria_id,p.precio))*i.cantidad) ORDER BY p.id)
            FROM (SELECT producto_id,sum(cantidad) AS cantidad
                FROM jsonb_to_recordset(p_items) AS x(producto_id bigint,cantidad integer) GROUP BY producto_id) i
            JOIN public.productos p ON p.id=i.producto_id
        ) AS detalles INTO v_cotizacion
        FROM afiliados_privado.cotizar_carrito(p_cafeteria_id,p_items,
            CASE WHEN v_motivo IS NULL THEN v_codigo ELSE NULL END) q;
        v_detalles := v_cotizacion.detalles;
        v_motivo := coalesce(v_motivo,v_cotizacion.motivo);
        IF v_motivo IN ('codigo_propio', 'beneficio_usado', 'codigo_invalido') OR v_cotizacion.total IS DISTINCT FROM p_total_aceptado THEN
            v_resultado := jsonb_build_object('ok',false,'error','precio_actualizado',
                'motivo',coalesce(v_motivo,'precio_actualizado'),'total_aceptado',p_total_aceptado,
                'total_actualizado',v_cotizacion.total,'descuento_afiliado',v_cotizacion.descuento_afiliado,'cobrado',false);
            EXIT compra;
        END IF;
        -- El cliente legacy todavía envía precio_esperado por línea.
        IF EXISTS (SELECT FROM jsonb_array_elements(p_items) i JOIN jsonb_array_elements(v_detalles) d
            ON (i->>'producto_id')::bigint=(d->>'producto_id')::bigint
            WHERE i ? 'precio_esperado' AND (i->>'precio_esperado')::numeric IS DISTINCT FROM (d->>'precio_unitario')::numeric) THEN
            v_resultado := jsonb_build_object('ok',false,'motivo','precio_actualizado',
                'total_actualizado',v_cotizacion.total,'cobrado',false);
            EXIT compra;
        END IF;
        IF v_wallet.saldo_actual IS NULL OR v_wallet.saldo_actual < v_cotizacion.total THEN
            v_resultado := jsonb_build_object('ok',false,'motivo','saldo_insuficiente','cobrado',false);
            EXIT compra;
        END IF;

        -- Ninguna escritura de negocio ocurre antes de la reconfirmación y los rechazos.
        UPDATE public.productos p SET stock=p.stock-(d->>'cantidad')::integer,actualizado_en=clock_timestamp()
        FROM jsonb_array_elements(v_detalles) d WHERE p.id=(d->>'producto_id')::bigint;
        UPDATE public.wallets SET saldo_actual=saldo_actual-v_cotizacion.total,actualizado_en=clock_timestamp()
        WHERE id=v_wallet.id RETURNING * INTO v_wallet;
        v_qr := public.generar_token_retiro('CF-',20);
        v_retiro := public.generar_token_retiro('',8);
        INSERT INTO public.pedidos(usuario_id,cafeteria_id,total,estado,pago_estado,metodo_pago,
            franja_retiro,qr_token,codigo_retiro_diario,qr_usado,stock_descontado)
        VALUES(v_usuario,p_cafeteria_id,v_cotizacion.total,'pendiente','pagado','wallet',
            p_franja_retiro,v_qr,v_retiro,false,true) RETURNING * INTO v_pedido;
        INSERT INTO public.detalles_pedido(pedido_id,producto_id,cantidad,precio_unitario,subtotal)
        SELECT v_pedido.id,d.producto_id,d.cantidad,d.precio_unitario,d.subtotal
        FROM jsonb_to_recordset(v_detalles) AS d(producto_id bigint,cantidad integer,precio_unitario numeric,subtotal numeric);
        SELECT id INTO STRICT v_metodo FROM public.metodos_pago WHERE codigo='WALLET';
        INSERT INTO public.pagos(pedido_id,metodo_pago_id,monto,estado,es_simulado,referencia_transaccion)
        VALUES(v_pedido.id,v_metodo,v_cotizacion.total,'aprobado',false,'wallet-pedido-'||v_pedido.id::text);
        INSERT INTO public.movimientos_wallet(wallet_id,pedido_id,tipo,monto,descripcion)
        VALUES(v_wallet.id,v_pedido.id,'compra',-v_cotizacion.total,'Compra cafeteria #'||p_cafeteria_id::text);
        IF v_motivo IS NULL THEN
            INSERT INTO public.movimientos_comision(afiliacion_id,pedido_id,tipo,base_calculo_clp,tasa_comision,monto_clp)
            VALUES(v_afiliacion.id,v_pedido.id,'comision',v_cotizacion.total,v_campana.tasa_comision,v_cotizacion.comision);
        END IF;
        v_resultado := jsonb_build_object('ok',true,'pedido_id',v_pedido.id,'codigo_pedido',v_pedido.codigo_pedido,
            'total',v_cotizacion.total,'total_pagado',v_cotizacion.total,'subtotal',v_cotizacion.subtotal,
            'descuento_afiliado',v_cotizacion.descuento_afiliado,'comision',v_cotizacion.comision,
            'saldo_restante',v_wallet.saldo_actual,'estado','pendiente','pago_estado','pagado',
            'franja_retiro',p_franja_retiro,'qr_token',v_qr,'codigo_retiro_diario',v_retiro,'codigo_retiro',v_retiro);
    END compra;
    INSERT INTO afiliados_privado.intentos_pago(usuario_id,clave,solicitud,resultado)
    VALUES(v_usuario,p_clave_idempotencia,v_solicitud,v_resultado);
    RETURN v_resultado;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
