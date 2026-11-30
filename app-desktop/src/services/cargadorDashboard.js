// cambiarCafeteria invalida la consulta anterior. ejecutarCarga lee ./pedidosService.js (getAll) y reúne
// los indicadores. refrescar repite la consulta y desmontar invalida resultados pendientes.
/* crearCargadorDashboard coordina la carga de los datos del panel y descarta respuestas antiguas
 * al cambiar de cafetería. El resultado vigente se publica en el estado del dashboard. */

// CAM-306 · Funciones vigentes en este archivo.
// - Absorbidas de Diego24Vas: `normalizarCafeteriaId`, `crearEstadoInicialDashboard`, `crearCargadorDashboard`; fijan la clave, el estado inicial y descartan respuestas tardías sin perder datos buenos.
// Flujo: `pages/dueno/Dashboard.jsx` → `crearCargadorDashboard` → `pedidosService` y `resumenComisiones` → estado del propio Dashboard.

import { pedidosService as pedidosServiceOriginal } from './pedidosService';
import { resumenComisiones as resumenComisionesOriginal } from './resumenComisiones';

export function normalizarCafeteriaId(id) {
  return id === null || id === undefined ? null : String(id).trim() || null;
}

export function crearEstadoInicialDashboard(cafeteriaId = null) {
  return {
    cafeteriaId,
    stats: null,
    pedidos: [],
    salesData: [],
    topProducts: [],
    resumenComisiones: null,
    loading: true,
    dbError: null,
    comisionesError: null,
    ultimaActualizacionExitosa: null,
  };
}

/**
 * Controlador de ciclo de vida y carga para el Dashboard del dueño (S3-T2).
 * Responsabilidades:
 * 1. Invalidar cargas pendientes ante cambio de cafetería o desmontaje.
 * 2. Descartar respuestas desordenadas/invertidas (out-of-order responses).
 * 3. Limpiar inmediatamente los indicadores del contexto anterior para no mostrarlos
 *    mientras se procesa una nueva cafetería.
 */
export function crearCargadorDashboard({
  pedidosService = pedidosServiceOriginal,
  resumenComisiones = resumenComisionesOriginal,
  onEstadoCambiado = () => {},
  obtenerFechaActual = () => new Date().toISOString(),
} = {}) {
  let requestId = 0;
  let activo = true;
  let cargando = false;
  let cafeteriaActual = null;

  let estado = crearEstadoInicialDashboard();

  const notificar = () => {
    if (activo && onEstadoCambiado) {
      onEstadoCambiado({ ...estado });
    }
  };

  const ejecutarCarga = async (cafeteria, currentRequestId, showLoading) => {
    cargando = true;
    if (showLoading) {
      estado.loading = true;
      estado.dbError = null;
      estado.comisionesError = null;
      notificar();
    }

    try {
      const pedidosRes = await pedidosService.getAll({ cafeteriaId: cafeteria });
      if (!activo || currentRequestId !== requestId) return;

      const [resStats, resSales, resTop, resumen] = await Promise.all([
        pedidosService.getEstadisticas(pedidosRes),
        pedidosService.getVentasPorHora(pedidosRes),
        pedidosService.getTopProductos(pedidosRes),
        resumenComisiones.obtener(cafeteria).then(
          (datos) => ({ datos }),
          (err) => ({ error: err.message || 'No se pudieron consultar las comisiones.' })
        ),
      ]);
      if (!activo || currentRequestId !== requestId) return;

      estado.stats = resStats;
      estado.pedidos = pedidosRes;
      estado.salesData = resSales;
      estado.topProducts = resTop;
      // Un refresco fallido conserva el último resumen bueno de esta cafetería.
      if (resumen.datos) estado.resumenComisiones = resumen.datos;
      estado.comisionesError = resumen.error || null;
      estado.ultimaActualizacionExitosa = obtenerFechaActual();
      estado.dbError = null;
    } catch (err) {
      if (!activo || currentRequestId !== requestId) return;
      estado.dbError =
        err.message || 'No se pudieron consultar los datos del Dashboard.';
      estado.stats = null;
      estado.pedidos = [];
      estado.salesData = [];
      estado.topProducts = [];
      estado.resumenComisiones = null;
      estado.comisionesError = null;
    } finally {
      if (activo && currentRequestId === requestId) {
        // La carga vigente cierra también un indicador abierto por una
        // solicitud anterior, aunque este refresco haya sido silencioso.
        cargando = false;
        estado.loading = false;
        notificar();
      }
    }
  };

  return {
    activar() {
      activo = true;
    },

    cambiarCafeteria(nuevaCafeteriaId) {
      activo = true;
      cafeteriaActual = normalizarCafeteriaId(nuevaCafeteriaId);
      requestId++;
      const currentRequestId = requestId;

      // Criterio S3-T2: No mostrar indicadores del contexto anterior
      estado = crearEstadoInicialDashboard(cafeteriaActual);

      if (cafeteriaActual === null) {
        estado.dbError =
          'Tu usuario no tiene una cafetería autorizada asociada. No es posible calcular los indicadores.';
        cargando = false;
        estado.loading = false;
        notificar();
        return;
      }

      notificar();
      return ejecutarCarga(cafeteriaActual, currentRequestId, true);
    },

    refrescar(showLoading = false) {
      if (!activo) return;
      if (
        cafeteriaActual === null ||
        cafeteriaActual === undefined ||
        cafeteriaActual === ''
      ) {
        return;
      }
      // El respaldo periódico no debe invalidar una consulta más lenta que él.
      if (cargando && !showLoading) return;
      requestId++;
      const currentRequestId = requestId;
      return ejecutarCarga(cafeteriaActual, currentRequestId, showLoading);
    },

    desmontar() {
      activo = false;
      cargando = false;
      requestId++;
    },

    obtenerEstado() {
      return { ...estado };
    },

    obtenerRequestId() {
      return requestId;
    },
  };
}

export default crearCargadorDashboard;
