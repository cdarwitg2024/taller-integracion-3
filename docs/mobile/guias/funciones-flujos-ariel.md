# Funciones y flujos móviles documentados por Ariel Díaz

## Alcance y base

A16, revisión del 29 de noviembre de 2026 sobre `develop` `aae7605`.
El [inventario de autoría](../../calidad/validacion/A16-Aportes-Ariel-Diaz.md)
relaciona commits de los tres sprints con funciones que siguen presentes.
Las cabeceras A16 describen aportes concretos; no convierten un archivo compartido
en una implementación exclusiva del autor.

La base incluye el PR #129: el gateway enruta afiliaciones a `backend-node` y
el formulario permite traspasar comisiones a Wallet. La migración del servidor,
el destino Wallet y los límites nuevos de campaña son aportes de otro integrante;
Ariel implementó el acceso y los flujos móviles originales A01–A15. Esta guía sigue
las llamadas actuales conservando esa delimitación. Para ejecutar la aplicación,
usar la [guía móvil](react-native.md).

## Acceso y recuperación de cuenta

1. [App.tsx](../../../app-mobile/App.tsx) monta `AppContent`, que observa la sesión
   de Supabase y elige acceso, registro o navegación autenticada. La integración
   inicial de sesión/navegación es de S1; los deep links, la confirmación de correo
   y las ampliaciones posteriores de otros integrantes se conservan.
2. [LoginScreen.tsx](../../../app-mobile/src/screens/LoginScreen.tsx), función
   `handleLogin`, valida los campos y llama a `supabase.auth.signInWithPassword`.
   El resultado de sesión vuelve al observador de `AppContent`; no se asigna un
   rol desde el formulario. `handleLogout` confirma y solicita `signOut`.
3. [RegisterScreen.tsx](../../../app-mobile/src/screens/RegisterScreen.tsx),
   `validateInputs` y `handleRegister`, valida correo institucional y contraseña
   y llama a `signUp`. La creación de filas de usuario/Wallet y el envío efectivo
   del correo pertenecen al servidor y su configuración, no a estos componentes.
4. [ForgotPasswordScreen.tsx](../../../app-mobile/src/screens/ForgotPasswordScreen.tsx)
   usa `handleSend` para pedir el correo y `handleVerifyCode` para verificar el OTP.
   `getRedirectBase`, `limpiarCodigo`, `handleReenviar` y `handleUsarOtroCorreo`
   completan el recorrido. Con sesión de recuperación,
   [ResetPasswordScreen.tsx](../../../app-mobile/src/screens/ResetPasswordScreen.tsx)
   ejecuta `handleSave` → `supabase.auth.updateUser({ password })`.
5. Resultado: acceso con sesión válida o cambio de contraseña confirmado; los
   errores se presentan en el formulario. La contraseña no se escribe en archivos.

El cliente común es [lib/supabase.ts](../../../app-mobile/src/lib/supabase.ts):
`createClient` utiliza las variables públicas de Expo y AsyncStorage para la sesión.
Los cambios de correo/PKCE actuales no se atribuyen a la implementación inicial de
Ariel. El código Kotlin inicial de agosto fue sustituido; no es el punto de entrada
de la aplicación Expo actual.

## Catálogo y selección de productos

1. `AppContent` abre [CafeteriaListScreen.tsx](../../../app-mobile/src/screens/CafeteriaListScreen.tsx).
   `fetchCafeterias` llama a `services/backendClient.ts::apiGet` con
   `GET /api/cafeterias`; `mensajeDeError` distingue fallos y `renderCafeteriaCard`
   muestra cada resultado. `onSelectCafeteria` llega a `AppContent::handleSelectCafeteria`.
2. [MenuScreen.js](../../../app-mobile/src/screens/MenuScreen.js), `fetchProducts`,
   lee `productos` por cafetería y combina la cotización de promociones actual.
   `mapProduct` adapta el registro; `groupByCategory` y los valores derivados
   `categories`, `productosFiltrados` y `productosOrdenados` resuelven categorías,
   búsqueda y orden. `renderBody` diferencia carga, vacío, error y menú.
3. [useDisponibilidadProductos.js](../../../app-mobile/src/hooks/useDisponibilidadProductos.js)
   suscribe `postgres_changes` filtrado por cafetería. `MenuScreen` consume
   `cambios`; la limpieza retira el canal y evita actualizaciones tras desmontar.
4. [CategoryFilter.js](../../../app-mobile/src/components/CategoryFilter.js)
   llama a `onSelect` → `setCategoriaActiva`. `ProductCard::handleAdd` y
   [ProductDetail.js](../../../app-mobile/src/components/ProductDetail.js)
   entregan el producto a `MenuScreen::handleAdd` → `AppContent::addToCart`.
5. Resultado: producto elegido en el carrito de la cafetería correspondiente.
   El carrito no descuenta stock ni confirma dinero al añadir un producto.

El checkout actual continúa en `AppContent::handleCheckout` y
`services/crearPedidoDesdeCarrito.ts::crearPedidoDesdeCarrito`. Las cotizaciones,
las claves de compra y su recuperación D03–D08 son aportes de otros integrantes.
La cabecera de `CartScreen.js` limita el aporte S1 de Ariel al retorno y al nombre
de la cafetería; la de `CartContext.js` solo atribuye la estructura inicial del proveedor.

## Perfil e historial de pedidos

[PerfilScreen.js](../../../app-mobile/src/screens/PerfilScreen.js) conserva el
perfil inicial de S1: `formatearRol`, `formatFecha`, `getIconoActividad`,
`abrirModalEdicion` y el formulario de `guardarEdicion`. La persistencia y la
validación actuales tienen cambios posteriores de otros autores.
`cargarPerfil` coordina las lecturas actuales; `cargarActividad` prioriza movimientos
de Wallet y pedidos y puede recurrir a `logs_auditoria`. Esa evolución no se
confunde con el historial inicial T13. Ver el [alcance SQL histórico](../../base-datos/guias/aportes-ariel-auditoria-perfil.md).

En [PedidosScreen.js](../../../app-mobile/src/screens/PedidosScreen.js), los
aportes T14 conservados son `normalizarEstado`, `esActivo` y partes de `mapPedido`
y del render de activos/inactivos. Entregados/cancelados pasan al historial con
boleta y sin credenciales utilizables. Cancelación, conciliación de Wallet y
detalle QR posteriores son compartidos. `MovimientoItem.tsx` solo conserva el
aporte inicial de la distinción `esNuevo`; no se atribuye toda la lógica de Wallet.

## Solicitud y aprobación de afiliación

1. Sesión de estudiante → Perfil → **Mis afiliaciones**.
   `PerfilScreen` monta [MisAfiliacionesScreen.js](../../../app-mobile/src/screens/MisAfiliacionesScreen.js)
   con `key={authUserId}`. `AppContent` remonta el perfil por `user.id` en el cambio
   de cuenta; renovar el token de la misma cuenta no equivale a cambiar de usuario.
2. `MisAfiliacionesScreen::recargar` llama a
   [afiliaciones.ts](../../../app-mobile/src/services/afiliaciones.ts)::`consultarAfiliaciones`
   → `GET /api/afiliados/mi-perfil`. La consulta completa sus páginas y valida
   el contrato. `volver` regresa al inicio interno o al perfil; también se usa
   para Atrás de Android. `Header` expone el nombre accesible del regreso.
3. **Oportunidades** monta `OportunidadesScreen`. `seleccionar` cambia cafetería
   sin publicar una respuesta del alcance anterior.
   [campanasAfiliados.ts](../../../app-mobile/src/services/campanasAfiliados.ts)
   llama a `listarCafeteriasAfiliados` → `GET /api/cafeterias` y a
   `listarCampanasActivas` → `GET /api/afiliados/cafeterias/:id/campanas` (C04).
   `filtrarCampanasActivas` mantiene inicio inclusivo y fin exclusivo. Un efecto
   programa el próximo vencimiento y cubre el vencimiento entre render y efecto.
4. `CondicionesCampana` → `ejemploCampanaCarrito` muestra un ejemplo con tasas
   reales de C04 y diferencia descuento del comprador de comisión del afiliado.
   El ejemplo no confirma importes de una compra ni sustituye C07.
5. `SolicitarAfiliacion::enviar` valida plan/enlace → `solicitarAfiliacion` →
   `POST /api/afiliados/cafeterias/:cafeteriaId/campanas/:campanaId/solicitudes`.
   Evita doble envío, conserva el formulario y permite recuperar el GET posterior
   si el POST ya había sido confirmado. `alSolicitar` integra la respuesta y refresca.
6. `EstadoAfiliacion` muestra pendiente/rechazada sin código propio habilitado.
   La aprobación del dueño corresponde a C05/E10; al refrescar, el servidor devuelve
   el código y habilita la sección financiera. Desactivar el código conserva los
   movimientos previos pero retira copiar/compartir.
7. `AccionesCodigoAfiliado::ejecutar` utiliza el código de esa campaña con
   `Clipboard.setStringAsync` o `Share.share`. El resultado termina en el aviso
   local; una acción tardía de otro alcance se descarta.

## Saldo, traspaso a Wallet y comprobante

1. **Ganancias** o **Historial** monta `SaldoAfiliado`.
   [saldoAfiliado.ts](../../../app-mobile/src/services/saldoAfiliado.ts)::`consultarSaldoAfiliado`
   → `leerConRenovacion` → `supabase.rpc('consultar_saldo_afiliado')` (V12).
   El saldo es global de la cuenta: pendiente, disponible neto y retirado, separado
   de Wallet. `ComisionesAfiliado` muestra movimientos de cada afiliación; su
   `resumirComisiones` no sustituye al saldo neto V12.
2. `SolicitudRetiroSimulado::revisar` → `validarMontoRetiroSimulado`: entero positivo
   hasta el disponible confirmado. Revisar no escribe ni descuenta dinero.
3. `enviar` solicita ahora el destino Wallet (tercer argumento `true`, añadido en #129)
   → [confirmarRetiroSimulado.ts](../../../app-mobile/src/services/confirmarRetiroSimulado.ts)::`confirmarRetiroSimulado`.
   `enOrden` serializa por cuenta y `leer` recupera el intento existente.
   Si es nuevo, `guardar` persiste en AsyncStorage el monto, la clave de
   idempotencia y el destino del intento **antes** del POST; todavía no hay
   comprobante. Si falla esa persistencia, no se envía la solicitud.
4. `apiPost` → `POST /api/afiliados/retiros` (C15), con `destino: 'wallet'`.
   El gateway continúa en
   [afiliados.routes.js](../../../backend-node/src/modules/afiliados/afiliados.routes.js)
   → RPC `traspasar_comisiones_a_wallet`, definida en
   [traspasar_comisiones_a_wallet.sql](../../../database/fixes/traspasar_comisiones_a_wallet.sql).
   La transacción registra el retiro y el abono a Wallet; su implementación pertenece
   a otro integrante. El intento persistido incluye el destino; solicitudes antiguas
   sin `aWallet` conservan `registrar_retiro_simulado` (V14) para recuperar el resultado original.
   Si se pierde la respuesta, `consultarIntentoRetiro` recupera el intento pendiente,
   sin comprobante, y se reenvían su monto, clave y destino originales para obtener
   el resultado del servidor. Tras recibir la respuesta, `esComprobante` valida
   sus datos y se comprueba el destino Wallet cuando corresponde; solo entonces
   `guardar` persiste el comprobante junto al intento. Si ya está guardado,
   `confirmarRetiroSimulado` lo devuelve sin otro POST. La garantía de un solo
   débito es del servidor.
5. `onConfirmado` vuelve a `SaldoAfiliado`: descarta el saldo anterior, consulta V12
   y avanza la revisión de movimientos en `MisAfiliacionesScreen`.
   `onVerHistorial` abre el historial y fija la referencia.
6. `RetirosAfiliado` → `consultarRetirosAfiliado` → tabla `retiros_afiliado`, con
   RLS y paginación exacta. Muestra importe/fecha/estado y permite buscar referencia.
   `prepararOtroRetiro` no permite sustituir una solicitud pendiente, salvo el
   descarte explícito de un conflicto confirmado incorporado en #129.
7. Resultado: el comprobante y el historial conservan referencia/importe sin otro
   POST al reabrir. El saldo del comprobante es la instantánea **al confirmar**;
   el saldo actual solo proviene de V12. Ante fallo temporal al reabrir, el modo
   `soloComprobante` recupera el recibo sin ofrecer un formulario sin saldo vigente.

`recargar` inicia las revisiones financieras aunque solicitudes termine en 503.
Saldo/comisiones/retiros conservan la última lectura válida con aviso ante un error
transitorio y retiran los datos rechazados en 401/403. Las cancelaciones de efectos,
las claves por cuenta y el remontaje del perfil evitan que una respuesta de la
sesión anterior publique datos ajenos. No hay resta local adicional del retiro.

## Comprobación por otro integrante

Desde la raíz con Node.js 22 y dependencias instaladas:

```powershell
npm test --prefix app-mobile -- --ci --runInBand
node app-mobile/node_modules/typescript/bin/tsc --noEmit --project app-mobile/tsconfig.json
```

Para revisar casos concretos: `PerfilAfiliaciones.test.js` (entrada/regreso),
`OportunidadesScreen.test.js` (alcance/vencimiento), `AfiliacionMovil.test.js`
(solicitud/estados), `ConfirmarRetiroSimulado.test.js` (reintento),
`ComprobanteRetiro.test.js` (reapertura), `ConsistenciaSaldoComprobante.test.js`
(entrega controlada/refresco) y `__tests__/CambioCuentaAfiliaciones.test.js` (aislamiento).
Las pruebas normales usan respuestas controladas; no acreditan un APK o Cloud.
El [recorrido de integración](../../calidad/validacion/A16-Aportes-Ariel-Diaz.md#validación-automatizada-y-límites)
distingue escenarios opt-in con contenedores y lectura del código servidor.
