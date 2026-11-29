import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { ActivityIndicator, Text } from 'react-native';

import CartScreen from './CartScreen';
import Button from '../components/Button';
import Input from '../components/Input';
import { crearPedidoDesdeCarrito } from '../services/crearPedidoDesdeCarrito';
import { apiPost } from '../services/backendClient';
import { consultarHorarioRetiro } from '../services/horarioRetiro';
import * as cotizaciones from '../hooks/useCotizacionCarrito';

jest.mock('../services/horarioRetiro', () => ({ consultarHorarioRetiro: jest.fn() }));
jest.mock('../services/backendClient', () => ({ apiPost: jest.fn() }));
jest.mock('../services/intentoCompra', () => ({
  obtenerIntentoCompra: async (_, cuerpo) => ({ clave: 'intento-prueba', cuerpo }),
  marcarIntentoEnviado: async () => {},
}));

const cart = [
  { id: 1, name: 'Café latte', price: 2000, quantity: 2, cafeteriaId: 7 },
  { id: 2, name: 'Sándwich', price: 3500, quantity: 1, cafeteriaId: 7 },
];

const CarritoConCodigo = (props) => {
  const [codigo, setCodigo] = React.useState('');
  return <CartScreen codigo={codigo} onCodigoChange={setCodigo} {...props} />;
};

const montar = async (props = {}) => {
  let tree;
  await act(async () => {
    tree = TestRenderer.create(
      <CarritoConCodigo
        cart={cart}
        cafeteriaName="Cafetería Test"
        onIncrease={() => {}}
        onDecrease={() => {}}
        onRemove={() => {}}
        onCheckout={() => {}}
        onBack={() => {}}
        {...props}
      />
    );
  });
  return tree;
};

const textos = (tree) =>
  tree.root
    .findAllByType(Text)
    .map((n) =>
      Array.isArray(n.props.children)
        ? n.props.children.join('')
        : String(n.props.children)
    )
    .join(' | ');

const chip = (tree, etiqueta) => {
  const texto = tree.root
    .findAllByType(Text)
    .find((n) => String(n.props.children) === etiqueta);
  let actual = texto;
  while (actual && typeof actual.props.onPress !== 'function') {
    actual = actual.parent;
  }
  return actual;
};

const botonPagar = (tree) => tree.root.findAllByType(Button)
  .find((boton) => ['Proceder al Pago', 'Procesando pago...'].includes(boton.props.title));

// Reloj fijo para comprobar el intervalo local enviado al pedido.
beforeEach(() => {
  jest.clearAllMocks();
  consultarHorarioRetiro.mockResolvedValue({ desde: 8 * 60, hasta: 17 * 60 });
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-01-15T12:00:00-03:00'));
  // CartScreen usa el `alert` global de React Native; en Jest no existe.
  global.alert = jest.fn();
});

describe('D01 - código de afiliado en checkout', () => {
  const boton = (tree, title) => tree.root.findAllByType(Button)
    .find((nodo) => nodo.props.title === title);
  const escribir = (tree, valor) => act(() =>
    tree.root.findByType(Input).props.onChangeText(valor));
  const pulsar = (tree, title) => act(() => boton(tree, title).props.onPress());
  const preparar = async () => {
    const tree = await montar({ onCheckout: (retiro) =>
      crearPedidoDesdeCarrito(7, cart, retiro, 15000, 'comprador-prueba') });
    act(() => chip(tree, '12:00 - 12:15').props.onPress());
    return tree;
  };

  test('aplicar y corregir envía el código seleccionado junto al pedido', async () => {
    const tree = await preparar();
    escribir(tree, '  DIEGO-PROMO1  ');
    pulsar(tree, 'Aplicar');
    expect(textos(tree)).toContain('Código seleccionado: DIEGO-PROMO1');
    await act(async () => botonPagar(tree).props.onPress());
    expect(apiPost).toHaveBeenLastCalledWith('/api/pedidos', {
      cafeteria_id: 7,
      items: cart.map((item) => ({ producto_id: item.id,
        cantidad: item.quantity, precio_esperado: item.price })),
      franja_retiro: '12:00-12:15', codigo: 'DIEGO-PROMO1',
    }, { timeoutMs: 15000, claveIdempotencia: 'intento-prueba', antesDeEnviar: expect.any(Function) });
    escribir(tree, 'CORREGIDO');
    expect(textos(tree)).toContain('Sin código seleccionado');
    pulsar(tree, 'Aplicar');
    await act(async () => botonPagar(tree).props.onPress());
    expect(apiPost.mock.calls.at(-1)[1].codigo).toBe('CORREGIDO');
    act(() => tree.unmount());
  });

  test.each(['vacío', 'espacios', 'borrado', 'quitado', 'sin aplicar', 'edición pendiente'])(
    '%s: el pedido omite la propiedad codigo', async (caso) => {
      const tree = await preparar();
      if (['borrado', 'quitado', 'edición pendiente'].includes(caso)) {
        escribir(tree, 'DIEGO-PROMO1');
        pulsar(tree, 'Aplicar');
      }
      if (caso === 'espacios') escribir(tree, '   ');
      if (caso === 'borrado') escribir(tree, '');
      if (caso === 'quitado') pulsar(tree, 'Quitar');
      if (['sin aplicar', 'edición pendiente'].includes(caso)) escribir(tree, 'NUEVO');
      await act(async () => botonPagar(tree).props.onPress());
      expect(apiPost.mock.calls.at(-1)[1]).not.toHaveProperty('codigo');
      act(() => tree.unmount());
    });

  test('durante el pago bloquea entrada, aplicar y quitar', async () => {
    const tree = await montar({ paying: true });
    expect(tree.root.findByType(Input).props.editable).toBe(false);
    expect(boton(tree, 'Aplicar').props.disabled).toBe(true);
    expect(boton(tree, 'Quitar').props.disabled).toBe(true);
    act(() => tree.unmount());
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('CartScreen - selector de horarios de retiro', () => {
  test('muestra el horario completo mientras quedan franjas, y deshabilita las vencidas', async () => {
    jest.setSystemTime(new Date('2026-01-15T18:00:00-03:00'));
    consultarHorarioRetiro.mockResolvedValue({ desde: 8 * 60, hasta: 20 * 60 });
    const tree = await montar();
    expect(chip(tree, '08:00 - 08:15').props.disabled).toBe(true);
    expect(chip(tree, '17:45 - 18:00').props.disabled).toBe(true);
    expect(chip(tree, '18:00 - 18:15').props.disabled).toBe(false);
    expect(chip(tree, '19:45 - 20:00').props.disabled).toBe(false);
    act(() => tree.unmount());
  });

  test('a las 20:00 no muestra franjas ni permite pagar si la cafetería cerró a las 15:00', async () => {
    jest.setSystemTime(new Date('2026-01-15T20:00:00-03:00'));
    consultarHorarioRetiro.mockResolvedValue({ desde: 8 * 60, hasta: 15 * 60 });
    const tree = await montar();
    expect(tree.root.findAll(nodo => nodo.props.accessibilityLabel?.startsWith('Retiro '))).toHaveLength(0);
    expect(textos(tree)).toContain('No quedan horarios de retiro disponibles para hoy.');
    expect(botonPagar(tree).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  test('muestra solo franjas entre apertura y cierre de la cafetería del carrito', async () => {
    jest.setSystemTime(new Date('2026-01-15T07:45:00-03:00'));
    consultarHorarioRetiro.mockResolvedValue({ desde: 9 * 60, hasta: 10 * 60 });
    const tree = await montar();
    expect(consultarHorarioRetiro).toHaveBeenCalledWith(7);
    expect(chip(tree, '09:00 - 09:15').props.disabled).toBe(false);
    expect(chip(tree, '09:45 - 10:00').props.disabled).toBe(false);
    expect(chip(tree, '08:00 - 08:15')).toBeUndefined();
    expect(chip(tree, '10:00 - 10:15')).toBeUndefined();
    expect(botonPagar(tree).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  test('deshabilita el pago cuando la cafetería no tiene un horario configurado', async () => {
    consultarHorarioRetiro.mockResolvedValue(null);
    const tree = await montar();
    expect(textos(tree)).toContain('La cafetería no tiene un horario de retiro configurado.');
    expect(botonPagar(tree).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  test('permite elegir una franja posterior a la actual y conserva la elección', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    act(() => chip(tree, '12:30 - 12:45').props.onPress());
    act(() => jest.advanceTimersByTime(61000));
    expect(botonPagar(tree).props.disabled).toBe(false);
    expect(textos(tree)).toContain('12:30 - 12:45');
    await act(async () => botonPagar(tree).props.onPress());
    expect(onCheckout).toHaveBeenCalledWith({ franja: '12:30-12:45' });
    act(() => tree.unmount());
  });

  test('bloquea el pago si la franja vence antes de actualizarse la pantalla', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    act(() => chip(tree, '12:00 - 12:15').props.onPress());
    jest.setSystemTime(new Date('2026-01-15T12:15:30-03:00'));
    await act(async () => botonPagar(tree).props.onPress());
    expect(onCheckout).not.toHaveBeenCalled();
    expect(global.alert).toHaveBeenCalledWith('Ese horario de retiro ya pasó o cambió. Selecciona otro horario.');
    expect(botonPagar(tree).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  test('vuelve a consultar el horario y bloquea una franja eliminada antes del pago', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    act(() => chip(tree, '12:30 - 12:45').props.onPress());
    consultarHorarioRetiro.mockResolvedValueOnce({ desde: 8 * 60, hasta: 12 * 60 + 15 });
    await act(async () => botonPagar(tree).props.onPress());
    expect(consultarHorarioRetiro).toHaveBeenCalledTimes(2);
    expect(onCheckout).not.toHaveBeenCalled();
    expect(botonPagar(tree).props.disabled).toBe(true);
    act(() => tree.unmount());
  });

  test('cancela la verificación si cambia el total cotizado y exige confirmar otra vez', async () => {
    const onCheckout = jest.fn();
    let total = 8500;
    const hook = jest.spyOn(cotizaciones, 'useCotizacionCarrito')
      .mockImplementation(() => ({ estado: 'lista', cotizacion: { total, descuento_afiliado: 0 } }));
    let tree;
    try {
      tree = await montar({ onCheckout });
      act(() => chip(tree, '12:00 - 12:15').props.onPress());
      let resolverHorario;
      consultarHorarioRetiro.mockImplementationOnce(() => new Promise(resolve => { resolverHorario = resolve; }));
      act(() => { void botonPagar(tree).props.onPress(); });
      total = 11000;
      const props = tree.root.findByType(CarritoConCodigo).props;
      act(() => tree.update(<CarritoConCodigo {...props} cafeteriaName="Cafetería actualizada" />));
      await act(async () => resolverHorario({ desde: 480, hasta: 1020 }));
      expect(onCheckout).not.toHaveBeenCalled();
      expect(global.alert).toHaveBeenCalledWith(expect.stringContaining('El pedido cambió'));
      await act(async () => botonPagar(tree).props.onPress());
      expect(onCheckout).toHaveBeenCalledWith({ franja: '12:00-12:15', totalAceptado: 11000 });
    } finally {
      if (tree) act(() => tree.unmount());
      hook.mockRestore();
    }
  });

  test('un fallo de red al reconsultar impide el pago y permite volver a verificar', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    act(() => chip(tree, '12:00 - 12:15').props.onPress());
    consultarHorarioRetiro.mockRejectedValueOnce(new Error('sin conexión'));
    await act(async () => botonPagar(tree).props.onPress());
    expect(global.alert).toHaveBeenCalledWith(expect.stringContaining('No pudimos verificar'));
    expect(onCheckout).not.toHaveBeenCalled();
    await act(async () => botonPagar(tree).props.onPress());
    expect(onCheckout).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  test('no permite confirmar sin seleccionar un horario', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    await act(async () => botonPagar(tree).props.onPress());
    expect(onCheckout).not.toHaveBeenCalled();
    expect(global.alert).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe('CartScreen - carrito y pago', () => {
  test('muestra ítems, total y cantidad del carrito', async () => {
    const plano = textos(await montar());
    expect(plano).toContain('Café latte');
    expect(plano).toContain('Sándwich');
    expect(plano).toContain(`$${(7500).toLocaleString('es-CL')}`);
    expect(plano).toContain('3 productos');
  });

  test('mientras se paga el botón queda bloqueado y en carga', async () => {
    const tree = await montar({ paying: true });
    const boton = botonPagar(tree);
    expect(boton.props.disabled).toBe(true);
    expect(boton.props.loading).toBe(true);
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  });

  test('con franja vigente, pagar envía una sola solicitud', async () => {
    const onCheckout = jest.fn();
    const tree = await montar({ onCheckout });
    act(() => chip(tree, '12:00 - 12:15').props.onPress());
    await act(async () => botonPagar(tree).props.onPress());
    expect(onCheckout).toHaveBeenCalledTimes(1);
    expect(onCheckout).toHaveBeenCalledWith({ franja: '12:00-12:15' });
  });
});
