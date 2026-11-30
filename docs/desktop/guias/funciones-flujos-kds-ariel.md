# Funciones y flujos del KDS documentados por Ariel Díaz

## Base y atribución

A16, 29 de noviembre de 2026, `develop` `aae7605`. Esta guía contrasta los aportes
del Sprint 2 con su implementación actual. El [inventario A16](../../calidad/validacion/A16-Aportes-Ariel-Diaz.md)
identifica commits y alcance por archivo. Otros integrantes ampliaron autenticación,
generaciones por cafetería, snapshots, validación QR, impresión, campañas y voz.
No se atribuyen esas ampliaciones a las cabeceras de Ariel.

## Acceso según rol

1. Abrir `/` en escritorio. [app.jsx](../../../app-desktop/src/app.jsx) restaura
   la sesión con `App::syncSession`; si falta, muestra
   [Login.jsx](../../../app-desktop/src/pages/auth/Login.jsx).
2. `Login::handleSubmit` llama a `services/usuarios.js::login`, que autentica en
   Supabase y resuelve perfil/rol. `formatAuthError` presenta el fallo sin sustituir
   un rechazo por un éxito. El servicio actual de usuarios es compartido y fue
   reorganizado después del aporte inicial de autenticación.
3. `App::handleLogin`, `rolNormalizado` y `destinoPorRol` deciden la ruta:
   empleado → `/empleado/comandas`; dueño → `/dueno/dashboard`.
4. `ProtectedRoute` vuelve a comprobar el rol al abrir una ruta profunda. El rechazo
   termina en `AccesoNoAutorizado`. Sin asociación válida no se inventa cafetería 1.
5. Resultado: sesión y panel del rol correcto; el usuario no elige su autorización
   mediante un selector visual. `AppLayout` y `Sidebar` componen la navegación.

El aporte S2 de `getPerfilSesion` que incorporaba `cafeteria_id` se conservó como
responsabilidad, pero el servicio actual resuelve la asociación con otras consultas.
No se atribuye a Ariel la totalidad actual de `services/usuarios.js` por ese cambio.

## Comandas desde la lectura hasta el resultado

1. `/empleado/comandas` monta [Comandas.jsx](../../../app-desktop/src/pages/empleado/Comandas.jsx).
   `fetchPedidos` invoca `pedidosService.getAll` con la cafetería autorizada. Ese
   callback fue ampliado posteriormente; la contribución S2 sigue en el alcance,
   las presentaciones de carga/error y el manejo de la transición.
2. [pedidosService.js](../../../app-desktop/src/services/pedidosService.js)::`getAll`
   lee `pedidos` con detalles/productos desde Supabase y filtra por cafetería.
   `normalizarPedido` conserva datos reales de retiro para las tarjetas.
3. `aInstanteRetiro` y `comparadorPrioridad`, utilizados por `ordenarPedidos`,
   priorizan inicio de `franja_retiro`, `hora_retiro` o estimación de creación +15
   minutos. La estimación se etiqueta como tal; no crea una franja persistida.
4. [kdsRealtime.js](../../../app-desktop/src/services/kdsRealtime.js)::`suscribir`
   filtra el canal por cafetería. `onComanda`/`onActualizar` vuelven a Comandas;
   el respaldo de lectura y el manejo actual de snapshots son compartidos.
   `cerrar` y las limpiezas liberan el canal.
5. `KdsTopBar` entrega la búsqueda a `pedidosFiltrados`, que compara código/ID
   sin otra consulta. `KanbanColumn` agrupa y `PedidoCard` presenta los pedidos.
6. `PedidoCard` recibe `procesando` y `onCambiarEstado`. Al pulsar, se ejecuta
   `Comandas::handleCambiarEstado`, que bloquea ese pedido mientras espera.
7. `pedidosService.updateEstado` →
   [backendApi.js](../../../app-desktop/src/services/backendApi.js)::`cambiarEstadoPedido`
   → `request/getAccessToken` → `PATCH /api/pedidos/:id/estado`.
   El JWT sale de `services/supabase.js::supabase.auth.getSession`.
8. En el servidor, `Microservices/ms-pedidos/src/modules/pedidos/pedidos.service.js`
   valida empleado, cafetería y transición. Este servidor es un destino de otro
   componente, no una implementación de Ariel en A16.
9. Resultado correcto: se refleja la respuesta y se libera el bloqueo. Resultado
   rechazado: se muestra el error y se recupera/recarga conforme al código actual.
   No se hace un UPDATE alternativo a Supabase para eludir el rechazo del backend.

El camino de entrega utiliza las credenciales persistidas y
`backendApi.validarQr` → `POST /api/pedidos/validar-qr`. El aporte S2 de Ariel es
incorporar la sesión al transporte y respetar los rechazos. La autorización y la
RPC `confirmar_entrega_pedido` del servidor, incluida la comisión transaccional,
son aportes posteriores de otros integrantes.

## Presentación de tiempos y retiro

[dateUtils.js](../../../app-desktop/src/utils/dateUtils.js)::`franjaRetiroPedido`,
`origenRetiroPedido` y `minutosHastaRetiro` sustentan los rótulos y el indicador de
retiro próximo en `PedidoCard` y `DetallePedidoDialog`. El indicador se actualiza
por efecto y libera su intervalo al salir. `TimeAgo::formatTimeAgo` formatea el
tiempo transcurrido y `TimeAgo` lo renueva cada segundo.

En `DetallePedidoDialog` solo se atribuyen el rótulo/icono de retiro a los cambios
S2-T6, no impresión o descarga. En `KpiCards`/`RecentOrdersTable`, el aporte es el
helper `px` y su aplicación a márgenes/rellenos MUI, no los cálculos de indicadores.
`BaseBadge`, `AppLayout`, `KanbanColumn`, `Sidebar` y los tokens de `theme.js`
conservan cambios parciales del diseño inicial.

El PR #129 ya está integrado: añade períodos Hoy/Comandas pasadas y cambia el
formato del tiempo a unidades explícitas. Son ampliaciones de otro integrante.
Las cabeceras de A16 acotan los aportes iniciales de Ariel al formato/presentación
y los recorridos de comanda señalados; no atribuyen esas ampliaciones recientes.

## Verificación reproducible

Desde la raíz con Node.js 22 y las dependencias de escritorio instaladas mediante
`npm ci --legacy-peer-deps` en `app-desktop`:

```powershell
npm test --prefix app-desktop
npm run build --prefix app-desktop
```

Las suites de panel, KDS y cambio de cafetería verifican navegación y respuestas
controladas. Los registros S2-T15/S2-T17/S2-T18 son evidencia histórica y no una
certificación del despliegue actual. Para operar el entorno seguir la
[puesta en marcha](../../microservicios/operacion/puesta_en_marcha_flujo_pedidos.md).
