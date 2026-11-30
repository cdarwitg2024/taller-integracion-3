# Índice de documentación de CoffeeFast

[Estado funcional del proyecto](estado-actual.md) · [Estado de Kubernetes](kubernetes/estado-actual.md)

[Preparación del freeze de 48 horas · 29 de noviembre de 2026](kubernetes/freeze-48h.md)

Las guías de operación, investigaciones y evidencias de validación se agrupan por componente. Los informes de tareas anteriores registran el resultado de su entorno y fecha. Las propuestas de arquitectura retirada se conservan como referencia histórica.

[V16 · Resumen de aportes y recorridos de Diego Vásquez San Martín](calidad/V16-aportes-diego-vasquez.md)

## Escritorio

- [Acceso, catálogo, panel e impresión](desktop/flujos-dueno-kds.md)

### Investigación

- [Investigación de tecnologías para React y Electron](desktop/investigacion/investigacion_escaner_dashboard.md)
- [Investigación: Vite + React + MUI + Electron](desktop/investigacion/investigacion_react_electron.md)

### Guías

- [A16 — Funciones y flujos del KDS aportados por Ariel](desktop/guias/funciones-flujos-kds-ariel.md)

### Notificaciones

- [Notificaciones de voz en el KDS con ElevenLabs (TTS)](desktop/notificaciones/notificaciones_voz_elevenlabs.md)

### Validación

- [C06 / CAM-261 — Regresión de entrega desde el KDS](desktop/validacion/C06-CAM-261-regresion-kds.md)

- [V01 / CAM-223 — Acceso Afiliados del dueño](desktop/validacion/V01-CAM-223-Acceso-Afiliados.md)
- [E03 / CAM-290 — Vista principal de campañas del dueño](desktop/validacion/E03-CAM-290-Vista-Campanas.md)
- [E04 / CAM-225 — Listado de campañas por cafetería del dueño](desktop/validacion/E04-CAM-225-Cambio-Cafeteria-Campanas.md)
- [E06 — Conexión de alta y edición de campañas con el gateway](desktop/validacion/E06-Conexion-alta-y-edicion-campanas.md)
- [E07 — Conexión de activación y pausa de campañas](desktop/validacion/E07-Conexion-activacion-y-pausa-campanas.md)
- [E08 / CAM-294 — Corregir fallos de guardado y activación de campañas](desktop/validacion/E08-CAM-294-Correccion-guardado-y-activacion.md)
- [E09 / CAM-295 — Corregir diferencias en ventas y comisiones](desktop/validacion/E09-CAM-295-Corregir-diferencias-en-ventas-y-comisiones.md)
- [E11 / CAM-233 — Conectar resumen de ventas y comisiones](desktop/validacion/E11-CAM-233-Resumen-ventas-y-comisiones.md)
- [E12 / CAM-235 — Actualizar resumen tras entregar o cancelar](desktop/validacion/E12-CAM-235-Actualizar-resumen-entrega-y-cancelacion.md)
- [E13 — Estados de carga, vacío y error de campañas](desktop/validacion/E13-Estados-carga-vacio-y-error-campanas.md)
- [E14 — Probar tasas y vigencia](desktop/validacion/E14-Probar-tasas-y-vigencia.md)
- [E15 / CAM-240 — Conciliar el panel con Supabase](desktop/validacion/E15-CAM-240-Conciliar-panel-con-Supabase.md)
- [E10 / CAM-232 — Aprobar afiliados y gestionar códigos](desktop/validacion/E10-Aprobar-afiliados-y-gestionar-codigos.md)
- [S2-T15 - Validación flujo integrado y recuperación del KDS](desktop/validacion/S2-T15-Validacion-Flujo-Integrado-KDS.md)
- [S2-T17 - Validación flujo completo del KDS](desktop/validacion/S2-T17-Validacion-Flujo-Completo-KDS.md)
- [C08 / CAM-242 — Verificar entrega por QR y token desde KDS](desktop/validacion/C08-CAM-242-entrega-qr-token-kds.md)
- [C09 / CAM-255 — Segunda validación de retiro afiliado](desktop/validacion/C09-CAM-255-segunda-validacion-retiro.md)
- [S2-T18 — Validación integrada del panel administrativo](desktop/validacion/S2-T18_validacion_panel_administrativo.md)

## Móvil

### Autenticación y perfil

- [Auditoría y Corrección de Confirmación de Correo y Redirección en Supabase Auth](mobile/autenticacion/auditoria_confirmacion_correo.md)
- [Implementación y Verificación del Flujo de Confirmación de Cuenta (S2-T2)](mobile/autenticacion/flujo_confirmacion_cuenta_s2_t2.md)
- [Documentación Técnica: Persistencia Real al Editar Perfil (S2-T15)](mobile/autenticacion/persistencia_edicion_perfil_s2_t15.md)
- [Validación y Resolución de Incidencias de Cuenta (S2-T18)](mobile/autenticacion/resolucion_incidencias_cuenta_s2_t18.md)
- [Documentación Técnica: Validación Integrada de Perfil, Wallet y Cancelación (S2-T17)](mobile/autenticacion/validacion_integrada_perfil_wallet_cancelacion_s2_t17.md)

### Guías

- [Guía de la app móvil](mobile/guias/react-native.md)
- [A16 — Funciones y flujos móviles aportados por Ariel](mobile/guias/funciones-flujos-ariel.md)

### Incidencias

- [S2-T19 - Incidencias Mobile encontradas en pruebas integradas](mobile/incidencias/S2-T19-Incidencias-Mobile.md)

### Investigación

- [Investigación de Kotlin para Android Studio](mobile/investigacion/investigacion_Kotlin.md)

### Seguridad

- [Integración de Consulta Segura de Movimientos y Aislamiento por Wallet (S2-T12)](mobile/seguridad/consulta_segura_movimientos_s2_t12.md)

### Validación

- [S2-T17 - Validar flujo Mobile de disponibilidad y carrito](mobile/validacion/S2-T17-Validacion-Flujo-Mobile-Disponibilidad-y-Carrito.md)
- [A01 / CAM-266 — Acceso a Mis afiliaciones desde el perfil](mobile/validacion/A01-CAM-266-Acceso-Mis-Afiliaciones.md)
- [A02 — Pantalla Mis afiliaciones: oportunidades, códigos y ganancias](mobile/validacion/A02-Mis-Afiliaciones.md)
- [A03 — Campañas activas conectadas a C04: filtro, vacío y prueba desechable](mobile/validacion/A03-Campanas-activas.md)
- [A04 — Condiciones de campaña: beneficio del referido, comisión y elegibilidad](mobile/validacion/A04-Condiciones-campana-carrito.md)
- [A06 — Solicitud, aprobación, código desactivado y panel de comisiones](mobile/validacion/A06-Solicitudes-aprobacion.md)
- [A07 — Copiar y compartir el código de una campaña](mobile/validacion/A07-Compartir-codigo-personal.md)
- [A08 — Carga, vacío, errores y reintentos de afiliación](mobile/validacion/A08-Carga-vacio-error-afiliaciones.md)
- [A09 — Comisiones pendientes, disponibles y retiradas con V12](mobile/validacion/A09-Comisiones-saldo-disponible.md)
- [A10 — Historial de ganancias y retiros, búsqueda por comprobante V14](mobile/validacion/A10-Historial-ganancias-y-retiros.md)
- [A11 — Formulario de monto y destino ficticio para retiro simulado](mobile/validacion/A11-Solicitud-retiro-simulado.md)
- [A12 — Confirmación de retiro y recuperación con la misma clave](mobile/validacion/A12-Confirmar-retiro-reintento-seguro.md)
- [A13 — Comprobante, saldo actualizado e historial por referencia](mobile/validacion/A13-Comprobante-y-actualizacion-saldo.md)
- [A05 — Corrección de consistencia entre saldo, comisiones y comprobante](mobile/validacion/A05-Consistencia-saldo-comprobante.md)
- [A14 — Cambio de cuenta, cierre de sesión y respuestas tardías de afiliaciones](mobile/validacion/A14-Cambio-cuenta-afiliaciones.md)
- [A15 — Solicitud, aprobación, código, ganancias y retiro del piloto](mobile/validacion/A15-Validacion-piloto-afiliado.md)
- [D01 - Campo de código en carrito y registro de prueba](mobile/validacion/D01-Codigo-en-carrito.md)
- [D02 - Estado del código asociado al carrito](mobile/validacion/D02-Estado-codigo-carrito.md)
- [D03 - Cotización de carrito completo](mobile/validacion/D03-Cotizacion-carrito-completo.md)
- [D04 - Motivos de código no aplicable](mobile/validacion/D04-Motivos-codigo-no-aplicable.md)
- [D05 - Recotización al editar el carrito](mobile/validacion/D05-Recotizar-al-editar-carrito.md)
- [D06 - Confirmar de nuevo cuando cambie el total](mobile/validacion/D06-Reconfirmar-total.md)
- [D11 - Cotizaciones fuera de orden en el carrito](mobile/validacion/D11-Cotizaciones-fuera-de-orden.md)
- [D07 - Clave persistida del intento de compra](mobile/validacion/D07-Clave-intento-compra.md)
- [D08 - Recuperar una compra con respuesta interrumpida](mobile/validacion/D08-Recuperar-compra-interrumpida.md)
- [D09 - Total cobrado en historial](mobile/validacion/D09-Total-cobrado-en-historial.md)
- [D14 - Primera compra y compra recurrente](mobile/validacion/D14-Primera-compra-y-recurrente.md)
- [D15 - Evidencia del checkout](mobile/validacion/D15-Evidencia-del-checkout.md)
- [D10 - Actualizar Wallet al cancelar](mobile/validacion/D10-Wallet-al-cancelar.md)
- [D12 - Wallet tras cancelar](mobile/validacion/D12-Wallet-tras-cancelar.md)
- [D13 - Compra sin código o con código retirado](mobile/validacion/D13-Verificar-compra-sin-codigo.md)

## Backend Node

### Guías

- [Backend de CoffeeFast y migración de afiliaciones](backend-node/guias/README.md)

### Investigación

- [Investigación: Node.js con Express](backend-node/investigacion/investigacion_Nodejs.md)

## Microservicios

### Operación

- [Microservicios de CoffeeFast — entorno local](microservicios/operacion/README.md)
- [S2-T14: identidad y version de ms-pedidos](microservicios/operacion/ms-pedidos-entornos-s2-t14.md)
- [Puesta en marcha — apps, gateway y Supabase](microservicios/operacion/puesta_en_marcha_flujo_pedidos.md)

### Seguridad

- [Alineación de Consulta QR Mobile con ms-pedidos (S2-T14)](microservicios/seguridad/consulta_qr_ms_pedidos_s2_t14.md)

### Validación

- [Prueba del flujo de catálogo — T11](microservicios/validacion/pruebas_flujo_catalogo.md)
- [S3-T3 — Administración de campañas de afiliados](microservicios/validacion/S3-T3-administracion-campanas-afiliados.md)
- [S3-T4 / C04 — Consulta de campañas vigentes](microservicios/validacion/S3-T4-consulta-campanas-vigentes.md)
- [C12 / CAM-262 — Cancelación y reembolso integrados en Cloud](microservicios/validacion/C12-CAM-262-cancelacion-reembolso.md)
- [C05 — Solicitud y resolución de afiliación](microservicios/validacion/C05-solicitudes-afiliacion.md)
- [C15 / CAM-265 — Saldo y retiro simulado por gateway](microservicios/validacion/C15-CAM-265-saldo-afiliado-gateway.md)
- [C10 — Retiros concurrentes sobre el mismo saldo](microservicios/validacion/C10-Retiros-concurrentes.md)
- [C13 / CAM-180 — Aislamiento de credenciales, saldos y retiros](microservicios/validacion/C13-Aislamiento-credenciales-saldos-retiros.md)
- [C07 — Cotización y confirmación por el gateway](microservicios/validacion/C07-cotizacion-compra-gateway.md)

## Bot de Telegram

### Integración

- [🤖 Integración del Bot de Alertas de Stock Bajo (Supabase + Python)](bot-telegram/integracion/README.md)

## Datos ficticios

- [Exportar los resultados de una sesión](calidad/generador-datos.md)

## Pruebas y CI/CD

### CI/CD

- [CI/CD de CoffeeFast](calidad/ci-cd/CI-CD.md)

### Validación

- [D16 · Aportes y recorridos de Diego Córdova](calidad/D16-aportes-diego-cordova.md)
- [Revisión de pruebas para CI/CD](calidad/validacion/revision-pruebas.md)

- [A16 — Inventario de aportes de Ariel, commits y contraste con el código](calidad/validacion/A16-Aportes-Ariel-Diaz.md)

## Afiliados

- [C01 · Reglas del piloto de afiliados](reglas-piloto-afiliados.md)
- [C02 · Contratos de integración de afiliados](contratos-integracion-afiliados.md)

## Base de datos

- [A16 — Aportes SQL históricos de Ariel para perfil y boleta](base-datos/guias/aportes-ariel-auditoria-perfil.md)

- [V06 / CAM-288 — Cotización del carrito completo](base-datos/validacion/V06-CAM-288-Cotizacion-carrito.md)
- [C11 — Compras concurrentes con claves distintas](base-datos/validacion/C11-Compras-concurrentes.md)
- [S3-T6 / CAM-228 — Grupos equivalentes](base-datos/grupos-equivalentes.md)

- [C02 — Contratos de integración de afiliados](contratos-integracion-afiliados.md)
- [C01 — Reglas del piloto de afiliados](reglas-piloto-afiliados.md)
- [D.2.1 — Cancelación de pedido con reembolso a Wallet (traspaso a Base de Datos)](base-datos/D2.1_cancelacion_reembolso.md)
- [V09 / CAM-177 — Reversión de comisión en cancelación](base-datos/validacion/V09-CAM-177-Reversion-cancelacion.md)
- [D.4 — Validación QR y entrega de pedido (traspaso a Base de Datos)](base-datos/D4_validacion_qr_entrega.md)
- [S2-T16 — Dependencias SQL del flujo de pedidos](base-datos/dependencias-sql-ms-pedidos.md)
- [Promociones y configuración del dueño](base-datos/promociones-configuracion-dueno.md)

### Investigación

- [Investigación: Supabase](base-datos/investigacion/investigacion_supabase.md)

## Kubernetes

- [Configuración de Fortio para pruebas de carga](kubernetes/configuracion-fortio-carga.md)
- [Configuración de Horizontal Pod Autoscaler en CoffeeFast](kubernetes/configuracion-hpa-microservicios.md)
- [Diagnóstico de Pods Pending en ms-menus](kubernetes/diagnostico-pods-pending-ms-menus.md)
- [Kubernetes — referencia vigente](kubernetes/estado-actual.md)
- [Freeze de main, evidencia y ensayo HPA](kubernetes/freeze-48h.md)
- [Preparación de ms-menus para Horizontal Pod Autoscaler](kubernetes/preparacion-autoscaling-ms-menus.md)
- [Retiro de ms-inventario legado](kubernetes/retiro-ms-inventario-legado.md)
- [Verificación de Autoscaling bajo carga](kubernetes/verificacion-autoscaling-bajo-carga.md)
- [Verificación de Metrics API para Autoscaling](kubernetes/verificacion-metrics-api-autoscaling.md)
- [Verificación de múltiples réplicas de ms-menus](kubernetes/verificacion-multiples-replicas-ms-menus.md)

### Operación

- [Despliegue Kubernetes de CoffeeFast](kubernetes/operacion/DESPLIEGUE.md)
- [Gateway Nginx](kubernetes/operacion/gateway.md)

## Documentación histórica de arquitectura retirada

- [Arquitectura de Microservicios — CoffeeFast](obsoleto/arquitectura-microservicios.md)
- [Guía y Registro de Despliegue en Kubernetes (K8s)](obsoleto/despliegue_kubernetes_backend.md)
- [Flujo de Integración y Conexión de Apps](obsoleto/flujo_integracion_conexion_apps.md)

## Recursos compartidos

- [Logo CoffeeFast](figma/LogoCoffeeFast.png)
- [Plantilla de Secret de Supabase](secrets/supabase-secret.example.yaml)
