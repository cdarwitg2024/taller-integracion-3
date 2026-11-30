import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { act, create } from 'react-test-renderer';
import MisAfiliacionesScreen from '../MisAfiliacionesScreen';
import EstadoAfiliacion from './EstadoAfiliacion';
import { consultarAfiliaciones } from '../../services/afiliaciones';

jest.mock('../../services/retirosAfiliado', () => ({ consultarRetirosAfiliado: jest.fn(async () => []) }));
jest.mock('../../services/saldoAfiliado', () => ({
  consultarSaldoAfiliado: jest.fn(async () => ({ pendiente_clp: 0, disponible_clp: 0, retirado_clp: 0 })),
}));
jest.mock('../../lib/supabase', () => ({ supabase: { auth: {}, from: jest.fn() } }));
jest.mock('../../services/afiliaciones', () => ({
  ...jest.requireActual('../../services/afiliaciones'),
  consultarAfiliaciones: jest.fn(),
  consultarMovimientosComision: jest.fn(),
}));

const antigua = {
  id: 82, cafeteria_id: 7, campana_id: 31, estado: 'aprobada',
  codigo: 'CF-ANTIGUA', codigo_activo: true, creado_en: '2026-01-05T10:00:00Z',
};
const reciente = {
  id: 91, cafeteria_id: 8, campana_id: 41, estado: 'aprobada',
  codigo: 'CF-RECIENTE', codigo_activo: true, creado_en: '2026-06-20T10:00:00Z',
};

let tree;
const montar = async solicitudes => {
  consultarAfiliaciones.mockResolvedValue(solicitudes);
  await act(async () => {
    tree = create(<MisAfiliacionesScreen nombreUsuario="Estudiante" onBack={() => {}} />);
  });
};
const boton = label => tree.root.findAllByType(TouchableOpacity)
  .find(nodo => nodo.props.accessibilityLabel === label);
const pulsar = async label => act(async () => boton(label).props.onPress());
const ids = () => tree.root.findAllByType(EstadoAfiliacion).map(nodo => nodo.props.solicitud.id);
const texto = () => tree.root.findAllByType(Text).flatMap(nodo => nodo.props.children).join(' ');

beforeEach(() => {
  consultarAfiliaciones.mockReset();
});

afterEach(() => {
  if (tree) act(() => tree.unmount());
  tree = null;
  jest.clearAllMocks();
});

test('el desplegable Afiliaciones oculta y vuelve a mostrar la lista sin consultar de nuevo', async () => {
  await montar([reciente, antigua]);
  expect(boton('Afiliaciones').props.accessibilityState).toEqual({ expanded: true });
  expect(ids()).toEqual([91, 82]);

  await pulsar('Afiliaciones');
  expect(boton('Afiliaciones').props.accessibilityState).toEqual({ expanded: false });
  expect(ids()).toEqual([]);
  expect(texto()).not.toContain('CF-RECIENTE');

  await pulsar('Afiliaciones');
  expect(boton('Afiliaciones').props.accessibilityState).toEqual({ expanded: true });
  expect(ids()).toEqual([91, 82]);
  expect(texto()).toContain('CF-RECIENTE');
  expect(consultarAfiliaciones).toHaveBeenCalledTimes(1);
});

test('ordena por fecha de creación: más recientes por defecto y luego más antiguas', async () => {
  // La respuesta llega fuera de orden para comprobar que se usa creado_en, no el arreglo.
  await montar([antigua, reciente]);
  expect(ids()).toEqual([91, 82]);
  expect(boton('Más recientes primero').props.accessibilityState).toEqual({ checked: true });
  expect(boton('Más antiguas primero').props.accessibilityState).toEqual({ checked: false });

  await pulsar('Más antiguas primero');
  expect(ids()).toEqual([82, 91]);
  expect(boton('Más antiguas primero').props.accessibilityState).toEqual({ checked: true });
  expect(boton('Más recientes primero').props.accessibilityState).toEqual({ checked: false });
  expect(texto()).toContain('CF-ANTIGUA');
  expect(texto()).toContain('CF-RECIENTE');

  await pulsar('Más recientes primero');
  expect(ids()).toEqual([91, 82]);
  expect(consultarAfiliaciones).toHaveBeenCalledTimes(1);
});

test('usa el id como respaldo si el contrato aún no incluye la fecha', async () => {
  await montar([
    { ...antigua, creado_en: undefined },
    { ...reciente, creado_en: undefined },
  ]);
  expect(ids()).toEqual([91, 82]);
  await pulsar('Más antiguas primero');
  expect(ids()).toEqual([82, 91]);
});

test('conserva el mensaje de lista vacía sin mostrar el desplegable', async () => {
  await montar([]);
  expect(texto()).toContain('Todavía no tienes solicitudes de afiliación');
  expect(boton('Afiliaciones')).toBeUndefined();
});
