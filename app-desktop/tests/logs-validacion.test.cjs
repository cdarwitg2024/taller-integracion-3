const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { transformSync } = require('esbuild');
const React = require('react');
const { act, create } = require('react-test-renderer');

function cargar(ruta, importar = require, loader = 'js') {
  const archivo = path.join(__dirname, '../src', ruta);
  const { code } = transformSync(fs.readFileSync(archivo, 'utf8'), {
    format: 'cjs', loader, jsx: 'automatic', sourcefile: archivo,
  });
  const modulo = { exports: {} };
  Function('require', 'module', 'exports', code)(importar, modulo, modulo.exports);
  return modulo.exports;
}

test('el panel lee los registros por fecha de validación y muestra QR y Token', async t => {
  const filas = [
    { id: 2, pedido_id: 204, metodo: 'token', resultado: 'entregado', validado_en: '2026-11-29T20:01:00Z' },
    { id: 1, pedido_id: 201, metodo: 'qr', resultado: 'entregado', validado_en: '2026-11-29T20:00:00Z' },
    { id: 0, pedido_id: 200, resultado: 'entregado', validado_en: '2026-11-29T19:00:00Z' },
  ];
  const orden = [];
  const consulta = {
    select(campos) {
      assert.match(campos, /\bmetodo\b/);
      assert.doesNotMatch(campos, /qr_token|\*/);
      return this;
    },
    order(campo, opciones) {
      orden.push([campo, opciones.ascending]);
      return this;
    },
    then(resolver) { resolver({ data: filas }); },
  };
  const servicio = cargar('services/logs_validacion_qr.js', nombre => {
    assert.equal(nombre, './supabase');
    return {
      isSupabaseConfigured: true,
      supabase: { from(tabla) { assert.equal(tabla, 'logs_validacion_qr'); return consulta; } },
    };
  });
  const material = new Proxy({}, {
    get: (_, nombre) => ({ children, ...props }) => React.createElement(nombre, props, children),
  });
  const Pantalla = cargar('pages/dueno/LogsValidacion.jsx', nombre => {
    if (nombre === '@mui/material') return material;
    if (nombre === '@mui/icons-material/Refresh') return () => null;
    if (nombre === '../../services/logs_validacion_qr') return servicio;
    if (nombre === '../../utils/dateUtils') return cargar('utils/dateUtils.js');
    return require(nombre);
  }, 'jsx').default;

  let vista;
  await act(async () => { vista = create(React.createElement(Pantalla)); });
  t.after(() => act(() => vista.unmount()));
  assert.deepEqual(orden, [['validado_en', false], ['id', false]]);
  const celdas = vista.root.findAllByType('TableCell').map(celda => celda.children[0]);
  assert.deepEqual(celdas.filter(texto => ['QR', 'Token', 'Sin registrar'].includes(texto)),
    ['Token', 'QR', 'Sin registrar']);
});
