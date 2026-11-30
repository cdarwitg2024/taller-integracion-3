// D16 · Recorrido vigente
// crearPedidoDesdeCarrito prepara la confirmación y obtiene la clave y el cuerpo persistidos de intentoCompra.ts. Envía POST /api/pedidos mediante backendClient.ts (apiPost).
// Contrasta los rechazos definitivos antes de cerrar el intento. Devuelve la respuesta o el error a App.tsx (handleCheckout).

import { ApiError, apiPost } from './backendClient';
import { obtenerIntentoCompra, marcarIntentoEnviado, reiniciarIntentoCompra } from './intentoCompra';
import { clasificarRechazoPagoCotizado } from '../utils/resultadoPago';

export type RetiroCheckout = { franja: string; codigo?: string; totalAceptado?: number };
type ProductoCarrito = { id: number; quantity: number; price: number };

export async function crearPedidoDesdeCarrito<T>(
  cafeteriaId: number,
  productos: ProductoCarrito[],
  retiro: RetiroCheckout,
  timeoutMs: number,
  usuarioId: string,
) {
  const codigo = retiro.codigo?.trim();
  const cuerpo = {
    cafeteria_id: cafeteriaId,
    items: productos.map(({ id, quantity, price }) => ({
      producto_id: id,
      cantidad: quantity,
      ...(retiro.totalAceptado === undefined ? { precio_esperado: price } : {}),
    })),
    franja_retiro: retiro.franja,
    ...(codigo ? { codigo } : {}),
    ...(retiro.totalAceptado !== undefined ? { total_aceptado: retiro.totalAceptado } : {}),
  };
  const intento = await obtenerIntentoCompra(usuarioId, cuerpo);
  let respuesta: T;
  try {
    respuesta = await apiPost<T>('/api/pedidos', intento.cuerpo, {
      timeoutMs, claveIdempotencia: intento.clave,
      antesDeEnviar: () => marcarIntentoEnviado(usuarioId, intento.clave),
    });
  } catch (error) {
    // Los HTTP 400 y 401 de este endpoint ocurren antes del cobro.
    // Red, timeout y respuestas inciertas conservan el registro original.
    if (error instanceof ApiError && !error.resultadoIncierto && (
      [400, 401].includes(error.status) ||
      (error.status === 422 && error.message === 'franja_retiro_no_disponible') ||
      (retiro.totalAceptado !== undefined && esRechazoCotizacion(error))
    )) {
      await reiniciarIntentoCompra(usuarioId);
    }
    throw error;
  }
  // Solo un rechazo explícito permite una nueva compra sin recuperar un cobro.
  if ((respuesta as { pedido?: { ok?: boolean } } | null)?.pedido?.ok === false) {
    await reiniciarIntentoCompra(usuarioId);
  }
  return respuesta;
}

function esRechazoCotizacion(error: ApiError) {
  const rechazo = clasificarRechazoPagoCotizado(error);
  // La recotización guarda primero su estado para poder retomarla si se interrumpe.
  return (rechazo !== null && rechazo !== 'recotizar') ||
    (error.status === 503 && error.message === 'confirmacion_afiliada_no_disponible');
}
