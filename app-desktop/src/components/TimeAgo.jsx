import { useEffect, useMemo, useState } from 'react';
import { Typography } from '@mui/material';
import { parsearFecha } from '../utils/dateUtils';
import { COLORS } from '../design/tokens';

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
  const inicio = useMemo(() => parsearFecha(pedido.creado_en)?.getTime() ?? null, [pedido.creado_en]);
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
