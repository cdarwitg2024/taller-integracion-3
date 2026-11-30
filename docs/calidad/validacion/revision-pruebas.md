# Revisión de pruebas para CI/CD

## V02 · Aislamiento entre cafeterías

La [matriz de V02](../../desktop/validacion/V02-CAM-237-Aislamiento-entre-cafeterias.md)
registra las lecturas propias, las lecturas ajenas y la recuperación de cada cuenta.

## C03: revisión de contrato, alcance y Auth/RLS — 17 de noviembre de 2026

En Windows con Node.js 22.23.5: ms-pedidos 157/157, escritorio 72/72, build PASS
y `git diff --check` limpio. Sensibilidad: cinco defectos de escritorio y uno
de ms-pedidos detectados. Las pruebas de S3-T5 se retiraron de C03; las de
aceptación y las dos regresiones de oferta permanecen en `campanas.test.cjs`.

`node .github/scripts/test-afiliados-auth-integration.cjs`: 12 escenarios PASS
con cuentas y JWT emitidos por GoTrue, nginx, Express, PostgREST, RPC y RLS reales
en contenedores desechables. Incluye dueño, otro dueño, empleado, estudiante,
usuario inactivo y rol inactivo, ausencia/firma inválida de JWT, escrituras
directas prohibidas y persistencia después de rechazos. No usa service_role en
ms-pedidos ni modifica el Supabase existente. El esquema de aplicación reutiliza
las definiciones V05 del fixture; no acredita el esquema completo de Cloud.

Listado del dueño: `GET .../campanas/administracion`. El GET estudiantil de C02
con `postulables=true` queda reservado a C04 y responde 501 explícito mientras
no esté implementado. El trabajo `afiliados-auth` reproduce la matriz en CI;
su ejecución remota del nuevo SHA se verifica por separado.

Ver [matriz, pasos y límites](../../microservicios/validacion/S3-T3-administracion-campanas-afiliados.md#revisión-c03-del-17-de-noviembre-de-2026).

Los registros siguientes conservan los conteos y nombres de archivo de sus
fechas; no describen el alcance final de esta revisión de C03.

## S3-T3: administración de campañas de afiliados

Corrección local del 16 de noviembre de 2026 en Windows con Node.js 22.23.5
(la línea de CI):

- `npm test --prefix Microservices/ms-pedidos -- --ci`: 3 suites y 156 pruebas aprobadas, incluidas 25 de rutas de afiliados.
- Las pruebas de Supertest comprueban alta y lectura de la misma campaña, edición con nueva versión, valores idénticos sin nueva versión, cambio solo de oferta con nueva versión, condiciones aceptadas (409), pausa y reanudación, activación sin aceptación (409), campaña finalizada (409), dueño ajeno, empleado y campaña ajena con cafetería propia en la URL (403), sesión ausente o inválida (401), cuerpo inválido (422), mensajes 22023 del trigger traducidos a 409/422 y fallo de infraestructura (503).
- `npm test --prefix app-desktop`: 40 pruebas aprobadas. Una prueba nueva verifica que el servicio de escritorio sigue seleccionando las 17 columnas de `public.campanas`, incluida `tasa_descuento_oferta`; otra comprueba que la pantalla muestra por separado descuento normal, oferta y comisión, y que `NULL` se presenta como «No especificado».
- PostgreSQL 15 desechable: `database/fixes/prueba_administrar_campanas_afiliados.sql` salió con código 0. Reproduce las definiciones V05 0018/0019 y la identidad exacta de 0021 (`u.activo AND r.activo`, `search_path = ''`): tabla `campanas`, función `dueno_campana_id`, RLS/grants, `proteger_confirmacion_campanas` y `confirmar_condiciones_campana`. Verificó que `dueno_campana_id` es una función y no una columna, el rechazo de un dueño activo con rol inactivo en alta/edición/activación/listado, la conservación de campañas previas con `tasa_descuento_oferta = NULL`, alta y lectura, versiones `1.0 → 1.1 → 1.2 → 1.3 → 1.4 → 1.5`, valores idénticos sin nueva versión, cambio de oferta con nueva versión, aceptación real con versión anterior rechazada y versión actual aceptada, rechazo de aceptación futura por la vigencia V05, inmutabilidad de nombre/descripción/tasas/oferta/fechas, extensión del trigger para oferta, pausa/reanudación, campaña finalizada y un ciclo completo de la misma campaña con inicio `+8 s`, espera acotada con límite de 30 s, aceptación real, pausa/reanudación y edición posterior rechazada.
- `.github/workflows/ci-functional.yml` incorpora el trabajo `afiliados` con PostgreSQL 15 desechable. No se ejecutó en GitHub Actions desde este entorno.
- La migración `administrar_campanas_afiliados.sql` no se aplicó en Cloud y no se desplegó en Kubernetes. La prueba SQL simula `auth.uid()` con `request.jwt.claim.sub`, pero usa los privilegios, RLS, trigger y RPC de aceptación reales. No sustituye una prueba con Supabase Auth, JWT y gateway reales. Las definiciones V05 necesarias se reproducen en el script; el esquema Cloud completo no está versionado en este repositorio.

La evidencia de solicitudes, respuestas, datos SQL y límites está en [S3-T3 · Administración de campañas de afiliados](../../microservicios/validacion/S3-T3-administracion-campanas-afiliados.md).

## S3-T4: condiciones y aceptación de campañas

Integración del 14 de noviembre de 2026 con el develop que contiene S3-T2:
35 pruebas de escritorio y cinco regresiones deliberadas detectadas, conservando
ambas tareas. Compilación aprobada; conflictos de pruebas y documentación resueltos.

Validación local del 13 de noviembre de 2026 con Node 22.16.0:

- Escritorio: 21 pruebas aprobadas, incluidas 8 nuevas de componentes montados y servicio.
- Se comprueban doble clic, consentimiento por versión, cambios de cafetería, respuestas tardías incluso en el mismo lote, reintento, actualización del badge y errores de consulta visibles.
- El servicio rechaza perfiles inválidos y respuestas que no confirman la campaña, cafetería y versión solicitadas. No envía el ID del firmante.
- La sensibilidad detecta tres regresiones en copias temporales: stock concurrente, versión aceptada y omisión del consentimiento.
- Compilación Vite aprobada; permanece la advertencia de tamaño del paquete. `git diff --check` aprobado.

La migración y sus pruebas SQL pertenecen exclusivamente a `Diego24Vas/db_CoffeeFaster`, rama
`develop`, commit `56508f9`. Allí, la migración `0019` retira la firma
antigua de confirmación y añade `obtener_campana_vigente`. Debe aplicarse coordinadamente
con esta versión de la aplicación; no se aplicó a Cloud. Las condiciones ya aceptadas
son inmutables: para otras condiciones se crea otra campaña, conservando la evidencia anterior.

Las pruebas React utilizan el ciclo de vida real con `react-test-renderer` y sustituyen
MUI y las conexiones externas. No equivalen a una prueba manual en Electron ni a una
validación de Supabase Auth. Las pruebas de PostgreSQL, sus comandos y límites se
documentan en `tests/README.md` del repositorio de base de datos.

## Validación S3-T2: concurrencia y cambio de cafetería del Dashboard

13 de noviembre de 2026, ejecución local con Node.js 22.16.0 en la rama
`S3-T2-Diego_Vasquez-Descartar_respuestas_antiguas_del_Dashboard`.

- `npm test --prefix app-desktop`: 21 pruebas aprobadas (8 existentes y 13 regresiones nuevas).
- Las regresiones comprueban carga inicial solapada con refresco silencioso, éxito y error, respuestas antiguas antes/después, reintento, cálculos pendientes, desmontaje y reactivación.
- El estado incluye la cafetería a la que pertenece. El render descarta su contenido si no corresponde a la cafetería seleccionada, antes de la limpieza de `useEffect`.
- Dos casos integran el cargador con el render real de `VistaDashboard` mediante ReactDOMServer: primero cargan y muestran datos de A, luego renderizan B o un usuario sin cafetería conservando todavía el estado de A. Verifican que no se muestren indicadores, pedidos, errores ni la última actualización de A.
- `node .github/scripts/verify-unit-sensitivity.cjs desktop`: tres defectos detectados mediante aserciones, introducidos solo en copias temporales: pérdida de protección de stock concurrente, cierre de carga condicionado a `showLoading` y eliminación de la comprobación de cafetería en el render.
- `npm run build --prefix app-desktop`: compilación aprobada. Vite advierte de un paquete mayor de 500 kB; no impide compilar.
- `git diff --check`: aprobado.

Estas pruebas sustituyen las conexiones externas y los componentes visuales hijos.
No verifican un navegador montado, Electron, Supabase Auth/RLS ni la recepción real
de eventos Realtime. La validación no modifica datos remotos ni acredita un despliegue.

## Resultado local

- Móvil: 68 pruebas, 11 suites aprobadas. La prueba de App comprueba login y navegación a registro; antes podía quedarse en carga sin detectar problemas.
- Microservicios: cafeterías 22, menús 36, pedidos/auth 156 aprobadas.
- Backend legacy: 51 pruebas en 4 suites en la auditoría original. La suite retirada tenía 15 casos. La ejecución posterior del backend aprobó las 36 pruebas restantes en 3 suites.
- Escritorio: 40 aprobadas; shared: 5 aprobadas.
- Telegram: 11 pruebas aprobadas, incluida la integración con PostgreSQL 15 real, ejecutadas dentro de un contenedor Python temporal.
- Total de la auditoría antes del retiro de esa suite: 331 pruebas Node/Jest/Python aprobadas.
- SQL: 8 escenarios de compra, 8 de cancelación y 2 concurrentes aprobados en PostgreSQL 15, la versión usada por CI. También se ejecutaron en PostgreSQL 17 local.
- Catálogo: 7 escenarios HTTP con Express, supabase-js, PostgREST y PostgreSQL 15 reales aprobados.
- Sensibilidad: 11 defectos deliberados detectados (7 JavaScript y 4 SQL), introducidos exclusivamente en copias temporales. No es un porcentaje de mutation coverage global.

## Error real encontrado y falsos escenarios corregidos

PedidosScreen usaba `ApiError` sin importarlo. Ante una cancelación rechazada, el bloque que debía interpretar el error lanzaba un ReferenceError y no llegaba al fallback RPC ni al manejo específico de 409. Se corrigió el import y se añadieron comprobaciones de llamadas, persistencia de las credenciales y ausencia de mensajes de éxito al fallar.

Tres casos configuraban errores 401/403/404 en `apiGet` aunque la pantalla no llamaba a ese método. Se reemplazaron por cancelaciones que sí ejecutan API y RPC. El caso de pérdida de conexión ahora provoca un error real en la consulta ejecutada por la pantalla. Los tests usan la clase `ApiError` del código de aplicación.

Las pruebas de escritorio ya no borran imports/exports mediante expresiones regulares: compilan el módulo con esbuild y verifican que existan sus imports y exports, manteniendo sustituciones explícitas de las dependencias externas.

Ante el reporte de que Mis pedidos permite scroll pero a veces no abre QR/token, se unificaron los modales nativos de confirmación y detalle. Se probaron cinco aperturas/cierres consecutivos y el paso de confirmación a detalle, tocando las tarjetas renderizadas. Las pruebas de componente pasan y el usuario confirmó posteriormente que la apertura funciona en Android. La causa exacta del bloqueo táctil no se aisló por separado.

El registro Android posterior mostró `PGRST303: JWT expired`. Se vinculó la renovación automática de sesión al estado de la app y se agregó un único reintento de lecturas de pedidos/perfil tras renovar un JWT vencido. Las renovaciones concurrentes se comparten. No se reintentan escrituras. Siete pruebas nuevas verifican renovación, fallo de renovación, límite de reintentos, errores de red, concurrencia, ciclo de primer/segundo plano y recuperación del QR. Esto confirma el manejo de la sesión en pruebas; la comprobación manual posterior en Android fue aprobada por el usuario, según el registro siguiente.

## Prueba manual aprobada: pedidos en Android

- Fecha: 10 de noviembre de 2026.
- Entorno: app-mobile en Android; modelo, versión de Android e identificador de compilación no registrados.
- Ejecutor y evidencia: Camilo, por confirmación explícita en esta conversación: «funciona, demos por validado la prueba manual».
- Flujo validado: acceder a Mis pedidos, abrir y cerrar el detalle y visualizar el QR y el token de contingencia.
- Resultado actualizado: APROBADO. Después de un reporte intermedio de posible recurrencia, se preguntó expresamente si la apertura del detalle y del QR/token funciona de forma estable, sin salir de Pedidos y volver a entrar. El usuario respondió «sip funciona bien». Se cierra el caso manual con esa confirmación; scroll y pestañas no eran el problema reportado.
- Segunda cuenta: APROBADA la comprobación visual de aislamiento. El usuario confirmó que la cuenta 2 muestra únicamente sus propios pedidos y no los de la cuenta anterior, que tenía aproximadamente 12. También confirmó crear y visualizar correctamente un pedido con la cuenta 2. Esta comprobación de interfaz no equivale a probar acceso directo por API o RLS.
- Alcance: aprobadas manualmente la creación y visualización en la segunda cuenta, el aislamiento visual entre cuentas y la apertura estable del detalle con QR/token en Android. La validación corresponde a estos flujos. No se ha demostrado por separado una expiración y renovación forzada del JWT; ese caso tiene cobertura automatizada.

## Qué comprueban y qué falta

Las pruebas unitarias usan entradas controladas y sustituyen dependencias externas. Eso permite verificar errores, permisos, cálculos y decisiones de la aplicación, pero no demuestra que una consulta funcione contra el esquema desplegado. Se conservan porque aportan cobertura; no deben describirse como end-to-end.

El workflow `CI Functional` ejecuta las funciones SQL versionadas de pago y cancelación contra PostgreSQL 15 desechable. Comprueba persistencia de stock y saldo, rollback, rechazo por falta de saldo/stock, pertenencia, estados y operaciones concurrentes. Las comparaciones usan `IS DISTINCT FROM` para que un resultado NULL inesperado también falle. El runner espera a ambos procesos antes de eliminar la base, incluso si uno falla.

El esquema de esa prueba es mínimo y las funciones de identidad devuelven un usuario controlado: no verifica Supabase Auth ni RLS. Tampoco demuestra compatibilidad con un esquema remoto que haya cambiado fuera del repositorio.

La integración Telegram ejecuta el repositorio real contra PostgreSQL, crea un esquema único, inserta registros controlados y verifica resultados exactos y exclusión de productos ajenos, inactivos y eliminados. Cierra las conexiones y elimina únicamente ese esquema. Reemplaza la prueba que eliminaba registros del usuario 1 y asumía que existía un dueño llamado Carlos. En CI, faltar la conexión de pruebas provoca fallo, no un skip.

La integración de catálogo comprueba listas, ordenamiento, filtros, registros inactivos/eliminados, precios autoritativos, actualizaciones SQL visibles desde HTTP y rechazo 503 tras revocar permisos reales. Crea y elimina su propia red y contenedores; no usa respuestas prefabricadas ni modifica el entorno activo del usuario. El JWT se firma para el PostgREST aislado: no sustituye una prueba de Supabase Auth.

Todavía no existe una prueba end-to-end que recorra móvil/escritorio, gateway, microservicios y Supabase Auth/RLS real. Las pruebas de servicios de escritorio usan un transporte en memoria; las regresiones S3-T2 añaden render con ReactDOMServer, pero no validan la interfaz Electron. La entrega de mensajes por Telegram queda fuera de estas pruebas. Para cerrar esas brechas hace falta un entorno Supabase local reproducible con esquema, políticas y usuarios de prueba versionados.

## Ejecución

- Móvil y backend: `npm test -- --ci --runInBand` desde cada carpeta.
- Cada microservicio: `npm test -- --ci` desde su carpeta; shared requiere sus dependencias resueltas como indica `ci-microservices.yml`.
- Escritorio: `npm test` desde `app-desktop`.
- Catálogo real: `node .github/scripts/test-catalog-integration.cjs` desde la raíz, con Docker activo y dependencias de ms-menus/ms-cafeterias/shared instaladas. Usa PostgreSQL 15 y PostgREST en contenedores desechables.
- Sensibilidad JavaScript: `node .github/scripts/verify-unit-sensitivity.cjs` o agregar `mobile`, `desktop`, `backend`, `ms-cafeterias`, `ms-menus` o `ms-pedidos` para verificar una suite. Requiere sus dependencias instaladas. Un fallo de compilación o infraestructura no cuenta como defecto detectado.
- Sensibilidad SQL: `node .github/scripts/verify-test-sensitivity.cjs` con el mismo contenedor PostgreSQL de las pruebas SQL. Exige que falle la aserción funcional esperada, no simplemente cualquier comando.
- SQL: crear un contenedor PostgreSQL 15 de pruebas con usuario postgres y rol `authenticated`, definir `TEST_POSTGRES_CONTAINER` con su nombre y ejecutar `node app-mobile/tabla_mobile/tests/run-procesar-pago.cjs`. Crea y elimina una BD `cf_panel_test_*`; no ejecutar contra producción.
- Telegram: instalar `requirements.txt`, `pytest` y `pytest-asyncio`; ejecutar `python -m pytest` desde `BotTelegramCoffeFaster`. Para integración, definir `TEST_DATABASE_URL` apuntando a localhost y una BD cuyo nombre empiece por `cf_bot_test_`. El workflow prepara esa base automáticamente.

`CD Docker` requiere también `CI Functional` antes de publicar. Este cambio no publica imágenes ni despliega en Kubernetes. El archivo `.github/scripts/validate-release.cjs` ya tenía cambios antes de esta revisión y no fue modificado por ella.

## Integración de develop con S3-T3 — 16 de noviembre de 2026

Se integró `origin/develop` (`26b3484`) en la rama de administración de campañas.
El conflicto de `app-desktop/tests/campanas.test.cjs` se resolvió conservando las
18 pruebas de E03 en ese archivo y las 13 pruebas de condiciones, convenios e
historial de S3-T3 en `app-desktop/tests/convenios.test.cjs`, sin duplicarlas.

Validación local en Windows: 75/75 pruebas aprobadas tanto con Node.js 24.13.0
como con Node.js 22.23.5, usando `node --test app-desktop/tests/*.test.cjs`.
Build aprobado con Node.js 24.13.0 y la advertencia de chunks mayores a 500 kB.
`git diff --check` limpio. No se aplicó SQL ni se desplegó.

Corrección posterior del paso de sensibilidad de CI Desktop: las mutaciones de
versión confirmada y consentimiento ahora ejecutan `tests/convenios.test.cjs`,
donde quedaron sus regresiones tras la separación de suites. Se normalizan CRLF
a LF en las copias temporales para reproducir también en Windows las mutaciones
de varias líneas. Con Node.js 22.23.5 en Windows,
`node .github/scripts/verify-unit-sensitivity.cjs desktop` finalizó con código 0:
detectó los cinco defectos deliberados (stock concurrente, versión confirmada,
consentimiento, cierre de carga y contexto del Dashboard). No se retiraron ni
debilitaron las comprobaciones. `git diff --check` limpio.

## Verificación de escritorio en develop — 29 de noviembre de 2026

En la rama actual, las regresiones de versión y consentimiento están en
[`campanas.test.cjs`](../../../app-desktop/tests/campanas.test.cjs).
El verificador de escritorio prepara cada copia en `app-desktop/.cache` para
resolver las dependencias instaladas sin crear enlaces de directorio. Cada
resultado identifica el archivo modificado y la suite ejecutada.

En Windows con Node.js 24.13.0 pasaron 171 pruebas y el verificador detectó
los cinco defectos deliberados. La regresión del reloj KDS pasó en UTC y
America/Santiago. La compilación de Vite pasó con la advertencia de chunks
mayores a 500 kB. Queda pendiente la ejecución del workflow en GitHub con Node.js 22.

## Auditoría de entregas QR y token — 29 de noviembre de 2026

En Windows con Node.js 24.13.0 pasaron 172 pruebas de escritorio y 167 de
ms-pedidos. La prueba del panel comprobó el orden por `validado_en` y la
presentación de QR, Token y registros históricos sin método.

C09 pasó en PostgreSQL 17 desechable con datos ficticios. Comprobó que una
entrega y su log se guardan juntos, que un fallo de auditoría revierte el cambio
de estado y de comisión, que un intento repetido conserva un solo éxito, y que
la lectura queda limitada al dueño de la cafetería. La verificación en el
entorno desplegado queda pendiente. [Flujo de pedidos y ajuste SQL](../../microservicios/operacion/puesta_en_marcha_flujo_pedidos.md)

La [regresión HTTP](../../../Microservices/ms-pedidos/scripts/regresion-entrega-qr.cjs)
pasó sus diez escenarios contra el Supabase local desechable
`coffeefaster_c15_v12`, con Auth y PostgREST reales y un proceso local de
`ms-pedidos`. Después de validar un QR y un token, la consulta del panel
devolvió ambos métodos para el dueño asignado. El dueño de otra cafetería
y el empleado recibieron listas vacías. La prueba eliminó sus pedidos y
cuentas ficticias al terminar.
