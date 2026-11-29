BEGIN;

-- Se ejecuta dentro de ambas variantes de procesar_pago. Un rechazo revierte
-- toda la compra; recuperar un comprobante existente no inserta un pedido.
CREATE OR REPLACE FUNCTION public.validar_franja_retiro_en_pago()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
    v_apertura time;
    v_cierre time;
    v_ahora integer;
    v_desde integer;
    v_hasta integer;
    v_inicio integer;
    v_fin integer;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF lower(OLD.pago_estado) = 'pagado' AND lower(OLD.metodo_pago) = 'wallet'
           AND ROW(OLD.cafeteria_id, OLD.franja_retiro) IS NOT DISTINCT FROM
               ROW(NEW.cafeteria_id, NEW.franja_retiro) THEN
            RETURN NEW;
        END IF;
    END IF;

    SELECT c.hora_apertura, c.hora_cierre INTO v_apertura, v_cierre
    FROM public.cafeterias c WHERE c.id = NEW.cafeteria_id
    FOR SHARE;
    v_ahora := floor(extract(epoch FROM (clock_timestamp() AT TIME ZONE 'America/Santiago')::time) / 60);

    IF v_apertura IS NULL OR v_cierre IS NULL OR v_apertura = v_cierre
       OR extract(second FROM v_apertura) <> 0 OR extract(second FROM v_cierre) <> 0
       OR v_apertura >= '24:00'::time OR v_cierre >= '24:00'::time
       OR NEW.franja_retiro IS NULL OR
       NEW.franja_retiro !~ '^([01][0-9]|2[0-3]):[0-5][0-9]-([01][0-9]|2[0-3]):[0-5][0-9]$' THEN
        RAISE EXCEPTION 'franja_retiro_no_disponible' USING ERRCODE = '22023';
    END IF;

    v_desde := extract(epoch FROM v_apertura) / 60;
    v_hasta := extract(epoch FROM v_cierre) / 60;
    v_inicio := extract(epoch FROM split_part(NEW.franja_retiro, '-', 1)::time) / 60;
    v_fin := extract(epoch FROM split_part(NEW.franja_retiro, '-', 2)::time) / 60;
    IF v_hasta < v_desde THEN
        IF v_ahora < v_hasta THEN
            v_ahora := v_ahora + 1440;
        END IF;
        v_hasta := v_hasta + 1440;
        IF v_inicio < v_desde THEN
            v_inicio := v_inicio + 1440;
        END IF;
        IF v_fin <= v_desde THEN
            v_fin := v_fin + 1440;
        END IF;
    END IF;

    IF v_inicio < greatest(v_desde, v_ahora) OR v_inicio >= v_hasta
       OR mod(v_inicio - v_desde, 15) <> 0 OR v_fin <> least(v_inicio + 15, v_hasta) THEN
        -- El cliente anterior envía el cuarto de hora en curso para retiro inmediato.
        IF v_ahora >= v_desde AND v_ahora < v_hasta
           AND mod(v_inicio, 15) = 0 AND v_fin = v_inicio + 15
           AND v_ahora >= v_inicio AND v_ahora < v_fin THEN
            RETURN NEW;
        END IF;
        RAISE EXCEPTION 'franja_retiro_no_disponible' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_franja_retiro_en_pago ON public.pedidos;
CREATE TRIGGER trg_validar_franja_retiro_en_pago
    BEFORE INSERT OR UPDATE OF cafeteria_id, franja_retiro, pago_estado, metodo_pago
    ON public.pedidos FOR EACH ROW
    WHEN (lower(NEW.pago_estado) = 'pagado' AND lower(NEW.metodo_pago) = 'wallet')
    EXECUTE FUNCTION public.validar_franja_retiro_en_pago();

COMMIT;
