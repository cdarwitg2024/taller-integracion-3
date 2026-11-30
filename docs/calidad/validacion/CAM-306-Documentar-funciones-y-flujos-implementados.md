<!-- CAM-306: documenta los aportes vigentes y un flujo verificable de extremo a extremo. -->
# CAM-306 · Documentar funciones y flujos implementados

Revisado el 30 de noviembre de 2026 contra `develop cbe5f22`, ya con los trabajos A16/D16/V16 fusionados y los conflictos de encabezados resueltos.

## Alcance

Se revisaron los commits de `ecaranza2024 <ecaranza2024@alu.uct.cl>` y se contrastaron con el código vigente mediante `git blame` y lectura de las llamadas. Solo se documentan las funciones, componentes y procesos que siguen presentes; los encabezados distinguen los aportes vigentes de Elias de las funciones absorbidas de otros autores.

Los bloques `CAM-306` conviven con los encabezados `A16/D16/V16` que `develop` ya incorporó: cuando existían, se conservó el bloque ajeno y se añadió el de esta tarea, sin duplicar ni atribuir mal las funciones. Este documento reúne los puntos de entrada para que otro integrante pueda seguirlos sin reconstruir el historial.

## Puntos de entrada y archivos principales

| Componente | Puntos de entrada | Archivos principales | Destino del flujo |
| --- | --- | --- | --- |
| Móvil | `App.tsx:AppContent`, `MenuScreen.js`, `CartScreen.js` | `src/utils/revalidacionCarrito.ts`, `src/utils/resultadoPago.ts`, `src/utils/productos.js`, `src/hooks/useDisponibilidadProductos.js`, `src/utils/franjas.js` | `POST /api/pedidos` → `ms-pedidos` → RPC `procesar_pago`; el resultado vuelve a `Alert` en `App.tsx` |
| Escritorio / KDS | `app.jsx`, `pages/empleado/Comandas.jsx`, `pages/dueno/Dashboard.jsx` | `services/kdsRealtime.js`, `services/pedidosService.js`, `services/vozKdsService.js`, `services/vozNumeros.js`, `components/EscanearQrDialog.jsx`, `components/KdsTopBar.jsx` | Supabase Realtime, `services/backendApi.js:validarQr`, `supabase/functions/voz-pedido/index.ts` |
| Escritorio | `/dueno/afiliados/campanas/*`, `/dueno/afiliados`, `/dueno/logs`, `/empleado/stock` | `pages/dueno/Campanas.jsx`, `pages/dueno/Afiliados.jsx`, `pages/dueno/LogsValidacion.jsx`, `pages/empleado/Stock.jsx`, `services/campanasAfiliados.js`, `services/resumenComisiones.js`, `services/cargadorDashboard.js` | Gateway `/api/afiliados/...` → `backend-node`; Supabase `movimientos_comision`, `logs_validacion_qr` vía `services/logs_validacion_qr.js`, `solicitudes_stock` |
| Backend legacy | `/auth/register`, `/auth/login`, `/auth/me` | `backend-node/src/modules/auth/auth.controller.js`, `auth.middleware.js`, `auth.routes.js`, `utils/usuariosMock.js`, `utils/pedidosMock.js` | `auth/usuarios.service.js` y respuesta HTTP; los mocks son respaldo en memoria ante fallos de Supabase y también se usan en pruebas |
| SQL y Edge Function | tablas `logs_validacion_qr` y `anuncios_pedido`, RPC `confirmar_entrega_pedido_auditada`, función `voz-pedido` | `database/fixes/crear_logs_validacion_qr.sql`, `database/fixes/auditar_entrega_qr.sql`, `database/fixes/crear_anuncios_pedido.sql`, `supabase/functions/voz-pedido/index.ts`, `numeros.ts` | Auditoría QR/token y rechazos, idempotencia de voz y audio para el KDS |
| CI de afiliados | `.github/scripts/test-afiliados-auth-integration.cjs` | contenedores desechables de PostgreSQL, Auth, PostgREST y gateway | Servicios reales de escritorio con JWT; C03/E06/E07 por defecto; `--c05` y `--a06` ejecutan C05/E08, y `--a06` añade A06; `--c10` ejecuta solo C10 y `--c13` solo C13 |

## Flujo que otro integrante puede seguir

Compra, KDS y retiro con QR:

1. El catálogo se mantiene con `useDisponibilidadProductos` sobre `public.productos`; `MenuScreen` recarga con `fetchProducts({ silent: true })` cuando llega un cambio. `aplicarCambioProducto` solo se usa en `productos.test.js`, sin llamador productivo.
2. `CartScreen` calcula `franjasDelHorario`/`franjasRetiroDisponibles` desde `src/services/horarioRetiro.js:consultarHorarioRetiro` y revalida la franja en `handleCheckout` antes de habilitar el pago. `AppContent` bloquea un segundo toque, consulta `consultarIntentoPendiente` de `src/services/intentoCompra`, pide confirmación si hay recotización y llama a `verificarDisponibilidadCheckout`.
3. `crearPedidoDesdeCarrito` envía `POST /api/pedidos` al gateway; `ms-pedidos` consulta precios a `ms-menus` y ejecuta la RPC `procesar_pago`.
4. `clasificarResultadoPago` o `clasificarPagoCotizado` decide con `pedido.ok`, `pedido_id` y montos completos. Ante resultado incierto, rechazo o saldo insuficiente el carrito se conserva y se muestra un `Alert`; solo el pago confirmado lo vacía.
5. El INSERT en `public.pedidos` llega por Realtime a `kdsRealtime.suscribir`, que filtra por cafetería y entrega la comanda a `Comandas`. Al llegar una comanda nueva, y no al pasar a `listo`, `Comandas` llama a `vozKdsService.anunciar` si la voz está activada; el servicio envía el JWT a `supabase/functions/voz-pedido/index.ts`, que valida la sesión, compone la frase con `codigoEnPalabras`, registra `anuncios_pedido` y devuelve el audio. Si ElevenLabs falla, el cliente usa Web Speech.
6. `Comandas` mueve `pendiente → en_preparacion → listo` con `pedidosService.updateEstado`, que lanza error ante `entregado` para impedir la escritura directa desde el cliente. La entrega válida pasa por `EscanearQrDialog` y `backendApi.validarQr`; `ms-pedidos` la persiste con la RPC `confirmar_entrega_pedido_auditada`, los rechazos se registran con `registrarRechazoEntrega` y `LogsValidacion` lee la auditoría vía `services/logs_validacion_qr.js:getAll`.

Flujo secundario de afiliados: `app.jsx` → `Campanas.jsx` o `Afiliados.jsx` → `campanasAfiliados.js` → `backendApi.request` → gateway `/api/afiliados/cafeterias/:id/campanas...` → `backend-node`. El resumen del dueño se calcula en `resumenComisiones.js` desde `movimientos_comision` con `pedidos!inner` y se presenta en `components/dashboard/ResumenComisiones.jsx`.

## Comandos reproducibles

```bash
git diff --check
npm test --prefix app-mobile -- --ci --runInBand
(cd app-mobile && npx tsc --noEmit)
npm test --prefix app-desktop
npm run build --prefix app-desktop
npm test --prefix backend-node -- --ci --runInBand
npm test --prefix Microservices/ms-pedidos -- --ci
npm test --prefix Microservices/shared
node .github/scripts/test-afiliados-auth-integration.cjs
```

Para `shared`, crear antes el enlace que usa CI: `ln -s ../ms-pedidos/node_modules Microservices/shared/node_modules`, y borrarlo al terminar. La ruta de migraciones se exporta en `ci-functional.yml:188` mediante `COFFEEFAST_DB_MIGRATIONS`; los refs fijados en `:86` (`d074ed5`) y `:156` (`80bbc91`) pertenecen a `Diego24Vas/db_CoffeeFaster`, no a este repositorio. Los escenarios C05/A06/C10/C13 dependen de ese SQL externo.

Los escenarios C05/E08 se ejecutan con `--c05` o `--a06`, y `--a06` añade A06. `--c10` ejecuta solo C10 y `--c13` solo C13; cada bandera termina tras su escenario. CI los ejecuta en `ci-functional.yml:191`, `:197` y `:203`; el modo por defecto queda en `:147`. La ejecución local registrada cubre solo el modo por defecto (C03/E06/E07).

Los números de versión de Node y el resultado concreto de cada comprobación se registran en la sección siguiente. Las pruebas de integración de afiliados usan contenedores desechables; no necesitan `.env` ni Supabase Cloud.

## Resultado

Ejecutado el 30 de noviembre de 2026 sobre el árbol resultante de la fusión con `develop cbe5f22`, en Linux, con Node 22.16.0 (`nvm use 22`) y Docker 29.9.1 para la integración de afiliados.

| Comprobación | Resultado |
| --- | --- |
| `git diff --check` y `node --check` del script de integración | PASS, sin errores de whitespace ni sintaxis |
| Móvil: `npx tsc --noEmit`, `npm test -- --ci --runInBand` | PASS; 43 suites y 446 pruebas aprobadas, 4 suites y 4 pruebas omitidas (450 en total) |
| Escritorio: `npm test`, `npm run build` | PASS; 172/172 pruebas y build de producción con código de salida 0. Vite solo advierte que el bundle principal supera 500 kB |
| Backend legacy: `npm test -- --ci --runInBand` | PASS; 108/108 pruebas en 6 suites. Los `console.error` son rutas de fallback con Supabase simulado, no fallos |
| `ms-pedidos` + `shared`: resolución de `shared` como en CI | PASS; 167/167 y 5/5 |
| `.github/scripts/test-afiliados-auth-integration.cjs` (modo por defecto) | PASS; 14 escenarios C03/E06/E07 con Auth, JWT, gateway, PostgREST y RLS reales en contenedores desechables |

`Microservices/ms-afiliados` ya no existe en `develop`: sus rutas las atiende `backend-node`, por lo que ese comando se retiró de la guía. Tras resolver los conflictos de encabezados y ajustar la documentación se repitieron todas las comprobaciones de la tabla; los cambios posteriores fueron solo de encabezados y texto.

Con Node 24.18.0 y un `node_modules` móvil incompleto, `tsc` falló porque faltaba `expo-crypto`. No era un efecto de los encabezados: se reinstaló con `npm ci` bajo Node 22.16.0 y la comprobación pasó. El enlace temporal `Microservices/shared/node_modules` que exige CI se eliminó después de las pruebas; no queda en el árbol de trabajo.

## Límites de la evidencia

- No se publicó el pago, no se usó Supabase Cloud ni se aplicaron migraciones en el entorno definitivo.
- No se ejecutaron `--a06`, `--c10` ni `--c13`: dependen del SQL externo indicado arriba y de su disponibilidad local.
- No se ejecutó Maestro ni se probó cámara, impresora o reproducción audible real en un dispositivo.
- No se desplegó ni verificó en Kubernetes; los Deployments y sus rollouts quedan fuera de esta evidencia. En el clúster consultado la ruta activa de afiliados aún apuntaba a `ms-afiliados:3006`, según `docs/kubernetes/estado-actual.md`.
- El SQL de V08, V09, V11 y demás migraciones entregadas en `Diego24Vas/db_CoffeeFaster` no está en este repositorio; no se copia ni se reaplica aquí.
- Los encabezados documentan aportes vigentes, no una auditoría nueva de todos los autores ni una prueba end-to-end real móvil → gateway → Supabase Auth/RLS. Ese límite ya está declarado en [la revisión de pruebas](revision-pruebas.md).
