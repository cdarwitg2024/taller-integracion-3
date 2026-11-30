// D16 · Recorrido vigente
// cotizarCarritoAfiliado transforma el carrito en una solicitud a POST /api/afiliados/cotizaciones mediante backendClient.ts (apiPost). Devuelve los importes a src/hooks/useCotizacionCarrito.js.

import { apiPost } from './backendClient';

type Cotizacion = { subtotal: number; descuento_afiliado: number; total: number };
type Producto = { id: number | string; quantity: number | string };

export async function cotizarCarritoAfiliado(cafeteriaId: number, cart: Producto[], codigo: string) {
  // Carritos restaurados desde AsyncStorage pueden traer ids/cantidades como
  // texto. La RPC exige JSON numérico; normalizar evita un 400 de carrito.
  const items = cart.map(({ id, quantity }) => ({
    producto_id: Number(id), cantidad: Number(quantity),
  }));
  if (!items.length || items.some(item => !Number.isSafeInteger(item.producto_id) ||
      item.producto_id <= 0 || !Number.isSafeInteger(item.cantidad) || item.cantidad <= 0)) {
    throw Object.assign(new Error('El carrito contiene un producto inválido.'), { status: 400 });
  }

  const cotizacion = await apiPost<Cotizacion | undefined>('/api/afiliados/cotizaciones', {
    cafeteria_id: cafeteriaId,
    items,
    ...(codigo ? { codigo } : {}),
  });

  if (!cotizacion || ![cotizacion.subtotal, cotizacion.descuento_afiliado, cotizacion.total]
    .every(monto => Number.isSafeInteger(monto) && monto >= 0)) {
    throw new Error('Respuesta de cotización inválida');
  }
  return cotizacion;
}
