/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Implementación y ajustes conservados; el archivo puede tener aportes posteriores de otros integrantes.
 * MisAfiliacionesScreen: entrada única a oportunidades, códigos, ganancias e historial según afiliaciones aprobadas.
 * recargar: consulta el perfil y avanza la revisión financiera al iniciar el refresco; alSolicitar integra la solicitud confirmada.
 * volver: retorna al inicio de afiliaciones o al perfil; los efectos liberan listeners y descartan consultas anteriores al desmontar.
 * Continúa: services/afiliaciones.ts::consultarAfiliaciones -> GET /api/afiliados/mi-perfil; recargar actualiza SaldoAfiliado, RetirosAfiliado y ComisionesAfiliado de screens/afiliaciones/.
 * Evidencia: a7789d3, 54e4273, c368593, df4fa67. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, ScrollView, TouchableOpacity, View, Text, StyleSheet } from 'react-native';
import Header from '../components/Header';
import Button from '../components/Button';
import AppIcon from '../components/AppIcon';
import OportunidadesScreen from './afiliaciones/OportunidadesScreen';
import EstadoAfiliacion from './afiliaciones/EstadoAfiliacion';
import ComisionesAfiliado from './afiliaciones/ComisionesAfiliado';
import RetirosAfiliado from './afiliaciones/RetirosAfiliado';
import SaldoAfiliado from './afiliaciones/SaldoAfiliado';
import { consultarAfiliaciones } from '../services/afiliaciones';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';

const secciones = [
  { id: 'oportunidades', titulo: 'Oportunidades', icono: 'store', descripcion: 'Conoce las campañas de las cafeterías para promocionarlas.' },
  { id: 'codigos', titulo: 'Mis códigos', icono: 'number', descripcion: 'Encuentra los códigos de tus afiliaciones aprobadas.' },
  { id: 'ganancias', titulo: 'Ganancias', icono: 'card', descripcion: 'Consulta las comisiones de tus pedidos entregados.' },
  { id: 'historial', titulo: 'Historial', icono: 'receipt', descripcion: 'Consulta comisiones, reversiones y retiros por comprobante.' },
];

const ordenesAfiliacion = [
  { id: 'recientes', titulo: 'Más recientes primero' },
  { id: 'antiguas', titulo: 'Más antiguas primero' },
];

const fechaSolicitud = solicitud => {
  const fecha = Date.parse(solicitud.creado_en);
  return Number.isFinite(fecha) ? fecha : null;
};

// Si el servidor aún no expone la fecha, el id conserva el orden de creación.
const ordenarSolicitudes = (solicitudes, orden) => {
  const direccion = orden === 'antiguas' ? 1 : -1;
  return [...solicitudes].sort((a, b) => {
    const fechaA = fechaSolicitud(a);
    const fechaB = fechaSolicitud(b);
    if (fechaA !== null && fechaB !== null && fechaA !== fechaB) return (fechaA - fechaB) * direccion;
    return (a.id - b.id) * direccion;
  });
};

export default function MisAfiliacionesScreen({ onBack, nombreUsuario, usuarioId }) {
  const [seccion, setSeccion] = useState('inicio');
  const [revisionMovimientos, setRevisionMovimientos] = useState(0);
  const [revisionConsultas, setRevisionConsultas] = useState(0);
  const [retiroSeleccionado, setRetiroSeleccionado] = useState(null);
  const [afiliacionesDesplegadas, setAfiliacionesDesplegadas] = useState(true);
  const [ordenAfiliaciones, setOrdenAfiliaciones] = useState('recientes');
  const [perfil, setPerfil] = useState({ estado: 'cargando', solicitudes: [], error: '' });
  const consulta = useRef(0);
  const montado = useRef(true);
  useEffect(() => { montado.current = true; return () => { montado.current = false; consulta.current++; }; }, []);
  const recargar = useCallback((actualizarFinanzas = true) => {
    if (!montado.current) return;
    const numero = ++consulta.current;
    // Saldo e historial se actualizan aunque solicitudes falle de forma transitoria.
    if (actualizarFinanzas) setRevisionConsultas(valor => valor + 1);
    setPerfil(prev => ({ ...prev, estado: 'cargando', error: '' }));
    consultarAfiliaciones().then(solicitudes => {
      if (montado.current && numero === consulta.current) setPerfil({ estado: 'listo', solicitudes, error: '' });
    }).catch(error => {
      if (montado.current && numero === consulta.current) setPerfil(prev => ({
        estado: error.status === 403 ? 'prohibido' : 'error', solicitudes: [401, 403].includes(error.status) ? [] : prev.solicitudes,
        error: error.status === 401 ? 'Tu sesión venció. Vuelve a iniciar sesión.'
          : error.status === 403 ? 'Tu cuenta no tiene permisos para consultar afiliaciones. Contacta al administrador de la cafetería.'
          : `No pudimos actualizar tus solicitudes. Intenta nuevamente.${prev.solicitudes.length ? ' Se conserva la última consulta.' : ''}`,
      }));
    });
  }, []);
  // Al navegar, cada vista inicia su lectura al montarse o cambiar de sección.
  useEffect(() => { recargar(false); return () => { consulta.current++; }; }, [recargar, seccion]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', estado => { if (estado === 'active') recargar(); });
    return () => listener.remove();
  }, [recargar]);
  const aprobadas = perfil.solicitudes.filter(s => s.estado === 'aprobada');
  const solicitudesOrdenadas = ordenarSolicitudes(perfil.solicitudes, ordenAfiliaciones);
  const visibles = secciones.filter(s => s.id === 'oportunidades' || aprobadas.length > 0);
  const actual = visibles.find(item => item.id === seccion);
  useEffect(() => {
    if (seccion !== 'inicio' && !actual) setSeccion('inicio');
  }, [actual, seccion]);
  const alSolicitar = nueva => {
    if (!montado.current) return;
    setPerfil(prev => ({ ...prev, solicitudes: [...prev.solicitudes.filter(s =>
      s.cafeteria_id !== nueva.cafeteria_id || s.campana_id !== nueva.campana_id), nueva] }));
    recargar();
  };
  const volver = useCallback(() => {
    if (seccion === 'inicio') onBack();
    else setSeccion('inicio');
  }, [seccion, onBack]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      volver();
      return true;
    });
    return () => subscription.remove();
  }, [volver]);

  return (
    <View style={styles.container}>
      <Header
        title={actual?.titulo || 'Mis afiliaciones'}
        onBack={volver}
        backAccessibilityLabel={actual ? 'Volver a Mis afiliaciones' : 'Volver al perfil'}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.cuenta}>{nombreUsuario ? `Cuenta activa: ${nombreUsuario}` : 'Tu cuenta de estudiante'}</Text>
        {perfil.estado === 'cargando' && <View><ActivityIndicator accessibilityLabel="Actualizando solicitudes" />
          <Text style={styles.description}>Actualizando el estado de tus solicitudes…</Text></View>}
        {perfil.error ? <Text accessibilityRole="alert" style={styles.error}>{perfil.error}</Text> : null}
        {perfil.estado !== 'prohibido' && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Actualizar mis solicitudes" onPress={recargar}>
          <Text style={styles.accesoTitulo}>Actualizar mis solicitudes</Text>
        </TouchableOpacity>}
        {actual ? (
          <>
            <View accessibilityRole="tablist" style={styles.tabs}>
              {visibles.map(item => (
                <TouchableOpacity key={item.id} accessibilityRole="tab"
                  accessibilityLabel={item.titulo} accessibilityState={{ selected: seccion === item.id }}
                  onPress={() => setSeccion(item.id)}
                  style={[styles.tab, seccion === item.id && styles.tabActiva]}>
                  <Text style={[styles.tabTexto, seccion === item.id && styles.tabTextoActivo]}>{item.titulo}</Text>
                </TouchableOpacity>
              ))}
            </View>
            {seccion === 'oportunidades' && <OportunidadesScreen solicitudes={perfil.solicitudes}
              perfilEstado={perfil.estado} onSolicitada={alSolicitar} />}
            {seccion === 'codigos' && <View style={styles.panel}>
              <Text accessibilityRole="header" style={styles.title}>Tus solicitudes y códigos de afiliado</Text>
              {perfil.estado === 'listo' && perfil.solicitudes.length === 0 && <Text style={styles.description}>Todavía no tienes solicitudes de afiliación.</Text>}
              {solicitudesOrdenadas.map(s => <EstadoAfiliacion key={s.id} solicitud={s} confirmado={perfil.estado === 'listo'} />)}
            </View>}
            {['ganancias', 'historial'].includes(seccion) && <>
              <SaldoAfiliado usuarioId={usuarioId} revision={revisionConsultas} vista={seccion}
                onRetiroConfirmado={() => setRevisionMovimientos(valor => valor + 1)}
                onActualizarMovimientos={() => setRevisionMovimientos(valor => valor + 1)}
                onVerHistorial={referencia => { setRetiroSeleccionado({ referencia }); setSeccion('historial'); }} />
              {aprobadas.filter(s => !s.codigo_activo).map(s => <Text key={s.id} style={styles.description}>
                {`El código está desactivado (cafetería #${s.cafeteria_id}, campaña #${s.campana_id}). Sus comisiones e historial siguen disponibles.`}
              </Text>)}
              {seccion === 'historial' && <Text accessibilityRole="header" style={styles.title}>Historial de ganancias y retiros</Text>}
              {seccion === 'historial' && <RetirosAfiliado revision={revisionConsultas} retiroRevision={revisionMovimientos} seleccion={retiroSeleccionado} />}
              {seccion === 'historial' && aprobadas.map(s => <ComisionesAfiliado key={s.id} afiliacion={s} historial revision={revisionConsultas} revisionMovimientos={revisionMovimientos} />)}
            </>}
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.title}>Tu espacio de afiliaciones</Text>
            <Text style={styles.description}>Elige qué quieres consultar de tus afiliaciones.</Text>
            {perfil.estado === 'listo' && perfil.solicitudes.length === 0 && <Text accessibilityLiveRegion="polite" style={styles.description}>
              Todavía no tienes solicitudes de afiliación. Explora las oportunidades disponibles.
            </Text>}
            {perfil.solicitudes.length > 0 && <View style={styles.panel}>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel="Afiliaciones"
                accessibilityHint="Muestra u oculta tus solicitudes de afiliación"
                accessibilityState={{ expanded: afiliacionesDesplegadas }}
                onPress={() => setAfiliacionesDesplegadas(abiertas => !abiertas)}
                style={styles.seccionCabecera}>
                <Text style={styles.accesoTitulo}>Afiliaciones</Text>
                <Text accessible={false} style={styles.chevron}>{afiliacionesDesplegadas ? '⌄' : '›'}</Text>
              </TouchableOpacity>
              {afiliacionesDesplegadas && <>
                <Text accessibilityRole="header" style={styles.ordenTitulo}>Ordenar por fecha</Text>
                <View accessibilityRole="radiogroup" style={styles.ordenOpciones}>
                  {ordenesAfiliacion.map(opcion => (
                    <TouchableOpacity key={opcion.id} accessibilityRole="radio"
                      accessibilityLabel={opcion.titulo}
                      accessibilityState={{ checked: ordenAfiliaciones === opcion.id }}
                      onPress={() => setOrdenAfiliaciones(opcion.id)}
                      style={[styles.ordenOpcion, ordenAfiliaciones === opcion.id && styles.ordenOpcionActiva]}>
                      <Text style={[styles.ordenTexto, ordenAfiliaciones === opcion.id && styles.ordenTextoActivo]}>
                        {opcion.titulo}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                {solicitudesOrdenadas.map(s => <EstadoAfiliacion key={s.id} solicitud={s} confirmado={perfil.estado === 'listo'} />)}
              </>}
            </View>}
            {visibles.map(item => (
              <TouchableOpacity key={item.id} accessibilityRole="button" accessibilityLabel={item.titulo}
                accessibilityHint={`Abre la vista ${item.titulo}`} onPress={() => setSeccion(item.id)}
                style={styles.acceso}>
                <AppIcon name={item.icono} size={22} color={colors.cafeOscuro} />
                <View style={styles.accesoTexto}>
                  <Text style={styles.accesoTitulo}>{item.titulo}</Text>
                  <Text style={styles.description}>{item.descripcion}</Text>
                </View>
                <Text accessible={false} style={styles.chevron}>›</Text>
              </TouchableOpacity>
            ))}
          </>
        )}
        <Button title={actual ? 'Volver a Mis afiliaciones' : 'Volver al perfil'} onPress={volver} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.fondo },
  content: { padding: spacing.lg, gap: spacing.lg },
  title: { fontSize: typography.titulo, fontWeight: typography.pesoBold, color: colors.cafeOscuro },
  description: { fontSize: typography.cuerpo, color: colors.textoSecundario, lineHeight: 22 },
  cuenta: { fontSize: typography.cuerpoPequeno, color: colors.cafeMedio },
  acceso: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg,
    backgroundColor: colors.blanco, borderRadius: 16, borderWidth: 1, borderColor: colors.borde },
  accesoTexto: { flex: 1, gap: spacing.xs },
  accesoTitulo: { fontSize: typography.subtitulo, fontWeight: typography.pesoBold, color: colors.cafeOscuro },
  chevron: { fontSize: 26, color: colors.cafeMedio },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tab: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: 12, backgroundColor: colors.blanco, borderWidth: 1, borderColor: colors.bordeOscuro },
  tabActiva: { backgroundColor: colors.cafeOscuro, borderColor: colors.cafeOscuro },
  tabTexto: { fontSize: typography.cuerpoPequeno, fontWeight: typography.pesoBold, color: colors.cafeOscuro },
  tabTextoActivo: { color: colors.blanco },
  panel: { padding: spacing.lg, gap: spacing.lg, backgroundColor: colors.blanco,
    borderRadius: 16, borderWidth: 1, borderColor: colors.borde },
  seccionCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  ordenTitulo: { fontSize: typography.cuerpoPequeno, fontWeight: typography.pesoBold, color: colors.cafeMedio },
  ordenOpciones: { gap: spacing.sm },
  ordenOpcion: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md,
    borderRadius: 12, backgroundColor: colors.blanco, borderWidth: 1, borderColor: colors.bordeOscuro },
  ordenOpcionActiva: { backgroundColor: colors.cafeOscuro, borderColor: colors.cafeOscuro },
  ordenTexto: { fontSize: typography.cuerpoPequeno, fontWeight: typography.pesoBold, color: colors.cafeOscuro },
  ordenTextoActivo: { color: colors.blanco },
  aviso: { backgroundColor: colors.crema, padding: spacing.md, borderRadius: 12 },
  error: { color: colors.rojo, lineHeight: 22 },
});
