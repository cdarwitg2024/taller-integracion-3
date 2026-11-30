'use strict';

/**
 * Rutas de afiliados de backend-node.
 *
 * Se sustituyen la validación de sesión y las RPC de Supabase para comprobar
 * el contrato HTTP: JWT por request, alcance por cafetería, paginación,
 * saldo, retiro simulado, traspaso a Wallet e idempotencia del comprobante.
 * La persistencia real se cubre en la integración con PostgreSQL desechable.
 */

jest.mock('../src/config/supabase');
jest.mock('../src/lib/supabaseSesion', () => ({
  crearClienteAutenticado: jest.fn(),
  crearClientePublico: jest.fn(),
  usuarioDeToken: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/app');
const { crearClienteAutenticado, usuarioDeToken } = require('../src/lib/supabaseSesion');

const rpc = jest.fn();
const TOKEN = 'jwt-estudiante';

function pagina(data, count = data.length) {
  const consulta = {
    lt: jest.fn(() => consulta),
    order: jest.fn(() => consulta),
    limit: jest.fn(async () => ({ data, count, error: null })),
  };
  return consulta;
}

const auth = solicitud => solicitud.set('Authorization', `Bearer ${TOKEN}`);
const solicitudPerfil = {
  id: 82, cafeteria_id: 7, campana_id: 31, estado: 'aprobada',
  codigo: 'CF-ESTUDIANTE', codigo_activo: true, creado_en: '2026-11-20T14:30:00.123456+00:00',
};
const retiroSimulado = {
  ok: true, estado: 'confirmado', monto_clp: 500, referencia: 'ref-retiro',
  destino: 'Cuenta de prueba CoffeeFast (destino ficticio)', disponible_clp: 100,
};
const retiroWallet = { ...retiroSimulado, destino: 'Wallet de compras' };

beforeEach(() => {
  jest.clearAllMocks();
  usuarioDeToken.mockResolvedValue({ data: { user: { id: 'uuid-estudiante' } }, error: null });
  crearClienteAutenticado.mockReturnValue({ rpc });
});

test.each(['/api/afiliados/saldo', '/api/afiliados/mi-perfil'])(
  '%s exige un JWT de Supabase', async ruta => {
    await request(app).get(ruta).expect(401, { error: 'sesion_invalida' });
    usuarioDeToken.mockResolvedValue({ data: { user: null }, error: { message: 'vencido' } });
    await auth(request(app).get(ruta)).expect(401, { error: 'sesion_invalida' });
    expect(rpc).not.toHaveBeenCalled();
  });

test('mi-perfil devuelve la fecha persistida y conserva el cursor', async () => {
  const consulta = pagina([solicitudPerfil], 2);
  rpc.mockReturnValue(consulta);

  const respuesta = await auth(request(app).get('/api/afiliados/mi-perfil?antes_de=83')).expect(200);
  expect(respuesta.body).toEqual({ solicitudes: [solicitudPerfil], siguiente_antes_de: 82 });
  expect(rpc).toHaveBeenCalledWith('consultar_mis_solicitudes_afiliacion', {}, { count: 'exact' });
  expect(consulta.lt).toHaveBeenCalledWith('id', 83);
  expect(consulta.order).toHaveBeenCalledWith('id', { ascending: false });
  expect(consulta.limit).toHaveBeenCalledWith(100);
  expect(crearClienteAutenticado).toHaveBeenCalledWith(TOKEN);
});

test('mi-perfil omite la fecha en una RPC anterior y rechaza una fecha inválida', async () => {
  rpc.mockReturnValue(pagina([{ ...solicitudPerfil, creado_en: undefined }]));
  const sinFecha = await auth(request(app).get('/api/afiliados/mi-perfil')).expect(200);
  expect(sinFecha.body.solicitudes[0]).not.toHaveProperty('creado_en');

  rpc.mockReturnValue(pagina([{ ...solicitudPerfil, creado_en: 'ayer' }]));
  await auth(request(app).get('/api/afiliados/mi-perfil')).expect(503);
  await auth(request(app).get('/api/afiliados/mi-perfil?estudiante_id=6')).expect(400);
});

test('saldo responde el resumen de V12 con el JWT y sin caché', async () => {
  const saldo = { pendiente_clp: 500, disponible_clp: 1050, retirado_clp: 300 };
  rpc.mockResolvedValue({ data: [saldo], error: null, status: 200 });
  const respuesta = await auth(request(app).get('/api/afiliados/saldo'))
    .expect('Cache-Control', 'no-store').expect(200);
  expect(respuesta.body).toEqual(saldo);
  expect(rpc).toHaveBeenCalledWith('consultar_saldo_afiliado');
  await auth(request(app).get('/api/afiliados/saldo?estudiante_id=6')).expect(400);
});

test.each([
  ['42501', 403, 'estudiante_requerido'],
  ['PGRST301', 401, 'sesion_invalida'],
  ['PGRST303', 401, 'sesion_invalida'],
  ['28000', 401, 'sesion_invalida'],
  ['PGRST202', 503, 'No se pudo consultar el saldo'],
])('saldo traduce el error %s a HTTP %i', async (code, status, error) => {
  rpc.mockResolvedValue({ data: null, error: { code }, status });
  const respuesta = await auth(request(app).get('/api/afiliados/saldo')).expect(status);
  expect(respuesta.body.error).toBe(error);
});

test.each([
  [401, 'sesion_invalida'], [403, 'estudiante_requerido'],
])('saldo conserva el HTTP %i de Supabase sin código PostgREST', async (status, error) => {
  rpc.mockResolvedValue({ data: null, error: { message: 'detalle privado' }, status });
  await auth(request(app).get('/api/afiliados/saldo'))
    .expect('Cache-Control', 'no-store').expect(status, { error });
});

test('retiro sin destino conserva el retiro simulado y valida el comprobante', async () => {
  rpc.mockResolvedValue({ data: retiroSimulado, error: null, status: 200 });
  const respuesta = await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500, clave_idempotencia: 'retiro-1' })
    .expect('Cache-Control', 'no-store').expect(200);
  expect(respuesta.body).toEqual({
    monto_clp: 500, estado: 'confirmado', referencia: 'ref-retiro',
    destino: retiroSimulado.destino, disponible_clp: 100,
  });
  expect(rpc).toHaveBeenCalledWith('registrar_retiro_simulado', {
    p_monto_clp: 500, p_clave_idempotencia: 'retiro-1',
  });
});

test('traspaso a Wallet usa su RPC con el JWT y conserva el mismo comprobante al reintentar', async () => {
  rpc.mockResolvedValue({ data: retiroWallet, error: null, status: 200 });
  const cuerpo = { monto_clp: 500, clave_idempotencia: 'wallet-1', destino: 'wallet' };
  const primero = await auth(request(app).post('/api/afiliados/retiros')).send(cuerpo).expect(200);
  const segundo = await auth(request(app).post('/api/afiliados/retiros')).send(cuerpo).expect(200);

  expect(primero.body).toEqual({
    monto_clp: 500, estado: 'confirmado', referencia: 'ref-retiro',
    destino: 'Wallet de compras', disponible_clp: 100,
  });
  expect(segundo.body).toEqual(primero.body);
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc.mock.calls).toEqual([
    ['traspasar_comisiones_a_wallet', { p_monto_clp: 500, p_clave_idempotencia: 'wallet-1' }],
    ['traspasar_comisiones_a_wallet', { p_monto_clp: 500, p_clave_idempotencia: 'wallet-1' }],
  ]);
  expect(crearClienteAutenticado).toHaveBeenCalledWith(TOKEN);
});

test('un destino distinto de wallet o un cuerpo inválido no llaman a Supabase', async () => {
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500, clave_idempotencia: 'x', destino: 'cuenta' }).expect(400);
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 0, clave_idempotencia: 'x' }).expect(422, { error: 'monto_invalido' });
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500 }).expect(422, { error: 'clave_idempotencia_invalida' });
  expect(rpc).not.toHaveBeenCalled();
});

test.each([
  [{ ok: false, motivo: 'conflicto_idempotencia' }, 409, 'conflicto_idempotencia'],
  [{ ok: false, motivo: 'saldo_insuficiente' }, 422, 'saldo_insuficiente'],
  [{ ok: false, motivo: 'monto_invalido' }, 422, 'monto_invalido'],
])('retiro traduce el motivo de la RPC %j', async (data, status, error) => {
  rpc.mockResolvedValue({ data, error: null, status: 200 });
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500, clave_idempotencia: 'retiro-1' })
    .expect(status, { error });
});

test('el límite de Wallet se informa como 422 y no se confunde con un 503', async () => {
  rpc.mockResolvedValue({ data: null, error: { code: '22003' }, status: 500 });
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500, clave_idempotencia: 'wallet-1', destino: 'wallet' })
    .expect(422, { error: 'limite_wallet' });
});

test('un comprobante de Wallet con destino incorrecto no se publica', async () => {
  rpc.mockResolvedValue({ data: { ...retiroWallet, destino: 'Cuenta ficticia' }, error: null, status: 200 });
  await auth(request(app).post('/api/afiliados/retiros'))
    .send({ monto_clp: 500, clave_idempotencia: 'wallet-1', destino: 'wallet' }).expect(503);
});

test('las rutas administrativas, de oportunidades y de solicitudes quedan montadas', async () => {
  rpc.mockResolvedValue({ data: [], error: null });
  await auth(request(app).get('/api/afiliados/cafeterias/7/campanas')).expect(200, { campanas: [] });
  expect(rpc).toHaveBeenCalledWith('listar_oportunidades_campana', { p_cafeteria_id: 7 });

  rpc.mockResolvedValue({ data: { creada: true, solicitud: { id: 9, estado: 'pendiente' } }, error: null });
  await auth(request(app).post('/api/afiliados/cafeterias/7/campanas/31/solicitudes'))
    .send({ plan_promocion: 'Compartiré un video' }).expect(201, { id: 9, estado: 'pendiente' });
  expect(rpc).toHaveBeenLastCalledWith('crear_solicitud_afiliacion', {
    p_cafeteria_id: 7, p_campana_id: 31, p_plan_promocion: 'Compartiré un video', p_enlace_publico: null,
  });
});

test('la cotización afiliada sigue deshabilitada sin la variable de entorno', async () => {
  delete process.env.HABILITAR_CONFIRMACION_AFILIADA;
  await auth(request(app).post('/api/afiliados/cotizaciones'))
    .send({ cafeteria_id: 7, items: [{ producto_id: 41, cantidad: 1 }] })
    .expect(503, { error: 'cotizacion_afiliada_no_disponible' });
  expect(rpc).not.toHaveBeenCalled();
});

test('la cotización habilitada conserva importes y motivos de C07', async () => {
  process.env.HABILITAR_CONFIRMACION_AFILIADA = 'true';
  try {
    const fila = { subtotal: 10000, descuento_afiliado: 1500, total: 8500, motivo: null };
    rpc.mockResolvedValueOnce({ data: [fila], error: null });
    const ok = await auth(request(app).post('/api/afiliados/cotizaciones'))
      .send({ cafeteria_id: 7, items: [{ producto_id: 41, cantidad: 1 }], codigo: 'NORTE' })
      .expect(200);
    expect(ok.body).toEqual({ subtotal: 10000, descuento_afiliado: 1500, total: 8500 });
    expect(rpc).toHaveBeenCalledWith('cotizar_carrito_afiliado', {
      p_cafeteria_id: 7, p_items: [{ producto_id: 41, cantidad: 1 }], p_codigo: 'NORTE',
    });

    rpc.mockResolvedValueOnce({ data: [{ ...fila, descuento_afiliado: 0, total: 10000, motivo: 'codigo_propio' }], error: null });
    await auth(request(app).post('/api/afiliados/cotizaciones'))
      .send({ cafeteria_id: 7, items: [{ producto_id: 41, cantidad: 1 }], codigo: 'MIO' })
      .expect(422, { error: 'codigo_propio' });
  } finally {
    delete process.env.HABILITAR_CONFIRMACION_AFILIADA;
  }
});
