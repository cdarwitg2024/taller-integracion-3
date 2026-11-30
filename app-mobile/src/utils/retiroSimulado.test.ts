/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Pruebas con respuestas controladas; no acreditan un APK, una operación Cloud ni la implementación del servidor.
 * test/test.each: escenarios y aserciones de este archivo; no implementan funciones de producción.
 * Continúa: app-mobile/src/utils/retiroSimulado.ts; el recorrido termina en las aserciones test/test.each del mismo archivo.
 * Evidencia: 49efb97. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import { validarMontoRetiroSimulado } from './retiroSimulado';

test.each(['1', '500', '700', ' 500 ', '000500'])('acepta un entero positivo dentro del disponible: %s', valor => {
  const resultado = validarMontoRetiroSimulado(valor, 700);
  expect(resultado.error).toBe('');
  expect(resultado.monto).toBe(Number(valor));
});
test.each(['', '0', '000', '-1', '1.5', '1,5', '1.000', '1e3', '700abc', '9007199254740992'])('rechaza un monto no válido: %j', valor => {
  const resultado = validarMontoRetiroSimulado(valor, 700);
  expect(resultado.monto).toBeNull();
  expect(resultado.error).not.toBe('');
});
test('rechaza el superior al disponible sin sumar las comisiones pendientes', () => {
  expect(validarMontoRetiroSimulado('701', 700)).toMatchObject({ monto: null, error: expect.stringContaining('$700') });
});
test.each([0, -100, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('un saldo inexistente o inválido no habilita un monto: %s', disponible => {
  expect(validarMontoRetiroSimulado('1', disponible).monto).toBeNull();
});
