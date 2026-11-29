BEGIN;

DO $$
DECLARE
    v_restriccion name;
BEGIN
    FOR v_restriccion IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attname = 'tipo'
        WHERE c.conrelid = 'public.movimientos_wallet'::regclass AND c.contype = 'c'
          AND c.conkey = ARRAY[a.attnum]
          AND pg_get_constraintdef(c.oid) LIKE '%''recarga''%'
          AND pg_get_constraintdef(c.oid) LIKE '%''compra''%'
          AND pg_get_constraintdef(c.oid) LIKE '%''reembolso''%'
    LOOP
        EXECUTE format('ALTER TABLE public.movimientos_wallet DROP CONSTRAINT %I', v_restriccion);
    END LOOP;
END;
$$;
ALTER TABLE public.movimientos_wallet ADD CONSTRAINT movimientos_wallet_tipo_check
    CHECK (tipo IN ('recarga', 'compra', 'reembolso', 'comision_afiliado'));

-- Relación independiente para conservar la inmutabilidad del retiro de V12.
CREATE TABLE IF NOT EXISTS afiliados_privado.abonos_wallet_afiliado (
    referencia uuid PRIMARY KEY REFERENCES public.retiros_afiliado(referencia)
);
ALTER TABLE afiliados_privado.abonos_wallet_afiliado
    ADD COLUMN IF NOT EXISTS movimiento_wallet_id bigint UNIQUE REFERENCES public.movimientos_wallet(id);
REVOKE ALL ON afiliados_privado.abonos_wallet_afiliado FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION afiliados_privado.traspasar_comisiones_a_wallet(p_monto_clp numeric, p_clave_idempotencia text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
    v_estudiante bigint := public.estudiante_afiliacion_id();
    v_abonado boolean;
    v_resultado jsonb;
    v_wallet bigint;
    v_movimiento bigint;
BEGIN
    IF current_setting('transaction_isolation') NOT IN ('read committed', 'read uncommitted') THEN
        RAISE EXCEPTION 'El traspaso requiere aislamiento READ COMMITTED' USING ERRCODE = '25000';
    END IF;
    -- Mismo bloqueo que V14, también frente a retiros de clientes anteriores.
    PERFORM 1 FROM public.usuarios WHERE id = v_estudiante FOR NO KEY UPDATE;
    IF NOT FOUND OR public.estudiante_afiliacion_id() IS DISTINCT FROM v_estudiante THEN
        RAISE EXCEPTION 'Se requiere la sesión de un estudiante activo' USING ERRCODE = '42501';
    END IF;

    SELECT EXISTS (SELECT 1 FROM afiliados_privado.abonos_wallet_afiliado a WHERE a.referencia = r.referencia)
    INTO v_abonado FROM public.retiros_afiliado r
    WHERE r.estudiante_id = v_estudiante AND r.clave_idempotencia = p_clave_idempotencia;
    IF FOUND AND NOT v_abonado THEN
        RETURN jsonb_build_object('ok', false, 'motivo', 'conflicto_idempotencia');
    END IF;

    v_resultado := afiliados_privado.registrar_retiro_simulado(p_monto_clp, p_clave_idempotencia);
    IF v_resultado->>'ok' <> 'true' THEN
        RETURN v_resultado;
    END IF;

    IF v_abonado IS DISTINCT FROM true THEN
        IF p_monto_clp > 2147483647 THEN
            RAISE EXCEPTION 'El abono supera el límite de Wallet' USING ERRCODE = '22003';
        END IF;
        INSERT INTO public.wallets AS w (usuario_id, saldo_actual)
        VALUES (v_estudiante, p_monto_clp::integer)
        ON CONFLICT (usuario_id) DO UPDATE
        SET saldo_actual = w.saldo_actual + EXCLUDED.saldo_actual, actualizado_en = now()
        WHERE w.moneda = 'CLP' AND w.saldo_actual <= 2147483647 - EXCLUDED.saldo_actual
        RETURNING w.id INTO v_wallet;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'La Wallet no admite este abono' USING ERRCODE = '22003';
        END IF;

        INSERT INTO public.movimientos_wallet (wallet_id, tipo, monto, descripcion)
        VALUES (v_wallet, 'comision_afiliado', p_monto_clp::integer, 'Traspaso de ganancias de afiliado')
        RETURNING id INTO v_movimiento;
        INSERT INTO afiliados_privado.abonos_wallet_afiliado (referencia, movimiento_wallet_id)
        VALUES ((v_resultado->>'referencia')::uuid, v_movimiento);
    END IF;

    RETURN v_resultado || jsonb_build_object('destino', 'Wallet de compras');
END;
$$;

CREATE OR REPLACE FUNCTION public.traspasar_comisiones_a_wallet(p_monto_clp numeric, p_clave_idempotencia text)
RETURNS jsonb LANGUAGE sql VOLATILE SECURITY INVOKER SET search_path = '' AS $$
    SELECT afiliados_privado.traspasar_comisiones_a_wallet(p_monto_clp, p_clave_idempotencia);
$$;

REVOKE ALL ON FUNCTION afiliados_privado.traspasar_comisiones_a_wallet(numeric,text),
    public.traspasar_comisiones_a_wallet(numeric,text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION afiliados_privado.traspasar_comisiones_a_wallet(numeric,text),
    public.traspasar_comisiones_a_wallet(numeric,text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
