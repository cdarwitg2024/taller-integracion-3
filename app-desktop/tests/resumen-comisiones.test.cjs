// Los casos V02 comprueban que el resumen solicitado quede limitado a la cafetería autorizada en
// ../src/services/resumenComisiones.js.
// Pruebas del resumen de comisiones y de su integración con el cargador del dashboard.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('esbuild');

function cargar(archivo, nombre, dependencias) {
  const ruta = path.join(__dirname, '../src/services', archivo);
  const codigo = transformSync(fs.readFileSync(ruta, 'utf8'), {
    format: 'cjs', sourcefile: ruta, target: 'node22',
  }).code;
  const modulo = { exports: {} };
  const importar = specifier => {
    assert.ok(Object.hasOwn(dependencias, specifier), `Import sin definir: ${specifier}`);
    return dependencias[specifier];
  };
  Function('require', 'module', 'exports', codigo)(importar, modulo, modulo.exports);
  assert.ok(modulo.exports[nombre], `Export inexistente: ${nombre}`);
  return modulo.exports[nombre];
}

const dependenciasPedidos = {
  './supabaseClient': { supabase: {}, isSupabaseConfigured: true },
  './backendApi': { backendApi: {}, CAFETERIA_ID: null },
  '../utils/dateUtils': {
    parsearFecha: valor => valor ? new Date(valor) : null,
    formatearHora: () => '',
    formatearHoraBucket: () => '',
  },
};
const pedidosService = cargar('pedidosService.js', 'pedidosService', dependenciasPedidos);
const esPedidoDeVentas = cargar('pedidosService.js', 'esPedidoDeVentas', dependenciasPedidos);
const dependenciasResumen = {
  './supabaseClient': { supabase: {} },
  './pedidosService': { esPedidoDeVentas },
};
const construirResumen = cargar('resumenComisiones.js', 'construirResumen', dependenciasResumen);
const obtenerResumen = cargar('resumenComisiones.js', 'obtenerResumenComisiones', dependenciasResumen);
const cargadores = cargar('cargadorDashboard.js', 'crearCargadorDashboard', {
  './pedidosService': {},
  './resumenComisiones': { resumenComisiones: { obtener: async () => ({}) } },
});

function transporte(filas, opciones = {}) {
  const consultas = [];
  let fallo = opciones.fallo || null;
  let pagina = 0;
  const supabase = {
    consultas,
    fallar(error) { fallo = error; },
    from(tabla) {
      assert.equal(tabla, 'movimientos_comision');
      let cafeteria;
      let desde = 0;
      let hasta = null;
      const q = {
        select(campos, opcionesSelect) {
          consultas.push({ metodo: 'select', campos, opciones: opcionesSelect });
          return q;
        },
        eq(columna, valor) {
          cafeteria = valor;
          consultas.push({ metodo: 'eq', columna, valor });
          return q;
        },
        order(columna, opcionesOrden) {
          consultas.push({ metodo: 'order', columna, opciones: opcionesOrden });
          return q;
        },
        range(inicio, fin) { desde = inicio; hasta = fin; consultas.push({ metodo: 'range', inicio, fin }); return q; },
        then(resolve, reject) {
          if (fallo) return Promise.reject(fallo).then(resolve, reject);
          const visibles = opciones.cafeteriaAutorizada !== undefined && cafeteria !== opciones.cafeteriaAutorizada
            ? [] : filas;
          const total = Array.isArray(opciones.conteo) ? opciones.conteo[pagina] : (opciones.conteo ?? visibles.length);
          pagina++;
          const datos = visibles.slice(desde, hasta === null ? undefined : hasta + 1);
          return Promise.resolve({
            data: datos.map(fila => ({ ...fila })), count: total, error: null,
          }).then(resolve, reject);
        },
      };
      return q;
    },
  };
  return supabase;
}

function diferida() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function prepararCargador(obtener) {
  const solicitudes = [];
  const estados = [];
  const servicio = {
    getAll({ cafeteriaId }) {
      const solicitud = { ...diferida(), cafeteriaId };
      solicitudes.push(solicitud);
      return solicitud.promise;
    },
    getEstadisticas: async pedidos => ({ totalVentas: pedidos[0]?.total || 0, totalPedidos: pedidos.length }),
    getVentasPorHora: async () => [],
    getTopProductos: async () => [],
  };
  const cargador = cargadores({
    pedidosService: servicio,
    resumenComisiones: { obtener },
    onEstadoCambiado: estado => estados.push(estado),
  });
  return { cargador, solicitudes, estados };
}

test('sin cafetería el resumen es vacío y no consulta Supabase', async () => {
  const supabase = { from() { throw new Error('No debió consultar'); } };
  for (const cafeteriaId of [null, undefined, '', '  ']) {
    assert.deepEqual(await obtenerResumen(cafeteriaId, supabase), {
      ventasReferidas: 0,
      totalCobrado: 0,
      comisiones: { pendiente: 0, disponible: 0, revertida: 0 },
      reversiones: 0,
      movimientos: [],
    });
  }
});

test('el resumen agrupa por estado, cuenta cada venta una vez y no resta dos veces la reversión', () => {
  const filas = [
    { id: 1, pedido_id: 10, tipo: 'comision', estado: 'revertida', monto_clp: 1000, creado_en: '2026-11-23T01:00:00Z', pedidos: { cafeteria_id: 1, total: 10000, estado: 'entregado', pago_estado: 'pagado' } },
    { id: 2, pedido_id: 10, tipo: 'reversion', estado: 'revertida', monto_clp: -1000, creado_en: '2026-11-23T02:00:00Z', pedidos: { cafeteria_id: 1, total: 10000, estado: 'entregado', pago_estado: 'pagado' } },
    { id: 3, pedido_id: 11, tipo: 'comision', estado: 'disponible', monto_clp: 2000, creado_en: '2026-11-23T03:00:00Z', pedidos: { cafeteria_id: 1, total: 15000, estado: 'entregado', pago_estado: 'pagado' } },
    { id: 4, pedido_id: 12, tipo: 'comision', estado: 'revertida', monto_clp: 1500, creado_en: '2026-11-23T04:00:00Z', pedidos: { cafeteria_id: 1, total: 12000, estado: 'entregado', pago_estado: 'pagado' } },
    { id: 6, pedido_id: 12, tipo: 'reversion', estado: 'revertida', monto_clp: -1500, creado_en: '2026-11-23T04:30:00Z', pedidos: { cafeteria_id: 1, total: 12000, estado: 'entregado', pago_estado: 'pagado' } },
    { id: 5, pedido_id: 13, tipo: 'comision', estado: 'pendiente', monto_clp: 9999, creado_en: '2026-11-23T05:00:00Z', pedidos: { cafeteria_id: 2, total: 99999 } },
  ];
  const resumen = construirResumen(filas, 1);
  assert.equal(resumen.ventasReferidas, 3);
  assert.equal(resumen.totalCobrado, 37000);
  assert.deepEqual(resumen.comisiones, { pendiente: 0, disponible: 2000, revertida: 2500 });
  assert.equal(resumen.reversiones, -2500);
  assert.deepEqual(resumen.movimientos.map(m => m.id), [6, 4, 3, 2, 1]);
});

test('un error de Supabase se propaga como error de comisiones', async () => {
  const supabase = transporte([]);
  supabase.fallar(new Error('Permiso denegado'));
  await assert.rejects(() => obtenerResumen(1, supabase), /Permiso denegado/);
});

function filasGeneradas(cantidad) {
  return Array.from({ length: cantidad }, (_, indice) => ({
    id: indice + 1,
    pedido_id: indice + 1,
    tipo: 'comision',
    estado: 'pendiente',
    monto_clp: 100,
    creado_en: `2026-11-23T${String(indice % 24).padStart(2, '0')}:00:00Z`,
    pedidos: { cafeteria_id: 1, total: 1000, estado: 'entregado', pago_estado: 'pagado' },
  }));
}

test('la consulta filtra por cafetería en servidor y pagina el historial completo', async () => {
  const supabase = transporte(filasGeneradas(450));
  const resumen = await obtenerResumen('1', supabase);
  assert.equal(resumen.ventasReferidas, 450);
  assert.equal(resumen.totalCobrado, 450000);
  assert.equal(resumen.comisiones.pendiente, 45000);
  assert.deepEqual(supabase.consultas.find(c => c.metodo === 'eq'), {
    metodo: 'eq', columna: 'pedidos.cafeteria_id', valor: '1',
  });
  assert.deepEqual(supabase.consultas.find(c => c.metodo === 'select').opciones, { count: 'exact' });
  assert.equal(supabase.consultas.filter(c => c.metodo === 'range').length, 3);
});

test('V02: una respuesta sin comisiones ajenas conserva el resumen propio de cada dueño', async () => {
  for (const [propia, ajena, id, monto] of [[1, 2, 301, 1000], [2, 1, 302, 500]]) {
    const [fila] = filasGeneradas(1);
    const supabase = transporte([{
      ...fila, id, monto_clp: monto, pedidos: { ...fila.pedidos, cafeteria_id: propia, total: 10000 },
    }], { cafeteriaAutorizada: String(propia) });

    const antes = await obtenerResumen(propia, supabase);
    assert.deepEqual(antes.movimientos.map(movimiento => movimiento.id), [id]);
    assert.equal(antes.comisiones.pendiente, monto);
    const ajeno = await obtenerResumen(ajena, supabase);
    assert.deepEqual(ajeno.movimientos, []);
    assert.deepEqual(ajeno.comisiones, { pendiente: 0, disponible: 0, revertida: 0 });
    assert.deepEqual(await obtenerResumen(propia, supabase), antes);
    assert.deepEqual(supabase.consultas.filter(consulta => consulta.metodo === 'eq').map(consulta => consulta.valor),
      [propia, ajena, propia].map(String));
  }
});

test('un historial incompleto se rechaza en vez de mostrar cifras parciales', async () => {
  const supabase = transporte(filasGeneradas(1), { conteo: 2 });
  await assert.rejects(() => obtenerResumen(1, supabase), /historial completo/);
});

test('un cambio de total entre páginas se rechaza', async () => {
  const supabase = transporte(filasGeneradas(250), { conteo: [250, 251] });
  await assert.rejects(() => obtenerResumen(1, supabase), /historial completo/);
});

test('un historial mayor que 50 páginas se rechaza sin cifras parciales', async () => {
  const supabase = transporte(filasGeneradas(200 * 50 + 1));
  await assert.rejects(() => obtenerResumen(1, supabase), /demasiado extenso/);
  assert.equal(supabase.consultas.filter(c => c.metodo === 'range').length, 50);
});

test('ids duplicados o no enteros se rechazan', async () => {
  const duplicados = filasGeneradas(2);
  duplicados[1].id = duplicados[0].id;
  await assert.rejects(() => obtenerResumen(1, transporte(duplicados)), /no es válida/);
  const noEntero = filasGeneradas(1);
  noEntero[0].id = '1';
  await assert.rejects(() => obtenerResumen(1, transporte(noEntero)), /no es válida/);
});

test('un historial vacío con cafetería válida devuelve el resumen vacío', async () => {
  const supabase = transporte([]);
  const resumen = await obtenerResumen(7, supabase);
  assert.deepEqual(resumen, {
    ventasReferidas: 0,
    totalCobrado: 0,
    comisiones: { pendiente: 0, disponible: 0, revertida: 0 },
    reversiones: 0,
    movimientos: [],
  });
  assert.equal(supabase.consultas.filter(c => c.metodo === 'range').length, 1);
});

test('una cafetería ajena no aporta movimientos aunque RLS los devuelva', () => {
  const filas = [
    { id: 1, pedido_id: 10, tipo: 'comision', estado: 'pendiente', monto_clp: 500, pedidos: { cafeteria_id: 2, total: 5000 } },
    { id: 2, pedido_id: 11, tipo: 'comision', estado: 'disponible', monto_clp: 700, pedidos: { cafeteria_id: 1, total: 7000, estado: 'entregado', pago_estado: 'pagado' } },
  ];
  const resumen = construirResumen(filas, 1);
  assert.equal(resumen.ventasReferidas, 1);
  assert.equal(resumen.totalCobrado, 7000);
  assert.equal(resumen.comisiones.pendiente, 0);
  assert.equal(resumen.comisiones.disponible, 700);
  assert.equal(resumen.movimientos.length, 1);
});

test('un fallo de comisiones deja las ventas visibles y el reintento recupera el resumen', async () => {
  const resumen = { ventasReferidas: 1, comisiones: { pendiente: 50 } };
  const { cargador, solicitudes } = prepararCargador(() => Promise.reject(new Error('Sin comisiones')));
  const inicial = cargador.cambiarCafeteria(1);
  solicitudes[0].resolve([{ id: 10, total: 900 }]);
  await inicial;
  let estado = cargador.obtenerEstado();
  assert.equal(estado.dbError, null);
  assert.equal(estado.stats.totalVentas, 900);
  assert.equal(estado.comisionesError, 'Sin comisiones');
  assert.equal(estado.resumenComisiones, null);

  const { cargador: reintento, solicitudes: nuevas } = prepararCargador(() => Promise.resolve(resumen));
  const carga = reintento.cambiarCafeteria(1);
  nuevas[0].resolve([{ id: 10, total: 900 }]);
  await carga;
  estado = reintento.obtenerEstado();
  assert.equal(estado.comisionesError, null);
  assert.deepEqual(estado.resumenComisiones, resumen);
  assert.equal(estado.stats.totalVentas, 900);
});

test('un refresco fallido conserva aviso, resumen previo y ventas hasta el reintento', async () => {
  const bueno = { ventasReferidas: 3, comisiones: { pendiente: 300 } };
  const nuevo = { ventasReferidas: 4, comisiones: { pendiente: 400 } };
  let llamadas = 0;
  const { cargador, solicitudes } = prepararCargador(() => {
    llamadas++;
    if (llamadas === 2) return Promise.reject(new Error('Caída transitoria'));
    return Promise.resolve(llamadas === 3 ? nuevo : bueno);
  });

  const inicial = cargador.cambiarCafeteria(1);
  solicitudes[0].resolve([{ id: 10, total: 900 }]);
  await inicial;
  assert.deepEqual(cargador.obtenerEstado().resumenComisiones, bueno);

  const refresco = cargador.refrescar(false);
  solicitudes[1].resolve([{ id: 10, total: 900 }]);
  await refresco;
  const conAviso = cargador.obtenerEstado();
  assert.equal(conAviso.comisionesError, 'Caída transitoria');
  assert.equal(conAviso.dbError, null);
  assert.equal(conAviso.stats.totalVentas, 900);
  assert.deepEqual(conAviso.resumenComisiones, bueno);

  const reintento = cargador.refrescar(true);
  assert.equal(cargador.obtenerEstado().comisionesError, null);
  solicitudes[2].resolve([{ id: 10, total: 900 }]);
  await reintento;
  const final = cargador.obtenerEstado();
  assert.equal(final.comisionesError, null);
  assert.deepEqual(final.resumenComisiones, nuevo);
  assert.equal(final.stats.totalVentas, 900);
});

test('el reintento visible limpia el aviso anterior antes de volver a consultar', async () => {
  let llamadas = 0;
  const { cargador, solicitudes } = prepararCargador(() => {
    llamadas++;
    return llamadas === 1 ? Promise.reject(new Error('Sin comisiones')) : Promise.resolve({ ventasReferidas: 2 });
  });
  const inicial = cargador.cambiarCafeteria(1);
  solicitudes[0].resolve([{ id: 10, total: 900 }]);
  await inicial;
  const reintento = cargador.refrescar(true);
  assert.equal(cargador.obtenerEstado().comisionesError, null);
  solicitudes[1].resolve([{ id: 10, total: 900 }]);
  await reintento;
  assert.equal(cargador.obtenerEstado().comisionesError, null);
  assert.deepEqual(cargador.obtenerEstado().resumenComisiones, { ventasReferidas: 2 });
});

test('un cambio de cafetería descarta el resumen tardío de la anterior', async () => {
  const tardio = diferida();
  const terceraLlamada = diferida();
  let cargasCafeteriaUno = 0;
  const obtener = cafeteria => {
    if (cafeteria === '2') return Promise.resolve({ ventasReferidas: 7 });
    cargasCafeteriaUno++;
    if (cargasCafeteriaUno === 1) return Promise.resolve({ ventasReferidas: 5 });
    if (cargasCafeteriaUno === 2) return Promise.reject(new Error('Sin comisiones'));
    terceraLlamada.resolve();
    return tardio.promise;
  };
  const { cargador, solicitudes } = prepararCargador(obtener);

  const inicial = cargador.cambiarCafeteria(1);
  solicitudes[0].resolve([{ id: 10, total: 100 }]);
  await inicial;
  assert.equal(cargador.obtenerEstado().resumenComisiones.ventasReferidas, 5);

  const conError = cargador.refrescar(false);
  solicitudes[1].resolve([{ id: 11, total: 100 }]);
  await conError;
  assert.equal(cargador.obtenerEstado().resumenComisiones.ventasReferidas, 5);
  assert.equal(cargador.obtenerEstado().comisionesError, 'Sin comisiones');

  const refrescado = cargador.refrescar(false);
  solicitudes[2].resolve([{ id: 12, total: 100 }]);
  await terceraLlamada.promise;
  assert.equal(cargasCafeteriaUno, 3);
  const nueva = cargador.cambiarCafeteria(2);
  assert.equal(cargador.obtenerEstado().resumenComisiones, null);
  assert.equal(cargador.obtenerEstado().comisionesError, null);
  solicitudes[3].resolve([{ id: 20, total: 200 }]);
  await nueva;
  const vigente = cargador.obtenerEstado();
  assert.deepEqual(vigente.resumenComisiones, { ventasReferidas: 7 });
  tardio.resolve({ ventasReferidas: 999 });
  await refrescado;
  assert.deepEqual(cargador.obtenerEstado(), vigente);
});

test('los refrescos silenciosos no invalidan una carga más lenta que el respaldo', async () => {
  const resumen = diferida();
  const { cargador, solicitudes } = prepararCargador(() => resumen.promise);
  const inicial = cargador.cambiarCafeteria(1);
  for (let intento = 0; intento < 3; intento++) {
    assert.equal(cargador.refrescar(false), undefined);
  }
  assert.equal(solicitudes.length, 1);
  assert.equal(cargador.obtenerRequestId(), 1);

  solicitudes[0].resolve([{ id: 10, total: 900 }]);
  resumen.resolve({ ventasReferidas: 1, totalCobrado: 900, comisiones: { pendiente: 90 } });
  await inicial;

  const estado = cargador.obtenerEstado();
  assert.equal(estado.loading, false);
  assert.equal(estado.dbError, null);
  assert.equal(estado.comisionesError, null);
  assert.equal(estado.stats.totalVentas, 900);
  assert.deepEqual(estado.resumenComisiones, {
    ventasReferidas: 1, totalCobrado: 900, comisiones: { pendiente: 90 },
  });

  const siguiente = cargador.refrescar(false);
  assert.equal(solicitudes.length, 2);
  solicitudes[1].resolve([{ id: 10, total: 900 }]);
  await siguiente;
  assert.equal(cargador.obtenerEstado().loading, false);
});

test('entrega y cancelación actualizan el resumen con el mismo refresco que usa Realtime', async () => {
  // V11 solo mueve comisiones pendientes a disponible y V09 solo revierte pendientes: son pedidos distintos.
  const pedidoEntregado = { cafeteria_id: 1, total: 10000, estado: 'entregado', pago_estado: 'pagado' };
  const pedidoCancelable = { cafeteria_id: 1, total: 5000, estado: 'pagado', pago_estado: 'pagado' };
  const comisionEntregada = { id: 1, pedido_id: 20, tipo: 'comision', monto_clp: 1000, creado_en: '2026-11-23T10:00:00Z', pedidos: { ...pedidoEntregado } };
  const comisionCancelada = { id: 2, pedido_id: 21, tipo: 'comision', monto_clp: 500, creado_en: '2026-11-23T10:01:00Z', pedidos: { ...pedidoCancelable } };
  const reversion = { id: 3, pedido_id: 21, tipo: 'reversion', estado: 'revertida', monto_clp: -500, creado_en: '2026-11-23T10:05:00Z', pedidos: { ...pedidoCancelable, estado: 'cancelado' } };
  const pendiente = [
    { ...comisionEntregada, estado: 'pendiente' },
    { ...comisionCancelada, estado: 'pendiente' },
  ];
  const entregado = [
    { ...comisionEntregada, estado: 'disponible' },
    pendiente[1],
  ];
  const cancelado = [
    entregado[0],
    { ...comisionCancelada, estado: 'revertida', pedidos: { ...pedidoCancelable, estado: 'cancelado' } },
    reversion,
  ];
  const instantaneas = [pendiente, entregado, cancelado].map(filas => construirResumen(filas, 1));
  let llamada = 0;
  const { cargador, solicitudes } = prepararCargador(() => Promise.resolve(instantaneas[llamada++]));

  const inicial = cargador.cambiarCafeteria(1);
  solicitudes[0].resolve([
    { id: 20, total: 10000, estado: 'listo' },
    { id: 21, total: 5000, estado: 'pagado' },
  ]);
  await inicial;
  assert.deepEqual(cargador.obtenerEstado().resumenComisiones, instantaneas[0]);
  assert.equal(cargador.obtenerEstado().resumenComisiones.comisiones.pendiente, 1500);

  const entrega = cargador.refrescar(false);
  solicitudes[1].resolve([
    { id: 20, total: 10000, estado: 'entregado' },
    { id: 21, total: 5000, estado: 'pagado' },
  ]);
  await entrega;
  const trasEntrega = cargador.obtenerEstado().resumenComisiones;
  assert.deepEqual(trasEntrega, instantaneas[1]);
  assert.equal(trasEntrega.comisiones.pendiente, 500);
  assert.equal(trasEntrega.comisiones.disponible, 1000);
  assert.equal(trasEntrega.comisiones.revertida, 0);

  const cancelacion = cargador.refrescar(false);
  solicitudes[2].resolve([
    { id: 20, total: 10000, estado: 'entregado' },
    { id: 21, total: 5000, estado: 'cancelado' },
  ]);
  await cancelacion;
  const trasCancelacion = cargador.obtenerEstado().resumenComisiones;
  assert.deepEqual(trasCancelacion, instantaneas[2]);
  assert.equal(trasCancelacion.comisiones.pendiente, 0);
  assert.equal(trasCancelacion.comisiones.disponible, 1000);
  assert.equal(trasCancelacion.comisiones.revertida, 500);
  assert.equal(trasCancelacion.reversiones, -500);
  assert.equal(trasCancelacion.ventasReferidas, 1);
  assert.equal(trasCancelacion.totalCobrado, 10000);
});

test('E15: el cotejo del panel con el resumen excluye la venta cancelada sin aumentar la comisión disponible', async () => {
  const entregada = { id: 1, pedido_id: 20, tipo: 'comision', estado: 'disponible', monto_clp: 1000,
    creado_en: '2026-11-23T10:00:00Z', pedidos: { cafeteria_id: 1, total: 10000, estado: 'entregado', pago_estado: 'pagado' } };
  const cancelada = { id: 2, pedido_id: 21, tipo: 'comision', estado: 'pendiente', monto_clp: 500,
    creado_en: '2026-11-23T10:01:00Z', pedidos: { cafeteria_id: 1, total: 5000, estado: 'pagado', pago_estado: 'pagado' } };
  const reversion = { id: 3, pedido_id: 21, tipo: 'reversion', estado: 'revertida', monto_clp: -500,
    movimiento_origen_id: 2, creado_en: '2026-11-23T10:05:00Z', pedidos: { cafeteria_id: 1, total: 5000, estado: 'cancelado', pago_estado: 'pagado' } };
  const ajena = { id: 4, pedido_id: 99, tipo: 'comision', estado: 'disponible', monto_clp: 9999,
    creado_en: '2026-11-23T10:06:00Z', pedidos: { cafeteria_id: 2, total: 99999, estado: 'entregado', pago_estado: 'pagado' } };

  const antes = [entregada, cancelada, ajena];
  const despues = [entregada,
    { ...cancelada, estado: 'revertida', pedidos: { ...cancelada.pedidos, estado: 'cancelado' } },
    reversion, ajena];
  const resumenAntes = await obtenerResumen(1, transporte(antes));
  const supabaseDespues = transporte(despues);
  const resumenDespues = await obtenerResumen(1, supabaseDespues);

  assert.deepEqual(supabaseDespues.consultas.find(c => c.metodo === 'select'), {
    metodo: 'select',
    campos: 'id, pedido_id, tipo, estado, monto_clp, creado_en, pedidos!inner(cafeteria_id, total, estado, pago_estado)',
    opciones: { count: 'exact' },
  });
  assert.deepEqual(supabaseDespues.consultas.find(c => c.metodo === 'eq'), {
    metodo: 'eq', columna: 'pedidos.cafeteria_id', valor: '1',
  });
  assert.deepEqual(resumenAntes.comisiones, { pendiente: 500, disponible: 1000, revertida: 0 });
  assert.equal(resumenAntes.reversiones, 0);
  assert.deepEqual(resumenDespues.comisiones, { pendiente: 0, disponible: 1000, revertida: 500 });
  assert.equal(resumenDespues.reversiones, -500);
  assert.deepEqual(resumenDespues.movimientos.map(m => m.id), [3, 2, 1]);
  assert.equal(resumenDespues.movimientos.find(m => m.pedidoId === 21 && m.tipo === 'comision').estado, 'revertida');
  assert.ok(!resumenDespues.movimientos.some(m => m.pedidoId === 21 && m.estado === 'disponible'));
  assert.equal(resumenAntes.ventasReferidas, 2);
  assert.equal(resumenAntes.totalCobrado, 15000);
  assert.equal(resumenDespues.ventasReferidas, 1);
  assert.equal(resumenDespues.totalCobrado, 10000);

  const pedidosAntes = [
    { id: 20, total: 10000, estado: 'entregado', pago_estado: 'pagado', creado_en: '2026-11-23T10:00:00Z' },
    { id: 21, total: 5000, estado: 'pagado', pago_estado: 'pagado', creado_en: '2026-11-23T10:01:00Z' },
  ];
  const pedidosDespues = [pedidosAntes[0], { ...pedidosAntes[1], estado: 'cancelado' }];
  const panelAntes = await pedidosService.getEstadisticas(pedidosAntes);
  const panelDespues = await pedidosService.getEstadisticas(pedidosDespues);
  assert.equal(panelAntes.totalVentas, 15000);
  assert.equal(panelDespues.totalVentas, 10000);
  assert.equal(panelAntes.totalPedidos, 2);
  assert.equal(panelDespues.totalPedidos, 2);
  assert.equal(panelDespues.entregados, 1);
  assert.equal(panelAntes.totalVentas - panelDespues.totalVentas, 5000);
});

test('E09: el resumen concilia el cobro con el panel y conserva la reversión por cafetería', async () => {
  const pedidoUno = { cafeteria_id: 1, total: 10000, estado: 'entregado', pago_estado: 'pagado' };
  const pedidoDos = { cafeteria_id: 1, total: 5000, estado: 'cancelado', pago_estado: 'pagado' };
  const movimientosUno = [
    { id: 20, pedido_id: 20, tipo: 'comision', estado: 'disponible', monto_clp: 1000,
      creado_en: '2026-11-23T10:00:00Z', pedidos: { ...pedidoUno } },
    { id: 21, pedido_id: 21, tipo: 'comision', estado: 'revertida', monto_clp: 500,
      creado_en: '2026-11-23T10:01:00Z', pedidos: { ...pedidoDos } },
    { id: 22, pedido_id: 21, tipo: 'reversion', estado: 'revertida', monto_clp: -500,
      creado_en: '2026-11-23T10:05:00Z', pedidos: { ...pedidoDos } },
  ];
  const movimientosDos = [
    { id: 30, pedido_id: 99, tipo: 'comision', estado: 'disponible', monto_clp: 900,
      creado_en: '2026-11-23T11:00:00Z',
      pedidos: { cafeteria_id: 2, total: 9000, estado: 'entregado', pago_estado: 'pagado' } },
  ];
  const filas = [...movimientosUno, ...movimientosDos];

  const supabaseUno = transporte(filas);
  const resumenUno = await obtenerResumen(1, supabaseUno);
  assert.deepEqual(resumenUno.comisiones, { pendiente: 0, disponible: 1000, revertida: 500 });
  assert.equal(resumenUno.reversiones, -500);
  assert.equal(resumenUno.ventasReferidas, 1);
  assert.equal(resumenUno.totalCobrado, 10000);
  assert.deepEqual(resumenUno.movimientos.map(m => m.id), [22, 21, 20]);
  assert.deepEqual(supabaseUno.consultas.find(c => c.metodo === 'eq'), {
    metodo: 'eq', columna: 'pedidos.cafeteria_id', valor: '1',
  });
  assert.match(supabaseUno.consultas.find(c => c.metodo === 'select').campos,
    /pedidos!inner\(cafeteria_id, total, estado, pago_estado\)/);
  const sinEstado = [{ ...movimientosUno[0], pedidos: { cafeteria_id: 1, total: 10000 } }];
  assert.throws(() => construirResumen(sinEstado, 1), /clasificar una venta/);

  const supabaseDos = transporte(filas);
  const resumenDos = await obtenerResumen(2, supabaseDos);
  assert.deepEqual(resumenDos.comisiones, { pendiente: 0, disponible: 900, revertida: 0 });
  assert.equal(resumenDos.reversiones, 0);
  assert.equal(resumenDos.ventasReferidas, 1);
  assert.equal(resumenDos.totalCobrado, 9000);
  assert.deepEqual(resumenDos.movimientos.map(m => m.id), [30]);
  assert.deepEqual(supabaseDos.consultas.find(c => c.metodo === 'eq'), {
    metodo: 'eq', columna: 'pedidos.cafeteria_id', valor: '2',
  });

  const panelUno = await pedidosService.getEstadisticas([
    { id: 20, total: 10000, estado: 'entregado', pago_estado: 'pagado' },
    { id: 21, total: 5000, estado: 'cancelado', pago_estado: 'pagado' },
  ]);
  assert.equal(panelUno.totalVentas, resumenUno.totalCobrado);
  assert.equal(panelUno.totalPedidos, 2);
});
