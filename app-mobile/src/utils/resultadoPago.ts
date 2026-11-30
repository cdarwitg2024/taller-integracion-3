// D16 · Recorrido vigente
// clasificarResultadoPago y clasificarPagoCotizado comprueban si hay un pedido confirmado y conservan sus importes. clasificarRechazoPagoCotizado distingue los rechazos definitivos.
// App.tsx usa la clasificación para limpiar el carrito, mostrar el comprobante o pedir otro paso al comprador.

// CAM-306 · Funciones vigentes en este archivo.
// - Aportes de Elias: `PagoResult`, `ClasificacionPago` y `clasificarResultadoPago`; exigen `pedido_id` y montos completos antes de confirmar.
// - Absorbidas: `clasificarRechazoPagoCotizado` (Diego Vasquez) y `clasificarPagoCotizado` (Diego777omg).
// Flujo: `App.tsx` → estas funciones → decisión de conservar o limpiar el carrito en el propio `App.tsx`.

import type { ApiError } from '../services/backendClient';

/**
 * Clasificación del resultado de la RPC `procesar_pago` (lo que viene dentro
 * del 201 de `POST /api/pedidos`).
 *
 * Un HTTP 201 no confirma el pago: el veredicto real está en `pedido.ok`, y
 * aun con `ok: true` la respuesta tiene que traer `pedido_id` y los montos
 * completos para poder limpiar el carrito sin mentirle al usuario.
 */
export type PagoResult = {
  descuento?: number;
  ok: boolean;
  motivo?: string;
  mensaje?: string;
  saldo_disponible?: number;
  total?: number;
  faltante?: number;
  pedido_id?: number;
  saldo_restante?: number;
  estado?: string;
  pago_estado?: string;
  franja_retiro?: string;
  qr_token?: string;
  codigo_retiro?: string;
};

export type ClasificacionPago =
  | { tipo: 'incierto' }
  | { tipo: 'saldo_insuficiente'; resultado: PagoResult }
  | { tipo: 'rechazado'; resultado: PagoResult }
  | { tipo: 'pedido_id_invalido' }
  | { tipo: 'datos_incompletos' }
  | {
      tipo: 'confirmado';
      resultado: PagoResult & {
        pedido_id: number;
        total: number;
      };
    };

export const clasificarResultadoPago = (
  resultado?: PagoResult | null
): ClasificacionPago => {
  // Un 2xx sin `pedido` no confirma ni rechaza: pudo haberse cobrado.
  if (!resultado) return { tipo: 'incierto' };

  if (!resultado.ok) {
    return {
      tipo:
        resultado.motivo === 'saldo_insuficiente'
          ? 'saldo_insuficiente'
          : 'rechazado',
      resultado,
    };
  }

  if (!Number.isInteger(resultado.pedido_id) || Number(resultado.pedido_id) <= 0) {
    return { tipo: 'pedido_id_invalido' };
  }

  if (
    typeof resultado.total !== 'number' ||
    Number.isNaN(resultado.total) ||
    typeof resultado.saldo_restante !== 'number' ||
    Number.isNaN(resultado.saldo_restante)
  ) {
    return { tipo: 'datos_incompletos' };
  }

  // Los tres campos ya fueron validados arriba; el cast solo le dice a TS lo
  // que los guards garantizan.
  return {
    tipo: 'confirmado',
    resultado: resultado as PagoResult & {
      pedido_id: number;
      total: number;
      saldo_restante: number;
    },
  };
};

export type PagoCotizado = { pedido_id?: number; estado?: string; total_pagado?: number; descuento_afiliado?: number };

export function clasificarRechazoPagoCotizado(error: ApiError) {
  if (error.resultadoIncierto || error.cobrado !== false) return null;
  if (error.status === 409) {
    if (error.message === 'precio_actualizado') return 'recotizar';
    if (error.message === 'stock_insuficiente') return 'stock_insuficiente';
  }
  if (error.status === 422) {
    if (error.message === 'franja_retiro_no_disponible') return 'franja_retiro_no_disponible';
    if (error.message === 'saldo_insuficiente') return 'saldo_insuficiente';
    if (error.message === 'sin_wallet') return 'sin_wallet';
  }
  return null;
}

export type RechazoPagoCotizado = NonNullable<ReturnType<typeof clasificarRechazoPagoCotizado>>;

export function clasificarPagoCotizado(
  respuesta: PagoCotizado | null, totalAceptado: number,
): ClasificacionPago {
  if (!respuesta || respuesta.estado !== 'pagado' || respuesta.total_pagado !== totalAceptado ||
      !Number.isSafeInteger(respuesta.pedido_id) || !respuesta.pedido_id || respuesta.pedido_id < 0) {
    return { tipo: 'incierto' };
  }
  return { tipo: 'confirmado', resultado: {
    ok: true, pedido_id: respuesta.pedido_id, estado: respuesta.estado, total: totalAceptado,
    descuento: respuesta.descuento_afiliado,
  } };
}
