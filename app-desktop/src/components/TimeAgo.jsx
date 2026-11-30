/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Cambios parciales S2 en formato/presentación; no se atribuye el parseo posterior completo de fechas.
 * formatTimeAgo: formato inicial de tiempo transcurrido, ampliado posteriormente por otro integrante; TimeAgo mantiene el texto mediante un intervalo que se libera al desmontar.
 * Continúa: components/PedidoCard.jsx::PedidoCard consume TimeAgo; el contador termina en el Typography local y no altera pedidos.
 * Evidencia: f3aa692. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// TimeAgo toma el instante inicial con parseInicio y muestra el tiempo transcurrido calculado por
// formatTimeAgo.
import { useEffect, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { parsearFecha } from '../utils/dateUtils';
import { COLORS } from '../design/tokens';

function parseInicio(pedido) {
  const fecha = parsearFecha(pedido.creado_en);
  if (fecha) return fecha.getTime();

  const partes = typeof pedido.hora === 'string'
    ? pedido.hora.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
    : null;
  if (!partes) return null;

  let hora = Number(partes[1]);
  const minutos = Number(partes[2]);
  const ampm = (partes[3] || '').toUpperCase();
  if (minutos > 59 || (ampm ? hora < 1 || hora > 12 : hora > 23)) return null;
  if (ampm === 'PM' && hora < 12) hora += 12;
  if (ampm === 'AM' && hora === 12) hora = 0;

  const candidata = new Date();
  candidata.setHours(hora, minutos, 0, 0);
  return candidata.getTime() <= Date.now() ? candidata.getTime() : null;
}

// Duración desde que entró el pedido, con unidades explícitas para el KDS.
function formatTimeAgo(inicio, ahora) {
  const segundos = Math.max(0, Math.floor((ahora - inicio) / 1000));
  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const resto = segundos % 60;

  if (horas > 0) return `${horas} h ${minutos} min`;
  if (minutos > 0) return `${minutos} min ${resto} s`;
  return `${resto} s`;
}

function TimeAgo({ pedido, sx }) {
  const inicio = useMemo(
    () => parseInicio(pedido),
    [pedido.creado_en, pedido.hora],
  );
  const [ahora, setAhora] = useState(Date.now);

  useEffect(() => {
    if (inicio === null) return;
    setAhora(Date.now());
    const interval = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [inicio]);

  return (
    <Typography
      fontWeight={800}
      sx={{
        color: COLORS.textPrimary,
        whiteSpace: 'nowrap',
        fontVariantNumeric: 'tabular-nums',
        ...sx,
      }}
    >
      ⏱️ {inicio === null ? 'Sin fecha' : formatTimeAgo(inicio, ahora)}
    </Typography>
  );
}

export default TimeAgo;
