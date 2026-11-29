/**
 * A16 | Aportes de Ariel Díaz contrastados con develop b738c1a.
 * Pruebas con respuestas controladas; no acreditan un APK, una operación Cloud ni la implementación del servidor.
 * test/test.each: escenarios y aserciones de este archivo; no implementan funciones de producción.
 * Continúa: app-mobile/src/components/Header.js; el recorrido termina en las aserciones test/test.each del mismo archivo.
 * Evidencia: 1d1b857. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import React from 'react';
import { TouchableOpacity } from 'react-native';
import { act, create } from 'react-test-renderer';
import Header from './Header';

test('otros encabezados conservan un botón de regreso con nombre genérico Volver', () => {
  const onBack = jest.fn();
  let tree;
  try {
    act(() => { tree = create(<Header title="Detalle" onBack={onBack} />); });
    const volver = tree.root.findByType(TouchableOpacity);
    expect(volver.props.accessibilityRole).toBe('button');
    expect(volver.props.accessibilityLabel).toBe('Volver');
    act(() => volver.props.onPress());
    expect(onBack).toHaveBeenCalledTimes(1);
  } finally {
    if (tree) act(() => tree.unmount());
  }
});

test('un encabezado sin regreso no expone un botón inactivo a accesibilidad', () => {
  let tree;
  try {
    act(() => { tree = create(<Header title="Mi Perfil" />); });
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(0);
  } finally {
    if (tree) act(() => tree.unmount());
  }
});
