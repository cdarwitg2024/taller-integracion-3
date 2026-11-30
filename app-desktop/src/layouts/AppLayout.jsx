/**
 * A16 | Aportes de Ariel Díaz contrastados con develop aae7605.
 * Ajustes parciales de layout S2; no atribuye las funcionalidades de cada página hija.
 * AppLayout: estructura inicial del KDS y panel con cabecera, menú y contenido sin duplicar la navegación.
 * Continúa: components/sidebar.jsx::Sidebar y children provenientes de app.jsx::AuthenticatedLayout; termina en la composición visual.
 * Evidencia: 8e898fd, 841375d. Inventario: docs/calidad/validacion/A16-Aportes-Ariel-Diaz.md.
 */
// D16 · Recorrido vigente
// AppLayout reúne Sidebar y el contenido de la ruta del dueño. El enrutado de app.jsx entrega la página que debe renderizar.

import { Box } from '@mui/material';
import Sidebar from '../components/sidebar';
import { kdsColors } from '../theme/theme';

/**
 * Layout base del escritorio: sidebar fijo a la izquierda + área de contenido.
 *
 * El shell mide exactamente 100vh y `<main>` es el único contenedor con scroll.
 * Así las pantallas del KDS reparten el alto disponible con `height: 100%` en
 * lugar de restar píxeles a mano (antes se usaba `calc(100vh - 128px)`, que se
 * rompía al cambiar el padding o la altura del header).
 *
 * `headerElement` (opcional) se renderiza encima de `children`: lo usa
 * `app.jsx` para mostrar la cabecera de las pantallas del panel de dueño.
 */
function AppLayout({ currentPage, onNavigate, onLogout, menuItems, subtitle, currentUser, children, headerElement }) {
  return (
    <Box
      sx={{
        display: 'flex',
        height: '100vh',
        width: '100%',
        maxWidth: '100vw',
        overflow: 'hidden',
        backgroundColor: kdsColors.canvas,
      }}
    >
      <Sidebar
        currentPage={currentPage}
        onNavigate={onNavigate}
        onLogout={onLogout}
        menuItems={menuItems}
        subtitle={subtitle}
        currentUser={currentUser}
      />

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          minWidth: 0,
          height: '100vh',
          overflowY: 'auto',
          p: { xs: 2.5, md: 4 },
          backgroundColor: kdsColors.canvas,
          boxSizing: 'border-box',
        }}
      >
        {headerElement && (
          <Box sx={{ mb: 3 }}>{headerElement}</Box>
        )}
        {children}
      </Box>
    </Box>
  );
}

export default AppLayout;
