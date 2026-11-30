/* En confirmarPago, la integración V10 interpreta la respuesta de procesar_pago. En validarQr, V11
 * delega la entrega y la habilitación de la comisión a confirmar_entrega_pedido. */
'use strict';

// D16 · Recorrido vigente
// confirmarPago delega en procesar_pago con la clave de reintento. La confirmación cotizada recupera el pedido guardado antes de volver a comprobar el catálogo.
// La respuesta vuelve a pedidos.controller.js y al cliente de app-mobile/src/services/recuperarCompraCotizada.ts.

/**
 * Lógica de pedidos de ms-pedidos.
 *
 * Lee precios de ms-menus, crea y consulta pedidos, aplica transiciones de
 * estado y gestiona cancelaciones con el JWT del usuario. El cliente
 * autenticado se reutiliza desde `cliente-autenticado.js`.
 */

// Interfaz publica de `shared` (namespaces). Ya no hace falta el fallback
// historico a la interfaz plana: `shared` exporta `supabase`, `httpClient` y
// `HttpError` de forma estable (ver shared/src/index.js).
const { supabase, httpClient, HttpError } = require('@coffeefaster/shared');
const crearClienteAutenticado = require('@coffeefaster/shared/src/cliente-autenticado');
const {
  normalizarEstado,
  puedeTransicionar,
  transicionesDe
} = require('./pedidos.maquina-estados');

function obtenerMsMenusUrl() {
  const url = process.env.MS_MENUS_URL;

  if (!url) {
    throw new HttpError(503, 'Configuracion de ms-menus incompleta', {
      causa: 'Se requiere MS_MENUS_URL'
    });
  }

  return url.replace(/\/+$/, '');
}

/**
 * Valida el `cafeteria_id` recibido en el body. Mismo criterio que ms-cafeterias
 * y ms-menus: entero positivo representable de forma segura en JS.
 *
 * Se rechaza 0, negativos, decimales, strings no numericos y valores mayores que
 * Number.MAX_SAFE_INTEGER (perderian precision al convertirlos y se podria
 * filtrar/crear contra OTRO id). Un valor invalido no debe llegar ni a ms-menus
 * ni a `procesar_pago`.
 */
function validarCafeteriaId(valor) {
  const numero = /^\d+$/.test(String(valor)) ? Number(valor) : NaN;
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new HttpError(400, 'cafeteria_id debe ser un entero positivo', {
      detalle: `Recibido: ${valor}`
    });
  }
  return numero;
}

/**
 * Valida el `:id` de pedido recibido por la ruta. Mismo criterio que
 * `validarCafeteriaId`: entero positivo representable de forma segura en JS.
 * Se valida ANTES de invocar la RPC `cancelar_pedido(BIGINT)` para no enviar
 * a Postgres un valor que no puede castearse a BIGINT.
 */
function validarPedidoId(valor) {
  const numero = /^\d+$/.test(String(valor)) ? Number(valor) : NaN;
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new HttpError(400, 'id de pedido debe ser un entero positivo', {
      detalle: `Recibido: ${valor}`
    });
  }
  return numero;
}

/**
 * Valida el `:usuarioId` de `GET /usuario/:usuarioId`. Mismo criterio que
 * `validarPedidoId`. El valor identifica el RECURSO solicitado; NUNCA demuestra
 * autorizacion (la identidad autorizada sale del JWT, no de este parametro).
 */
function validarUsuarioId(valor) {
  const numero = /^\d+$/.test(String(valor)) ? Number(valor) : NaN;
  if (!Number.isSafeInteger(numero) || numero <= 0) {
    throw new HttpError(400, 'usuario_id debe ser un entero positivo', {
      detalle: `Recibido: ${valor}`
    });
  }
  return numero;
}

/**
 * Proyeccion explicita de `pedidos` para las lecturas generales
 * (`GET /`, `GET /:id`, `GET /usuario/:id`, `GET /cafeteria/:id`).
 *
 * Deliberadamente EXCLUYE las credenciales de retiro:
 *   - `qr_token`
 *   - `codigo_retiro_diario`
 * Esas solo se exponen por el endpoint dedicado `GET /:id/qr`, y unicamente al
 * estudiante propietario. Se evita `select('*')`, que devolvia la fila completa
 * (incluidas credenciales) a cualquier actor autenticado.
 *
 * Solo contiene columnas operativas confirmadas contra la BD real / el codigo
 * de los consumidores (dato de `datosFicticios/server/db.ts`, consultas de
 * Desktop/Mobile y D.2.1).
 */
const CAMPOS_PEDIDO_PUBLICOS = [
  'id',
  'usuario_id',
  'cafeteria_id',
  'estado',
  'pago_estado',
  'metodo_pago',
  'total',
  'codigo_pedido',
  'franja_retiro',
  'nota',
  'qr_usado',
  'tiempo_real_min',
  'creado_en',
  'inicio_preparacion_en',
  'listo_en',
  'entregado_en',
  'cancelado_en'
].join(', ');

/**
 * Mapeo de los motivos que devuelve la RPC `cancelar_pedido` (JSONB con
 * `ok:false`) a codigos HTTP. `sin_sesion` NO aparece aca: la RPC lo lanza como
 * EXCEPCION (SQLSTATE 42501), no como respuesta `ok:false`.
 */
const MAPA_ERRORES_CANCELACION = {
  pedido_no_encontrado: 404,
  no_autorizado: 403,
  ya_cancelado: 409,
  no_cancelable: 409,
  monto_invalido: 422,
  monto_no_entero: 422,
  saldo_invalido: 422,
  sin_wallet: 503
};

/**
 * Cancela un pedido del estudiante invocando la RPC transaccional
 * `public.cancelar_pedido(p_pedido_id)`, que reembolsa el monto a su Wallet.
 *
 * Puntos clave:
 *  - Se usa un cliente Supabase AUTENTICADO con el JWT real del estudiante
 *    (NUNCA `service_role`, que simularia la identidad y saltaria RLS).
 *  - La RPC resuelve al usuario con `auth.uid()` y valida propiedad + estado,
 *    por lo que NO se confia en ningun `usuario_id` recibido del cliente.
 *  - NUNCA se hace UPDATE directo de `estado` a 'cancelado'.
 */
async function cancelarPedido({ accessToken, id }) {
  const pedidoId = validarPedidoId(id);

  const clienteConToken = crearClienteAutenticado(accessToken);

  let rpcData;
  try {
    const { data, error } = await clienteConToken.rpc('cancelar_pedido', {
      p_pedido_id: pedidoId
    });

    if (error) {
      // `sin_sesion` se lanza con ERRCODE 42501 (insufficient_privilege).
      const esSinSesion = error.code === '42501' || /sin_sesion/i.test(error.message || '');
      if (esSinSesion) {
        throw new HttpError(403, 'La sesion no tiene usuario interno asociado', {
          causa: error.message
        });
      }
      throw new HttpError(503, 'No se pudo cancelar el pedido', { causa: error.message });
    }
    rpcData = data;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(503, 'No se pudo cancelar el pedido', { causa: e.message });
  }

  if (!rpcData || typeof rpcData !== 'object') {
    throw new HttpError(503, 'Respuesta invalida de cancelar_pedido');
  }

  if (rpcData.ok === true) {
    // { ok:true, pedido_id, estado:'cancelado', monto_reembolsado, saldo_nuevo }
    return rpcData;
  }

  const status = MAPA_ERRORES_CANCELACION[rpcData.motivo] || 503;
  const detalle = rpcData.estado_actual
    ? `motivo: ${rpcData.motivo}; estado_actual: ${rpcData.estado_actual}`
    : `motivo: ${rpcData.motivo}`;
  throw new HttpError(status, 'No se pudo cancelar el pedido', {
    motivo: rpcData.motivo,
    estado_actual: rpcData.estado_actual,
    detalle
  });
}

async function confirmarPago(cliente, cafeteriaId, body, clave) {
  const { items, codigo = null, total_aceptado, franja_retiro } = body;
  if (!/^[!-~]{1,128}$/.test(clave ?? '') || clave.includes(',') ||
      !Number.isSafeInteger(total_aceptado) || total_aceptado < 0 ||
      (codigo !== null && typeof codigo !== 'string') ||
      typeof franja_retiro !== 'string' || items.length > 100) {
    throw new HttpError(400, 'confirmacion_invalida');
  }

  // V08: la RPC resuelve el reintento y revalida precios dentro de la transacción.
  const { data, error } = await cliente.rpc('procesar_pago', {
    p_cafeteria_id: cafeteriaId,
    p_items: items,
    p_franja_retiro: franja_retiro,
    p_codigo: codigo,
    p_total_aceptado: total_aceptado,
    p_clave_idempotencia: clave
  });
  if (error) {
    if (error.message === 'franja_retiro_no_disponible') {
      return { status: 422, body: { error: error.message, cobrado: false } };
    }
    if (error.code === '22023') throw new HttpError(400, 'confirmacion_invalida');
    if (error.code === '42501') throw new HttpError(403, 'sin_acceso');
    if (['PGRST301', 'PGRST303', '28000'].includes(error.code)) {
      throw new HttpError(401, 'sesion_invalida');
    }
    throw new HttpError(503, 'No se pudo confirmar el pago');
  }

  // V08 responde los rechazos de negocio como `{ ok:false, motivo, cobrado }`,
  // mientras que las variantes anteriores usaban `error`. Se aceptan ambas
  // formas sin relajar la validacion del pago confirmado.
  const motivoRechazo = typeof data?.error === 'string'
    ? data.error
    : data?.ok === false
      ? data.motivo
      : undefined;
  const rechazoSinCobro = data?.ok === false && data.cobrado === false;
  const rechazoAnterior = typeof data?.error === 'string' && data.ok === undefined &&
    (data.cobrado === undefined || data.cobrado === false);

  switch (motivoRechazo) {
    case 'precio_actualizado': {
      // V08 omite el descuento al rechazar un precio esperado por línea.
      const precioPorLinea = rechazoSinCobro &&
        data.error === undefined && data.descuento_afiliado === undefined;
      if ((!rechazoSinCobro && !rechazoAnterior) || typeof data.motivo !== 'string' ||
          !Number.isSafeInteger(data.total_actualizado) || data.total_actualizado < 0 ||
          (!precioPorLinea && (!Number.isSafeInteger(data.descuento_afiliado) || data.descuento_afiliado < 0))) {
        break;
      }
      return {
        status: 409,
        body: {
          error: motivoRechazo,
          motivo: data.motivo,
          total_aceptado,
          total_actualizado: data.total_actualizado,
          ...(!precioPorLinea && { descuento_afiliado: data.descuento_afiliado }),
          cobrado: false
        }
      };
    }
    case 'stock_insuficiente':
    case 'sin_wallet':
      if (!rechazoSinCobro) break;
      return {
        status: motivoRechazo === 'stock_insuficiente' ? 409 : 422,
        body: { error: motivoRechazo, cobrado: false }
      };
    case 'clave_reintento_en_conflicto':
      return { status: 409, body: { error: motivoRechazo } };
    case 'saldo_insuficiente':
      if (!rechazoSinCobro && !rechazoAnterior) break;
      return { status: 422, body: { error: motivoRechazo, cobrado: false } };
    case undefined: {
      // V08 separa el estado operativo del pedido del estado del pago.
      const pagoConfirmado = data?.pago_estado === undefined
        ? data?.estado === 'pagado' && data.ok !== false
        : data.ok === true && data.pago_estado === 'pagado';
      if (Number.isSafeInteger(data?.pedido_id) && data.pedido_id > 0 &&
          pagoConfirmado && data.total_pagado === total_aceptado &&
          Number.isSafeInteger(data.descuento_afiliado) && data.descuento_afiliado >= 0) {
        return {
          status: 201,
          body: {
            pedido_id: data.pedido_id,
            estado: 'pagado',
            total_pagado: data.total_pagado,
            descuento_afiliado: data.descuento_afiliado
          }
        };
      }
      break;
    }
  }
  throw new HttpError(503, 'Respuesta inválida de procesar_pago');
}

async function crearPedido({ user, accessToken, body, idempotencyKey }) {
  if (!user || !user.authUserId) {
    throw new HttpError(401, 'Usuario no autenticado');
  }

  const { items } = body || {};
  if (!Array.isArray(items) || items.length === 0) {
    throw new HttpError(400, 'Debe incluir items');
  }

  const cafeteriaId = validarCafeteriaId(body?.cafeteria_id);

  if (!body?.franja_retiro || !String(body.franja_retiro).trim()) {
    throw new HttpError(400, 'franja_retiro requerida');
  }

  const cliente = crearClienteAutenticado(accessToken);
  const confirmaCotizacion = Object.hasOwn(body, 'total_aceptado');
  if (confirmaCotizacion && process.env.HABILITAR_CONFIRMACION_AFILIADA !== 'true') {
    return { status: 503, body: { error: 'confirmacion_afiliada_no_disponible' } };
  }

  const { data: usuarioInterno, error: errUsuario } = await cliente
    .from('usuarios')
    .select('id, activo')
    .eq('auth_user_id', user.authUserId)
    .maybeSingle();

  if (errUsuario) {
    throw new HttpError(503, 'No se pudo obtener usuario interno', { causa: errUsuario.message });
  }
  if (!usuarioInterno) {
    throw new HttpError(404, 'Usuario no encontrado');
  }
  if (confirmaCotizacion && usuarioInterno.activo !== true) {
    throw new HttpError(403, 'sin_acceso');
  }

  // V08 recupera el intento original antes de validar el catálogo vigente.
  // Las confirmaciones nuevas validan los productos dentro de la misma RPC.
  if (confirmaCotizacion) return confirmarPago(cliente, cafeteriaId, body, idempotencyKey);

  let preciosResp;
  try {
  preciosResp = await httpClient.post(
    `${obtenerMsMenusUrl()}/api/menus/precios`,
    { items },
    { timeoutMs: 3000, nombre: 'ms-menus:precios' }
  );
  } catch (e) {
    if (e.status >= 400 && e.status < 500) {
      throw new HttpError(e.status, e.message, { detalle: e.detalle });
    }
    throw new HttpError(503, 'No se pudo obtener precios', { causa: e.causa || e.message });
  }

  // El stock ya no se valida aca: ms-inventario salio del stack. Si se reactiva
  // el control de stock, la verificacion va antes de llamar a `procesar_pago`.

  // `httpClient.post` devuelve { status, data }, donde `data` es el CUERPO HTTP
  // de ms-menus: { data: [{ id, nombre, precio, activo, cafeteria_id }], total }.
  // El contrato real es esa lista; NO un mapa producto_id -> precio.
  const productos = preciosResp.data?.data;
  if (!Array.isArray(productos) || productos.length === 0) {
    throw new HttpError(503, 'Respuesta invalida de ms-menus', {
      causa: 'la cotizacion no devolvio productos'
    });
  }

  // Regla de negocio: TODOS los productos del pedido deben pertenecer a la
  // cafeteria indicada por cafeteria_id. ms-menus ya garantiza que existen,
  // estan activos y no borrados (si no, responde 404); aqui se comprueba la
  // pertenencia cruzada, que ms-menus no puede validar porque /precios no recibe
  // cafeteria_id.
  const productoDeOtraCafeteria = productos.find(
    (p) => Number(p.cafeteria_id) !== cafeteriaId
  );
  if (productoDeOtraCafeteria) {
    throw new HttpError(400, 'Uno o mas productos no pertenecen a la cafeteria indicada');
  }

  // El calculo monetario NO se duplica aqui: `procesar_pago` sigue siendo la
  // autoridad transaccional del pago y obtiene los precios reales directamente
  // desde public.productos.

  let pedidoResultado;
  const franjaRetiro = body?.franja_retiro ?? null;
  try {
    const { data: rpcData, error: rpcError } = await cliente.rpc('procesar_pago', {
      p_cafeteria_id: cafeteriaId,
      p_items: items,
      p_franja_retiro: franjaRetiro
    });
    if (rpcError) throw rpcError;
    pedidoResultado = rpcData;
  } catch (e) {
    if (e.message === 'franja_retiro_no_disponible') {
      return { status: 422, body: { error: e.message, cobrado: false } };
    }
    throw new HttpError(503, 'No se pudo procesar el pago', { causa: e.message });
  }

  return { status: 201, body: { ok: true, pedido: pedidoResultado } };
}

/**
 * GET / — coleccion de pedidos visible para el actor autenticado.
 *
 * Reglas D.5-B (la identidad y el rol salen de la BD, nunca del cliente):
 *  - estudiante (rol 1): SOLO sus propios pedidos (`usuario_id = usuarioInterno.id`).
 *  - empleado   (rol 2): pedidos de SUS cafeterias (`cafeteria_usuarios`).
 *  - dueño (3) / cualquier otro rol: 403 (no se le concede esta coleccion global).
 *
 * La consulta usa la proyeccion explicita `CAMPOS_PEDIDO_PUBLICOS`: la respuesta
 * NUNCA incluye `qr_token` ni `codigo_retiro_diario`.
 */
async function listarPedidos({ user, accessToken }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const cliente = crearClienteAutenticado(accessToken);
  const usuarioInterno = await resolverUsuarioInternoObligatorio(cliente, user.authUserId);
  const rol = usuarioInterno.roles?.nombre;

  if (rol !== ROL_ESTUDIANTE && rol !== ROL_EMPLEADO) {
    throw new HttpError(403, 'No autorizado para listar pedidos');
  }

  let consulta = cliente.from('pedidos').select(CAMPOS_PEDIDO_PUBLICOS);

  if (rol === ROL_ESTUDIANTE) {
    consulta = consulta.eq('usuario_id', usuarioInterno.id);
  } else {
    const cafeteriaIds = await obtenerCafeteriasDelUsuario(cliente, usuarioInterno.id);
    if (cafeteriaIds.length === 0) return [];
    consulta = consulta.in('cafeteria_id', cafeteriaIds);
  }

  const { data, error } = await consulta.limit(100);
  if (error) throw new HttpError(503, error.message);
  return data || [];
}

/**
 * GET /:id — pedido individual.
 *
 * El `:id` identifica el recurso, no autoriza. Se resuelve primero la identidad
 * desde el JWT y luego se comprueba pertenencia:
 *  - estudiante: solo si es SU pedido.
 *  - empleado:   solo si el pedido es de una cafeteria suya.
 *  - dueño/otros: 404 (sin acceso nuevo; no se revela si el pedido existe).
 *
 * Toda denegacion individual responde 404 (no 403) para no permitir enumeracion.
 * La proyeccion excluye credenciales QR.
 */
async function obtenerPedido({ user, id }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const pedidoId = validarPedidoId(id);
  const cliente = supabase.obtenerCliente();
  const usuarioInterno = await resolverUsuarioInternoObligatorio(cliente, user.authUserId);
  const rol = usuarioInterno.roles?.nombre;

  if (rol !== ROL_ESTUDIANTE && rol !== ROL_EMPLEADO) {
    throw new HttpError(404, 'Pedido no encontrado');
  }

  const { data: pedido, error } = await cliente
    .from('pedidos')
    .select(CAMPOS_PEDIDO_PUBLICOS)
    .eq('id', pedidoId)
    .maybeSingle();
  if (error) throw new HttpError(503, error.message);
  if (!pedido) throw new HttpError(404, 'Pedido no encontrado');

  if (rol === ROL_ESTUDIANTE) {
    if (Number(pedido.usuario_id) !== Number(usuarioInterno.id)) {
      throw new HttpError(404, 'Pedido no encontrado');
    }
    return pedido;
  }

  // empleado: debe pertenecer a la cafeteria DEL PEDIDO.
  const pertenece = await perteneceACafeteria(cliente, usuarioInterno.id, pedido.cafeteria_id);
  if (!pertenece) throw new HttpError(404, 'Pedido no encontrado');
  return pedido;
}

/**
 * GET /cafeteria/:cafeteriaId — pedidos de una cafeteria.
 *
 * Solo un EMPLEADO que pertenezca a esa cafeteria puede listarlos. Estudiante,
 * dueño y empleado ajeno reciben 403 (es una ruta explicita de coleccion, no un
 * recurso individual: aqui si se distingue el motivo). La proyeccion excluye
 * credenciales QR.
 */
async function obtenerPedidosPorCafeteria({ user, cafeteriaId }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const cafeteriaIdNum = validarCafeteriaId(cafeteriaId);
  const cliente = supabase.obtenerCliente();
  const usuarioInterno = await resolverUsuarioInternoObligatorio(cliente, user.authUserId);

  if (usuarioInterno.roles?.nombre !== ROL_EMPLEADO) {
    throw new HttpError(403, 'No autorizado para listar pedidos de esta cafeteria');
  }

  const pertenece = await perteneceACafeteria(cliente, usuarioInterno.id, cafeteriaIdNum);
  if (!pertenece) {
    throw new HttpError(403, 'No autorizado para listar pedidos de esta cafeteria');
  }

  const { data, error } = await cliente
    .from('pedidos')
    .select(CAMPOS_PEDIDO_PUBLICOS)
    .eq('cafeteria_id', cafeteriaIdNum);
  if (error) throw new HttpError(503, error.message);
  return data || [];
}

/**
 * GET /usuario/:usuarioId — pedidos de un usuario.
 *
 * Solo el ESTUDIANTE puede consultar SU propio historial: debe cumplir
 * `Number(usuarioId) === Number(usuarioInterno.id)`. La consulta final usa el id
 * interno resuelto desde el JWT (nunca el parametro). Empleado y dueño reciben
 * 403. La proyeccion excluye credenciales QR.
 */
async function obtenerPedidosPorUsuario({ user, usuarioId }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const usuarioIdNum = validarUsuarioId(usuarioId);
  const cliente = supabase.obtenerCliente();
  const usuarioInterno = await resolverUsuarioInternoObligatorio(cliente, user.authUserId);

  if (usuarioInterno.roles?.nombre !== ROL_ESTUDIANTE) {
    throw new HttpError(403, 'No autorizado para listar pedidos de este usuario');
  }
  if (usuarioIdNum !== Number(usuarioInterno.id)) {
    throw new HttpError(403, 'No autorizado para listar pedidos de este usuario');
  }

  const { data, error } = await cliente
    .from('pedidos')
    .select(CAMPOS_PEDIDO_PUBLICOS)
    .eq('usuario_id', usuarioInterno.id);
  if (error) throw new HttpError(503, error.message);
  return data || [];
}

// Nombres del catalogo public.roles; los IDs dependen del entorno.
// D.3: SOLO el empleado opera comandas; el dueño NO recibe permisos.
// D.5-B: lecturas -> estudiante ve lo suyo; empleado ve sus cafeterias; el
// dueño NO recibe permisos nuevos (403 en colecciones, 404 en individuales).
const ROL_ESTUDIANTE = 'estudiante';
const ROL_EMPLEADO = 'empleado';

/**
 * Resuelve la fila interna de `public.usuarios` a partir del UUID de auth
 * (`req.user.authUserId`). Devuelve `null` si el usuario autenticado no tiene
 * una cuenta interna asociada.
 *
 * NUNCA se confia en un rol/usuario_id/cafeteria_id enviado por el cliente: la
 * identidad y el rol salen de la base de datos.
 */
async function resolverUsuarioInterno(cliente, authUserId) {
  const { data, error } = await cliente
    .from('usuarios')
    .select('id, activo, roles(nombre)')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error) {
    throw new HttpError(503, 'No se pudo resolver el usuario interno', {
      causa: error.message
    });
  }
  return data || null;
}

/**
 * Igual que `resolverUsuarioInterno`, pero falla con 404 cuando el usuario
 * autenticado no tiene cuenta interna (coherente con `crearPedido`). Se usa en
 * todas las lecturas de D.5-B: sin cuenta interna no hay identidad ni rol, y por
 * tanto no hay autorizacion posible.
 */
async function resolverUsuarioInternoObligatorio(cliente, authUserId) {
  const usuarioInterno = await resolverUsuarioInterno(cliente, authUserId);
  if (!usuarioInterno) {
    throw new HttpError(404, 'Usuario no encontrado');
  }
  return usuarioInterno;
}

/**
 * Devuelve los `cafeteria_id` asociados al usuario interno en
 * `cafeteria_usuarios`. Un usuario sin asociaciones devuelve `[]`.
 */
async function obtenerCafeteriasDelUsuario(cliente, usuarioId) {
  const { data, error } = await cliente
    .from('cafeteria_usuarios')
    .select('cafeteria_id')
    .eq('usuario_id', usuarioId);

  if (error) {
    throw new HttpError(503, 'No se pudieron obtener las cafeterias del usuario', {
      causa: error.message
    });
  }
  return (data || []).map((fila) => fila.cafeteria_id);
}

/**
 * Comprueba la pertenencia de un usuario interno a una cafeteria concreta
 * (`cafeteria_usuarios`). Devuelve `true`/`false`; un fallo de Supabase se eleva
 * como 503. El `cafeteriaId` debe ser SIEMPRE el de la entidad autoritativa
 * (p. ej. `pedido.cafeteria_id`), nunca uno enviado por el cliente.
 */
async function perteneceACafeteria(cliente, usuarioId, cafeteriaId, mensajeError = 'No se pudo verificar la cafeteria del usuario') {
  const { data, error } = await cliente
    .from('cafeteria_usuarios')
    .select('id')
    .eq('usuario_id', usuarioId)
    .eq('cafeteria_id', cafeteriaId)
    .maybeSingle();

  if (error) {
    throw new HttpError(503, mensajeError, { causa: error.message });
  }
  return Boolean(data);
}

/**
 * Autoriza una transicion KDS (no-cancelacion) ANTES de tocar la base.
 *
 * Esta validacion vive en Node porque ms-pedidos escribe con el cliente
 * server-side (`service_role`), que SALTA RLS: la unica barrera posible es esta.
 *
 * Reglas:
 *  - El usuario autenticado debe tener cuenta interna (`usuarios`).
 *  - Debe ser EMPLEADO.
 *  - Debe pertenecer a la cafeteria DEL PEDIDO (`cafeteria_usuarios`); el
 *    `cafeteria_id` autoritativo es `pedido.cafeteria_id`, nunca el del body.
 */
async function autorizarTransicionKds(cliente, authUserId, pedido) {
  const usuarioInterno = await resolverUsuarioInterno(cliente, authUserId);
  if (!usuarioInterno) {
    // Coherente con `crearPedido`, que tambien responde 404 cuando el usuario
    // autenticado no tiene fila interna.
    throw new HttpError(404, 'Usuario no encontrado');
  }

  if (usuarioInterno.roles?.nombre !== ROL_EMPLEADO) {
    throw new HttpError(403, 'Solo un empleado puede cambiar el estado del pedido');
  }

  const pertenece = await perteneceACafeteria(
    cliente,
    usuarioInterno.id,
    pedido.cafeteria_id,
    'No se pudo verificar la cafeteria del empleado'
  );
  if (!pertenece) {
    throw new HttpError(403, 'El empleado no pertenece a la cafeteria del pedido');
  }

  return usuarioInterno;
}

async function actualizarEstado({ user, accessToken, id, body }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');

  // 1. El `:id` debe ser un entero positivo antes de tocar la base.
  const pedidoId = validarPedidoId(id);

  // 2. El estado solicitado debe poder normalizarse a un slug canonico. Tambien
  //    se aceptan aliases historicos en la ENTRADA, pero nunca se persisten.
  const solicitado = normalizarEstado(body?.estado);
  if (!solicitado) {
    throw new HttpError(400, 'estado invalido', {
      detalle: `Recibido: ${body?.estado}`
    });
  }

  // 3. La CANCELACION no se hace con UPDATE directo: es una operacion
  //    transaccional (reembolso a Wallet) que vive en la RPC `cancelar_pedido`.
  //    La RPC valida propiedad y estado con el JWT real del estudiante.
  //    (Flujo D.2.1: sin cambios.)
  if (solicitado === 'cancelado') {
    return cancelarPedido({ accessToken, id });
  }

  const cliente = supabase.obtenerCliente();

  // 4. Leer el pedido actual (fuente de verdad del estado y de la cafeteria).
  const { data: pedido, error } = await cliente
    .from('pedidos')
    .select('*')
    .eq('id', pedidoId)
    .maybeSingle();

  if (error) throw new HttpError(503, error.message);
  if (!pedido) throw new HttpError(404, 'Pedido no encontrado');

  // 5. Autorizar ANTES de comparar estados o devolver datos: service_role
  //    salta RLS. Incluso un reintento exige empleado de la cafeteria real.
  await autorizarTransicionKds(cliente, user.authUserId || user.id, pedido);

  // 6. Normalizar el estado actual para comparar (tolera datos historicos).
  const actual = normalizarEstado(pedido.estado);
  if (!actual) {
    throw new HttpError(409, `El pedido tiene un estado desconocido ('${pedido.estado}'); no se puede validar la transicion.`);
  }

  // 7. Reintento autorizado: SIN UPDATE y solo campos publicos. La fila
  //    completa puede contener qr_token u otros datos internos.
  if (actual === solicitado) {
    return Object.fromEntries(
      CAMPOS_PEDIDO_PUBLICOS.split(', ').filter((campo) =>
        Object.prototype.hasOwnProperty.call(pedido, campo)
      ).map((campo) => [campo, pedido[campo]])
    );
  }

  // 8. Validar la transicion contra la matriz, ya autorizado. Cubre tambien
  //    los estados terminales (sin destinos) -> 409.
  if (!puedeTransicionar(actual, solicitado)) {
    const permitidas = transicionesDe(actual);
    const mensaje = permitidas.length === 0
      ? `El pedido ya esta en un estado terminal ('${actual}'); no admite transiciones.`
      : `Transicion no permitida: '${actual}' -> '${solicitado}'. Transiciones validas: ${permitidas.join(', ')}.`;
    throw new HttpError(409, mensaje);
  }

  // 9. La ENTREGA (`listo -> entregado`) queda reservada para la validacion QR
  //    (D.4). El PATCH generico NO puede ejecutarla, ni siquiera para un
  //    empleado autorizado: responde 409 y no ejecuta UPDATE.
  if (solicitado === 'entregado') {
    throw new HttpError(409, 'La entrega del pedido requiere validacion QR', {
      detalle: "El estado 'entregado' solo se produce al validar el QR o token de retiro."
    });
  }

  // 10. Guardar UNICAMENTE el slug canonico, ya autorizado. Sin timestamps en
  //     esta etapa.
  const { data: actualizado, error: errUpdate } = await cliente
    .from('pedidos')
    .update({ estado: solicitado })
    .eq('id', pedidoId)
    .select()
    .maybeSingle();

  if (errUpdate) throw new HttpError(503, errUpdate.message);
  if (!actualizado) throw new HttpError(404, 'Pedido no encontrado');
  return actualizado;
}

// Estados en los que el QR sigue siendo utilizable (aun no consumido/terminal).
// Se compara contra el slug canonico (tolera aliases historicos de lectura).
const ESTADOS_QR_DISPONIBLE = ['pendiente', 'en_preparacion', 'listo'];

// Credenciales de retiro aceptadas por `POST /validar-qr`. El QR y el codigo de
// contingencia se persisten en columnas distintas, pero ambos son la MISMA
// operacion de entrega. El formato se restringe para no construir un filtro
// PostgREST con comas, parentesis ni comodines.
const CREDENCIAL_ENTREGA_SEGURA = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Resultado de negocio de una entrega rechazada. Se devuelve con HTTP 200 para
 * que el KDS muestre la razon; no se modifica ninguna fila.
 */
function rechazoEntrega(motivo, razon, pedido = null) {
  const respuesta = { valido: false, motivo, razon };
  if (pedido) {
    respuesta.pedido = {
      id: pedido.id,
      estado: normalizarEstado(pedido.estado) || pedido.estado,
      qr_usado: pedido.qr_usado === true,
      entregado_en: pedido.entregado_en || null
    };
  }
  return respuesta;
}

/**
 * Audita el intento en `logs_validacion_qr` con columnas comunes al DDL
 * versionado y al esquema local. La entrega ya fue confirmada por el UPDATE
 * atomico, asi que un fallo de auditoria no revierte la entrega: se registra
 * en el log del servicio y se continua.
 */
async function registrarLogEntrega(cliente, { pedido, usuarioId, credencial, resultado, detalle }) {
  if (!pedido?.id) return;
  try {
    const { error } = await cliente.from('logs_validacion_qr').insert({
      pedido_id: pedido.id,
      cafeteria_id: pedido.cafeteria_id,
      usuario_id: usuarioId,
      qr_token: credencial,
      resultado,
      detalle,
      validado_en: new Date().toISOString()
    });
    if (error) console.warn('[ms-pedidos] No se pudo auditar la validacion QR:', error.message);
  } catch (err) {
    console.warn('[ms-pedidos] No se pudo auditar la validacion QR:', err.message);
  }
}

/**
 * GET /:id/qr — CREDENCIAL de retiro del pedido.
 *
 * D.5-B: SOLO el estudiante propietario puede obtenerla. Empleado y dueño
 * reciben 404 (no se revela la existencia del pedido). El pedido ajeno tambien
 * responde 404. El estado debe seguir siendo utilizable (`pendiente`,
 * `en_preparacion`, `listo`); `entregado`/`cancelado` responden 409.
 *
 * Este es el UNICO endpoint que expone `qr_token`. No devuelve
 * `codigo_retiro_diario` ni genera imagen.
 */
async function obtenerQr({ user, id }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const pedidoId = validarPedidoId(id);
  const cliente = supabase.obtenerCliente();
  const usuarioInterno = await resolverUsuarioInternoObligatorio(cliente, user.authUserId);

  // Se comprueba el rol ANTES de leer el pedido: asi un empleado/dueño no puede
  // distinguir un pedido existente de uno inexistente (siempre 404).
  if (usuarioInterno.roles?.nombre !== ROL_ESTUDIANTE) {
    throw new HttpError(404, 'Pedido no encontrado');
  }

  const { data: pedido, error } = await cliente
    .from('pedidos')
    .select('id, usuario_id, estado, qr_token')
    .eq('id', pedidoId)
    .maybeSingle();
  if (error) throw new HttpError(503, error.message);
  if (!pedido) throw new HttpError(404, 'Pedido no encontrado');

  if (Number(pedido.usuario_id) !== Number(usuarioInterno.id)) {
    throw new HttpError(404, 'Pedido no encontrado');
  }

  const estado = normalizarEstado(pedido.estado);
  if (!estado || !ESTADOS_QR_DISPONIBLE.includes(estado)) {
    throw new HttpError(409, 'El QR del pedido no esta disponible en su estado actual', {
      detalle: `estado actual: ${pedido.estado}`
    });
  }

  if (!pedido.qr_token) {
    // Pedido activo sin credencial: inconsistencia de datos. Se responde 409
    // (el recurso existe pero la credencial no esta disponible) para no
    // confundirlo con un 404 de autorizacion/existencia.
    throw new HttpError(409, 'El pedido no tiene un QR disponible');
  }

  return { qr_token: pedido.qr_token };
}

async function obtenerTokenContingencia({ user, id }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');
  const pedidoId = validarPedidoId(id);
  const cliente = supabase.obtenerCliente();
  const { data: pedido, error } = await cliente.from('pedidos')
    .select('id, usuario_id, cafeteria_id, estado, codigo_retiro_diario')
    .eq('id', pedidoId).maybeSingle();
  if (error) throw new HttpError(503, error.message);
  if (!pedido) throw new HttpError(404, 'Pedido no encontrado');

  const usuarioInterno = await resolverUsuarioInterno(cliente, user.authUserId);
  const autorizado = usuarioInterno && (
    Number(usuarioInterno.id) === Number(pedido.usuario_id) ||
    await perteneceACafeteria(cliente, usuarioInterno.id, pedido.cafeteria_id)
  );

  if (!autorizado) {
    throw new HttpError(403, 'No autorizado para obtener token de contingencia');
  }

  // Autorizar antes de revelar disponibilidad. Igual que QR, solo se entrega
  // la credencial persistida de un pedido activo; nunca se genera un respaldo.
  if (!ESTADOS_QR_DISPONIBLE.includes(normalizarEstado(pedido.estado))) {
    throw new HttpError(409, 'El token de contingencia no esta disponible en su estado actual');
  }
  if (!pedido.codigo_retiro_diario) {
    throw new HttpError(409, 'El pedido no tiene un token de contingencia disponible');
  }
  return { token: pedido.codigo_retiro_diario };
}

/**
 * POST /validar-qr — UNICA operacion de entrega (`listo -> entregado`).
 *
 * Contrato del KDS: `{ qr_token }`. El valor puede ser el `qr_token` o el
 * `codigo_retiro_diario` persistido del pedido; ambos resuelven la MISMA
 * operacion. No se aceptan IDs ni codigos legibles.
 *
 * Orden de la operacion:
 *  1. Resolver la identidad desde el JWT y exigir empleado activo. El rol se
 *     comprueba ANTES de leer el pedido: una sesion sin permiso no debe poder
 *     inferir nada de un pedido a partir de una credencial.
 *  2. Resolver el pedido por las credenciales persistidas.
 *  3. Comprobar que el empleado pertenece a la cafeteria DEL PEDIDO. Si no
 *     pertenece, el rechazo no incluye id, estado ni fecha de entrega.
 *  4. Ejecutar UN UPDATE condicionado a `estado = listo` y `qr_usado = false`.
 *     Postgres bloquea la fila: dos intentos simultaneos no pueden confirmar
 *     la misma transicion. Solo la peticion que obtiene la fila devuelve
 *     `valido: true`.
 *  5. Auditar el intento.
 *
 * La comision del piloto queda fuera de esta operacion hasta que exista un
 * contrato de atribucion del pedido (C08/C09 + V07/V08). No se leen ni se
 * escriben columnas hipoteticas.
 *
 * Si el pedido ya fue entregado se devuelve `motivo: 'ya_entregado'` y
 * `razon: 'Este pedido ya fue entregado.'`, sin reescribir `entregado_en` ni
 * `qr_usado`.
 */
async function validarQr({ user, body }) {
  if (!user) throw new HttpError(401, 'Usuario no autenticado');

  const credencial = typeof body?.qr_token === 'string' ? body.qr_token.trim() : '';
  if (!credencial || !CREDENCIAL_ENTREGA_SEGURA.test(credencial)) {
    return rechazoEntrega(
      'credencial_invalida',
      'QR o token de retiro no válido. Verifica el código e intenta nuevamente.'
    );
  }

  const cliente = supabase.obtenerCliente();

  // Autorizacion de rol ANTES de tocar el pedido. Un estudiante o un usuario
  // inactivo no puede distinguir si la credencial existe.
  const usuarioInterno = await resolverUsuarioInterno(cliente, user.authUserId || user.id);
  if (!usuarioInterno || usuarioInterno.activo === false) {
    return rechazoEntrega(
      'sin_autorizacion',
      'La sesión no tiene un empleado activo asociado.'
    );
  }
  if (usuarioInterno.roles?.nombre !== ROL_EMPLEADO) {
    return rechazoEntrega(
      'sin_autorizacion',
      'Solo un empleado puede validar la entrega de un pedido.'
    );
  }

  let { data: coincidencias, error: errPedido } = await cliente
    .from('pedidos')
    .select(CAMPOS_PEDIDO_PUBLICOS)
    .or(`qr_token.eq.${credencial},codigo_retiro_diario.eq.${credencial}`)
    .limit(2);

  // Si qr_token es UUID, PostgreSQL rechaza un codigo de contingencia no UUID
  // antes de evaluar el OR. Con qr_token de texto, el OR conserva los QR legados.
  if (errPedido?.code === '22P02') {
    ({ data: coincidencias, error: errPedido } = await cliente
      .from('pedidos')
      .select(CAMPOS_PEDIDO_PUBLICOS)
      .eq('codigo_retiro_diario', credencial)
      .limit(2));
  }

  if (errPedido) throw new HttpError(503, errPedido.message);
  if (!Array.isArray(coincidencias) || coincidencias.length === 0) {
    return rechazoEntrega(
      'credencial_invalida',
      'QR o token de retiro no reconocido. Verifica que corresponda a un pedido de CoffeeFast.'
    );
  }
  if (coincidencias.length > 1) {
    return rechazoEntrega(
      'credencial_invalida',
      'La credencial coincide con más de un pedido. Revisa los datos antes de entregar.'
    );
  }
  const pedido = coincidencias[0];

  const pertenece = await perteneceACafeteria(
    cliente,
    usuarioInterno.id,
    pedido.cafeteria_id,
    'No se pudo verificar la cafetería del empleado'
  );
  if (!pertenece) {
    await registrarLogEntrega(cliente, {
      pedido,
      usuarioId: usuarioInterno.id,
      credencial,
      resultado: 'rechazado',
      detalle: 'El empleado no pertenece a la cafetería del pedido.'
    });
    // No se devuelve `pedido`: un empleado de otra cafeteria no debe recibir
    // id, estado ni fecha de entrega del pedido.
    return rechazoEntrega(
      'sin_autorizacion',
      'El empleado no pertenece a la cafetería del pedido.'
    );
  }

  const estadoActual = normalizarEstado(pedido.estado);
  if (estadoActual === 'entregado' || pedido.qr_usado === true) {
    await registrarLogEntrega(cliente, {
      pedido,
      usuarioId: usuarioInterno.id,
      credencial,
      resultado: 'rechazado',
      detalle: 'Este pedido ya fue entregado.'
    });
    return rechazoEntrega('ya_entregado', 'Este pedido ya fue entregado.', pedido);
  }
  if (estadoActual !== 'listo') {
    const razon = `El pedido #${pedido.id} aún no está listo para retiro (estado: ${estadoActual || pedido.estado}).`;
    await registrarLogEntrega(cliente, {
      pedido,
      usuarioId: usuarioInterno.id,
      credencial,
      resultado: 'rechazado',
      detalle: razon
    });
    return rechazoEntrega('no_listo', razon, pedido);
  }

  // La RPC confirma la entrega y habilita la comisión en la misma transacción.
  const { data: actualizado, error: errUpdate } = await cliente
    .rpc('confirmar_entrega_pedido', {
      p_pedido_id: pedido.id,
      p_cafeteria_id: pedido.cafeteria_id,
      p_credencial: credencial
    })
    .select(CAMPOS_PEDIDO_PUBLICOS)
    .maybeSingle();

  if (errUpdate) throw new HttpError(503, errUpdate.message);

  if (!actualizado) {
    // Otra peticion confirmo la transicion entre la lectura y el UPDATE. Se
    // relee para informar el resultado real sin volver a escribir.
    const { data: vigente, error: errVigente } = await cliente
      .from('pedidos')
      .select('id, cafeteria_id, estado, qr_usado, entregado_en')
      .eq('id', pedido.id)
      .eq('cafeteria_id', pedido.cafeteria_id)
      .maybeSingle();
    if (errVigente) throw new HttpError(503, errVigente.message);

    if (vigente && (normalizarEstado(vigente.estado) === 'entregado' || vigente.qr_usado === true)) {
      await registrarLogEntrega(cliente, {
        pedido,
        usuarioId: usuarioInterno.id,
        credencial,
        resultado: 'rechazado',
        detalle: 'Este pedido ya fue entregado.'
      });
      return rechazoEntrega('ya_entregado', 'Este pedido ya fue entregado.', vigente);
    }

    const estado = normalizarEstado(vigente?.estado) || vigente?.estado || pedido.estado;
    const razon = `El pedido #${pedido.id} aún no está listo para retiro (estado: ${estado}).`;
    await registrarLogEntrega(cliente, {
      pedido,
      usuarioId: usuarioInterno.id,
      credencial,
      resultado: 'rechazado',
      detalle: razon
    });
    return rechazoEntrega('no_listo', razon, vigente || pedido);
  }

  await registrarLogEntrega(cliente, {
    pedido,
    usuarioId: usuarioInterno.id,
    credencial,
    resultado: 'entregado',
    detalle: `Pedido #${pedido.id} entregado mediante QR/token.`
  });

  return {
    valido: true,
    motivo: 'entregado',
    mensaje: 'Entrega validada exitosamente. ¡Qué disfrute su pedido!',
    pedido: actualizado
  };
}

module.exports = {
  crearPedido,
  listarPedidos,
  obtenerPedido,
  obtenerPedidosPorCafeteria,
  obtenerPedidosPorUsuario,
  actualizarEstado,
  obtenerQr,
  obtenerTokenContingencia,
  validarQr
};
