# D16 · Aportes de Diego Córdova

Revisión de 92 commits propios sin merges, alcanzables desde `develop`
en `b738c1a`. Se cotejó el historial de Diego777omg y sus otras identidades
Git con el código de esa revisión. Git registra `61b533f` bajo el alias
`noseprogra`. El commit aporta el punto de entrada inicial en React Native y
la conexión con `CartScreen`. La persistencia y el checkout vigente se trazan
por separado a los commits posteriores de la tabla. Los hashes son referencias representativas
de cada recorrido. Los encabezados describen los puntos de entrada vigentes,
incluidas las conexiones mantenidas por otros integrantes.

| Aporte | Commits de referencia | Recorrido vigente |
|---|---|---|
| Móvil · Carrito, persistencia y código por cafetería | `61b533f`, `9518f81`, `d455fba`, `747764b` | Menú → CartProvider → aplicar o retirar código en Carrito. |
| Móvil · Cotización y reconfirmación | `6cf9ef9`, `00729f6`, `0476a8a`, `680e7ff`, `cb203d9` | Carrito → cotización de la revisión actual → aceptación manual si cambia el precio. |
| Móvil y ms-pedidos · Intento y recuperación | `cfcfc10`, `c2e6a72`, `fee56a7`, `51fb031`, `7e27296`, `2145d79` | Confirmar → persistir clave y cuerpo → POST → recuperar el mismo pedido. |
| Móvil · Historial, recarga y saldo de Wallet | `d09c5c6`, `abd0614`, `d7a3a8c`, `f990f7e`, `9bbcb35`, `8e4307e`, `8908c48` | Pedidos → cancelar → mostrar saldo confirmado en Wallet. La recarga simulada concilia el movimiento temporal con el persistido. |
| Escritorio · Navegación, catálogo y reposiciones | `92374d9`, `58354d8`, `315647f`, `881ce17`, `8c39101`, `410577b`, `9892a78` | Menú del dueño → Productos o Solicitudes de reposición → lista actualizada. |
| Escritorio · Ventas e indicadores | `72f534d`, `b14c5c8`, `65c61fd`, `09da808`, `17883ab` | Dashboard → carga de pedidos por cafetería → indicadores, ranking y reintento. |
| Gateway y SQL · Evidencia de checkout | `31ca458`, `6193ae9`, `5615a67` | Compras con y sin beneficio → cotejo de pedido, débito, reintento y reembolso por ID. |

## Cómo seguir los recorridos

- **Móvil.** Sigue [Carrito, confirmación y recuperación](../mobile/guias/react-native.md#carrito-confirmación-y-recuperación) hasta el comprobante y luego Wallet.
- **Escritorio.** Sigue la [guía del panel del dueño](../desktop/guia-panel-dueno.md) desde la ruta del Dashboard o Productos hasta el resultado visible.
- **Microservicios.** Sigue [Recuperación de una compra cotizada](../microservicios/operacion/puesta_en_marcha_flujo_pedidos.md#recuperación-de-una-compra-cotizada) desde el gateway hasta el resultado de la RPC.
- **Base de datos.** Ejecuta la [ficha D15](../mobile/validacion/D15-Evidencia-del-checkout.md) en PostgreSQL desechable y coteja el mismo ID en las líneas de débito y reembolso.

La migración móvil inicial, los ajustes visuales, los instaladores históricos y las rutas que se reemplazaron forman parte del historial. La guía sigue las entradas vigentes. Los comentarios compartidos con V16 se colocaron en bloques separados para facilitar la integración.
