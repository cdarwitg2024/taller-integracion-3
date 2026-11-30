// CAM-306 · Aportes de Elias Caranza (ecaranza2024) vigentes en este archivo.
// - `LogsValidacion`: consulta `logs_validacion_qr`, colorea el resultado por tipo, recarga y muestra errores de acceso.
// Flujo: `app.jsx` → `/dueno/logs` → `LogsValidacion` → `services/logs_validacion_qr.js:getAll` → Supabase `logs_validacion_qr` → tabla en este archivo.

// LogsValidacion carga los registros mediante ../../services/logs_validacion_qr.js (getAll) y presenta
// su resultado en la pantalla.
import { useState, useEffect } from 'react';

import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  Alert,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';

import logsValidacionQr from '../../services/logs_validacion_qr';
import { parsearFecha } from '../../utils/dateUtils';

const metodoLabel = { qr: 'QR', token: 'Token' };
const formatoFecha = new Intl.DateTimeFormat('es-CL', {
  timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short',
});

const resultadoColor = {
  entregado: '#2E7D32',
  aprobado: '#2E7D32',
  rechazado: '#E65100',
  error: '#C62828',
};

function LogsValidacion() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [recarga, setRecarga] = useState(0);

  useEffect(() => {
    let activa = true;
    let siguiente;
    async function cargarLogs() {
      try {
        const datos = await logsValidacionQr.getAll();
        if (!activa) return;
        setLogs(datos);
        setError(null);
      } catch (err) {
        if (!activa) return;
        console.error('Error cargando logs de validación:', err);
        setError('No se pudieron cargar los registros de validación.');
      } finally {
        if (activa) {
          setLoading(false);
          siguiente = setTimeout(cargarLogs, 10000);
        }
      }
    }
    cargarLogs();
    return () => {
      activa = false;
      clearTimeout(siguiente);
    };
  }, [recarga]);

  return (
    <Box>
      <Stack direction="row" justifyContent="flex-end" sx={{ mb: 1 }}>
        <Tooltip title="Actualizar registros">
          <IconButton aria-label="Actualizar registros" onClick={() => setRecarga(n => n + 1)}>
            <RefreshIcon />
          </IconButton>
        </Tooltip>
      </Stack>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : error && logs.length === 0 ? null : logs.length === 0 ? (
        <Paper elevation={3} sx={{ borderRadius: 3, p: 4, textAlign: 'center', color: '#8C7A6F' }}>
          <Typography fontWeight={700}>Aún no hay validaciones registradas.</Typography>
          <Typography variant="body2" sx={{ mt: 0.5 }}>
            Los registros aparecerán aquí cuando se valide un QR o Token de entrega.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper} elevation={3} sx={{ borderRadius: 3 }}>
          <Table>
            <TableHead>
              <TableRow sx={{ backgroundColor: '#F2ECE7' }}>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Fecha</TableCell>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Pedido</TableCell>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Método</TableCell>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Usuario / Empleado</TableCell>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Resultado</TableCell>
                <TableCell sx={{ fontWeight: 800, color: '#4A3B32' }}>Detalle / Motivo</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.map((log) => {
                const userObj = Array.isArray(log.usuarios) ? log.usuarios[0] : log.usuarios;
                const nombreCompleto = userObj
                  ? `${userObj.nombre || ''} ${userObj.apellido || ''}`.trim() || userObj.nombre
                  : null;
                const usuario = nombreCompleto || (log.usuario_id ? `Usuario #${log.usuario_id}` : '—');
                const fecha = parsearFecha(log.validado_en);
                const fechaStr = fecha ? formatoFecha.format(fecha) : '—';
                const resultadoStr = String(log.resultado || '—').toLowerCase();
                const esExito = resultadoStr === 'entregado' || resultadoStr === 'aprobado';
                const detalleStr = log.detalle || (esExito ? 'Entrega validada' : '—');

                return (
                  <TableRow key={log.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {fechaStr}
                    </TableCell>
                    <TableCell>{log.pedido_id == null ? '—' : `#${log.pedido_id}`}</TableCell>
                    <TableCell>{metodoLabel[log.metodo] ?? 'Sin registrar'}</TableCell>
                    <TableCell>{usuario}</TableCell>
                    <TableCell>
                      <Chip
                        label={resultadoStr.toUpperCase()}
                        size="small"
                        sx={{
                          backgroundColor: esExito ? '#E8F5E9' : '#FDEBEA',
                          color: resultadoColor[resultadoStr] || (esExito ? '#2E7D32' : '#C62828'),
                          fontWeight: 800,
                        }}
                      />
                    </TableCell>
                    <TableCell>{detalleStr}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}

export default LogsValidacion;
