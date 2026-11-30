<!-- CAM-306: documenta los aportes vigentes y un flujo verificable de extremo a extremo. -->
# CAM-306 · Documentar funciones y flujos implementados

Revisado el 29 de noviembre de 2026 contra `develop` y los encabezados `CAM-306` del código actual.

## Alcance

Se revisaron los commits de `ecaranza2024 <ecaranza2024@alu.uct.cl>` y se contrastaron con el código vigente mediante `git blame` y lectura de las llamadas. Solo se documentan las funciones, componentes y procesos que siguen presentes; los encabezados distinguen los aportes vigentes de Elias de las funciones absorbidas de otros autores.

Cada archivo con lógica propia lleva en sus primeras líneas un bloque `CAM-306` con las funciones vigentes, qué hace cada una y el archivo, endpoint o procedimiento al que continúa el flujo. Este documento reúne los puntos de entrada para que otro integrante pueda seguirlos sin reconstruir el historial.

## Puntos de entrada y archivos principales

| Componente | Puntos de entrada | Archivos principales | Destino del flujo |
| --- | --- | --- | --- |
| Móvil | `App.tsx:AppContent`, `MenuScreen.js`, `CartScreen.js` | `src/utils/revalidacionCarrito.ts`, `src/utils/resultadoPago.ts`, `src/utils/productos.js`, `src/hooks/useDisponibilidadProductos.js`, `src/utils/franjas.js` | `POST /api/pedidos` → `ms-pedidos` → RPC `procesar_pago`; el resultado vuelve a `Alert` en `App.tsx` |
| Escritorio / KDS | `app.jsx`, `pages/empleado/Comandas.jsx`, `pages/dueno/Dashboard.jsx` | `services/kdsRealtime.js`, `services/pedidosService.js`, `services/vozKdsService.js`, `services/vozNumeros.js`, `components/EscanearQrDialog.jsx`, `components/KdsTopBar.jsx` | Supabase Realtime, `services/backendApi.js:validarQr`, `supabase/functions/voz-pedido/index.ts` |
| Escritorio | `/dueno/afiliados/campanas/*`, `/dueno/afiliados`, `/dueno/logs`, `/empleado/stock` | `pages/dueno/Campanas.jsx`, `pages/dueno/Afiliados.jsx`, `pages/dueno/LogsValidacion.jsx`, `pages/empleado/Stock.jsx`, `services/campanasAfiliados.js`, `services/resumenComisiones.js`, `services/cargadorDashboard.js` | Gateway `/api/afiliados/...`, Supabase `movimientos_comision`, `logs_validacion_qr`, `solicitudes_stock` |
| Backend legacy | `/auth/register`, `/auth/login`, `/auth/me` | `backend-node/src/modules/auth/auth.controller.js`, `auth.middleware.js`, `auth.routes.js`, `utils/usuariosMock.js`, `utils/pedidosMock.js` | `auth/usuarios.service.js` y respuesta HTTP; los mocks solo sirven a pruebas |
| SQL y Edge Function | tablas `logs_validacion_qr` y `anuncios_pedido`, función `voz-pedido` | `database/fixes/crear_logs_validacion_qr.sql`, `database/fixes/crear_anuncios_pedido.sql`, `supabase/functions/voz-pedido/index.ts`, `numeros.ts` | Auditoría QR/token, idempotencia de voz y audio para el KDS |
| CI de afiliados | `.github/scripts/test-afiliados-auth-integration.cjs` | contenedores desechables de PostgreSQL, Auth, PostgREST y gateway | Servicios reales de escritorio con JWT; C03/E06/E07 por defecto, `--c05` añade C05/E08 y `--a06` los incluye y añade A06 |

## Flujo que otro integrante puede seguir

Compra, KDS y retiro con QR:

1. El catálogo se mantiene con `useDisponibilidadProductos` sobre `public.productos`; `MenuScreen` recarga con `fetchProducts({ silent: true })` cuando llega un cambio. `aplicarCambioProducto` solo se usa en `productos.test.js`, sin llamador productivo.
2. `CartScreen` muestra `franjaRetiroActual` y exige la franja antes de habilitar el pago. `AppContent` bloquea un segundo toque, consulta `consultarIntentoPendiente` de `src/services/intentoCompra`, pide confirmación si hay recotización y llama a `verificarDisponibilidadCheckout`.
3. `crearPedidoDesdeCarrito` envía `POST /api/pedidos` al gateway; `ms-pedidos` consulta precios a `ms-menus` y ejecuta la RPC `procesar_pago`.
4. `clasificarResultadoPago` o `clasificarPagoCotizado` decide con `pedido.ok`, `pedido_id` y montos completos. Ante resultado incierto, rechazo o saldo insuficiente el carrito se conserva y se muestra un `Alert`; solo el pago confirmado lo vacía.
5. El INSERT en `public.pedidos` llega por Realtime a `kdsRealtime.suscribir`, que filtra por cafetería y entrega la comanda a `Comandas`. Al llegar una comanda nueva, y no al pasar a `listo`, `Comandas` llama a `vozKdsService.anunciar` si la voz está activada; el servicio envía el JWT a `supabase/functions/voz-pedido/index.ts`, que valida la sesión, compone la frase con `codigoEnPalabras`, registra `anuncios_pedido` y devuelve el audio. Si ElevenLabs falla, el cliente usa Web Speech.
6. `Comandas` mueve `pendiente → en_preparacion → listo` con `pedidosService.updateEstado`, que lanza error ante `entregado` para impedir la escritura directa desde el cliente. La entrega válida pasa por `EscanearQrDialog` y `backendApi.validarQr`; `ms-pedidos` la persiste, escribe `logs_validacion_qr` y `LogsValidacion` consulta esa auditoría.

Flujo secundario de afiliados: `app.jsx` → `Campanas.jsx` o `Afiliados.jsx` → `campanasAfiliados.js` → `backendApi.request` → gateway `/api/afiliados/cafeterias/:id/campanas...` → `ms-afiliados`. El resumen del dueño se calcula en `resumenComisiones.js` desde `movimientos_comision` con `pedidos!inner` y se presenta en `ResumenComisiones.jsx`.

## Comandos reproducibles

```bash
git diff --check
npm test --prefix app-mobile -- --ci --runInBand
(cd app-mobile && npx tsc --noEmit)
npm test --prefix app-desktop
npm run build --prefix app-desktop
npm test --prefix backend-node -- --ci --runInBand
npm test --prefix Microservices/ms-pedidos -- --ci
npm test --prefix Microservices/ms-afiliados -- --ci
npm test --prefix Microservices/shared
node .github/scripts/test-afiliados-auth-integration.cjs
```

Los escenarios C05/E08 se habilitan con `--c05` (o con `--a06`, que además activa A06) y los ejecuta CI en `ci-functional.yml:183`; C05/E08 y A06 necesitan migraciones de `Diego24Vas/db_CoffeeFaster` que no están en este repositorio. La ejecución local registrada cubre solo el modo por defecto (C03/E06/E07).

Los números de versión de Node y el resultado concreto de cada comprobación se registran en la sección siguiente. Las pruebas de integración de afiliados usan contenedores desechables; no necesitan `.env` ni Supabase Cloud.

## Resultado

Ejecutado el 29 de noviembre de 2026 en Linux, con Node 22.16.0 (`nvm use 22`) y Docker 29.9.1 para la integración de afiliados.

| Comprobación | Resultado |
| --- | --- |
| `git diff --check` | PASS, sin errores de whitespace |
| Móvil: `npm ci`, `npx tsc --noEmit`, `npm test -- --ci --runInBand` | PASS; 37 suites y 382 pruebas aprobadas, 2 suites y 2 pruebas omitidas |
| Escritorio: `npm test`, `npm run build` | PASS; 167/167 pruebas y build de producción con código de salida 0. Vite solo advierte que el bundle principal supera 500 kB |
| Backend legacy: `npm test -- --ci --runInBand` | PASS; 36/36 pruebas. Los `console.error` son rutas de fallback con Supabase simulado, no fallos |
| `ms-pedidos` + `shared`: instalación desde lockfile, Tests y resolución de `shared` como en CI | PASS; 165/165 y 5/5 |
| `ms-afiliados` + `shared`: misma resolución que CI | PASS; 66/66 y 5/5 |
| `.github/scripts/test-afiliados-auth-integration.cjs` (modo por defecto) | PASS; 14 escenarios C03/E06/E07 con Auth, JWT, gateway, PostgREST y RLS reales en contenedores desechables |

Tras las correcciones finales de atribución, flujos, índice, diagrama, banderas y nombre de la RPC se repitieron `git diff --check`, `node --check` del script de integración, móvil (`tsc` y 382 pruebas), escritorio (167 pruebas y build) y backend (36 pruebas); todos volvieron a pasar. El último reajuste era solo de encabezados y documentación, así que se volvió a ejecutar móvil y quedó en 382/384 con 2 omitidas.

Con Node 24.18.0 y un `node_modules` móvil incompleto, `tsc` falló porque faltaba `expo-crypto`. No era un efecto de los encabezados: se reinstaló con `npm ci` bajo Node 22.16.0 y la comprobación pasó. El enlace temporal `Microservices/shared/node_modules` que exige CI se eliminó después de las pruebas; no queda en el árbol de trabajo.

## Límites de la evidencia

- No se publicó el pago, no se usó Supabase Cloud ni se aplicaron migraciones en el entorno definitivo.
- No se ejecutó Maestro ni se probó cámara, impresora o reproducción audible real en un dispositivo.
- No se desplegó ni verificó en Kubernetes; los cuatro Deployments y sus rollouts quedan fuera de esta evidencia.
- El SQL de V08, V09, V11 y demás migraciones entregadas en `Diego24Vas/db_CoffeeFaster` no está en este repositorio; no se copia ni se reaplica aquí.
- Los encabezados documentan aportes vigentes, no una auditoría nueva de todos los autores ni una prueba end-to-end real móvil → gateway → Supabase Auth/RLS. Ese límite ya está declarado en [la revisión de pruebas](revision-pruebas.md).
