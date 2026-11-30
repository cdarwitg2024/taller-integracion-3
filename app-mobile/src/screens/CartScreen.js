// CAM-306 · Funciones vigentes en este archivo.
// - Absorbida de Diego777omg: `CartScreen` muestra el carrito y exige elegir una franja del horario de la cafetería.
// - Aportes de Elias: `getReferenciaHoraria` refresca la referencia para mostrar y revalidar franjas; la franja enviada sale de `franjasRetiroDisponibles`.
// Flujo: `src/utils/franjas.js:franjasDelHorario`/`franjasRetiroDisponibles` + `src/services/horarioRetiro.js:consultarHorarioRetiro` → `CartScreen` → `App.tsx` → gateway `POST /api/pedidos`.

/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Cambio parcial S1 de navegación y presentación; el selector, las cotizaciones y el pago posteriores no se atribuyen a Ariel.
 * CartScreen: conserva onBack y el nombre real/fallback de la cafetería sin inventar un punto de retiro.
 * Continúa: App.tsx pasa cafeteriaName y onBack; el pago actual continúa por onCheckout hacia App.tsx::handleCheckout.
 * Evidencia: b898d03. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// D16 · Recorrido vigente
// CartScreen integra CodigoAfiliadoCarrito y useCotizacionCarrito para mostrar los importes vigentes.
// handleCheckout revalida la franja con src/services/horarioRetiro.js (consultarHorarioRetiro).
// Con la selección vigente, envía franja, código y total aceptado a app-mobile/App.tsx (handleCheckout).

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import {
  View,
  Text,
  FlatList,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import AppIcon from '../components/AppIcon';

import CartItem from '../components/CartItem';
import CodigoAfiliadoCarrito from '../components/CodigoAfiliadoCarrito';
import { useCartTotals } from '../hooks/useCartTotals';
import { useCotizacionCarrito } from '../hooks/useCotizacionCarrito';
import Button from '../components/Button';
import Card from '../components/Card';
import Header from '../components/Header';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { franjasDelHorario, franjasRetiroDisponibles } from '../utils/franjas';
import { consultarHorarioRetiro } from '../services/horarioRetiro';

// Referencia horaria explícita utilizada para validar vencimiento
const getReferenciaHoraria = () => new Date();

const CartScreen = ({
  cart,
  cafeteriaName,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
  onBack,
  codigo = '',
  onCodigoChange,
  idCarrito,
  usuarioId,
  paying = false,
  pedidoPagado = false,
  requiereRecotizar = false,
  onRecotizar,
}) => {
  // Antes caía a 'Cafetería Central', un nombre inventado: si el usuario
  // perdía la cafetería seleccionada, el carrito mostraba un punto de retiro
  // falso. Ahora el nombre sale de los ítems del carrito y, si no hay, se
  // dice que no se pudo determinar.
  const cafeName = cafeteriaName || 'la cafetería de tu pedido';
  const [seleccion, setSeleccion] = useState(null);
  const [ahora, setAhora] = useState(() => getReferenciaHoraria());
  const cafeteriaId = cart[0]?.cafeteriaId;
  const [consultaHorario, setConsultaHorario] = useState(null);
  const [revisionHorario, setRevisionHorario] = useState(0);
  const [verificandoHorario, setVerificandoHorario] = useState(false);
  const verificacion = useRef(null);
  const horarioActual = consultaHorario?.cafeteriaId === cafeteriaId ? consultaHorario : null;
  const horario = horarioActual?.horario;
  const { totalProducts, subtotal, total } = useCartTotals(cart);
  const { estado, cotizacion, mensaje } = useCotizacionCarrito(usuarioId);
  const requiereCotizacion = requiereRecotizar || Boolean(usuarioId && codigo);
  const faltaCotizacion = requiereCotizacion && !cotizacion;
  const bloqueaPago = estado === 'cargando' || faltaCotizacion;
  useLayoutEffect(() => () => { verificacion.current = null; }, []);
  useLayoutEffect(() => {
    if (!verificacion.current) return;
    verificacion.current = null;
    setVerificandoHorario(false);
    alert('El pedido cambió mientras verificábamos el horario. Revisa el carrito y confirma de nuevo.');
  }, [cafeteriaId, seleccion, cart, codigo, cotizacion?.total, bloqueaPago, paying, usuarioId]);

  // Actualizar referencia horaria mientras la pantalla esté visible
  useEffect(() => {
    const timer = setInterval(() => {
      setAhora(getReferenciaHoraria());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!cafeteriaId) return;
    let vigente = true;
    setConsultaHorario(null);
    consultarHorarioRetiro(cafeteriaId).then(horario => {
      if (vigente) setConsultaHorario({ cafeteriaId, horario });
    }).catch(() => {
      if (vigente) setConsultaHorario({ cafeteriaId, error: true });
    });
    return () => { vigente = false; };
  }, [cafeteriaId, revisionHorario]);

  const franjas = useMemo(() => franjasDelHorario(ahora, horario), [ahora, horario]);
  const hayFranjasDisponibles = franjas.some(franja => !franja.vencida);
  const franjaSeleccionada = seleccion?.cafeteriaId === cafeteriaId
    ? franjas.find(franja => !franja.vencida && franja.inicio === seleccion.inicio && franja.id === seleccion.id)
    : null;

  const handleCheckout = async () => {
    if (paying || bloqueaPago || verificacion.current) return;
    if (!seleccion || seleccion.cafeteriaId !== cafeteriaId || !horario) {
      alert('Selecciona un horario de retiro para continuar.');
      return;
    }
    const solicitud = {};
    verificacion.current = solicitud;
    setVerificandoHorario(true);
    let horarioVigente;
    try {
      horarioVigente = await consultarHorarioRetiro(cafeteriaId);
    } catch {
      if (verificacion.current === solicitud) {
        verificacion.current = null;
        setVerificandoHorario(false);
        alert('No pudimos verificar el horario de retiro. Intenta nuevamente.');
      }
      return;
    }
    if (verificacion.current !== solicitud) return;
    verificacion.current = null;
    setVerificandoHorario(false);
    setConsultaHorario({ cafeteriaId, horario: horarioVigente });
    const franja = franjasRetiroDisponibles(getReferenciaHoraria(), horarioVigente)
      .find(item => item.inicio === seleccion.inicio && item.id === seleccion.id);
    if (!franja) {
      setSeleccion(null);
      alert('Ese horario de retiro ya pasó o cambió. Selecciona otro horario.');
      return;
    }
    return onCheckout({
      franja: franja.id,
      ...(codigo ? { codigo } : {}),
      ...(cotizacion ? { totalAceptado: cotizacion.total } : {}),
    });
  };

  return (
    <View style={styles.container}>
      <Header
        title="Tu Pedido"
        onBack={onBack}
        rightElement={
          <View style={styles.headerIcon}>
            <AppIcon name="cart" style={styles.headerIconText} />
          </View>
        }
      />

      {pedidoPagado && (
        <Card padding="lg" style={styles.emptyCard}>
          <Text accessibilityLiveRegion="polite" style={styles.emptyTitle}>Pedido pagado</Text>
        </Card>
      )}

      {cart.length === 0 ? !pedidoPagado && (
        <Card padding="lg" style={styles.emptyCard}>
          <AppIcon name="cart" style={styles.emptyIcon} />

          <Text style={styles.emptyTitle}>
            Tu carrito está vacío
          </Text>

          <Text style={styles.emptyDescription}>
            Agrega productos desde el menú para comenzar tu pedido.
          </Text>
        </Card>
      ) : (
        <FlatList
          data={cart}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <>
              <Card padding="sm" style={styles.pickupCard}>
                <View style={styles.locationCircle}>
                  <AppIcon name="location" style={styles.locationCircleIcon} />
                </View>

                <View style={styles.pickupInfo}>
                  <Text style={styles.pickupLabel}>
                    PUNTO DE RETIRO
                  </Text>

                  <Text style={styles.pickupName}>
                    {cafeName}
                  </Text>
                </View>

                <View style={styles.campusBadge}>
                  <Text style={styles.campusText}>
                    • UCT
                  </Text>
                </View>
              </Card>

              {/* Sección de Selección de Franja Horaria */}
              <View style={styles.franjaSection}>
                <Text style={styles.franjaTitle}>
                  Selecciona tu horario de retiro
                </Text>
                {!horario && (horarioActual?.error ? (
                  <>
                    <Text style={styles.franjaEmptyText}>No pudimos consultar el horario de la cafetería.</Text>
                    <Button title="Reintentar horario" onPress={() => setRevisionHorario(valor => valor + 1)} />
                  </>
                ) : <Text style={styles.franjaEmptyText}>{horarioActual || !cafeteriaId
                  ? 'La cafetería no tiene un horario de retiro configurado.'
                  : 'Consultando el horario de la cafetería…'}</Text>)}
                {horario && !hayFranjasDisponibles && <Text accessibilityLiveRegion="polite" style={styles.franjaEmptyText}>
                  No quedan horarios de retiro disponibles para hoy.
                </Text>}
                {hayFranjasDisponibles && <ScrollView horizontal keyboardShouldPersistTaps="handled" contentContainerStyle={styles.franjaContainer}>
                  {franjas.map(franja => {
                    const seleccionada = franjaSeleccionada?.inicio === franja.inicio;
                    return (
                      <TouchableOpacity key={franja.inicio}
                        style={[styles.franjaChip, seleccionada && styles.franjaChipSelected, franja.vencida && styles.franjaChipVencido]}
                        onPress={() => setSeleccion({ id: franja.id, inicio: franja.inicio, cafeteriaId })}
                        disabled={paying || franja.vencida} accessibilityRole="button"
                        accessibilityLabel={`Retiro ${franja.label}`}
                        accessibilityState={{ disabled: paying || franja.vencida, selected: seleccionada }}>
                        <Text style={[styles.franjaText, seleccionada && styles.franjaTextSelected]}>{franja.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>}
                {franjaSeleccionada && <Text style={styles.franjaEmptyText}>Horario seleccionado: {franjaSeleccionada.label}</Text>}
              </View>
            </>
          }
          renderItem={({ item }) => (
            <CartItem
              item={item}
              disabled={paying}
              onIncrease={onIncrease}
              onDecrease={onDecrease}
              onRemove={onRemove}
            />
          )}
          ListFooterComponent={
            <>
              <CodigoAfiliadoCarrito key={idCarrito} codigo={codigo}
                onChange={onCodigoChange} disabled={paying} />

              <Card padding="lg" style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.subtotalLabel}>
                    Subtotal ({totalProducts} productos)
                  </Text>

                  <Text style={styles.subtotal}>
                    ${(cotizacion?.subtotal ?? subtotal).toLocaleString('es-CL')}
                  </Text>
                </View>

                {cotizacion && (
                  <View style={styles.summaryRow}>
                    <Text style={styles.subtotalLabel}>Descuento de afiliado</Text>
                    <Text style={styles.subtotal}>${cotizacion.descuento_afiliado.toLocaleString('es-CL')}</Text>
                  </View>
                )}
                <View style={styles.divider} />

                <View style={styles.totalRow}>
                  <View>
                    <Text style={styles.totalLabel}>
                      {cotizacion ? 'Total cotizado' : estado === 'inactiva' ? 'Total a Pagar' : 'Total estimado'}
                    </Text>

                    <Text style={styles.iva}>
                      IVA incluido
                    </Text>
                  </View>

                  <Text style={styles.total}>
                    ${(cotizacion?.total ?? total).toLocaleString('es-CL')}
                  </Text>
                </View>
              </Card>

              {estado === 'cargando' && <Text accessibilityLiveRegion="polite">Consultando cotización…</Text>}
              {estado === 'inelegible' && (
                <Text accessibilityLiveRegion="polite">{mensaje} Corrige el código o quítalo para seguir con el precio vigente.</Text>
              )}
              {estado === 'no_disponible' && (
                <Text accessibilityLiveRegion="polite">{mensaje || 'No se pudo obtener la cotización.'}</Text>
              )}
              {requiereRecotizar && faltaCotizacion && estado !== 'cargando' && (
                <Button title="Reintentar cotización" onPress={onRecotizar} disabled={paying} />
              )}
              {hayFranjasDisponibles && !franjaSeleccionada && !bloqueaPago && (
                <Text accessibilityLiveRegion="polite">
                  Selecciona un horario de retiro para habilitar el pago.
                </Text>
              )}

              <Button
                title={paying ? 'Procesando pago...' : 'Proceder al Pago'}
                onPress={handleCheckout}
                disabled={paying || verificandoHorario || bloqueaPago || !franjaSeleccionada}
                loading={paying}
              />

              <Text style={styles.footerText}>
                Retiro sin filas en Barra de {cafeName} • Campus UCT
              </Text>
            </>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.fondo,
  },

  headerIcon: {
    width: 35,
    height: 35,
    borderRadius: 8,
    backgroundColor: colors.cafeOscuro,
    justifyContent: 'center',
    alignItems: 'center',
  },

  headerIconText: {
    color: colors.blanco,
  },

  list: {
    padding: spacing.lg,
    paddingBottom: 25,
  },

  pickupCard: {
    backgroundColor: colors.crema,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },

  locationCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.rojoBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationCircleIcon: { fontSize: 14, color: colors.cafeOscuro },

  pickupInfo: {
    flex: 1,
    marginLeft: 10,
  },

  pickupLabel: {
    fontSize: typography.micro,
    fontWeight: typography.pesoBold,
    color: colors.textoSecundario,
    letterSpacing: 0.5,
  },

  pickupName: {
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoMedio,
    color: colors.cafeOscuro,
    marginTop: 2,
  },

  campusBadge: {
    backgroundColor: colors.blanco,
    borderRadius: 12,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },

  campusText: {
    fontSize: 9,
    fontWeight: typography.pesoBold,
    color: colors.cafeMedio,
  },

  franjaSection: {
    marginBottom: spacing.lg,
  },

  franjaTitle: {
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
    marginBottom: spacing.sm,
  },

  franjaContainer: {
    gap: spacing.sm,
  },

  franjaChip: {
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    borderRadius: 20,
    backgroundColor: colors.blanco,
    borderWidth: 1,
    borderColor: colors.borde,
  },

  franjaChipSelected: {
    backgroundColor: colors.cafeOscuro,
    borderColor: colors.cafeOscuro,
  },

  franjaChipVencido: { opacity: 0.45 },


  franjaText: {
    fontSize: 11,
    fontWeight: typography.pesoMedio,
    color: colors.cafeOscuro,
  },

  franjaTextSelected: {
    color: colors.blanco,
  },


  franjaEmptyText: {
    marginTop: spacing.sm,
    fontSize: 10,
    color: colors.textoSecundario,
  },

  summaryCard: {
    marginBottom: spacing.md,
  },

  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  subtotalLabel: {
    fontSize: typography.etiqueta,
    color: colors.textoSecundario,
  },

  subtotal: {
    fontSize: typography.etiqueta,
    color: colors.cafeOscuro,
    fontWeight: typography.pesoMedio,
  },

  divider: {
    height: 1,
    backgroundColor: colors.borde,
    marginVertical: spacing.md,
  },

  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  totalLabel: {
    fontFamily: typography.familia,
    fontSize: typography.cuerpoPequeno,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
  },

  iva: {
    fontSize: typography.micro,
    color: colors.textoDeshabilitado,
    marginTop: 2,
  },

  total: {
    fontSize: 18,
    fontWeight: typography.pesoExtraBold,
    color: colors.cafeOscuro,
  },

  footerText: {
    textAlign: 'center',
    fontSize: typography.micro,
    color: colors.textoSecundario,
    marginTop: spacing.sm,
  },

  emptyCard: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    margin: spacing.lg,
  },

  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.lg,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: typography.pesoBold,
    color: colors.cafeOscuro,
  },

  emptyDescription: {
    fontSize: typography.cuerpoPequeno,
    color: colors.textoSecundario,
    textAlign: 'center',
    marginTop: spacing.sm,
    lineHeight: 18,
  },
});

export default CartScreen;
