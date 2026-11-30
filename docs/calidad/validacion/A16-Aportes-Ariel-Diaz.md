# A16 Aportes de Ariel Díaz y contraste con el código actual

Revisión del 29 de noviembre de 2026. Base integrada: `develop` `aae7605`.
Rama: `S3-T16-Ariel-Diaz-Documentar-funciones-y-flujos-implementados`.
Alcance solicitado: todos los sprints. Este PR añade comentarios y documentación;
no cambia instrucciones ejecutables, contratos ni datos.

## Método de atribución

1. Se revisó el historial alcanzable desde la base integrada, buscando las variantes
   de autor Ariel Díaz, Ariel Andrés Díaz Lineros y Ariel2200. Los nombres de rama
   o de tarea no se usaron como única prueba de autoría.
2. Se contrastaron los diffs de esos commits con `git blame --line-porcelain` del
   código actual. Se incluyeron los cambios parciales que siguen presentes, los
   helpers y los procesos de prueba; no todos los archivos tocados históricamente.
3. Se leyeron las funciones actuales y sus llamadas. Las cabeceras nombran el aporte,
   su destino real o su resultado local. Una función compartida no se atribuye completa
   por conservar unas líneas del autor; se especifica qué parte fue modificada.
4. Se excluyeron archivos generados, dependencias, binarios, cachés y código retirado.
   Los dos SQL conservados se clasifican como históricos, sin ejecutarlos.
5. Se revisan los bloques A16 contra la base para comprobar que solo se añaden
   comentarios. Los resultados de pruebas se registran separadamente.

Comandos de referencia (desde la raíz; no alteran el historial):

```powershell
git log origin/develop --no-merges --author='Ariel\|adiaz2024\|ariel.diaz' --oneline
git show <sha> -- <ruta>
git blame aae7605 -- <ruta>
git diff aae7605 -- <ruta>
```

## Resumen de aportes por sprint

| Sprint | Aporte contrastado | Commits de referencia |
|---|---|---|
| S1 | Registro/login, cierre de sesión y recuperación de contraseña | [`51b8351`](https://github.com/cdarwitg2024/taller-integracion-3/commit/51b8351), [`4136326`](https://github.com/cdarwitg2024/taller-integracion-3/commit/4136326), [`98455c9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/98455c9), [`7e5786f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/7e5786f) |
| S1 | Catálogo real, categorías, disponibilidad, búsqueda, orden y navegación | [`64fccb5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/64fccb5), [`9d1fd2f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9d1fd2f), [`e18ecf3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/e18ecf3), [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03), [`fa10c1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fa10c1c) |
| S1 | Perfil/actividad, clasificación de pedidos e información de boleta | [`fcd13e5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fcd13e5), [`407d194`](https://github.com/cdarwitg2024/taller-integracion-3/commit/407d194), [`8ed3e8c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8ed3e8c) |
| S2 | Layout, tarjetas, login unificado y destino por rol en escritorio | [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd), [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692), [`ea8c194`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ea8c194), [`30b04ff`](https://github.com/cdarwitg2024/taller-integracion-3/commit/30b04ff) |
| S2 | Franja, prioridad, indicador próximo y transporte autenticado del KDS | [`0003952`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0003952), [`82e9314`](https://github.com/cdarwitg2024/taller-integracion-3/commit/82e9314), [`a893cd3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a893cd3), [`97e2d91`](https://github.com/cdarwitg2024/taller-integracion-3/commit/97e2d91), [`3c1c855`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3c1c855), [`27f3a21`](https://github.com/cdarwitg2024/taller-integracion-3/commit/27f3a21) |
| S2 | Recuperación, bloqueo por pedido, alcance, búsqueda y respeto del rechazo servidor | [`542dd97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/542dd97), [`52f3f96`](https://github.com/cdarwitg2024/taller-integracion-3/commit/52f3f96), [`d4933f2`](https://github.com/cdarwitg2024/taller-integracion-3/commit/d4933f2), [`57f3a5e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/57f3a5e), [`1cc2a9f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1cc2a9f), [`9f2ddf0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9f2ddf0) |
| S3 A01–A04 | Entrada desde perfil, vistas, campañas vigentes y condiciones | [`54e4273`](https://github.com/cdarwitg2024/taller-integracion-3/commit/54e4273), [`1d1b857`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1d1b857), [`c368593`](https://github.com/cdarwitg2024/taller-integracion-3/commit/c368593), [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`ae227a1`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ae227a1), [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b) |
| S3 A06–A11 | Solicitud/aprobación, compartir, errores, saldo, historial y monto simulado | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c), [`369cc6e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/369cc6e), [`0e9b02f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0e9b02f), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97) |
| S3 A12–A15 y A05 | Reintento seguro, comprobante, cambio de cuenta y consistencia | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34), [`36d75b0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/36d75b0), [`aa0f4a9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/aa0f4a9), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`3a78119`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3a78119), [`432134a`](https://github.com/cdarwitg2024/taller-integracion-3/commit/432134a), [`70c0284`](https://github.com/cdarwitg2024/taller-integracion-3/commit/70c0284) |

Los SHA del inventario siguiente acreditan líneas que permanecen en cada archivo.
Los commits de validación documental S2-T15/T17/T18 y las correcciones posteriores
se contrastaron como antecedentes; un resultado histórico no demuestra el despliegue actual.

## Guías y recorridos completos

- [Móvil: cuenta, catálogo, perfil, afiliación y retiro](../../mobile/guias/funciones-flujos-ariel.md).
- [Escritorio: acceso por rol y comanda hasta la respuesta del servidor](../../desktop/guias/funciones-flujos-kds-ariel.md).
- [SQL histórico: identidad/política de actividad y seed de boleta](../../base-datos/guias/aportes-ariel-auditoria-perfil.md).

Cada recorrido identifica entrada, funciones, destino entre archivos y resultado.
La validación automatizada tiene su propio recorrido al final de este documento.

## Inventario de cabeceras

Se anotaron **87 archivos**: 4 de validación, 19 de escritorio, 62 de móvil, 2 de sql histórico.
Incluye 61 archivos de producción/configuración/procesos/SQL y 26 de pruebas.
Las cabeceras quedan al inicio, antes de imports o directivas, sin mover las instrucciones originales.

### Móvil

| Archivo y punto de entrada o aporte | Evidencia en el código actual |
|---|---|
| [app-mobile/App.tsx](../../../app-mobile/App.tsx)<br>AppContent; handleLogout; agregarProducto/addToCart; handleCheckout | [`4136326`](https://github.com/cdarwitg2024/taller-integracion-3/commit/4136326), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03), [`64fccb5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/64fccb5), [`925b1c6`](https://github.com/cdarwitg2024/taller-integracion-3/commit/925b1c6), [`51b8351`](https://github.com/cdarwitg2024/taller-integracion-3/commit/51b8351), [`7e5786f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/7e5786f), [`aa0f4a9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/aa0f4a9), [`98455c9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/98455c9) |
| [app-mobile/__tests__/CambioCuentaAfiliaciones.test.js](../../../app-mobile/__tests__/CambioCuentaAfiliaciones.test.js)<br>responder; textos; boton; pulsar; acceso; pestana | [`aa0f4a9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/aa0f4a9), [`3a78119`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3a78119), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7) |
| [app-mobile/src/components/CategoryFilter.js](../../../app-mobile/src/components/CategoryFilter.js)<br>CategoryFilter | [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993) |
| [app-mobile/src/components/Header.js](../../../app-mobile/src/components/Header.js)<br>Header | [`1d1b857`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1d1b857) |
| [app-mobile/src/components/Header.test.js](../../../app-mobile/src/components/Header.test.js)<br>test/test.each | [`1d1b857`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1d1b857) |
| [app-mobile/src/components/ProductCard.js](../../../app-mobile/src/components/ProductCard.js)<br>ProductCard | [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03), [`9d1fd2f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9d1fd2f), [`fa10c1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fa10c1c) |
| [app-mobile/src/components/ProductDetail.js](../../../app-mobile/src/components/ProductDetail.js)<br>ProductDetail | [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03) |
| [app-mobile/src/context/CartContext.js](../../../app-mobile/src/context/CartContext.js)<br>CartProvider | [`51b8351`](https://github.com/cdarwitg2024/taller-integracion-3/commit/51b8351) |
| [app-mobile/src/hooks/useDisponibilidadProductos.js](../../../app-mobile/src/hooks/useDisponibilidadProductos.js)<br>useDisponibilidadProductos | [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993), [`e18ecf3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/e18ecf3) |
| [app-mobile/src/lib/supabase.ts](../../../app-mobile/src/lib/supabase.ts)<br>supabase | [`51b8351`](https://github.com/cdarwitg2024/taller-integracion-3/commit/51b8351), [`9d1fd2f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9d1fd2f) |
| [app-mobile/src/screens/CafeteriaListScreen.tsx](../../../app-mobile/src/screens/CafeteriaListScreen.tsx)<br>fetchCafeterias; renderCafeteriaCard/recortarHora | [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03), [`64fccb5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/64fccb5) |
| [app-mobile/src/screens/CartScreen.js](../../../app-mobile/src/screens/CartScreen.js)<br>CartScreen | [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03) |
| [app-mobile/src/screens/ForgotPasswordScreen.tsx](../../../app-mobile/src/screens/ForgotPasswordScreen.tsx)<br>getRedirectBase; limpiarCodigo/handleVerifyCode; ForgotPasswordScreen | [`925b1c6`](https://github.com/cdarwitg2024/taller-integracion-3/commit/925b1c6), [`7e5786f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/7e5786f) |
| [app-mobile/src/screens/LoginScreen.tsx](../../../app-mobile/src/screens/LoginScreen.tsx)<br>LoginScreen/handleLogin | [`4136326`](https://github.com/cdarwitg2024/taller-integracion-3/commit/4136326), [`98455c9`](https://github.com/cdarwitg2024/taller-integracion-3/commit/98455c9), [`925b1c6`](https://github.com/cdarwitg2024/taller-integracion-3/commit/925b1c6) |
| [app-mobile/src/screens/MenuScreen.js](../../../app-mobile/src/screens/MenuScreen.js)<br>mapProduct/groupByCategory; fetchProducts/handleRefresh; handleAdd | [`8726993`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8726993), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03), [`9d1fd2f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9d1fd2f), [`fa10c1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fa10c1c), [`e18ecf3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/e18ecf3) |
| [app-mobile/src/screens/MisAfiliacionesScreen.js](../../../app-mobile/src/screens/MisAfiliacionesScreen.js)<br>MisAfiliacionesScreen; recargar; volver | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`54e4273`](https://github.com/cdarwitg2024/taller-integracion-3/commit/54e4273), [`c368593`](https://github.com/cdarwitg2024/taller-integracion-3/commit/c368593), [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`3a78119`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3a78119), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c), [`0e9b02f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0e9b02f), [`1d1b857`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1d1b857) |
| [app-mobile/src/screens/MovimientoItem.tsx](../../../app-mobile/src/screens/MovimientoItem.tsx)<br>MovimientoItem | [`fcd13e5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fcd13e5) |
| [app-mobile/src/screens/PedidosScreen.js](../../../app-mobile/src/screens/PedidosScreen.js)<br>normalizarEstado/esActivo; PedidosScreen | [`8ed3e8c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8ed3e8c) |
| [app-mobile/src/screens/PerfilAfiliaciones.test.js](../../../app-mobile/src/screens/PerfilAfiliaciones.test.js)<br>montar; acceso; abrir; abrirVista; textoVisible | [`54e4273`](https://github.com/cdarwitg2024/taller-integracion-3/commit/54e4273), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`1d1b857`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1d1b857), [`c368593`](https://github.com/cdarwitg2024/taller-integracion-3/commit/c368593), [`7e4739e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/7e4739e) |
| [app-mobile/src/screens/PerfilScreen.js](../../../app-mobile/src/screens/PerfilScreen.js)<br>formatearRol/formatFecha/getIconoActividad; PerfilScreen/cargarPerfil; abrirModalEdicion/guardarEdicion; PerfilScreen | [`fcd13e5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fcd13e5), [`54e4273`](https://github.com/cdarwitg2024/taller-integracion-3/commit/54e4273), [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`c368593`](https://github.com/cdarwitg2024/taller-integracion-3/commit/c368593) |
| [app-mobile/src/screens/RegisterScreen.tsx](../../../app-mobile/src/screens/RegisterScreen.tsx)<br>RegisterScreen/validateInputs; handleRegister | [`4136326`](https://github.com/cdarwitg2024/taller-integracion-3/commit/4136326), [`51b8351`](https://github.com/cdarwitg2024/taller-integracion-3/commit/51b8351) |
| [app-mobile/src/screens/ResetPasswordScreen.tsx](../../../app-mobile/src/screens/ResetPasswordScreen.tsx)<br>ResetPasswordScreen/handleSave | [`925b1c6`](https://github.com/cdarwitg2024/taller-integracion-3/commit/925b1c6) |
| [app-mobile/src/screens/afiliaciones/AccionesCodigoAfiliado.js](../../../app-mobile/src/screens/afiliaciones/AccionesCodigoAfiliado.js)<br>AccionesCodigoAfiliado/ejecutar | [`369cc6e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/369cc6e) |
| [app-mobile/src/screens/afiliaciones/AfiliacionIntegracion.test.js](../../../app-mobile/src/screens/afiliaciones/AfiliacionIntegracion.test.js)<br>texto; boton; pulsar; esperar; api; montar | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`0e9b02f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0e9b02f), [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c) |
| [app-mobile/src/screens/afiliaciones/AfiliacionMovil.test.js](../../../app-mobile/src/screens/afiliaciones/AfiliacionMovil.test.js)<br>texto; boton; pulsar; montar; diferida | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`0e9b02f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0e9b02f), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c) |
| [app-mobile/src/screens/afiliaciones/ComisionesAfiliado.js](../../../app-mobile/src/screens/afiliaciones/ComisionesAfiliado.js)<br>ComisionesAfiliado; pesos | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0) |
| [app-mobile/src/screens/afiliaciones/CompartirCodigo.test.js](../../../app-mobile/src/screens/afiliaciones/CompartirCodigo.test.js)<br>texto; boton; pulsar; montar; diferida | [`369cc6e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/369cc6e) |
| [app-mobile/src/screens/afiliaciones/ComprobanteRetiro.test.js](../../../app-mobile/src/screens/afiliaciones/ComprobanteRetiro.test.js)<br>texto; boton; campoMonto; pulsar; montar; confirmar | [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34), [`36d75b0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/36d75b0) |
| [app-mobile/src/screens/afiliaciones/CondicionesCampana.js](../../../app-mobile/src/screens/afiliaciones/CondicionesCampana.js)<br>CondicionesCampana | [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b), [`5cf04dc`](https://github.com/cdarwitg2024/taller-integracion-3/commit/5cf04dc) |
| [app-mobile/src/screens/afiliaciones/CondicionesCampana.test.js](../../../app-mobile/src/screens/afiliaciones/CondicionesCampana.test.js)<br>texto; boton; pulsar; montar | [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b), [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3) |
| [app-mobile/src/screens/afiliaciones/ConfirmarRetiroIntegracion.test.js](../../../app-mobile/src/screens/afiliaciones/ConfirmarRetiroIntegracion.test.js)<br>texto; boton; pulsar; esperar; campoBusqueda | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34) |
| [app-mobile/src/screens/afiliaciones/ConfirmarRetiroSimulado.test.js](../../../app-mobile/src/screens/afiliaciones/ConfirmarRetiroSimulado.test.js)<br>texto; boton; pulsar; montar; preparar | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006) |
| [app-mobile/src/screens/afiliaciones/ConsistenciaSaldoComprobante.test.js](../../../app-mobile/src/screens/afiliaciones/ConsistenciaSaldoComprobante.test.js)<br>texto; boton; pulsar; montar; entregar | [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`3a78119`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3a78119) |
| [app-mobile/src/screens/afiliaciones/EstadoAfiliacion.js](../../../app-mobile/src/screens/afiliaciones/EstadoAfiliacion.js)<br>EstadoAfiliacion | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`369cc6e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/369cc6e) |
| [app-mobile/src/screens/afiliaciones/OportunidadesIntegracion.test.js](../../../app-mobile/src/screens/afiliaciones/OportunidadesIntegracion.test.js)<br>texto; esperar; pulsar | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b) |
| [app-mobile/src/screens/afiliaciones/OportunidadesScreen.js](../../../app-mobile/src/screens/afiliaciones/OportunidadesScreen.js)<br>mensajeError; OportunidadesScreen/seleccionar; tasa/fecha | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b), [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`ae227a1`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ae227a1) |
| [app-mobile/src/screens/afiliaciones/OportunidadesScreen.test.js](../../../app-mobile/src/screens/afiliaciones/OportunidadesScreen.test.js)<br>montar; pulsar; texto; diferida | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67), [`ae227a1`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ae227a1), [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3) |
| [app-mobile/src/screens/afiliaciones/PilotoAfiliadoIntegracion.test.js](../../../app-mobile/src/screens/afiliaciones/PilotoAfiliadoIntegracion.test.js)<br>texto; boton; pulsar; esperar; api; montar | [`432134a`](https://github.com/cdarwitg2024/taller-integracion-3/commit/432134a) |
| [app-mobile/src/screens/afiliaciones/RetirosAfiliado.js](../../../app-mobile/src/screens/afiliaciones/RetirosAfiliado.js)<br>RetirosAfiliado | [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34) |
| [app-mobile/src/screens/afiliaciones/RetirosAfiliado.test.js](../../../app-mobile/src/screens/afiliaciones/RetirosAfiliado.test.js)<br>texto; boton; montar; actualizar; buscar | [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7) |
| [app-mobile/src/screens/afiliaciones/RetirosAfiliadoAcceso.test.js](../../../app-mobile/src/screens/afiliaciones/RetirosAfiliadoAcceso.test.js)<br>texto; actualizar | [`da6fb72`](https://github.com/cdarwitg2024/taller-integracion-3/commit/da6fb72) |
| [app-mobile/src/screens/afiliaciones/SaldoAfiliado.js](../../../app-mobile/src/screens/afiliaciones/SaldoAfiliado.js)<br>SaldoAfiliado; SaldoAfiliado; pesos | [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34), [`36d75b0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/36d75b0) |
| [app-mobile/src/screens/afiliaciones/SaldoAfiliado.test.js](../../../app-mobile/src/screens/afiliaciones/SaldoAfiliado.test.js)<br>texto; boton; montar; pulsar; diferida | [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0) |
| [app-mobile/src/screens/afiliaciones/SaldoAfiliadoAcceso.test.js](../../../app-mobile/src/screens/afiliaciones/SaldoAfiliadoAcceso.test.js)<br>texto | [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7) |
| [app-mobile/src/screens/afiliaciones/SolicitarAfiliacion.js](../../../app-mobile/src/screens/afiliaciones/SolicitarAfiliacion.js)<br>SolicitarAfiliacion/enviar | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`0e9b02f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0e9b02f), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c) |
| [app-mobile/src/screens/afiliaciones/SolicitudRetiroSimulado.js](../../../app-mobile/src/screens/afiliaciones/SolicitudRetiroSimulado.js)<br>SolicitudRetiroSimulado/revisar; otro; SolicitudRetiroSimulado | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97), [`36d75b0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/36d75b0), [`f080c34`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f080c34) |
| [app-mobile/src/screens/afiliaciones/SolicitudRetiroSimulado.test.js](../../../app-mobile/src/screens/afiliaciones/SolicitudRetiroSimulado.test.js)<br>texto; boton; pulsar; montar | [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97) |
| [app-mobile/src/services/afiliaciones.test.ts](../../../app-mobile/src/services/afiliaciones.test.ts)<br>responder | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c) |
| [app-mobile/src/services/afiliaciones.ts](../../../app-mobile/src/services/afiliaciones.ts)<br>id/solicitud; consultarAfiliaciones; consultarMovimientosComision; resumirComisiones | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7) |
| [app-mobile/src/services/campanasAfiliados.test.ts](../../../app-mobile/src/services/campanasAfiliados.test.ts)<br>responder | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67) |
| [app-mobile/src/services/campanasAfiliados.ts](../../../app-mobile/src/services/campanasAfiliados.ts)<br>idValido/porcentaje/campanaValida; filtrarCampanasActivas; listarCafeteriasAfiliados/listarCampanasActivas | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67) |
| [app-mobile/src/services/confirmarRetiroSimulado.test.ts](../../../app-mobile/src/services/confirmarRetiroSimulado.test.ts)<br>respuesta; confirmar; cuerpo | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006) |
| [app-mobile/src/services/confirmarRetiroSimulado.ts](../../../app-mobile/src/services/confirmarRetiroSimulado.ts)<br>almacenamiento/enOrden; esComprobante/leer/guardar; consultarIntentoRetiro; prepararOtroRetiro | [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006) |
| [app-mobile/src/services/retirosAfiliado.test.ts](../../../app-mobile/src/services/retirosAfiliado.test.ts)<br>test/test.each | [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`da6fb72`](https://github.com/cdarwitg2024/taller-integracion-3/commit/da6fb72) |
| [app-mobile/src/services/retirosAfiliado.ts](../../../app-mobile/src/services/retirosAfiliado.ts)<br>consultarRetirosAfiliado | [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`da6fb72`](https://github.com/cdarwitg2024/taller-integracion-3/commit/da6fb72) |
| [app-mobile/src/services/saldoAfiliado.test.ts](../../../app-mobile/src/services/saldoAfiliado.test.ts)<br>test/test.each | [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0) |
| [app-mobile/src/services/saldoAfiliado.ts](../../../app-mobile/src/services/saldoAfiliado.ts)<br>consultarSaldoAfiliado | [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`fbfe3b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fbfe3b7) |
| [app-mobile/src/types/cafeteria.ts](../../../app-mobile/src/types/cafeteria.ts)<br>Cafeteria | [`64fccb5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/64fccb5), [`b898d03`](https://github.com/cdarwitg2024/taller-integracion-3/commit/b898d03) |
| [app-mobile/src/utils/ejemploCampanaCarrito.test.ts](../../../app-mobile/src/utils/ejemploCampanaCarrito.test.ts)<br>test/test.each | [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b) |
| [app-mobile/src/utils/ejemploCampanaCarrito.ts](../../../app-mobile/src/utils/ejemploCampanaCarrito.ts)<br>ejemploCampanaCarrito | [`693645b`](https://github.com/cdarwitg2024/taller-integracion-3/commit/693645b) |
| [app-mobile/src/utils/retiroSimulado.test.ts](../../../app-mobile/src/utils/retiroSimulado.test.ts)<br>test/test.each | [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97) |
| [app-mobile/src/utils/retiroSimulado.ts](../../../app-mobile/src/utils/retiroSimulado.ts)<br>validarMontoRetiroSimulado | [`49efb97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/49efb97) |

### Escritorio

| Archivo y punto de entrada o aporte | Evidencia en el código actual |
|---|---|
| [app-desktop/src/app.jsx](../../../app-desktop/src/app.jsx)<br>rolNormalizado/destinoPorRol; App/syncSession | [`ea8c194`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ea8c194), [`30b04ff`](https://github.com/cdarwitg2024/taller-integracion-3/commit/30b04ff), [`841375d`](https://github.com/cdarwitg2024/taller-integracion-3/commit/841375d) |
| [app-desktop/src/components/AccesoNoAutorizado.jsx](../../../app-desktop/src/components/AccesoNoAutorizado.jsx)<br>AccesoNoAutorizado | [`30b04ff`](https://github.com/cdarwitg2024/taller-integracion-3/commit/30b04ff) |
| [app-desktop/src/components/DetallePedidoDialog.jsx](../../../app-desktop/src/components/DetallePedidoDialog.jsx)<br>DetallePedidoDialog | [`172efea`](https://github.com/cdarwitg2024/taller-integracion-3/commit/172efea), [`0003952`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0003952) |
| [app-desktop/src/components/KanbanColumn.jsx](../../../app-desktop/src/components/KanbanColumn.jsx)<br>KanbanColumn | [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd) |
| [app-desktop/src/components/KdsTopBar.jsx](../../../app-desktop/src/components/KdsTopBar.jsx)<br>KdsTopBar; BotonVoz | [`57f3a5e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/57f3a5e), [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd), [`4741c1e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/4741c1e) |
| [app-desktop/src/components/PedidoCard.jsx](../../../app-desktop/src/components/PedidoCard.jsx)<br>px; PedidoCard | [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692), [`ac2dc17`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ac2dc17), [`97271a1`](https://github.com/cdarwitg2024/taller-integracion-3/commit/97271a1), [`97e2d91`](https://github.com/cdarwitg2024/taller-integracion-3/commit/97e2d91), [`3c1c855`](https://github.com/cdarwitg2024/taller-integracion-3/commit/3c1c855), [`52f3f96`](https://github.com/cdarwitg2024/taller-integracion-3/commit/52f3f96), [`0003952`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0003952) |
| [app-desktop/src/components/TimeAgo.jsx](../../../app-desktop/src/components/TimeAgo.jsx)<br>formatTimeAgo | [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692) |
| [app-desktop/src/components/dashboard/KpiCards.jsx](../../../app-desktop/src/components/dashboard/KpiCards.jsx)<br>px | [`2019eb0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2019eb0) |
| [app-desktop/src/components/dashboard/RecentOrdersTable.jsx](../../../app-desktop/src/components/dashboard/RecentOrdersTable.jsx)<br>px | [`2019eb0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2019eb0) |
| [app-desktop/src/components/sidebar.jsx](../../../app-desktop/src/components/sidebar.jsx)<br>Sidebar | [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd) |
| [app-desktop/src/components/ui/BaseBadge.jsx](../../../app-desktop/src/components/ui/BaseBadge.jsx)<br>getEstadoConfig/BaseBadge | [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692) |
| [app-desktop/src/layouts/AppLayout.jsx](../../../app-desktop/src/layouts/AppLayout.jsx)<br>AppLayout | [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd), [`841375d`](https://github.com/cdarwitg2024/taller-integracion-3/commit/841375d) |
| [app-desktop/src/pages/auth/Login.jsx](../../../app-desktop/src/pages/auth/Login.jsx)<br>formatAuthError | [`ea8c194`](https://github.com/cdarwitg2024/taller-integracion-3/commit/ea8c194) |
| [app-desktop/src/pages/empleado/Comandas.jsx](../../../app-desktop/src/pages/empleado/Comandas.jsx)<br>Comandas/EstadoVacioColumna; handleCambiarEstado; pedidosFiltrados | [`542dd97`](https://github.com/cdarwitg2024/taller-integracion-3/commit/542dd97), [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd), [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692), [`57f3a5e`](https://github.com/cdarwitg2024/taller-integracion-3/commit/57f3a5e), [`d4933f2`](https://github.com/cdarwitg2024/taller-integracion-3/commit/d4933f2), [`52f3f96`](https://github.com/cdarwitg2024/taller-integracion-3/commit/52f3f96), [`1cc2a9f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1cc2a9f), [`9f2ddf0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/9f2ddf0) |
| [app-desktop/src/services/backendApi.js](../../../app-desktop/src/services/backendApi.js)<br>getAccessToken; validarQr | [`27f3a21`](https://github.com/cdarwitg2024/taller-integracion-3/commit/27f3a21) |
| [app-desktop/src/services/kdsRealtime.js](../../../app-desktop/src/services/kdsRealtime.js)<br>kdsRealtime.suscribir; kdsRealtime.cerrar | [`d4933f2`](https://github.com/cdarwitg2024/taller-integracion-3/commit/d4933f2) |
| [app-desktop/src/services/pedidosService.js](../../../app-desktop/src/services/pedidosService.js)<br>normalizarPedido; pedidosService.getAll | [`0003952`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0003952), [`a893cd3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a893cd3), [`82e9314`](https://github.com/cdarwitg2024/taller-integracion-3/commit/82e9314), [`d4933f2`](https://github.com/cdarwitg2024/taller-integracion-3/commit/d4933f2), [`1cc2a9f`](https://github.com/cdarwitg2024/taller-integracion-3/commit/1cc2a9f) |
| [app-desktop/src/theme/theme.js](../../../app-desktop/src/theme/theme.js)<br>theme/kdsColors | [`8e898fd`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8e898fd) |
| [app-desktop/src/utils/dateUtils.js](../../../app-desktop/src/utils/dateUtils.js)<br>franjaRetiroPedido; minutosHastaRetiro | [`f3aa692`](https://github.com/cdarwitg2024/taller-integracion-3/commit/f3aa692), [`0003952`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0003952), [`97e2d91`](https://github.com/cdarwitg2024/taller-integracion-3/commit/97e2d91) |

### SQL histórico

| Archivo y punto de entrada o aporte | Evidencia en el código actual |
|---|---|
| [database/fixes/agregar_direccion_rut_cafeterias.sql](../../../database/fixes/agregar_direccion_rut_cafeterias.sql)<br>Proceso SQL sin función | [`8ed3e8c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8ed3e8c) |
| [database/fixes/politica_logs_auditoria_por_usuario.sql](../../../database/fixes/politica_logs_auditoria_por_usuario.sql)<br>mi_usuario_id; mi_wallet_id | [`fcd13e5`](https://github.com/cdarwitg2024/taller-integracion-3/commit/fcd13e5) |

### Validación

| Archivo y punto de entrada o aporte | Evidencia en el código actual |
|---|---|
| [.github/scripts/test-afiliados-auth-integration.cjs](../../../.github/scripts/test-afiliados-auth-integration.cjs)<br>main | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7) |
| [.github/scripts/test-mobile-afiliacion-a06.cjs](../../../.github/scripts/test-mobile-afiliacion-a06.cjs)<br>module.exports (función async) | [`a7789d3`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a7789d3), [`cf27ea0`](https://github.com/cdarwitg2024/taller-integracion-3/commit/cf27ea0), [`2ef7006`](https://github.com/cdarwitg2024/taller-integracion-3/commit/2ef7006), [`432134a`](https://github.com/cdarwitg2024/taller-integracion-3/commit/432134a) |
| [.github/scripts/test-mobile-campanas.cjs](../../../.github/scripts/test-mobile-campanas.cjs)<br>encode/quote/docker/sql; port/waitFor/main | [`df4fa67`](https://github.com/cdarwitg2024/taller-integracion-3/commit/df4fa67) |
| [.github/workflows/ci-functional.yml](../../../.github/workflows/ci-functional.yml)<br>jobs mobile-afiliaciones/afiliados-auth | [`0cbc249`](https://github.com/cdarwitg2024/taller-integracion-3/commit/0cbc249), [`a9e1f1c`](https://github.com/cdarwitg2024/taller-integracion-3/commit/a9e1f1c), [`8afd8b7`](https://github.com/cdarwitg2024/taller-integracion-3/commit/8afd8b7), [`432134a`](https://github.com/cdarwitg2024/taller-integracion-3/commit/432134a) |

## Aportes sustituidos y archivos compartidos

- La app Android/Kotlin inicial (`680fbb0`, `b20585d`, `2f245a0`, `410af06`)
  fue sustituida por la implementación Expo/React Native. No se añaden cabeceras
  a los MainActivity/MainApplication generados de Expo como si fueran aquel trabajo.
- El bootstrap antiguo de `backend-node` aparece en `51b8351`, pero el código actual
  no conserva líneas atribuidas al autor en los archivos inspeccionados. No se
  adjudican sus rutas, pagos o validaciones actuales a Ariel.
- Servicios de escritorio movidos/refactorizados, como `services/usuarios.js`,
  se describen como destinos compartidos. El aporte S2 `3e5ede5` a `cafeteria_id`
  no implica autoría completa de su versión actual.
- Las cabeceras de App, CartContext, CartScreen, PedidosScreen, PerfilScreen,
  Comandas, DetallePedidoDialog, KpiCards y RecentOrdersTable acotan explícitamente
  navegación, datos de retiro, estilos u otras líneas propias. No se atribuyen
  D03–D08, Wallet, impresión, voz, RPC o políticas posteriores de otros autores.
- El seed `agregar_direccion_rut_cafeterias.sql` contiene datos demostrativos.
  Está documentado como histórico, sin recomendar su carga ni tratar esos datos como reales.

## Coordinación con cambios de otros integrantes

El [PR #129](https://github.com/cdarwitg2024/taller-integracion-3/pull/129) se
fusionó durante A16. Se integró `develop` `aae7605` y se volvieron a contrastar
las cabeceras con el código resultante. Se conservaron los cambios de imports,
formato de tiempo, destino Wallet y del runner; no se añadieron instrucciones
ejecutables propias de A16 al resolver los conflictos.

La autoría inicial se investigó sobre `b738c1a`; la revisión actual usa `aae7605`.
La migración a backend-node, el traspaso a Wallet, los límites de campaña y las
mejoras recientes del KDS son de otro integrante. Las guías siguen esos destinos
actuales sin atribuirlos al autor del flujo móvil original. No se copió SQL externo
ni se ejecutó una migración. Los cambios compartidos quedan revisables en el PR.

## Validación automatizada y límites

El recorrido de procesos es:

1. `.github/workflows/ci-functional.yml`, job `mobile-afiliaciones`, instala
   dependencias y obtiene el checkout SQL fijado por el workflow.
2. `.github/scripts/test-afiliados-auth-integration.cjs::main --a06` crea recursos
   desechables y coordina C05 y la extensión móvil; es un runner compartido.
3. `test-mobile-afiliacion-a06.cjs::module.exports` prepara el contexto efímero
   y ejecuta `AfiliacionIntegracion`, `ConfirmarRetiroIntegracion` y
   `PilotoAfiliadoIntegracion.test.js` con las pantallas reales.
4. Las pruebas llaman al gateway con JWT de prueba, cotejan saldo/comprobante y
   movimientos en PostgreSQL y finalizan en sus aserciones. El runner elimina
   sus recursos al terminar. No usa cuentas productivas ni implica aprobación de despliegue.
5. El runner A03 `test-mobile-campanas.cjs::main` ejecuta por separado
   `OportunidadesIntegracion.test.js`, con su propio ciclo de creación y limpieza.

Comandos de comprobación de la documentación y los comentarios (Node.js 22):

```powershell
npm test --prefix app-mobile -- --ci --runInBand
node app-mobile/node_modules/typescript/bin/tsc --noEmit --project app-mobile/tsconfig.json
npm test --prefix app-desktop
npm run build --prefix app-desktop
node --check .github/scripts/test-afiliados-auth-integration.cjs
node --check .github/scripts/test-mobile-afiliacion-a06.cjs
node --check .github/scripts/test-mobile-campanas.cjs
git diff --check
```

Las integraciones opt-in no se confunden con la suite normal. Esta tarea no
requiere publicar contenedores, instalar migraciones en Cloud o probar cuentas
reales: los cambios son comentarios y guías. Las pruebas se registran tras ejecutarse.

### Resultado de A16

Comprobaciones locales del 29 de noviembre de 2026, Windows, Node.js 22.19.0,
con `develop` `aae7605` integrado:

- Móvil: **441 pruebas aprobadas en 43 suites**, 4 integraciones opt-in omitidas.
- Escritorio: **171 pruebas aprobadas**; compilación de producción aprobada.
- TypeScript móvil: `tsc --noEmit` aprobado.
- Sintaxis de los tres runners CJS anotados: aprobada con `node --check`.
- Comparación de los 87 archivos de lógica/procesos/pruebas/SQL contra `aae7605`:
  el contenido original se conserva; solo se antepone su bloque de comentarios.
- 249 enlaces relativos de los seis documentos comprobados y 61 referencias de
  commits existentes. `git diff --check` aprobado.

Estas comprobaciones no incluyen APK/emulador, Docker local ni operaciones Cloud.
La ejecución de CI del nuevo SHA se consulta después de publicar el PR; las
validaciones históricas de otras tareas no se presentan como nuevas corridas A16.


### Actualización tras integrar las documentaciones D16 y V16

Se integró `develop` `b583101` el 29 de noviembre de 2026. Los conflictos de las
cabeceras compartidas se resolvieron conservando los bloques A16 y todos los
comentarios e instrucciones de esa base. En la guía móvil se mantienen tanto
Funciones y recorridos documentados como Carrito, confirmación y recuperación,
además de las secciones de cuenta, perfil y cancelación de los otros integrantes.
La corrección de la secuencia intento → POST → validación → comprobante sigue presente.

Se compararon los 87 archivos anotados con `b583101`: el contenido de develop se
conserva íntegro y solo se antepone el bloque A16. Los seis documentos tienen
270 enlaces relativos válidos y las 61 referencias de commits existen.

La prueba de escritorio que espera una hora sin zona falló inicialmente con la
zona local del equipo. Con UTC, como en CI, las 171 pruebas pasaron; no se cambió
la lógica para resolverlo. Reproducción en PowerShell:

```powershell
$env:TZ = 'UTC'
npm test --prefix app-desktop
```

Sobre esta combinación también pasaron las 441 pruebas móviles (43 suites,
4 integraciones opt-in omitidas), TypeScript y el build de escritorio. El chequeo
de diferencias y la búsqueda de marcadores de conflicto resultaron correctos.
La nueva ejecución de CI se comprueba después de publicar el commit de integración.
