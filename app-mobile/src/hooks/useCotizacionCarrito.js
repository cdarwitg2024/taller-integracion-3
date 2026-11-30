// D16 · Recorrido vigente
// useCotizacionCarrito llama a src/services/cotizarCarritoAfiliado.ts, descarta respuestas obsoletas y registra la cotización con su revisión en src/context/CartContext.js.
// Devuelve el estado, importe o motivo de rechazo a src/screens/CartScreen.js.

import { useEffect, useMemo, useState } from 'react';
import { useCart } from '../context/CartContext';
import { cotizarCarritoAfiliado } from '../services/cotizarCarritoAfiliado';
import { mensajeCodigoNoAplicable } from '../utils/mensajeCodigoNoAplicable';

export function useCotizacionCarrito(usuarioId) {
  const { cart, cafeteriaId, codigo, revision, cotizacion, guardarCotizacion, hydrated } = useCart();
  const solicitud = useMemo(() => hydrated && usuarioId && cafeteriaId
    ? { cafeteriaId, cart, codigo, revision } : null,
  [hydrated, usuarioId, cafeteriaId, cart, codigo, revision]);
  const [respuesta, setRespuesta] = useState(null);

  useEffect(() => {
    if (!solicitud) return;
    const { cafeteriaId, cart, codigo, revision } = solicitud;
    let activa = true;
    cotizarCarritoAfiliado(cafeteriaId, cart, codigo).then(
      importes => {
        if (!activa) return;
        guardarCotizacion(importes, revision);
        setRespuesta({ solicitud, estado: 'lista' });
      },
      error => {
        if (!activa) return;
        const estado = error.status === 422 ? 'inelegible' : 'no_disponible';
        // Un código rechazado (422) conserva el motivo de C07. Los demás
        // fallos no deben ocultarse detrás del mismo mensaje genérico.
        const mensaje = estado === 'inelegible' ? mensajeCodigoNoAplicable(error.message)
          : error.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
            : error.status === 403 ? 'Tu cuenta no tiene permisos para cotizar este código.'
              : error.status === 400 ? 'El carrito no es válido para cotizar.'
                : error.status === 0 ? 'No se pudo contactar con el servidor. Revisa tu conexión.'
                  : null;
        setRespuesta({ solicitud, estado, mensaje });
      },
    );
    return () => { activa = false; };
  }, [solicitud, guardarCotizacion]);

  if (!solicitud) return { estado: 'inactiva' };
  if (respuesta?.solicitud !== solicitud) return { estado: 'cargando' };
  return { estado: respuesta.estado, mensaje: respuesta.mensaje,
    cotizacion: respuesta.estado === 'lista' ? cotizacion : null };
}
