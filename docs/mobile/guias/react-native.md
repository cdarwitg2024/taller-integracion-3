# Guía de la app móvil

Revisada el 11 de noviembre de 2026. CoffeeFast usa Expo 52 y React Native 0.76.9. CI ejecuta Node.js 22 y usa el CLI de Expo instalado en el proyecto.

El carrito consulta la apertura y el cierre de la cafetería del pedido por el
gateway. Ofrece franjas de hasta 15 minutos dentro de ese horario, en la hora
de Santiago. Mientras haya disponibilidad, muestra deshabilitadas las franjas
que ya comenzaron. Cuando se agotan las franjas, oculta el selector. Envía el horario
elegido al confirmar el pedido. Si la cafetería no tiene un horario válido, el dueño
puede configurarlo en la app de escritorio.

## Configurar el entorno

Desde la raíz del repositorio, ejecuta estos comandos en PowerShell. Si ya tienes `app-mobile/.env`, conserva el archivo y revisa sus valores.

```powershell
Set-Location app-mobile
npm ci
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
```

| Variable | Valor |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | URL del proyecto Supabase que usa el gateway |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Clave pública del mismo proyecto |
| `EXPO_PUBLIC_API_URL` | URL del gateway. En Android emulado, `http://10.0.2.2:8080` para Compose en el PC. En un teléfono físico, usa la IP local del PC y el puerto del gateway |

Revisa los valores del ejemplo antes de arrancar. La URL de Supabase corresponde al proyecto de datos y la URL de la API corresponde al gateway. Si usas Cloud, conserva la URL de ese proyecto al cambiar la dirección del gateway. Usa claves públicas en la app móvil.

## Ejecutar en Android

Abre el emulador desde Android Studio y ejecuta `npm run android` desde `app-mobile`. Para iniciar Expo y elegir el cliente, usa `npm start`. Después de cambiar el archivo de entorno, reinicia Expo con `npx expo start -c`.

Para iniciar el gateway y comprobar su conexión, sigue la [guía del flujo de pedidos](../../microservicios/operacion/puesta_en_marcha_flujo_pedidos.md).

## Pedidos y sesión

La app crea pedidos por el gateway y lee los pedidos del usuario en Supabase. La pantalla muestra el QR y el token de contingencia persistidos para pedidos activos. Si Supabase informa `PGRST303: JWT expired`, la app intenta renovar la sesión y repite la lectura una vez. Si la renovación falla porque la sesión dejó de ser válida, vuelve a iniciar sesión.

## Funciones y recorridos documentados

La [guía de funciones y flujos de Ariel](funciones-flujos-ariel.md) identifica los
puntos de entrada actuales de cuenta, catálogo, perfil y afiliaciones, y sigue
el retiro original y su evolución al traspaso a Wallet hasta el comprobante. Se contrastó con
`develop` `aae7605` el 29 de noviembre de 2026. Distingue los aportes de los tres
sprints, las funciones compartidas y los destinos servidor de otros integrantes.
El [inventario A16](../../calidad/validacion/A16-Aportes-Ariel-Diaz.md) enlaza cada
archivo con sus commits y registra las comprobaciones; no sustituye la evidencia
histórica de pruebas manuales o despliegues.

## Pruebas

```powershell
npm test -- --ci --runInBand
```

Consulta los resultados y el alcance de la prueba manual en Android en el [registro de validación](../../calidad/validacion/revision-pruebas.md).
