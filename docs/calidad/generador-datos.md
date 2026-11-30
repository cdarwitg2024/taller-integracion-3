# Exportar una sesión de datos ficticios

Al detener el generador, `handleToggleSimulacion` muestra un aviso si la sesión no generó pedidos. Con al menos un pedido, [App](../../datosFicticios/src/App.tsx) prepara el resumen con `construirResumenSesion`. El [diálogo de descarga](../../datosFicticios/src/components/ModalDescargaDocumento.tsx) muestra el resumen. Al elegir CSV o JSON, el [generador de documentos](../../datosFicticios/src/utils/documentGenerator.ts) descarga el archivo. Para PDF abre la vista de impresión del navegador.

Aportes de Diego Vásquez San Martín · b391794.

La compra individual sale de la interfaz hacia `POST /api/simular-compra`. El [servidor local](../../datosFicticios/server/api.ts) llama a [simularCompra](../../datosFicticios/server/db.ts) y devuelve el resultado. Al detener la sesión se puede exportar el resumen acumulado.
