/**
 * A16 | Aportes de Ariel Díaz contrastados con develop b738c1a.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * ComisionesAfiliado: consulta y presenta movimientos por afiliación; responde a revision/revisionMovimientos y retira datos ante 401/403.
 * pesos: formatea montos para las tarjetas; un fallo transitorio conserva la última consulta con aviso.
 * Continúa: services/afiliaciones.ts::consultarMovimientosComision/resumirComisiones; el render termina en las filas del Historial de MisAfiliacionesScreen.
 * Evidencia: a7789d3, fbfe3b7, cf27ea0. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { consultarMovimientosComision, resumirComisiones } from '../../services/afiliaciones';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
const pesos = valor => `${valor < 0 ? '-' : ''}$${Math.abs(valor).toLocaleString('es-CL')}`;

export default function ComisionesAfiliado({ afiliacion, historial, revision, revisionMovimientos }) {
  const [intento, setIntento] = useState(0);
  const [datos, setDatos] = useState({ id: null, estado: 'cargando', filas: null, resumen: null, error: '' });
  useEffect(() => {
    let vigente = true;
    setDatos(prev => prev.id === afiliacion.id ? { ...prev, estado: 'cargando', error: '' }
      : { id: afiliacion.id, estado: 'cargando', filas: null, resumen: null, error: '' });
    consultarMovimientosComision(afiliacion.id).then(filas => {
      const resumen = resumirComisiones(filas);
      if (vigente) setDatos({ id: afiliacion.id, estado: 'listo', filas, resumen, error: '' });
    }).catch(error => {
      const restringido = [401, 403].includes(error.status);
      if (vigente) setDatos(prev => ({ ...prev, estado: 'error', restringido,
        filas: restringido ? null : prev.filas, resumen: restringido ? null : prev.resumen,
        error: restringido ? error.message : 'No pudimos actualizar las comisiones. Intenta nuevamente.',
      }));
    });
    return () => { vigente = false; };
  }, [afiliacion.id, afiliacion.codigo_activo, historial, intento, revision, revisionMovimientos]);
  const actual = datos.id === afiliacion.id ? datos : { estado: 'cargando', filas: null };
  return <View style={styles.container}>
    <Text accessibilityRole="header" style={styles.titulo}>{`Cafetería #${afiliacion.cafeteria_id} · Campaña #${afiliacion.campana_id}`}</Text>
    {!afiliacion.codigo_activo && <Text style={styles.texto}>El código está desactivado. Puedes consultar tus comisiones e historial.</Text>}
    {actual.estado === 'cargando' && <ActivityIndicator accessibilityLabel="Cargando comisiones" />}
    {actual.error ? <Text accessibilityRole="alert" style={styles.error}>{`${actual.error}${actual.filas ? ' Se conserva la última consulta.' : ''}`}</Text> : null}
    {actual.resumen && <Text style={styles.texto}>Movimientos de esta afiliación. El saldo total y los retiros se consultan en el resumen de tu cuenta.</Text>}
    {historial && actual.filas && <>
      {actual.filas.length === 0 && <Text style={styles.texto}>Todavía no hay movimientos de comisión registrados.</Text>}
      {[...actual.filas].reverse().map(m => <View key={m.id} style={styles.movimiento}>
        <Text style={styles.titulo}>{`${m.tipo === 'reversion' ? 'Reversión' : 'Comisión'} · Pedido #${m.pedido_id}`}</Text>
        <Text style={styles.texto}>{`${pesos(m.monto_clp)} · ${m.estado}`}</Text>
        <Text style={styles.texto}>{new Date(m.creado_en).toLocaleString('es-CL')}</Text>
      </View>)}
    </>}
    {!actual.restringido && <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Actualizar comisiones de afiliación ${afiliacion.id}`}
      onPress={() => setIntento(valor => valor + 1)} style={styles.boton}>
      <Text style={styles.botonTexto}>Actualizar comisiones</Text>
    </TouchableOpacity>}
  </View>;
}
const styles = StyleSheet.create({
  container: { padding: spacing.md, gap: spacing.sm, borderRadius: 12, backgroundColor: colors.blanco },
  titulo: { color: colors.cafeOscuro, fontWeight: '700' }, texto: { color: colors.textoSecundario, lineHeight: 22 },
  error: { color: colors.rojo }, movimiento: { paddingVertical: spacing.sm, gap: spacing.xs, borderBottomWidth: 1, borderColor: colors.borde },
  boton: { padding: spacing.md, minHeight: 48, borderRadius: 10, backgroundColor: colors.cafeOscuro },
  botonTexto: { color: colors.blanco, fontWeight: '700' },
});
