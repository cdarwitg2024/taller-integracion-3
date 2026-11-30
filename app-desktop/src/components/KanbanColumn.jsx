/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Layout S2; la carga, autorización y transición se ejecutan fuera de esta columna.
 * KanbanColumn: organiza el estado, contador, apariencia y tarjetas de una columna del KDS.
 * Continúa: pages/empleado/Comandas.jsx entrega las comandas; components/PedidoCard.jsx::PedidoCard recibe los controles de cada pedido.
 * Evidencia: 8e898fd. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
import { Box, Chip, Typography } from '@mui/material';
import { kdsColors } from '../theme/theme';

function KanbanColumn({ titulo, count, backgroundColor, headerColor = kdsColors.header, children }) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor,
        borderRadius: 3,
        border: `1px solid ${kdsColors.border}`,
        minWidth: 0,
        minHeight: 0,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          px: 2.5,
          py: 1.5,
          flexShrink: 0,
        }}
      >
        <Typography
          variant="h4"
          fontWeight={800}
          noWrap
          sx={{
            color: headerColor,
            fontSize: { xs: '1.5rem', sm: '1.7rem', md: '1.85rem' },
            letterSpacing: '-0.3px',
          }}
        >
          {titulo}
        </Typography>
        <Chip
          label={count}
          size="medium"
          sx={{ minWidth: 48, minHeight: 48, fontSize: '1.2rem', fontWeight: 900 }}
        />
      </Box>

      <Box sx={{ px: 2, pb: 2, overflowY: 'auto', flexGrow: 1, minHeight: 0 }}>
        {children}
      </Box>
    </Box>
  );
}

export default KanbanColumn;
