/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Aporte parcial T14; cancelación, reembolsos, sincronización y detalle QR posteriores son compartidos.
 * normalizarEstado/esActivo: clasifican pedidos activos frente a entregados/cancelados; mapPedido conserva la adaptación de registros.
 * PedidosScreen: separación S1 de activos/inactivos y boleta sin credenciales utilizables para estados terminales.
 * Continúa: lib/supabase.ts::supabase.from(pedidos) alimenta el listado y el detalle termina en el render de PedidosScreen.
 * Evidencia: 8ed3e8c. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// mapPedido conserva los precios y subtotales registrados en detalles_pedido. abrirPedido selecciona el
// pedido cuyo comprobante o credencial se muestra aquí.
/* solicitarCancelacion comprueba que el pedido esté pendiente y pide confirmación. Envía PATCH
 * /api/pedidos/:id/estado mediante ../services/backendClient.ts (apiPatch) y contempla el respaldo
 * cancelar_pedido. */
import React, { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
// D16 · Recorrido vigente
// descuentoHistorico compara el detalle persistido con el total cobrado. abrirPedido muestra el comprobante o las credenciales persistidas en el detalle de esta pantalla.
// solicitarCancelacion llama a PATCH /api/pedidos/:id/estado o a cancelar_pedido. Refleja la cancelación confirmada y comunica saldo_nuevo a App.tsx cuando existe.

import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  BackHandler,
  AccessibilityInfo,
  findNodeHandle,
  ActivityIndicator,
  Modal,
  ScrollView,
  AppState,
  Alert,
} from 'react-native';
import AppIcon from '../components/AppIcon';

import { supabase } from '../lib/supabase';
import { leerConRenovacion, esJwtVencido } from '../lib/sesion';
import { apiPatch, ApiError } from '../services/backendClient';
import QrCode from '../lib/QrCode';
import Button from '../components/Button';
import Card from '../components/Card';
import Header from '../components/Header';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

const ESTADOS = {
  pendiente: { label: 'Pendiente', color: colors.naranja, bg: colors.naranjaBg },
  preparando: { label: 'En preparación', color: colors.naranja, bg: colors.rojoBg },
  en_preparacion: { label: 'En preparación', color: colors.naranja, bg: colors.rojoBg },
  listo: { label: 'Listo para retiro', color: colors.verde, bg: colors.verdeBg },
  entregado: { label: 'Entregado', color: colors.cafeOscuro, bg: colors.borde },
  cancelado: { label: 'Cancelado', color: colors.rojo, bg: colors.rojoBg },
};

// Estados que se consideran un pedido "activo": aun se puede retirar o esta
// en curso. Lo contrario (entregado/cancelado) es el "inactivo".
const ACTIVOS = ['pendiente', 'preparando', 'en_preparacion', 'listo'];
const esActivo = (estado) => ACTIVOS.includes(estado);

const fallbackOrders = [
  {
    id: 'demo-1',
    codigo_pedido: '1264-D',
    cafeteria_nombre: 'Cafetería Central',
    total: 6200,
    estado: 'pendiente',
    creado_en: new Date().toISOString(),
    detalles: [],
    isPlaceholder: true,
  },
  {
    id: 'demo-2',
    codigo_pedido: '0912-K',
    cafeteria_nombre: 'Cafetería Biblioteca',
    total: 3600,
    estado: 'entregado',
    creado_en: new Date(Date.now() - 86400000).toISOString(),
    detalles: [],
    isPlaceholder: true,
  },
];

const formatDate = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-CL', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Suma las unidades pedidas, no la cantidad de filas: 2 lineas de 3 cafe y
// 1 linea de 1 agua son 4 unidades y no 3.
const totalItems = (detalles = []) =>
  (detalles || []).reduce((suma, d) => suma + (Number(d.cantidad) || 0), 0);

// Convierte el estado de la BD a una de las claves de ESTADOS:
// 'pagado' (filas antiguas) -> 'pendiente', 'preparando' -> 'en_preparacion'.
const normalizarEstado = (e) => {
  if (!e) return 'pendiente';
  const v = String(e).trim().toLowerCase().replace(/\s+/g, '_');
  if (v === 'pagado') return 'pendiente';
  if (v === 'preparando') return 'en_preparacion';
  return v;
};

const mapPedido = (p) => ({
  id: String(p.id),
  qr_token: p.qr_token || null,
  // `codigo_pedido` es lo unico que se muestra como nombre del pedido y NO
  // sirve para retirarlo. El token de contingencia se muestra aparte, como
  // codigo de respaldo, para el caso en que el QR no se pueda escanear.
  codigo_pedido: p.codigo_pedido || `#${p.id}`,
  codigo_retiro_diario: p.codigo_retiro_diario || null,
  franja_retiro: p.franja_retiro || null,
  cafeteria_nombre: p.cafeterias?.nombre || 'Cafetería',
  cafeteria_direccion: p.cafeterias?.campus_sedes?.direccion || p.cafeterias?.direccion || null,
  cafeteria_telefono: p.cafeterias?.telefono || null,
  cafeteria_rut: p.cafeterias?.rut || null,
  metodo_pago: p.metodo_pago || null,
  total: Number(p.total) || 0,
  descuento: descuentoHistorico(p),
  estado: normalizarEstado(p.estado),
  creado_en: p.creado_en,
  // Se usa para el recibo: si el pedido ya fue retirado, el QR deja de tener
  // sentido y en su lugar se muestra el detalle de lo que se compro y cuando.
  entregado_en: p.entregado_en || null,
  detalles: (p.detalles_pedido || []).map((d) => {
    const cantidad = Number(d.cantidad) || 1;
    // S2-T13: Priorizar el precio histórico persistido al momento de la compra
    const precio = d.precio_unitario == null ? null : Number(d.precio_unitario);
    // S2-T13: Priorizar el subtotal histórico del pedido
    const subtotal = d.subtotal != null ? Number(d.subtotal) : precio == null ? null : cantidad * precio;
    return {
      nombre: d.productos?.nombre || 'Producto',
      cantidad,
      precio,
      subtotal,
    };
  }),
});

function descuentoHistorico({ total, detalles_pedido = [] }) {
  const subtotales = detalles_pedido?.map(d => d.subtotal == null ? NaN : Number(d.subtotal));
  const cobrado = total == null ? NaN : Number(total);
  if (!subtotales?.length || !subtotales.every(n => Number.isFinite(n) && n >= 0) ||
      !Number.isFinite(cobrado) || cobrado < 0) return null;
  const diferencia = subtotales.reduce((suma, monto) => suma + monto, 0) - cobrado;
  return diferencia >= 0 ? Math.round(diferencia * 100) / 100 : null;
}

const PedidosScreen = ({
  userId, onGoToCafeterias, pedidoConfirmado, onConfirmacionVista,
  onDetalleAbiertoChange, onSaldoConfirmado,
}) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState(null);
  // Pestaña del conmutador: 'activos' (pendientes de retirar) o 'inactivos'
  // (historial entregado/cancelado).
  const [tab, setTab] = useState('activos');
  const [cancelando, setCancelando] = useState(false);
  const cerrarPedido = useCallback(() => setSelected(null), []);
  const detalleAbierto = Boolean(selected && !pedidoConfirmado);
  const botonCerrar = useRef(null);
  const pestanaActivos = useRef(null);
  const tarjetas = useRef(new Map());
  const pedidoParaRestaurarFoco = useRef(null);

  useLayoutEffect(() => {
    if (!detalleAbierto) return undefined;
    onDetalleAbiertoChange?.(true);
    return () => onDetalleAbiertoChange?.(false);
  }, [detalleAbierto, onDetalleAbiertoChange]);

  useEffect(() => {
    if (!detalleAbierto && pedidoParaRestaurarFoco.current === null) return undefined;
    const frame = requestAnimationFrame(() => {
      const destino = detalleAbierto ? botonCerrar.current : tarjetas.current.get(pedidoParaRestaurarFoco.current);
      const tag = destino == null ? null : findNodeHandle(destino);
      if (!detalleAbierto) pedidoParaRestaurarFoco.current = null;
      // Realtime puede mover el pedido fuera de la lista mientras el detalle está abierto.
      const foco = tag ?? (!detalleAbierto && pestanaActivos.current ? findNodeHandle(pestanaActivos.current) : null);
      if (foco != null) AccessibilityInfo.setAccessibilityFocus(foco);
    });
    return () => cancelAnimationFrame(frame);
  }, [detalleAbierto]);

  useEffect(() => {
    if (!detalleAbierto) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      cerrarPedido();
      return true;
    });
    return () => subscription.remove();
  }, [detalleAbierto, cerrarPedido]);

  // S2-T17: Cancelación autónoma de pedidos con reembolso automático a Wallet
  const solicitarCancelacion = useCallback((pedido) => {
    if (!pedido || pedido.estado !== 'pendiente') {
      Alert.alert(
        'No cancelable',
        'Solo puedes cancelar pedidos que se encuentren en estado Pendiente (antes del inicio de su preparación).'
      );
      return;
    }

    Alert.alert(
      'Cancelar pedido',
      `¿Deseas cancelar el pedido ${pedido.codigo_pedido} por $${pedido.total.toLocaleString('es-CL')}?\n\nEl monto se reembolsará automáticamente al 100% en tu Billetera Virtual (Wallet).`,
      [
        { text: 'Mantener pedido', style: 'cancel' },
        {
          text: 'Sí, cancelar y reembolsar',
          style: 'destructive',
          onPress: async () => {
            setCancelando(true);
            const marcarCancelado = (canceladoEn) => {
              const actualizado = {
                ...pedido,
                estado: 'cancelado',
                cancelado_en: pedido.cancelado_en ?? canceladoEn,
              };
              setSelected(actualizado);
              setOrders(prev => prev.map(o => String(o.id) === String(pedido.id) ? actualizado : o));
            };
            const informarYaCancelado = () => {
              marcarCancelado();
              Alert.alert('Pedido ya cancelado', 'Este pedido ya había sido cancelado previamente.');
            };
            try {
              let resultado = null;
              let exito = false;

              // 1. Vía microservicio ms-pedidos (PATCH /api/pedidos/:id/estado)
              try {
                const res = await apiPatch(`/api/pedidos/${pedido.id}/estado`, {
                  estado: 'cancelado',
                }, { timeoutMs: 7000 });

                if (res && res.ok) {
                  resultado = res;
                  exito = true;
                }
              } catch (apiErr) {
                if (apiErr instanceof ApiError && apiErr.status === 409) {
                  const motivo = apiErr.detalle || apiErr.message;
                  if (/ya_cancelado/i.test(motivo)) {
                    informarYaCancelado();
                  } else {
                    Alert.alert(
                      'No es posible cancelar',
                      'La cafetería ya comenzó a preparar tu pedido o ya está listo para retiro.'
                    );
                  }
                  return;
                }
                console.warn('[PedidosScreen] Falló ms-pedidos, intentando fallback RPC Supabase:', apiErr?.message);
              }

              // 2. Fallback vía RPC cancelar_pedido en Supabase
              if (!exito) {
                const { data: rpcRes, error: rpcErr } = await supabase.rpc('cancelar_pedido', {
                  p_pedido_id: Number(pedido.id),
                });

                if (rpcErr) {
                  throw rpcErr;
                }

                if (rpcRes?.ok) {
                  resultado = rpcRes;
                  exito = true;
                } else if (rpcRes?.motivo) {
                  if (rpcRes.motivo === 'no_cancelable') {
                    Alert.alert(
                      'No es posible cancelar',
                      'La cafetería ya comenzó a preparar tu pedido o ya está listo para retiro.'
                    );
                    return;
                  }
                  if (rpcRes.motivo === 'ya_cancelado') {
                    informarYaCancelado();
                    return;
                  }
                  if (rpcRes.motivo === 'no_autorizado') {
                    Alert.alert('No autorizado', 'No tienes permisos para cancelar este pedido.');
                    return;
                  }
                  Alert.alert('Aviso', `No se pudo cancelar el pedido (${rpcRes.motivo}).`);
                  return;
                }
              }

              if (exito) {
                const monto = resultado?.monto_reembolsado ?? pedido.total;
                const nuevoSaldo = resultado?.saldo_nuevo;
                if (userId && Number.isSafeInteger(nuevoSaldo) && nuevoSaldo >= 0) {
                  onSaldoConfirmado?.({ usuarioId: userId, saldo: nuevoSaldo });
                }

                marcarCancelado(new Date().toISOString());

                Alert.alert(
                  '¡Pedido cancelado!',
                  `Tu orden ${pedido.codigo_pedido} fue cancelada exitosamente.\n\nSe reembolsaron $${monto.toLocaleString('es-CL')} a tu Wallet${
                    nuevoSaldo != null ? ` (Saldo actual: $${nuevoSaldo.toLocaleString('es-CL')})` : ''
                  }.`
                );
              }
            } catch (err) {
              console.warn('[PedidosScreen] Error cancelando pedido:', err);
              Alert.alert(
                'Error al cancelar',
                'No pudimos procesar la cancelación. Verifica tu conexión a internet e inténtalo nuevamente.'
              );
            } finally {
              setCancelando(false);
            }
          },
        },
      ]
    );
  }, [userId, onSaldoConfirmado]);

  // La lista se consulta con la sesión Supabase y el usuario interno del titular.
  // Sus credenciales persistidas se muestran de inmediato, sin una segunda
  // autorización del backend que pueda ocultar un pedido ya accesible al titular.
  const abrirPedido = useCallback((item) => {
    pedidoParaRestaurarFoco.current = item.id;
    setSelected(item);
  }, []);

  const aplicarOrden = useCallback((nuevos) => {
    setOrders(nuevos.sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en)));
  }, []);

  const obtenerUsuarioId = useCallback(async () => {
    if (!userId) return null;
    // `userId` es el UUID de Supabase Auth, pero `pedidos.usuario_id` es el
    // id interno de `usuarios` (BIGINT). Hay que pasar por `usuarios` para
    // traducir: la columna `pedidos.auth_user_id` no existe en el esquema.
    const { data, error } = await leerConRenovacion(() => supabase
      .from('usuarios')
      .select('id')
      .eq('auth_user_id', userId)
      .maybeSingle());
    if (error) throw error;
    return data?.id ?? null;
  }, [userId]);

  const fetchOrders = useCallback(async () => {
    // Solo el modo invitado ve pedidos de ejemplo. Un usuario autenticado sin
    // pedidos ve la lista vacia: mostrarle mockups lo hace creer que sus
    // compras no se guardaron.
    if (!userId) {
      aplicarOrden(fallbackOrders);
      setLoading(false);
      return;
    }

    try {
      const usuarioId = await obtenerUsuarioId();

      if (!usuarioId) {
        throw new Error('La sesión no tiene usuario interno asociado.');
      }

      const { data, error } = await leerConRenovacion(() => supabase
        .from('pedidos')
        .select('*, cafeterias(nombre, telefono, campus_sedes(direccion)), detalles_pedido(cantidad, precio_unitario, subtotal, productos(nombre))')
        .eq('usuario_id', usuarioId)
        .order('creado_en', { ascending: false }));

      if (error) throw error;

      const pedidos = (data || []).map(mapPedido);
      aplicarOrden(pedidos);
      setSelected((prev) => prev ? pedidos.find((pedido) => pedido.id === prev.id) || null : null);
      setLoadError(null);
    } catch (err) {
      console.warn('No se pudieron cargar los pedidos:', err);
      setLoadError(esJwtVencido(err) || /refresh.token|inicia sesi[oó]n/i.test(err?.message || '')
        ? 'Tu sesión venció y no pudimos renovarla. Inicia sesión nuevamente.'
        : 'No pudimos cargar tus pedidos. Comprueba tu conexión e inténtalo nuevamente.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, obtenerUsuarioId, aplicarOrden]);

  useEffect(() => {
    let mounted = true;
    if (mounted) setLoading(true);
    fetchOrders();
    return () => {
      mounted = false;
    };
  }, [fetchOrders]);

  useEffect(() => {
    if (!userId) return undefined;
    let canal = null;
    let cancelado = false;

    // El filtro de Realtime compara contra `usuario_id`, que es el id interno
    // (BIGINT), no el UUID de Auth. Con el UUID el canal se suscribia sin
    // filtro util y el movil no recibia las actualizaciones de sus pedidos.
    obtenerUsuarioId()
      .then((usuarioId) => {
        if (cancelado) return;
        if (!usuarioId) {
          console.warn('Realtime desactivado: la sesion no tiene usuario interno.');
          return;
        }

        canal = supabase
          .channel('mi-pedidos')
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'pedidos',
              filter: `usuario_id=eq.${usuarioId}`,
            },
            (payload) => {
              const nuevo = payload.new;
              if (!nuevo) return;
              setOrders((prev) => {
                const idx = prev.findIndex((o) => o.id === String(nuevo.id));
                if (idx === -1) return prev;
                const siguiente = [...prev];
                const mapeado = mapPedido(nuevo);
                siguiente[idx] = {
                  ...prev[idx],
                  ...mapeado,
                  total: nuevo.total == null ? prev[idx].total : mapeado.total,
                  descuento: nuevo.detalles_pedido ? mapeado.descuento : prev[idx].descuento,
                  qr_token: nuevo.qr_token === undefined ? prev[idx].qr_token : mapeado.qr_token,
                  codigo_retiro_diario: nuevo.codigo_retiro_diario === undefined ? prev[idx].codigo_retiro_diario : mapeado.codigo_retiro_diario,
                  detalles: nuevo.detalles_pedido ? mapeado.detalles : prev[idx].detalles,
                  cafeteria_nombre: nuevo.cafeterias ? mapeado.cafeteria_nombre : prev[idx].cafeteria_nombre,
                  cafeteria_direccion: nuevo.cafeterias ? mapeado.cafeteria_direccion : prev[idx].cafeteria_direccion,
                  cafeteria_telefono: nuevo.cafeterias ? mapeado.cafeteria_telefono : prev[idx].cafeteria_telefono,
                  cafeteria_rut: nuevo.cafeterias ? mapeado.cafeteria_rut : prev[idx].cafeteria_rut,
                };
                return siguiente;
              });
              setSelected((prevSel) => {
                if (!prevSel || String(prevSel.id) !== String(nuevo.id)) return prevSel;
                const mapeado = mapPedido(nuevo);
                return {
                  ...prevSel,
                  ...mapeado,
                  total: nuevo.total == null ? prevSel.total : mapeado.total,
                  descuento: nuevo.detalles_pedido ? mapeado.descuento : prevSel.descuento,
                  qr_token: nuevo.qr_token === undefined ? prevSel.qr_token : mapeado.qr_token,
                  codigo_retiro_diario: nuevo.codigo_retiro_diario === undefined ? prevSel.codigo_retiro_diario : mapeado.codigo_retiro_diario,
                  detalles: nuevo.detalles_pedido ? mapeado.detalles : prevSel.detalles,
                  cafeteria_nombre: nuevo.cafeterias ? mapeado.cafeteria_nombre : prevSel.cafeteria_nombre,
                  cafeteria_direccion: nuevo.cafeterias ? mapeado.cafeteria_direccion : prevSel.cafeteria_direccion,
                  cafeteria_telefono: nuevo.cafeterias ? mapeado.cafeteria_telefono : prevSel.cafeteria_telefono,
                  cafeteria_rut: nuevo.cafeterias ? mapeado.cafeteria_rut : prevSel.cafeteria_rut,
                };
              });
            }
          )
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'pedidos',
              filter: `usuario_id=eq.${usuarioId}`,
            },
            () => fetchOrders()
          )
          .subscribe();
      })
      .catch((err) => console.warn('No se pudo suscribir a Realtime:', err));

    return () => {
      cancelado = true;
      if (canal) supabase.removeChannel(canal);
    };
  }, [userId, obtenerUsuarioId, fetchOrders]);

  useEffect(() => {
    if (!userId) return undefined;
    const actualizar = () => { if (AppState.currentState === 'active') fetchOrders(); };
    const timer = setInterval(actualizar, 10000);
    const listener = AppState.addEventListener('change', (state) => { if (state === 'active') fetchOrders(); });
    return () => { clearInterval(timer); listener.remove(); };
  }, [userId, fetchOrders]);

  const renderItem = ({ item }) => {
    const estado = ESTADOS[item.estado] || ESTADOS.pendiente;
    const detalles = item.detalles || [];
    return (
      <TouchableOpacity
        ref={(tarjeta) => {
          if (tarjeta) tarjetas.current.set(item.id, tarjeta);
          else tarjetas.current.delete(item.id);
        }}
        activeOpacity={0.85}
        style={styles.cardWrapper}
        accessibilityRole="button"
        accessibilityLabel={`Ver pedido ${item.codigo_pedido}`}
        onPress={() => abrirPedido(item)}
      >
        <Card variant="elevated" padding="lg">
        <View style={styles.cardTop}>
          <Text style={styles.cardCodigo}>{item.codigo_pedido}</Text>
          <View style={[styles.badge, { backgroundColor: estado.bg }]}>
            <Text style={[styles.badgeText, { color: estado.color }]}>{estado.label}</Text>
          </View>
        </View>

        <Text style={styles.cardCafeteria}>{item.cafeteria_nombre}</Text>

        <View style={styles.cardBottom}>
          <Text style={styles.cardDate}>{formatDate(item.creado_en)}</Text>
          <Text style={styles.cardTotal}>${item.total.toLocaleString('es-CL')}</Text>
        </View>

        {detalles.length > 0 && (
          <Text style={styles.cardDetalle} numberOfLines={1}>
            {detalles.map((d) => `${d.cantidad}× ${d.nombre}`).join(' · ')}
          </Text>
        )}
        <Text style={styles.cardDetalle}>
          {esActivo(item.estado) ? 'Ver QR y token de contingencia' : 'Ver comprobante'}
        </Text>
        </Card>
      </TouchableOpacity>
    );
  };

  // Activos = pendiente/preparando/en_preparacion/listo. Inactivos = lo demás
  // (entregado/cancelado). Los placeholders de fallback NO se muestran en la
  // vista de inactivos: en modo invitado no hay historial real.
  const activos = orders.filter((o) => esActivo(o.estado));
  const inactivos = orders.filter((o) => !esActivo(o.estado) && !o.isPlaceholder);

  return (
    <View style={styles.container}>
      <View
        testID="lista-pedidos"
        style={styles.contenido}
        pointerEvents={detalleAbierto ? 'none' : 'auto'}
        importantForAccessibility={detalleAbierto ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={detalleAbierto}
      >
      <Header
        title="Mis Pedidos"
        rightElement={
          <View style={styles.headerIcon}>
            <AppIcon name="receipt" style={styles.headerIconText} />
          </View>
        }
      />

      {loading ? (
        <ActivityIndicator size="large" color={colors.cafeOscuro} style={{ marginTop: 48 }} />
      ) : (
        <>
          {loadError && (
            <View style={styles.infoBanner}>
              <Text accessibilityRole="alert" style={styles.infoBannerText}>{loadError}</Text>
              <Button title="Reintentar" onPress={() => { setRefreshing(true); fetchOrders(); }} />
            </View>
          )}
          {/* Conmutador Activos/Inactivos, con contador en cada pestaña */}
          <View style={styles.switcherRow}>
            <TouchableOpacity
              ref={pestanaActivos}
              testID="pedidos-tab-activos"
              style={[styles.switcherBoton, tab === 'activos' && styles.switcherBotonActivo]}
              onPress={() => setTab('activos')}
            >
              <Text style={[styles.switcherTexto, tab === 'activos' && styles.switcherTextoActivo]}>
                Activos ({activos.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.switcherBoton, tab === 'inactivos' && styles.switcherBotonActivo]}
              onPress={() => setTab('inactivos')}
            >
              <Text style={[styles.switcherTexto, tab === 'inactivos' && styles.switcherTextoActivo]}>
                Inactivos ({inactivos.length})
              </Text>
            </TouchableOpacity>
          </View>

          <FlatList
            data={tab === 'activos' ? activos : inactivos}
            keyExtractor={(item) => item.id}
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); fetchOrders(); }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
            ListHeaderComponent={
              <View style={styles.infoBanner}>
                <Text style={styles.infoBannerText}>
                  {tab === 'activos'
                    ? 'Estos son tus pedidos activos, con su QR y token de retiro.'
                    : 'Tu historial de pedidos. Al tocar uno verás la boleta, sin QR.'}
                </Text>
              </View>
            }
            renderItem={renderItem}
            ListEmptyComponent={
              loadError ? null : tab === 'activos' ? (
                <View style={styles.emptyContainer}>
                  <AppIcon name="box" style={styles.emptyIcon} />
                  <Text style={styles.emptyTitle}>No tienes pedidos activos</Text>
                  <Text style={styles.emptyDescription}>
                    Cuando tengas un pedido pendiente, en preparación o listo para retiro, aparecerá aquí con su QR y token.
                  </Text>
                  <Button
                    title="Ver cafeterías"
                    onPress={onGoToCafeterias}
                    size="md"
                    style={{ marginTop: 18 }}
                  />
                </View>
              ) : (
                <View style={styles.emptyContainer}>
                  <AppIcon name="archive" style={styles.emptyIcon} />
                  <Text style={styles.emptyTitle}>Todavía no tienes historial</Text>
                  <Text style={styles.emptyDescription}>
                    Cuando un pedido quede entregado o cancelado, aparecerá aquí y podrás ver su boleta.
                  </Text>
                </View>
              )
            }
          />
        </>
      )}

      </View>

      <Modal visible={Boolean(pedidoConfirmado)} animationType="slide" transparent
        onRequestClose={onConfirmacionVista}>
        {pedidoConfirmado && (
        <View style={styles.modalBackdrop}>
          <Card variant="elevated" padding="lg" style={styles.modalCard}>
            <ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
            {pedidoConfirmado && (
              <>
                <View style={styles.confirmacionHeader}>
                  <View style={styles.confirmacionIcono}>
                    <AppIcon name="check" style={styles.confirmacionIconoTexto} />
                  </View>
                  <Text style={styles.confirmacionTitulo}>¡Pedido Confirmado!</Text>
                  <TouchableOpacity
                    style={styles.modalClose}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar confirmación"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    onPress={onConfirmacionVista}
                  >
                    <AppIcon name="close" style={styles.modalCloseText} />
                  </TouchableOpacity>
                </View>

                <View style={styles.confirmacionInfo}>
                  <View style={styles.confirmacionFila}>
                    <Text style={styles.confirmacionLabel}>Pedido</Text>
                    <Text style={styles.confirmacionValor}>
                      #{pedidoConfirmado.pedido_id}
                    </Text>
                  </View>
                  <View style={styles.confirmacionFila}>
                    <Text style={styles.confirmacionLabel}>Total pagado</Text>
                    <Text style={styles.confirmacionValor}>
                      ${pedidoConfirmado.total.toLocaleString('es-CL')}
                    </Text>
                  </View>
                  {typeof pedidoConfirmado.saldo_restante === 'number' && <View style={styles.confirmacionFila}>
                    <Text style={styles.confirmacionLabel}>Saldo restante</Text>
                    <Text style={styles.confirmacionValor}>
                      ${pedidoConfirmado.saldo_restante.toLocaleString('es-CL')}
                    </Text>
                  </View>}
                  {typeof pedidoConfirmado.descuento === 'number' && (
                    <View style={styles.confirmacionFila}>
                      <Text style={styles.confirmacionLabel}>Descuento aplicado</Text>
                      <Text style={styles.confirmacionValor}>${pedidoConfirmado.descuento.toLocaleString('es-CL')}</Text>
                    </View>
                  )}
                  {pedidoConfirmado.franja_retiro && (
                    <View style={styles.confirmacionFila}>
                      <Text style={styles.confirmacionLabel}>Franja de retiro</Text>
                      <Text style={styles.confirmacionValor}>
                        {pedidoConfirmado.franja_retiro}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.confirmacionQrSection}>
                  <Text style={styles.confirmacionQrTitulo}>Tu QR de retiro</Text>
                  {esActivo(normalizarEstado(pedidoConfirmado.estado)) && pedidoConfirmado.qr_token ? (
                    <>
                      <View style={styles.confirmacionQrBox}>
                        <QrCode value={pedidoConfirmado.qr_token} size={220} />
                      </View>
                      <Text style={styles.confirmacionQrHint}>
                        Presenta este QR al llegar a la cafetería
                      </Text>
                    </>
                  ) : (
                    <Text style={styles.confirmacionQrHint}>
                      QR no disponible. Consulta el detalle en Mis pedidos.
                    </Text>
                  )}
                  {esActivo(normalizarEstado(pedidoConfirmado.estado)) && pedidoConfirmado.codigo_retiro ? (
                    <Text style={styles.confirmacionTokenTexto}>
                      Token de contingencia: {pedidoConfirmado.codigo_retiro}
                    </Text>
                  ) : (
                    <Text style={styles.confirmacionTokenTexto}>
                      Código de contingencia no disponible.
                    </Text>
                  )}
                </View>

                <Button
                  title="Ver mis pedidos"
                  onPress={onConfirmacionVista}
                  size="lg"
                />
              </>
            )}
            </ScrollView>
          </Card>
        </View>
        )}
      </Modal>
      {detalleAbierto && (
        <View testID="detalle-pedido" accessibilityViewIsModal style={[styles.modalBackdrop, styles.detalleOverlay]}>
          <Card variant="elevated" padding="lg" style={styles.modalCard}>
            <ScrollView contentContainerStyle={{ paddingBottom: 8 }}>
            {selected && (
              <>
                <View style={styles.modalHeader}>
                  <View>
                    <Text style={styles.modalCodigo}>
                      Pedido {selected.codigo_pedido}
                    </Text>
                    <Text style={styles.modalCafeteria}>{selected.cafeteria_nombre}</Text>
                    {selected.franja_retiro ? (
                      <Text style={styles.modalFranja}>
                        Retiro: {selected.franja_retiro}
                      </Text>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.modalClose}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar detalle del pedido"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    ref={botonCerrar}
                    onPress={cerrarPedido}
                  >
                    <AppIcon name="close" style={styles.modalCloseText} />
                  </TouchableOpacity>
                </View>

                <View style={styles.detalleLista}>
                  {(selected.detalles || []).map((d, idx) => (
                    <View key={idx} style={styles.detalleRow}>
                      <Text style={styles.detalleNombre}>
                        {d.cantidad}× {d.nombre}
                      </Text>
                      <Text style={styles.detallePrecio}>
                        {d.subtotal == null ? '—' : `$${d.subtotal.toLocaleString('es-CL')}`}
                      </Text>
                    </View>
                  ))}
                  <View style={styles.detalleDivider} />
                  {selected.descuento != null && (
                    <View style={styles.detalleRow}>
                      <Text style={styles.detalleNombre}>Descuento aplicado</Text>
                      <Text style={styles.detallePrecio}>${selected.descuento.toLocaleString('es-CL')}</Text>
                    </View>
                  )}
                  <View style={styles.detalleRow}>
                    <Text style={styles.detalleTotal}>Total cobrado</Text>
                    <Text style={styles.detalleTotal}>${selected.total.toLocaleString('es-CL')}</Text>
                  </View>
                </View>

                {!esActivo(selected.estado) ? (
                  /* Pedido inactivo (entregado/cancelado): ya no debe mostrar
                     QR ni token de contingencia. En su lugar se muestra la
                     boleta/comprobante con los datos de la cafetería. */
                  <View style={styles.reciboBox}>
                    <View style={styles.reciboTitleRow}>
                      <AppIcon name={selected.estado === 'cancelado' ? 'close' : 'check'} style={styles.reciboTitleIcon} />
                      <Text style={styles.reciboTitulo}>
                        {selected.estado === 'cancelado' ? 'Pedido cancelado' : 'Pedido entregado'}
                      </Text>
                    </View>
                    <Text style={styles.reciboSubtitulo}>
                      {selected.estado === 'cancelado'
                        ? 'Este pedido fue cancelado. Conserva esta boleta, sin QR ni token.'
                        : selected.entregado_en
                          ? `Retirado el ${formatDate(selected.entregado_en)}. Conserva esta boleta, sin QR ni token.`
                          : 'Este pedido ya fue retirado de la cafetería. Conserva esta boleta, sin QR ni token.'}
                    </Text>

                    <View style={styles.reciboDivider} />

                    {/* Datos de la cafetería, según el requisito de la boleta */}
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Cafetería</Text>
                      <Text style={styles.reciboValor}>{selected.cafeteria_nombre}</Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Dirección</Text>
                      <Text style={styles.reciboValor}>{selected.cafeteria_direccion || '—'}</Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Teléfono</Text>
                      <Text style={styles.reciboValor}>{selected.cafeteria_telefono || '—'}</Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>RUT</Text>
                      <Text style={styles.reciboValor}>{selected.cafeteria_rut || '—'}</Text>
                    </View>

                    <View style={styles.reciboDivider} />

                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Pedido</Text>
                      <Text style={styles.reciboValor}>{selected.codigo_pedido}</Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Fecha del pedido</Text>
                      <Text style={styles.reciboValor}>
                        {formatDate(selected.creado_en)}
                      </Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Productos</Text>
                      <Text style={styles.reciboValor}>
                        {totalItems(selected.detalles)}{' '}
                        {totalItems(selected.detalles) === 1 ? 'producto' : 'productos'}
                      </Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Retiro</Text>
                      <Text style={styles.reciboValor}>
                        {selected.franja_retiro || 'sin franja'}
                      </Text>
                    </View>
                    <View style={styles.detalleRow}>
                      <Text style={styles.reciboLabel}>Método de pago</Text>
                      <Text style={styles.reciboValor}>
                        {selected.metodo_pago || '—'}
                      </Text>
                    </View>

                    <View style={styles.reciboDivider} />

                    <View style={styles.detalleRow}>
                      <Text style={styles.detalleTotal}>Total pagado</Text>
                      <Text style={styles.detalleTotal}>
                        ${selected.total.toLocaleString('es-CL')}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.qrContainer}>
                    {selected.qr_token ? (
                      <>
                        <QrCode value={selected.qr_token} size={220} />
                        <Text style={styles.qrHint}>
                          Presenta este QR al llegar a la cafetería para retirar tu pedido.
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.qrHint}>
                        Este pedido no tiene un QR de retiro guardado.
                      </Text>
                    )}
                    <View style={styles.contingenciaBox}>
                      <Text style={styles.contingenciaTitulo}>Token de contingencia</Text>
                      <Text selectable style={styles.contingenciaCodigo}>
                        {selected.codigo_retiro_diario || 'Este pedido no tiene un token de contingencia guardado.'}
                      </Text>
                    </View>

                    {/* S2-T17: Opciones de Cancelación y Reembolso */}
                    {selected.estado === 'pendiente' && (
                      <View style={styles.cancelarBox}>
                        <Text style={styles.cancelarHint}>
                          ¿Tuviste un imprevisto? Mientras la orden esté pendiente de preparación, puedes cancelarla y recibir el reembolso completo a tu Wallet.
                        </Text>
                        <Button
                          title={cancelando ? 'Cancelando orden...' : 'Cancelar pedido y reembolsar'}
                          variant="danger"
                          size="sm"
                          onPress={() => solicitarCancelacion(selected)}
                          disabled={cancelando}
                          loading={cancelando}
                        />
                      </View>
                    )}

                    {selected.estado !== 'pendiente' && esActivo(selected.estado) && (
                      <View style={styles.noCancelableBox}>
                        <View style={styles.noCancelableRow}>
                          <AppIcon name="lock" style={styles.noCancelableIcon} />
                          <Text style={styles.noCancelableText}>
                            Comanda en preparación o lista: no admite cancelación porque la cafetería ya comenzó a elaborar tus productos.
                          </Text>
                        </View>
                      </View>
                    )}
                  </View>
                )}

                <Button
                  title="Cerrar detalle"
                  variant="secondary"
                  size="md"
                  onPress={cerrarPedido}
                  style={styles.cerrarDetalleBoton}
                />
              </>
            )}
            </ScrollView>
          </Card>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.fondo },
  contenido: { flex: 1 },
  cardWrapper: { marginBottom: spacing.md },
  headerIcon: {
    width: 35,
    height: 35,
    borderRadius: 8,
    backgroundColor: colors.cafeOscuro,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconText: { color: colors.blanco },
  list: { padding: spacing.lg, paddingBottom: 25 },
  infoBanner: {
    backgroundColor: colors.crema,
    marginBottom: spacing.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 16,
  },
  infoBannerText: {
    textAlign: 'center',
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoMedio,
    color: colors.cafeOscuro,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardCodigo: { fontSize: typography.cuerpo, fontWeight: typography.pesoExtraBold, color: colors.cafeOscuro },
  badge: { paddingHorizontal: 10, paddingVertical: spacing.xs, borderRadius: 12 },
  badgeText: { fontSize: typography.etiqueta, fontWeight: typography.pesoBold },
  cardCafeteria: { fontSize: typography.cuerpoPequeno, color: colors.textoSecundario, marginTop: 6 },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.md,
  },
  cardDate: { fontSize: typography.etiqueta, color: colors.textoDeshabilitado },
  cardTotal: { fontSize: 15, fontWeight: typography.pesoExtraBold, color: colors.cafeOscuro },
  cardDetalle: {
    fontSize: 11,
    color: colors.textoSecundario,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borde,
    paddingTop: 10,
  },
  switcherRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  switcherBoton: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.borde,
    alignItems: 'center',
    backgroundColor: colors.blanco,
    marginRight: spacing.sm,
  },
  switcherBotonActivo: {
    backgroundColor: colors.cafeOscuro,
    borderColor: colors.cafeOscuro,
  },
  switcherTexto: {
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
  },
  switcherTextoActivo: {
    color: colors.blanco,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: spacing.xxl,
    backgroundColor: colors.crema,
    borderRadius: 24,
    marginTop: spacing.sm,
  },
  emptyIcon: { fontSize: 40, marginBottom: spacing.md },
  emptyTitle: { fontSize: typography.subtitulo, fontWeight: typography.pesoBold, color: colors.cafeOscuro, textAlign: 'center' },
  emptyDescription: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  detalleOverlay: {
    ...StyleSheet.absoluteFillObject,
    // Elevación explícita para que el detalle quede sobre las tarjetas del
    // FlatList en Android y pueda recibir el toque del botón de cierre.
    zIndex: 20,
    elevation: 20,
  },
  modalCard: {
    maxHeight: '90%',
    borderRadius: 24,
  },
  cerrarDetalleBoton: {
    marginTop: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalCodigo: { fontSize: 17, fontWeight: typography.pesoExtraBold, color: colors.cafeOscuro },
  modalCafeteria: { fontSize: typography.cuerpoPequeno, color: colors.textoSecundario, marginTop: 2 },
  modalClose: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.borde,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: { color: colors.cafeOscuro, fontWeight: typography.pesoExtraBold },
  detalleLista: { marginTop: 18, backgroundColor: colors.fondo, borderRadius: 16, padding: 14 },
  detalleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
  },
  detalleNombre: { fontSize: typography.cuerpoPequeno, color: colors.cafeOscuro },
  detallePrecio: { fontSize: typography.cuerpoPequeno, fontWeight: typography.pesoMedio, color: colors.cafeOscuro },
  detalleDivider: { height: 1, backgroundColor: colors.borde, marginVertical: 7 },
  detalleTotal: {
    fontSize: typography.cuerpo,
    fontWeight: typography.pesoExtraBold,
    color: colors.cafeOscuro,
  },
  qrContainer: { alignItems: 'center', marginTop: spacing.xl },
  qrImagen: { width: 200, height: 200 },
  qrErrorBox: {
    padding: spacing.md,
    backgroundColor: colors.rojoBg || '#FEE2E2',
    borderRadius: 14,
    alignItems: 'center',
    marginVertical: spacing.md,
    width: '100%',
    borderWidth: 1,
    borderColor: colors.rojo || '#DC2626',
  },
  qrErrorIcon: { fontSize: 26, marginBottom: spacing.xs },
  qrErrorTitulo: {
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoBold,
    color: colors.rojo || '#DC2626',
    textAlign: 'center',
  },
  qrErrorMensaje: {
    fontSize: typography.etiqueta,
    color: colors.textoSecundario,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 16,
  },
  offlineAviso: {
    fontSize: typography.etiqueta,
    color: colors.naranja,
    fontWeight: typography.pesoBold,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  offlineAvisoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  offlineAvisoIcon: { fontSize: 13, color: colors.cafeMedio },
  qrHint: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
    marginTop: spacing.md,
    lineHeight: 18,
  },
  contingenciaBox: {
    marginTop: 18,
    paddingVertical: spacing.md,
    paddingHorizontal: 18,
    borderRadius: 14,
    backgroundColor: colors.crema,
    alignItems: 'center',
    width: '100%',
  },
  contingenciaTitulo: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
  },
  contingenciaCodigo: {
    marginTop: 6,
    fontSize: 24,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
    letterSpacing: 3,
  },
  modalFranja: {
    marginTop: spacing.xs,
    fontSize: typography.cuerpoPequeno,
    color: colors.verde,
    fontWeight: typography.pesoMedio,
  },
  reciboBox: {
    marginTop: spacing.xl,
    backgroundColor: colors.verdeBg,
    borderRadius: 16,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.bordeOscuro,
  },
  reciboTitulo: { fontSize: 15, fontWeight: typography.pesoExtraBold, color: colors.verde },
  reciboTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  reciboTitleIcon: { fontSize: 16, color: colors.verde },
  reciboSubtitulo: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    marginTop: spacing.xs,
    lineHeight: 17,
  },
  reciboDivider: {
    height: 1,
    backgroundColor: colors.bordeOscuro,
    marginVertical: 11,
  },
  reciboLabel: { fontSize: typography.cuerpoPequeno, color: colors.textoSecundario, flex: 1 },
  reciboValor: {
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
    textAlign: 'right',
  },

  // ─── Confirmación de Pedido (FR-21) ─────────────────────────
  confirmacionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  confirmacionIcono: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.verdeBg,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  confirmacionIconoTexto: {
    fontSize: 20,
    fontWeight: typography.pesoExtraBold,
    color: colors.verde,
  },
  confirmacionTitulo: {
    flex: 1,
    fontSize: 18,
    fontWeight: typography.pesoExtraBold,
    color: colors.cafeOscuro,
  },
  confirmacionInfo: {
    backgroundColor: colors.fondo,
    borderRadius: 16,
    padding: spacing.lg,
    marginBottom: spacing.xl,
  },
  confirmacionFila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  confirmacionLabel: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
  },
  confirmacionValor: {
    fontSize: typography.cuerpo,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
  },
  confirmacionQrSection: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  confirmacionQrTitulo: {
    fontSize: typography.cuerpo,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
    marginBottom: spacing.xs,
  },
  confirmacionQrHint: {
    fontSize: 11,
    color: colors.textoSecundario,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  confirmacionQrBox: {
    backgroundColor: colors.blanco,
    marginBottom: spacing.md,
  },
  confirmacionQrTexto: {
    fontSize: 24,
    fontWeight: typography.pesoExtraBold,
    color: colors.cafeOscuro,
    letterSpacing: 2,
  },
  confirmacionTokenTexto: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
  },
  cancelarBox: {
    marginTop: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borde,
    alignItems: 'center',
    width: '100%',
  },
  cancelarHint: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
    lineHeight: 16,
    marginBottom: spacing.sm,
  },
  noCancelableBox: {
    marginTop: spacing.md,
    backgroundColor: colors.fondo,
    padding: spacing.sm,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borde,
    width: '100%',
  },
  noCancelableText: {
    fontSize: typography.etiqueta + 1,
    color: colors.cafeMedio,
    textAlign: 'center',
    lineHeight: 15,
  },
  noCancelableRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  noCancelableIcon: { fontSize: 15, color: colors.cafeMedio },
});

export default PedidosScreen;
