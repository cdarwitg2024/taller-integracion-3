# Backend de CoffeeFast

Revisado el 11 de noviembre de 2026. Actualizado el 28 de noviembre de 2026 por
la migración de las rutas de afiliados.

Las apps acceden a `/api/afiliados` por el gateway de Compose y Kubernetes.
El destino versionado es `backend-node:3000`. Las RPC de Supabase reciben
el JWT de la sesión y conservan el alcance definido por RLS.

## Rutas de afiliados migradas

| Método | Ruta pública | Destino |
|---|---|---|
| GET | `/api/afiliados/mi-perfil` | `backend-node` |
| GET / POST / PATCH | `/api/afiliados/cafeterias/:cafeteriaId/campanas` | `backend-node` |
| GET | `/api/afiliados/cafeterias/:cafeteriaId/campanas/administracion` | `backend-node` |
| GET / POST | `/api/afiliados/cafeterias/:cafeteriaId/campanas/:campanaId/solicitudes` | `backend-node` |
| PATCH | `/api/afiliados/cafeterias/:cafeteriaId/campanas/:campanaId/solicitudes/:solicitudId` | `backend-node` |
| GET | `/api/afiliados/saldo` | `backend-node` |
| POST | `/api/afiliados/retiros` | `backend-node` |
| POST | `/api/afiliados/cotizaciones` | `backend-node` (requiere `HABILITAR_CONFIRMACION_AFILIADA=true`) |

`POST /retiros` conserva el retiro simulado y agrega el traspaso a Wallet con
`destino: "wallet"`. Ambos usan el JWT del estudiante, la misma clave de
idempotencia y las RPC de Supabase. Un reintento devuelve el comprobante
original y no genera un segundo abono.

## Middleware y variables

- `src/modules/afiliados/sesion.middleware.js` valida el Bearer con
  `auth.getUser(token)`, por lo que un token revocado se rechaza.
- `src/lib/supabaseSesion.js` crea el cliente con el JWT de cada request. Las
  RPC resuelven `auth.uid()` y las políticas RLS conservan el alcance por
  usuario o cafetería.
- Variables necesarias: `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` (o
  `SUPABASE_ANON_KEY`). El puerto HTTP es `PORT` (3000 en Compose).
- El flujo de Wallet requiere las migraciones V12, V13 y V14, más
  [traspasar_comisiones_a_wallet.sql](../../../database/fixes/traspasar_comisiones_a_wallet.sql).
  [exponer_fecha_solicitudes_afiliacion.sql](../../../database/fixes/exponer_fecha_solicitudes_afiliacion.sql)
  agrega `creado_en` para el orden por fecha; sin ella el perfil responde igual
  y la app usa el orden por ID.

## Pruebas

```powershell
npm test --prefix backend-node -- --ci --runInBand
node .github/scripts/test-afiliados-auth-integration.cjs --a06
```

La segunda prueba levanta PostgreSQL, Supabase Auth, PostgREST y el gateway en
contenedores desechables. Comprueba saldo, retiro simulado, `mi-perfil` con
`creado_en`, traspaso a Wallet, idempotencia, un solo abono y el aviso móvil de
confirmación. No aplica SQL en Cloud ni publica imágenes.

## Despliegue y recuperación

`backend-node` es el único destino versionado de afiliados. Para revertir una
versión, recupera el digest estable de `backend-node` y verifica las rutas
públicas en el gateway. Consulta el [procedimiento de Kubernetes](../../kubernetes/operacion/DESPLIEGUE.md).

## Registro de validación de la migración de afiliaciones

**28 de noviembre de 2026.** Se retiraron del repositorio el servicio, el
Dockerfile y los manifiestos anteriores. Las pruebas de campañas y cotización
se trasladaron a `backend-node`. Compose, el escenario C07 y el gateway de
Kubernetes conservan la ruta pública `/api/afiliados`. El flujo de publicación
ahora valida y registra el digest de `backend-node`. La confirmación de pedidos
sigue en `ms-pedidos`, que ejecuta la RPC de pago en Supabase.

| Comprobación | Resultado observado |
|---|---|
| Compose y gateway local en Windows | `backend-node` quedó saludable. Se recreó el gateway y se retiró el contenedor anterior, que tenía cero volúmenes. Las rutas de perfil, saldo y retiro devolvieron HTTP 401 al llamarlas sin sesión. |
| Suite de `backend-node` con Node.js 22.23.5 | 107 pruebas aprobadas en 6 suites. |
| Escenario C07 con Docker desechable | El gateway cotizó y confirmó compras. Reintentar recuperó los mismos pedidos y los rechazos conservaron el saldo. |
| Integración `--a06` con PostgreSQL, Auth y PostgREST desechables | Pasaron los escenarios de solicitudes y perfil, saldo y retiro, y la prueba de abono único a Wallet con reintento. |
| Kubernetes, comprobación local | YAML válido, contenido del ConfigMap igual al archivo Nginx y `nginx -t` aprobado en un contenedor sin red. |

Para reproducir las comprobaciones de Compose desde la raíz:

```powershell
docker compose -f Microservices/docker-compose.yml config --services
docker compose -f Microservices/docker-compose.yml ps backend-node gateway
curl.exe -i http://127.0.0.1:8080/api/afiliados/mi-perfil
curl.exe -i http://127.0.0.1:8080/api/afiliados/saldo
curl.exe -i -X POST http://127.0.0.1:8080/api/afiliados/retiros
```

El HTTP 401 comprueba el enrutamiento y la exigencia de sesión. La validación
autenticada del traspaso corresponde al entorno desechable. Para el clúster
queda pendiente publicar el digest, ejecutar el primer corte autorizado,
verificar la ruta con una sesión de prueba y retirar los recursos anteriores.
La operación local se hizo sin aplicar SQL en Cloud ni desplegar en Kubernetes.

## Código retirado por sustitución

- `src/modules/catalogo/`: cafeterías y productos duplicados. Los recursos
  vigentes son `GET /api/cafeterias` en ms-cafeterias y `GET /api/menus` en
  ms-menus; Mobile también lee productos directamente en Supabase.
- `src/utils/cafeteriasMock.js` y `productosMock.js`: solo dependía de ellos ese
  catálogo legacy.
- `src/modules/pagos/`: el endpoint `/api/pagos` solo devolvía `ok:false`,
  «wallet no implementada aún». El pago actual entra por `POST /api/pedidos` en
  ms-pedidos y llama a la RPC `procesar_pago` con la sesión del comprador.

Esas rutas ya no se montan en `src/app.js`; este servidor devuelve 404 para
ellas. No se agregan redirecciones automáticas entre contratos distintos. El
archivo histórico `tests/cafeterias.http` describe endpoints retirados y no debe
usarse como prueba del catálogo actual.

## Código que todavía se conserva

| Módulo | Motivo |
|---|---|
| auth | Autenticación de las rutas protegidas del servidor legacy |
| pedidos y clients/inventario.client.js | Conservan la integración legacy de inventario |
| qr | Endpoints legacy de imágenes y tokens; la app actual dibuja el QR persistido de Supabase |
| afiliados | Destino de `/api/afiliados` en ambos gateways |

Las pruebas de este servidor utilizan un transporte Supabase de prueba. CI
Functional ejecuta la suite y comprueba que detecte un estado inicial de pedido
incorrecto introducido en una copia temporal. La activación Cloud del SQL de
compra y cancelación de Mobile está registrada en
[promociones y configuración](../../base-datos/promociones-configuracion-dueno.md).

Ver [arquitectura actual](../../estado-actual.md) y
[entorno de microservicios](../../microservicios/operacion/README.md).
