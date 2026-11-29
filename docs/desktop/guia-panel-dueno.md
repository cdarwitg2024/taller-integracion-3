# Recorridos del panel del dueño

El [enrutado de escritorio](../../app-desktop/src/app.jsx) monta
[AppLayout](../../app-desktop/src/layouts/AppLayout.jsx) con el menú y la
vista autorizada del dueño.

## Indicadores de ventas

Abre Dashboard con la cafetería activa. [Dashboard](../../app-desktop/src/pages/dueno/Dashboard.jsx)
delega la consulta a [crearCargadorDashboard](../../app-desktop/src/services/cargadorDashboard.js).
El cargador reutiliza los pedidos para obtener métricas y ranking mediante
[pedidosService](../../app-desktop/src/services/pedidosService.js). Su criterio
`esPedidoDeVentas` excluye cancelaciones. `VistaDashboard` distingue carga,
error con reintento y resultado de la cafetería activa.

## Catálogo y reposición

En [Productos](../../app-desktop/src/pages/dueno/Productos.jsx), crear o editar
valida stock y mínimo antes de llamar a
[productos.create o productos.update](../../app-desktop/src/services/productos.js).
Tras guardar se actualiza el listado, que conserva categoría, unidad y estado.
Dar de baja conserva la fila en Supabase con su estado inactivo.

[Solicitudes de reposición](../../app-desktop/src/pages/dueno/SolicitudesReposicion.jsx)
llama a [listarPorCafeteria](../../app-desktop/src/services/solicitudes_stock.js)
para mostrar las solicitudes de la cafetería autorizada. La vista actualiza la
fila después de confirmar su resolución. La aprobación llama a la RPC
[resolver_reposicion_stock](../../database/fixes/resolver_reposicion_atomica.sql),
que cambia el estado e incrementa el stock en la misma transacción.
