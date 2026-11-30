/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * module.exports (función async): prepara cuentas y campañas desechables y ejecuta las integraciones A06, A12/A13/A05 y A15 con recursos recibidos del runner.
 * Continúa: app-mobile/src/screens/afiliaciones/AfiliacionIntegracion.test.js, ConfirmarRetiroIntegracion.test.js y PilotoAfiliadoIntegracion.test.js; termina al completar las aserciones y devolver control al runner.
 * Evidencia: a7789d3, cf27ea0, 2ef7006, 432134a. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// Solo se invoca desde el runner desechable C05 --a06; no lee .env ni Cloud.
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
module.exports = async ({ call, sql, tokens, base, anon, supabaseUrl, dbContainer }) => {
  const password = crypto.randomBytes(24).toString('hex');
  const credentials = { email: `a06-${crypto.randomUUID()}@example.test`, password };
  const alta = await call('/auth/v1/signup', null, 'POST', credentials);
  assert.equal(alta.status, 200);
  const login = await call('/auth/v1/token?grant_type=password', null, 'POST', credentials);
  assert.equal(login.status, 200);
  const token = login.body.access_token;
  assert.ok(token && login.body.user.id);
  sql(`INSERT INTO public.usuarios(id,rol_id,activo,auth_user_id,nombre) VALUES
    (901,4,true,'${login.body.user.id}','Estudiante A06');`);
  const ids = sql(`INSERT INTO public.campanas
    (cafeteria_id,nombre,estado,tasa_descuento,tasa_comision,vigencia_desde,vigencia_hasta,
     confirmada_por_dueno,fecha_confirmacion,usuario_confirma_id,version_confirmada)
    SELECT 7,nombre,'activa',15,10,now()-interval '1 hour',now()+interval '1 day',true,now(),1,'1.0'
    FROM (VALUES ('Pendiente A06'),('Rechazada A06'),('Para aprobar A06')) AS c(nombre) RETURNING id;`)
    .split(/\r?\n/).slice(0, 3).map(Number);
  const recurso = campana => `/api/afiliados/cafeterias/7/campanas/${campana}/solicitudes`;
  const plan = { plan_promocion: 'Plan de promoción desechable A06' };
  const pendiente = await call(recurso(ids[0]), token, 'POST', plan);
  const rechazada = await call(recurso(ids[1]), token, 'POST', plan);
  assert.equal(pendiente.status, 201); assert.equal(rechazada.status, 201);
  const rechazo = await call(`${recurso(ids[1])}/${rechazada.body.id}`, tokens.dueno, 'PATCH', { decision: 'rechazar' });
  assert.equal(rechazo.status, 200);
  // El límite de dos filas fuerza la paginación de C05. Solo la campaña nueva
  // necesita estar vigente en el catálogo de oportunidades de este escenario.
  sql(`UPDATE public.campanas SET estado='pausada' WHERE cafeteria_id=7 AND id<>${ids[2]};`);
  const ajenas = await call('/api/afiliados/mi-perfil', tokens.estudiante);
  const codigoAjeno = ajenas.body.solicitudes.find(s => s.codigo)?.codigo;
  console.log('PREPARADO A06: estudiante nuevo con solicitudes pendiente y rechazada; campaña para solicitar desde Mobile');
  const root = path.resolve(__dirname, '../..');
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'app-mobile/node_modules/jest/bin/jest.js'),
      '--config', path.join(root, 'app-mobile/jest.config.js'), '--ci', '--runInBand', '--testTimeout=30000',
      '--runTestsByPath', path.join(root, 'app-mobile/src/screens/afiliaciones/AfiliacionIntegracion.test.js')], {
      cwd: path.join(root, 'app-mobile'), stdio: 'inherit', env: { ...process.env,
        EXPO_PUBLIC_API_URL: base, A06_INTEGRATION_URL: base, A06_STUDENT_TOKEN: token,
        A06_OWNER_TOKEN: tokens.dueno, A09_OTHER_STUDENT_TOKEN: tokens.estudiante,
        A06_SUPABASE_URL: supabaseUrl, A06_ANON_KEY: anon,
        A06_CAMPAIGN_ID: String(ids[2]), A06_DB_CONTAINER: dbContainer, A06_FOREIGN_CODE: codigoAjeno || '',
      },
    });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Integración A06: salida ${code}`)));
  });
  console.log('PASS A06: pendiente, rechazada, solicitud, aprobación y código desactivado con saldo/historial persistidos');

  const saldo = '/api/afiliados/saldo';
  const retiros = '/api/afiliados/retiros';
  const solicitud = { monto_clp: 1050, clave_idempotencia: 'retiro-c15' };
  async function comprobar(url, sesion, status, body) {
    const method = body ? 'POST' : 'GET';
    const respuesta = await call(url, sesion, method, body);
    console.log('C15', JSON.stringify({ method, url, body, respuesta }));
    assert.equal(respuesta.status, status);
    return respuesta.body;
  }
  assert.deepEqual(await comprobar(saldo, token, 200), {
    pendiente_clp: 0, disponible_clp: 1050, retirado_clp: 450,
  });
  const comprobante = await comprobar(retiros, token, 200, solicitud);
  assert.match(comprobante.referencia, /^[0-9a-f-]{36}$/i);
  assert.deepEqual(comprobante, {
    monto_clp: 1050, estado: 'confirmado', referencia: comprobante.referencia,
    destino: 'Cuenta de prueba CoffeeFast (destino ficticio)', disponible_clp: 0,
  });
  assert.deepEqual(await comprobar(retiros, token, 200, solicitud), comprobante);
  const conflicto = await comprobar(retiros, token, 409, { ...solicitud, monto_clp: 1 });
  assert.equal(conflicto.error, 'conflicto_idempotencia');
  const ajeno = await comprobar(retiros, tokens.estudiante, 422, solicitud);
  assert.equal(ajeno.error, 'saldo_insuficiente');
  await comprobar(retiros, null, 401, solicitud);
  await comprobar(retiros, tokens.dueno, 403, solicitud);
  assert.deepEqual(await comprobar(saldo, token, 200), {
    pendiente_clp: 0, disponible_clp: 0, retirado_clp: 1500,
  });
  assert.equal(sql("SELECT count(*) FROM public.retiros_afiliado WHERE estudiante_id = 901 AND clave_idempotencia = 'retiro-c15'"), '1');
  console.log('PASS C15: comprobante idéntico y una sola fila de retiro');

  // A12 usa otra campaña/afiliación activa; no reactiva el código desactivado de A06.
  const campanaA12 = Number(sql(`INSERT INTO public.campanas
    (cafeteria_id,nombre,estado,tasa_descuento,tasa_comision,vigencia_desde,vigencia_hasta,
     confirmada_por_dueno,fecha_confirmacion,usuario_confirma_id,version_confirmada)
    VALUES (7,'Retiro A12','activa',15,10,now()-interval '1 hour',now()+interval '1 day',
      true,now(),1,'1.0') RETURNING id;`).split(/\r?\n/)[0]);
  const recursoA12 = `/api/afiliados/cafeterias/7/campanas/${campanaA12}/solicitudes`;
  const solicitudA12 = await call(recursoA12, token, 'POST', { plan_promocion: 'Fixture de retiro A12' });
  assert.equal(solicitudA12.status, 201);
  const aprobacionA12 = await call(`${recursoA12}/${solicitudA12.body.id}`, tokens.dueno, 'PATCH', { decision: 'aprobar' });
  assert.equal(aprobacionA12.status, 200);
  sql(`INSERT INTO public.pedidos(id,cafeteria_id,estado) VALUES (1005,7,'entregado');
    INSERT INTO public.movimientos_comision(afiliacion_id,pedido_id,tipo,base_calculo_clp,tasa_comision,monto_clp)
    VALUES (${solicitudA12.body.id},1005,'comision',6000,10,600);
    UPDATE public.movimientos_comision SET estado='disponible' WHERE pedido_id=1005;`);
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'app-mobile/node_modules/jest/bin/jest.js'),
      '--config', path.join(root, 'app-mobile/jest.config.js'), '--ci', '--runInBand', '--testTimeout=30000',
      '--runTestsByPath', path.join(root, 'app-mobile/src/screens/afiliaciones/ConfirmarRetiroIntegracion.test.js')], {
      cwd: path.join(root, 'app-mobile'), stdio: 'inherit', env: { ...process.env,
        EXPO_PUBLIC_API_URL: base, A12_INTEGRATION_URL: base, A12_STUDENT_TOKEN: token,
        A12_STUDENT_ID: login.body.user.id, A12_SUPABASE_URL: supabaseUrl, A12_ANON_KEY: anon,
        A12_DB_CONTAINER: dbContainer,
      },
    });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Integración A12: salida ${code}`)));
  });

  const saldoAntesDelLimite = await call(saldo, token);
  sql('UPDATE public.wallets SET saldo_actual = 2147483647 WHERE usuario_id = 901;');
  const excedido = await call(retiros, token, 'POST', {
    monto_clp: 50, clave_idempotencia: 'wallet-limite-prueba', destino: 'wallet',
  });
  assert.equal(excedido.status, 422);
  assert.equal(excedido.body.error, 'limite_wallet');
  assert.deepEqual(await call(saldo, token), saldoAntesDelLimite);
  assert.equal(sql("SELECT count(*) FROM public.retiros_afiliado WHERE clave_idempotencia = 'wallet-limite-prueba'"), '0');
  assert.equal(sql("SELECT count(*) FROM public.movimientos_wallet m JOIN public.wallets w ON w.id=m.wallet_id WHERE w.usuario_id=901 AND m.tipo='comision_afiliado'"), '2');
  const historico = await call(retiros, token, 'POST', { ...solicitud, destino: 'wallet' });
  assert.equal(historico.status, 409);
  console.log('PASS Wallet: un abono por confirmación, reversión por límite y protección de retiros simulados históricos');

  // A15 comienza con otro estudiante, sin solicitudes ni saldo heredados.
  const credencialesA15 = { email: `a15-${crypto.randomUUID()}@example.test`, password: crypto.randomBytes(24).toString('hex') };
  const altaA15 = await call('/auth/v1/signup', null, 'POST', credencialesA15);
  assert.equal(altaA15.status, 200);
  const loginA15 = await call('/auth/v1/token?grant_type=password', null, 'POST', credencialesA15);
  assert.equal(loginA15.status, 200); assert.ok(loginA15.body.access_token && loginA15.body.user.id);
  sql(`INSERT INTO public.usuarios(id,rol_id,activo,auth_user_id,nombre)
    VALUES (902,4,true,'${loginA15.body.user.id}','Estudiante ficticio A15');`);
  const campanaA15 = Number(sql(`INSERT INTO public.campanas
    (cafeteria_id,nombre,estado,tasa_descuento,tasa_comision,vigencia_desde,vigencia_hasta,
     confirmada_por_dueno,fecha_confirmacion,usuario_confirma_id,version_confirmada)
    VALUES (7,'Piloto A15','activa',15,10,now()-interval '1 hour',now()+interval '1 day',
      true,now(),1,'1.0') RETURNING id;`).split(/\r?\n/)[0]);
  // El límite de dos filas se conserva para C05; A15 aísla su campaña visible.
  sql(`UPDATE public.campanas SET estado='pausada' WHERE cafeteria_id=7 AND id<>${campanaA15};`);
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, 'app-mobile/node_modules/jest/bin/jest.js'),
      '--config', path.join(root, 'app-mobile/jest.config.js'), '--ci', '--runInBand', '--testTimeout=30000',
      '--runTestsByPath', path.join(root, 'app-mobile/src/screens/afiliaciones/PilotoAfiliadoIntegracion.test.js')], {
      cwd: path.join(root, 'app-mobile'), stdio: 'inherit', env: { ...process.env,
        EXPO_PUBLIC_API_URL: base, A15_INTEGRATION_URL: base, A15_STUDENT_TOKEN: loginA15.body.access_token,
        A15_STUDENT_ID: loginA15.body.user.id, A15_OWNER_TOKEN: tokens.dueno,
        A15_SUPABASE_URL: supabaseUrl, A15_ANON_KEY: anon, A15_DB_CONTAINER: dbContainer,
        A15_CAMPAIGN_ID: String(campanaA15),
      },
    });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`Integración A15: salida ${code}`)));
  });
};
