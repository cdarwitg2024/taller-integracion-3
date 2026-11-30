/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * useDisponibilidadProductos: suscribe cambios de productos filtrados por cafetería, expone cambios/connected y libera el canal al salir o cambiar de alcance.
 * Continúa: lib/supabase.ts::supabase.channel; screens/MenuScreen.js::MenuScreen consume cambios para actualizar su catálogo.
 * Evidencia: 8726993, e18ecf3. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */

// CAM-306 · Funciones vigentes en este archivo.
// - Absorbida de Ariel2200: `useDisponibilidadProductos` mantiene la suscripción Realtime a `productos` por cafetería.
// - Aportes de Elias: bloque de reactivación que fuerza recarga aunque falte `payload.old` y propagación del `precio` al catálogo.
// Flujo: Supabase `productos` → este hook → `MenuScreen` → `fetchProducts({ silent: true })`; `aplicarCambioProducto` solo se usa en pruebas.

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

/**
 * Suscripción en vivo a la disponibilidad de los productos de una cafetería.
 *
 * FR-10 — la lista se actualiza sola cuando cambia el stock o el estado de un
 * producto, sin cerrar y abrir la app.
 *
 * Qué resuelve:
 *   - Suscripción a `productos` (UPDATE de stock/activo, INSERT y DELETE)
 *   - Detecta cambios y expone solo el id afectado, para que la pantalla
 *     aplique el cambio sin volver a traer toda la lista
 *   - No deja suscripciones duplicadas: guarda el canal en una ref y lo
 *     remueve antes de crear otro
 *   - Libera la suscripción (removeChannel) al salir de la pantalla
 *
 * Notar que el filtro `cafeteria_id=eq.X` viene del servidor de Realtime, así
 * que un producto de otra cafetería ni siquiera llega al callback.
 *
 * Uso:
 *   const { connected, cambios } = useDisponibilidadProductos(cafeteriaId);
 */
export const useDisponibilidadProductos = (cafeteriaId) => {
  const [connected, setConnected] = useState(false);
  const [cambios, setCambios] = useState([]);

  // Ref, no estado: no queremos re-renderizar al crear el canal
  const canalRef = useRef(null);

  // Ref del id de cafetería para que el callback no quede obsoleto
  const cafeteriaRef = useRef(cafeteriaId);
  cafeteriaRef.current = cafeteriaId;

  // false apenas se desmonta: el callback del canal deja de tocar el estado
  const vivo = useRef(true);

  useEffect(() => {
    if (!cafeteriaId) return undefined;

    vivo.current = true;

    // Por si el efecto se re-ejecuta, cerramos el canal anterior ANTES de abrir
    // uno nuevo. Sin esto se acumularían suscripciones y cada cambio dispararía
    // el callback N veces.
    if (canalRef.current) {
      supabase.removeChannel(canalRef.current);
      canalRef.current = null;
    }

    const canal = supabase
      .channel(`productos-cafeteria-${cafeteriaId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'productos',
          filter: `cafeteria_id=eq.${cafeteriaId}`,
        },
        (payload) => {
          const nuevo = payload.new;
          if (!nuevo) return;
          const activo = nuevo.activo !== false && nuevo.activo !== null;
          const eliminado = Boolean(nuevo.eliminado_en);
          // Si se reactiva un producto (pasa a activo y sin eliminación),
          // no está en la lista actual filtrada por activo=true. Forzamos recarga
          // para incorporarlo sin duplicados y con toda su información.
          if (activo && !eliminado) {
            const anterior = payload.old || {};
            const sinOld = !payload.old || Object.keys(anterior).length === 0;
            const estabaInactivo = anterior.activo === false || anterior.activo === null || Boolean(anterior.eliminado_en);
            // Fallback: si Realtime no entrega payload.old, tratamos como posible
            // reactivación para no depender únicamente de ese campo.
            if (estabaInactivo || sinOld) {
              setCambios((prev) => [{ recargar: true, ts: Date.now() }, ...prev.slice(0, 19)]);
              return;
            }
          }
          setCambios((prev) => [
            {
              id: Number(nuevo.id),
              stock: Number(nuevo.stock) || 0,
              // El precio también viaja: un cambio de precio debe verse en el
              // menú sin recargar, igual que el stock.
              precio: Number(nuevo.precio),
              activo: nuevo.activo,
              eliminadoEn: nuevo.eliminado_en ?? null,
              ts: Date.now(),
            },
            // Solo guardamos los últimos cambios: la pantalla consume el
            // primero y descarta el resto, no hace falta acumular historial.
            ...prev.slice(0, 19),
          ]);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'productos',
          filter: `cafeteria_id=eq.${cafeteriaId}`,
        },
        // Un producto nuevo no se puede "parchear": hay que recargar la lista
        (payload) => setCambios((prev) => [{ recargar: true, ts: Date.now() }, ...prev.slice(0, 19)])
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'productos',
          filter: `cafeteria_id=eq.${cafeteriaId}`,
        },
        (payload) =>
          setCambios((prev) => [
            { eliminadoId: Number(payload.old?.id), ts: Date.now() },
            ...prev.slice(0, 19),
          ])
      )
      .subscribe((status) => {
        if (!vivo.current) return;

        const ok = status === 'SUBSCRIBED';
        setConnected(ok);

        // Solo se avisa de los fallos REALES. `CLOSED` es lo que emite
        // removeChannel en la limpieza: es esperado, no es un error, y
        // loguearlo ensuciaba la consola en cada cambio de pantalla.
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn(`[FR-10] Suscripción de productos: ${status}`);
        }
      });

    canalRef.current = canal;

    // Limpieza al salir de la pantalla: sin esto la suscripción sigue viva y
    // la app queda escuchando cambios para siempre.
    //
    // `vivo` evita que el callback del canal dispare setState DESPUÉS del
    // desmontaje. `removeChannel` provoca un estado CLOSED que, si se reportara,
    // generaría un setState sobre un componente ya desmontado.
    return () => {
      vivo.current = false;
      supabase.removeChannel(canal);
      canalRef.current = null;
    };
  }, [cafeteriaId]);

  return { connected, cambios };
};

export default useDisponibilidadProductos;
