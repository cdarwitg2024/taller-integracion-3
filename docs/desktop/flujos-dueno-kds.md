# Escritorio · Flujos del dueño y del KDS

Revisado el 29 de noviembre de 2026.

## Acceso y catálogo

La pantalla única de inicio de sesión llama a `usuarios.login`. El servicio autentica con Supabase Auth, consulta el perfil y devuelve el usuario con su rol. La aplicación dirige al dueño a `/dueno/dashboard` y al empleado a `/empleado/comandas`. Para restaurar una sesión existente, recupera el perfil con `getPerfilSesion`. `loginDueno` y `loginEmpleado` quedan como referencia del flujo anterior con formularios separados. [Formulario de acceso](../../app-desktop/src/pages/auth/Login.jsx) · [Servicio de usuarios](../../app-desktop/src/services/usuarios.js) · [Rutas de escritorio](../../app-desktop/src/app.jsx)

Desde Productos, el dueño crea, edita o da de baja un producto. Los diálogos de precio y stock llaman a `updatePrecio` y `updateStock`. Al guardar, la vista actualiza el catálogo. [Pantalla de productos](../../app-desktop/src/pages/dueno/Productos.jsx) · [Servicio de productos](../../app-desktop/src/services/productos.js)

## Actualización del panel

[Dashboard](../../app-desktop/src/pages/dueno/Dashboard.jsx) entrega la cafetería activa a [crearCargadorDashboard](../../app-desktop/src/services/cargadorDashboard.js). Al cambiar de cafetería, el cargador invalida la consulta anterior. Solo la respuesta de la consulta vigente llega a `VistaDashboard`, que presenta los pedidos y los indicadores correspondientes.

## Logs de validación

Al validar un retiro, cámara e imagen se registran como **QR** y el ingreso manual como **Token**. El panel del dueño consulta los registros de sus cafeterías ordenados por fecha y refresca la lista cada diez segundos. Las filas históricas sin método aparecen como **Sin registrar**. El flujo fue verificado localmente con Auth y PostgREST. Queda pendiente una entrega real en el entorno de destino. [Flujo del KDS](../microservicios/operacion/puesta_en_marcha_flujo_pedidos.md#entrega-desde-el-kds)

## Impresión y descarga

Desde el [detalle de un pedido](../../app-desktop/src/components/DetallePedidoDialog.jsx), imprimir una comanda o boleta llama a `imprimirComanda` o `imprimirBoleta` del [servicio de impresión](../../app-desktop/src/services/impresionService.js). Ambos generan el ticket y abren la impresión con `imprimirTicketHtml`.

Al elegir **descargar boleta**, `handleDescargarBoleta` obtiene el PDF con [generarBoletaBlob](../../app-desktop/src/services/boletaPdfService.jsx). En Electron, `guardarArchivoConUbicacion` pasa los bytes al [puente guardarArchivo](../../app-desktop/electron/preload.js). El [manejador guardar-archivo](../../app-desktop/electron/main.js) abre el diálogo nativo y escribe el archivo en la ruta elegida si el usuario confirma.
