'use strict';

const router = require('express').Router();
const { HttpError } = require('../../utils/httpError');
const { crearClienteAutenticado } = require('../../lib/supabaseSesion');
const { exigirSesion } = require('./sesion.middleware');

router.post('/cotizaciones', exigirSesion, async (req, res, next) => {
  if (process.env.HABILITAR_CONFIRMACION_AFILIADA !== 'true') {
    return res.status(503).json({ error: 'cotizacion_afiliada_no_disponible' });
  }

  try {
    const { cafeteria_id, items, codigo = null } = req.body || {};
    if (!Number.isSafeInteger(cafeteria_id) || cafeteria_id <= 0 ||
        !Array.isArray(items) || items.length < 1 || items.length > 100 ||
        (codigo !== null && typeof codigo !== 'string')) {
      throw new HttpError(400, 'carrito_invalido');
    }

    const { data, error } = await crearClienteAutenticado(req.accessToken).rpc(
      'cotizar_carrito_afiliado',
      { p_cafeteria_id: cafeteria_id, p_items: items, p_codigo: codigo }
    );
    if (error) {
      // Diagnóstico sanitizado: nunca se registra el código de afiliado ni el JWT.
      console.warn('[cotizaciones] RPC rechazada', { codigo: error.code, detalle: error.message });
      if (error.code === '22023') throw new HttpError(400, 'carrito_invalido');
      if (error.code === '42501') throw new HttpError(403, 'sin_acceso');
      if (['PGRST301', 'PGRST303', '28000'].includes(error.code)) {
        throw new HttpError(401, 'sesion_invalida');
      }
      throw new HttpError(503, 'No se pudo cotizar');
    }

    const fila = data?.[0];
    if (!Array.isArray(data) || data.length !== 1 ||
        ![fila?.subtotal, fila?.descuento_afiliado, fila?.total].every(
          monto => Number.isSafeInteger(monto) && monto >= 0
        ) || (fila.motivo !== null && typeof fila.motivo !== 'string')) {
      throw new HttpError(503, 'Respuesta de cotización inválida');
    }
    const { subtotal, descuento_afiliado, total, motivo } = fila;
    if (motivo !== null && motivo !== 'sin_codigo') {
      // El motivo no contiene el código; sirve para distinguir vencimiento,
      // desactivación o autoreferencia al revisar los logs.
      console.warn('[cotizaciones] motivo', motivo);
      return res.status(422).json({ error: motivo });
    }
    return res.json({ subtotal, descuento_afiliado, total });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
