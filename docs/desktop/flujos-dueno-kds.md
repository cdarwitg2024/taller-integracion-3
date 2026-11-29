# Escritorio · Flujos del dueño y del KDS

## Acceso y catálogo

[usuarios.js](../../app-desktop/src/services/usuarios.js) separa el ingreso del dueño y del empleado en `loginDueno` y `loginEmpleado`. [app.jsx](../../app-desktop/src/app.jsx) restaura el perfil y protege la navegación según el rol. Desde [Productos](../../app-desktop/src/pages/dueno/Productos.jsx), el dueño crea, edita o da de baja un producto. Los diálogos de precio y stock llaman a `updatePrecio` y `updateStock` del [servicio de productos](../../app-desktop/src/services/productos.js). Al guardar, la vista actualiza el catálogo.

## Actualización del panel

[Dashboard](../../app-desktop/src/pages/dueno/Dashboard.jsx) entrega la cafetería activa a [crearCargadorDashboard](../../app-desktop/src/services/cargadorDashboard.js). Al cambiar de cafetería, el cargador invalida la consulta anterior. Solo la respuesta de la consulta vigente llega a `VistaDashboard`, que presenta los pedidos y los indicadores correspondientes.

## Impresión y descarga

Desde el [detalle de un pedido](../../app-desktop/src/components/DetallePedidoDialog.jsx), imprimir una comanda o boleta llama a `imprimirComanda` o `imprimirBoleta` del [servicio de impresión](../../app-desktop/src/services/impresionService.js). Ambos generan el ticket y abren la impresión con `imprimirTicketHtml`.

Al elegir **descargar boleta**, `handleDescargarBoleta` obtiene el PDF con [generarBoletaBlob](../../app-desktop/src/services/boletaPdfService.jsx). En Electron, `guardarArchivoConUbicacion` pasa los bytes al [puente guardarArchivo](../../app-desktop/electron/preload.js). El [manejador guardar-archivo](../../app-desktop/electron/main.js) abre el diálogo nativo y escribe el archivo en la ruta elegida si el usuario confirma.
