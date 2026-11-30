/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * SolicitudRetiroSimulado/revisar: valida y presenta el monto sin escribir; enviar confirma o recupera la misma solicitud con bloqueo de doble envío.
 * otro: prepara un nuevo retiro solo después del comprobante; el efecto recupera el intento guardado de la cuenta activa.
 * SolicitudRetiroSimulado: soloComprobante muestra el recibo histórico cuando no hay saldo actual confirmado.
 * Continúa: utils/retiroSimulado.ts::validarMontoRetiroSimulado y services/confirmarRetiroSimulado.ts::confirmarRetiroSimulado/consultarIntentoRetiro/prepararOtroRetiro; onConfirmado vuelve a SaldoAfiliado.
 * Evidencia: 2ef7006, 49efb97, 36d75b0, f080c34. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Keyboard, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { DESTINO_WALLET, validarMontoRetiroSimulado } from '../../utils/retiroSimulado';
import { confirmarRetiroSimulado, consultarIntentoRetiro, prepararOtroRetiro } from '../../services/confirmarRetiroSimulado';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

export default function SolicitudRetiroSimulado({ disponible, confirmado, usuarioId, onConfirmado, onAccesoDenegado, onVerHistorial, soloComprobante = false }) {
  const [monto, setMonto] = useState('');
  const [resultado, setResultado] = useState(null);
  const [intento, setIntento] = useState(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(Boolean(usuarioId));
  const [bloqueado, setBloqueado] = useState(false);
  const enviando = useRef(false);
  const vigente = useRef(false);
  const actual = confirmado && resultado?.saldo === disponible && resultado?.texto === monto ? resultado : null;
  const comprobante = intento?.comprobante;
  const conflicto = intento?.conflicto;
  const pendiente = intento && !comprobante && !conflicto;
  useEffect(() => {
    vigente.current = true;
    if (usuarioId) consultarIntentoRetiro(usuarioId).then(guardado => {
      if (!vigente.current) return;
      setIntento(guardado);
      if (guardado) setMonto(String(guardado.monto));
    }).catch(e => { if (vigente.current) { setError(e.message); setBloqueado(true); } })
      .finally(() => { if (vigente.current) setOcupado(false); });
    return () => { vigente.current = false; };
  }, [usuarioId]);
  const revisar = () => {
    if (!confirmado || ocupado || enviando.current || intento || bloqueado) return;
    Keyboard.dismiss();
    setError('');
    setResultado({ ...validarMontoRetiroSimulado(monto, disponible), texto: monto, saldo: disponible });
  };
  const enviar = async () => {
    if (enviando.current || ocupado || bloqueado || !usuarioId || comprobante || (!pendiente && !actual?.monto)) return;
    enviando.current = true; setOcupado(true); setError('');
    try {
      const recibo = await confirmarRetiroSimulado(usuarioId, pendiente ? intento.monto : actual.monto, true);
      if (vigente.current) {
        setIntento({ monto: recibo.monto_clp, comprobante: recibo });
        setResultado(null);
        onConfirmado?.(recibo);
        const importe = `$${recibo.monto_clp.toLocaleString('es-CL')}`;
        if (recibo.destino === DESTINO_WALLET) {
          Alert.alert('Saldo ingresado a la Wallet', `Se abonaron ${importe} a tu Wallet de compras.`);
        } else {
          Alert.alert('Retiro simulado confirmado', `Se registraron ${importe} en tu historial de retiros.`);
        }
      }
    } catch (e) {
      if (!vigente.current) return;
      setResultado(null);
      if ([401, 403].includes(e.status)) {
        setBloqueado(true);
        setError(e.status === 403 ? 'Tu cuenta no tiene permisos para retirar.' : 'Tu sesión venció. Vuelve a iniciar sesión.');
        onAccesoDenegado?.(e.status);
      } else {
        let guardado;
        try { guardado = await consultarIntentoRetiro(usuarioId); if (vigente.current) setIntento(guardado); }
        catch (lectura) { if (vigente.current) { setBloqueado(true); setError(lectura.message); } return; }
        if (vigente.current) setError(e.status === 422 ? 'El servidor rechazó el monto. Actualiza el saldo y revisa la solicitud.'
          : guardado?.conflicto ? 'La solicitud tiene un conflicto. Revisa tu historial antes de descartarla.'
          : 'No pudimos confirmar el retiro. Recupera la misma solicitud antes de preparar otra.');
      }
    } finally {
      enviando.current = false;
      if (vigente.current) setOcupado(false);
    }
  };
  const otro = async () => {
    if (enviando.current || ocupado || (!comprobante && !conflicto)) return;
    enviando.current = true; setOcupado(true);
    try {
      await prepararOtroRetiro(usuarioId);
      if (vigente.current) { setIntento(null); setMonto(''); setResultado(null); setError(''); }
    } catch (e) { if (vigente.current) setError(e.message); }
    finally { enviando.current = false; if (vigente.current) setOcupado(false); }
  };
  const deshabilitado = !confirmado || ocupado || Boolean(intento) || bloqueado;
  return <View style={styles.container}>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    {!soloComprobante && <>
    <Text accessibilityRole="header" style={styles.titulo}>Traspasar a Wallet</Text>
    <Text style={styles.texto}>Al confirmar, el monto se descuenta de tus comisiones y se abona a tu Wallet para comprar en CoffeeFast.</Text>
    <Text style={styles.texto}>{`Destino: ${DESTINO_WALLET}`}</Text>
    <Text style={styles.texto}>El monto se valida únicamente contra tu saldo disponible, sin incluir comisiones pendientes.</Text>
    {!confirmado && <Text accessibilityLiveRegion="polite" style={styles.texto}>Actualiza el saldo para habilitar la preparación del retiro.</Text>}
    <TextInput accessibilityLabel="Monto del retiro simulado en pesos chilenos"
      value={monto} onChangeText={valor => { if (!deshabilitado) { setMonto(valor); setResultado(null); setError(''); } }}
      editable={!deshabilitado} keyboardType="number-pad" placeholder="Monto en CLP, sin puntos ni comas" style={styles.input} />
    {actual?.error ? <Text accessibilityRole="alert" style={styles.error}>{actual.error}</Text> : null}
    {ocupado && <ActivityIndicator accessibilityLabel="Procesando retiro simulado" />}
    {!intento && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Revisar solicitud de retiro simulado"
      accessibilityState={{ disabled: deshabilitado }} disabled={deshabilitado} onPress={revisar} style={styles.boton}>
      <Text style={styles.botonTexto}>Revisar traspaso</Text>
    </TouchableOpacity>}
    {actual?.monto && !intento ? <View accessibilityLiveRegion="polite" style={styles.resumen}>
      <Text style={styles.titulo}>{`Monto válido para revisar: $${actual.monto.toLocaleString('es-CL')}`}</Text>
      <Text style={styles.texto}>{`Destino: ${DESTINO_WALLET}`}</Text>
      <Text style={styles.texto}>Tu saldo se moverá al confirmar el traspaso.</Text>
    </View> : null}
    {conflicto && <TouchableOpacity accessibilityRole="button" disabled={ocupado}
      onPress={() => Alert.alert('Descartar solicitud', 'Revisa tu historial antes de preparar otra solicitud.', [
        { text: 'Cancelar', style: 'cancel' }, { text: 'Descartar', onPress: otro },
      ])} style={styles.boton}>
      <Text style={styles.botonTexto}>Descartar solicitud en conflicto</Text>
    </TouchableOpacity>}
    {!comprobante && !conflicto && !bloqueado && <>
      {pendiente && <Text style={styles.texto}>{`Retiro por recuperar: $${intento.monto.toLocaleString('es-CL')}. Se reutilizará la misma solicitud.`}</Text>}
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={pendiente ? 'Recuperar retiro simulado' : 'Confirmar retiro simulado'}
        disabled={ocupado || !usuarioId || (!pendiente && !actual?.monto)}
        accessibilityState={{ disabled: ocupado || !usuarioId || (!pendiente && !actual?.monto), busy: ocupado }}
        onPress={enviar} style={styles.boton}>
        <Text style={styles.botonTexto}>{pendiente ? 'Recuperar retiro' : 'Confirmar traspaso a Wallet'}</Text>
      </TouchableOpacity>
    </>}
    </>}
    {comprobante && <View accessibilityLiveRegion="polite" style={styles.resumen}>
      <Text accessibilityRole="header" style={styles.titulo}>{comprobante.destino === DESTINO_WALLET ? 'Traspaso a Wallet confirmado' : 'Retiro simulado confirmado'}</Text>
      <Text style={styles.texto}>{`Monto: $${comprobante.monto_clp.toLocaleString('es-CL')}`}</Text>
      <Text style={styles.texto}>{`Estado: ${comprobante.estado}`}</Text>
      <Text selectable style={styles.texto}>{`Referencia del comprobante: ${comprobante.referencia}`}</Text>
      <Text style={styles.texto}>{`Destino: ${comprobante.destino}`}</Text>
      <Text style={styles.texto}>{`Saldo disponible al confirmar: $${comprobante.disponible_clp.toLocaleString('es-CL')}`}</Text>
      {onVerHistorial && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Ver retiro en historial"
        onPress={() => onVerHistorial(comprobante.referencia)} style={styles.boton}>
        <Text style={styles.botonTexto}>Ver retiro en historial</Text>
      </TouchableOpacity>}
      {!soloComprobante && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Preparar otro retiro simulado" disabled={ocupado}
        accessibilityState={{ disabled: ocupado }} onPress={otro} style={styles.boton}>
        <Text style={styles.botonTexto}>Preparar otro retiro simulado</Text>
      </TouchableOpacity>}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  container: { paddingTop: spacing.md, gap: spacing.sm }, titulo: { color: colors.cafeOscuro, fontWeight: '700' },
  texto: { color: colors.textoSecundario, lineHeight: 22 }, error: { color: colors.rojo },
  input: { padding: spacing.md, borderWidth: 1, borderColor: colors.cafeOscuro, borderRadius: 10, color: colors.cafeOscuro, backgroundColor: colors.blanco },
  boton: { minHeight: 48, justifyContent: 'center', padding: spacing.md, borderRadius: 10, backgroundColor: colors.cafeOscuro },
  botonTexto: { color: colors.blanco, fontWeight: '700' }, resumen: { gap: spacing.sm },
});
