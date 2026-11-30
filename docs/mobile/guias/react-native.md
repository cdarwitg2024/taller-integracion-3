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

## Carrito, confirmación y recuperación

1. Desde Menú, `handleAdd` entrega el producto a `addToCart` en [App.tsx](../../../app-mobile/App.tsx). [CartContext](../../../app-mobile/src/context/CartContext.js) hidrata el carrito desde AsyncStorage y desvincula el código si cambia la cafetería.
2. En [CartScreen](../../../app-mobile/src/screens/CartScreen.js), el comprador aplica o retira el código. [useCotizacionCarrito](../../../app-mobile/src/hooks/useCotizacionCarrito.js) consulta `POST /api/afiliados/cotizaciones` y publica los importes solo para la revisión vigente. Si cambia el total al pagar, la app vuelve a cotizar y espera la aceptación explícita.
3. Al confirmar, [crearPedidoDesdeCarrito](../../../app-mobile/src/services/crearPedidoDesdeCarrito.ts) guarda clave y cuerpo antes del POST. Si la respuesta se pierde, **Recuperar compra** reenvía esos datos en el flujo cotizado y puede recuperar el mismo ID. El carrito se limpia después de identificar el pedido confirmado. [Registro de recuperación](../validacion/D08-Recuperar-compra-interrumpida.md)
4. El carrito muestra **Pedido pagado** al confirmar la compra. En [Mis Pedidos](../../../app-mobile/src/screens/PedidosScreen.js), toca un pedido activo para ver el QR, el token de contingencia y el cobro persistido. Al cancelar, la pantalla comunica el saldo confirmado a [WalletScreen](../../../app-mobile/src/screens/WalletScreen.tsx). Repetir la cancelación actualiza el estado visible sin publicar otro abono. [Registro de Wallet](../validacion/D12-Wallet-tras-cancelar.md)

Para cotejar una compra, su reintento y el reembolso por ID, sigue la [ficha de checkout D15](../validacion/D15-Evidencia-del-checkout.md).

## Pruebas

```powershell
npm test -- --ci --runInBand
```

Consulta los resultados y el alcance de la prueba manual en Android en el [registro de validación](../../calidad/validacion/revision-pruebas.md).

## Cancelación desde Pedidos

En [PedidosScreen](../../../app-mobile/src/screens/PedidosScreen.js), solicitarCancelacion pide confirmar un pedido pendiente. [backendClient](../../../app-mobile/src/services/backendClient.ts) envía PATCH /api/pedidos/:id/estado. Si corresponde usar el respaldo, la pantalla invoca cancelar_pedido con la sesión del comprador. La respuesta indica si se canceló y reembolsó.

Aportes de Diego Vásquez San Martín · 74403c5.

En el detalle, `mapPedido` usa los precios y subtotales históricos. `abrirPedido` selecciona la fila ya leída con la sesión del titular. La pantalla dibuja el QR a partir de su token persistido y muestra el comprobante del pedido retirado.

## Cuenta, perfil y billetera

- **Confirmar el correo.** [RegisterScreen](../../../app-mobile/src/screens/RegisterScreen.tsx) registra la cuenta y permite reenviar el correo. Al abrir el enlace, [App.handleDeepLink](../../../app-mobile/App.tsx) canjea el código PKCE o recupera la sesión de los tokens del enlace. La app actualiza su sesión al recibir la confirmación.
- **Editar el perfil.** En [PerfilScreen](../../../app-mobile/src/screens/PerfilScreen.js), `guardarEdicion` valida los campos editables, persiste los cambios y comprueba el resultado. La pantalla informa si solo se guardó una parte. Desde el mismo perfil se abre [Políticas y ayuda](../../../app-mobile/src/screens/PoliticasAyudaScreen.tsx) para consultar las reglas de retiro y reembolso.
- **Revisar o recargar saldo.** En [WalletScreen](../../../app-mobile/src/screens/WalletScreen.tsx), `cargarSaldo` resuelve la wallet del usuario y lee sus movimientos. `handleRecarga` invoca `recargar_saldo` y actualiza la vista.
